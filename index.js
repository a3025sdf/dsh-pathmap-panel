/**
 * dsh-pathmap-panel — 治理写入的宿主半边
 *
 * 提供两个 HTTP 端点给设置页的「治理授权」面板：
 *   GET  /pathmap-api/pending  列出被闸门挡下的写入
 *   POST /pathmap-api/decide   {id, action: 'once'|'always'|'deny'}
 *
 * 决定写进 路径地图\governance-grant.json（这正是模型写不到、只有主人能签的地方）。
 */
import { readFile, writeFile, appendFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

// 链接安装的包解析不到 DSH 安装目录里的 @deepseek-ai/dsh-tools：能拿到就用，拿不到退回普通定义对象
let defineTool;
try {
  ({ defineTool } = await import('@deepseek-ai/dsh-tools'));
} catch {
  defineTool = (definition) => definition;
}

export const name = 'pathmap-panel';
export const inject = ['webServer', 'tools'];

const DEFAULT_DATA = 'D:\\deepseek工作区\\路径地图';

function today() {
  return new Date().toISOString();
}

export function apply(ctx, config) {
  const dataDir = typeof config?.dataDir === 'string' && config.dataDir.length > 0
    ? config.dataDir
    : DEFAULT_DATA;
  const pendingFile = join(dataDir, 'pending-approvals.json');
  const grantFile = join(dataDir, 'governance-grant.json');
  const journalFile = join(dataDir, 'journal.jsonl');

  const readJson = async (p, fallback) => {
    try {
      return JSON.parse(await readFile(p, 'utf8'));
    } catch {
      return fallback;
    }
  };
  const writeJson = async (p, value) => {
    await writeFile(p, JSON.stringify(value, null, 2), 'utf8');
  };
  const journal = async (record) => {
    try {
      await appendFile(journalFile, `${JSON.stringify({ at: today(), ...record })}\n`, 'utf8');
    } catch {
      /* 日志失败不影响决定 */
    }
  };
  const sendJson = (res, status, body) => {
    const text = JSON.stringify(body);
    res.statusCode = status;
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.setHeader('cache-control', 'no-store');
    res.end(text);
  };
  const readBody = async (req) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const text = Buffer.concat(chunks).toString('utf8');
    try {
      return JSON.parse(text || '{}');
    } catch {
      return {};
    }
  };

  /**
   * 批准后唤醒原来那个会话：agent.followup() 会排一条普通用户消息并驱动一轮，
   * 模型下一轮就能看到「已批准」并重试那次被拦下的写入。
   */
  const notifyApproved = (item, action) => {
    try {
      const agents = ctx.get?.('agents');
      const sessionId = item?.sessionId;
      if (!agents || !sessionId) return false;
      const agent = agents.get(sessionId);
      if (!agent) return false;
      const label = action === 'session' ? '仅本会话长期' : (action === 'once' ? '全局一次性' : '全局长期');
      const text = '【治理授权】' + label + '批准：' + item.govPath + '\n'
        + '刚才被拦下的写入（' + item.path + '）现在可以重试。';
      agent.followup({
        id: 'panel-approve-' + item.id,
        role: 'user',
        content: [{ type: 'text', text }],
        source: { kind: 'user' },
      });
      return true;
    } catch {
      return false;
    }
  };

  /** 决定：once=全局十分钟，session=仅本会话永久，global/always=全局永久，deny=拒绝并清掉这条 */
  const decide = async (id, action) => {
    let notified = false;
    const pending = await readJson(pendingFile, { items: [] });
    const items = Array.isArray(pending.items) ? pending.items : [];
    const item = items.find((x) => x.id === id);
    if (!item) return { ok: false, error: `没有这条待批记录：${id}` };

    const scope = action === 'session' ? 'session' : 'global';
    const approving = action === 'once' || action === 'session' || action === 'global' || action === 'always';
    if (approving && scope === 'session' && !item.sessionId) {
      return { ok: false, error: '这条待批记录没有记下发起的会话，无法做会话级授权' };
    }

    if (approving) {
      const grants = await readJson(grantFile, { version: 1, grants: [] });
      grants.grants = Array.isArray(grants.grants) ? grants.grants : [];
      const sameScope = (g) => (g.scope === 'session' ? g.sessionId === item.sessionId : (g.scope ?? 'global') === 'global');
      const existing = grants.grants.find((g) => g.path === item.govPath && sameScope(g));
      const oneShot = action === 'once';
      const label = scope === 'session' ? '仅本会话长期' : (oneShot ? '全局一次性' : '全局长期');
      const grant = {
        id: existing?.id ?? `g-${Date.now().toString(36)}`,
        path: item.govPath,
        scope,
        sessionId: scope === 'session' ? String(item.sessionId) : '',
        reason: `主人经面板${label}授权：${item.path}`,
        createdAt: today(),
        expiresAt: oneShot ? new Date(Date.now() + 10 * 60 * 1000).toISOString() : null,
        oneShot,
      };
      grants.grants = existing
        ? grants.grants.map((g) => (g.id === grant.id ? { ...g, ...grant } : g))
        : [...grants.grants, grant];
      await writeJson(grantFile, grants);
      await journal({ op: 'panel-approve', action, scope, id: item.id, path: item.path, govPath: item.govPath, grantId: grant.id });
      notified = notifyApproved(item, action);
      await journal({ op: 'panel-notify', id: item.id, sessionId: item.sessionId ?? '', notified });
    } else {
      await journal({ op: 'panel-reject', id: item.id, path: item.path, govPath: item.govPath });
    }

    const rest = items.filter((x) => x.id !== id);
    await writeJson(pendingFile, { items: rest });
    return { ok: true, remaining: rest.length, notified };
  };

  const handle = async (req, res) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? '127.0.0.1'}`);
    if (req.method === 'GET' && (url.pathname === '/pathmap-api/pending' || url.pathname === '/pathmap-api/pending/')) {
      if (!existsSync(pendingFile)) return sendJson(res, 200, { items: [], file: pendingFile });
      const pending = await readJson(pendingFile, { items: [] });
      return sendJson(res, 200, { items: pending.items ?? [], file: pendingFile });
    }
    if (req.method === 'POST' && (url.pathname === '/pathmap-api/decide' || url.pathname === '/pathmap-api/decide/')) {
      const body = await readBody(req);
      const result = await decide(String(body.id ?? ''), String(body.action ?? 'deny'));
      return sendJson(res, result.ok ? 200 : 400, result);
    }
    return sendJson(res, 404, { error: 'unknown path', path: url.pathname, method: req.method });
  };

  const routes = [
    { kind: 'prefix', path: '/pathmap-api/', handler: handle },
    { kind: 'exact', path: '/pathmap-api/pending', handler: handle },
    { kind: 'exact', path: '/pathmap-api/decide', handler: handle },
  ];
  for (const route of routes) {
    ctx.effect(() => ctx.webServer.register(route), `pathmap-panel: ${route.path}`);
  }

  // 健康检查：确认宿主半边真的激活了，以及路由挂在哪个 origin 上
  const health = defineTool({
    name: 'pathmap_panel_health',
    description: '检查治理授权面板的宿主半边是否在线、路由地址是什么、待批队列有几条。只读。',
    parameters: {},
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['online'],
        properties: {
          online: { type: 'boolean' },
          origin: { type: 'string' },
          pending: { type: 'integer' },
          error: { type: 'string' },
        },
      },
      render: (_args, v) => [{
        type: 'text',
        text: v.online
          ? `面板在线。origin=${v.origin}，端点 /pathmap-api/pending，待批 ${v.pending} 条。`
          : `面板宿主不在线：${v.error ?? '未知原因'}`,
      }],
    },
    isConcurrencySafe: () => true,
    async execute() {
      let origin = '';
      let error = '';
      try {
        origin = ctx.webServer.getOrigin();
      } catch (e) {
        error = String(e);
      }
      let pending = 0;
      try {
        const p = await readJson(pendingFile, { items: [] });
        pending = Array.isArray(p.items) ? p.items.length : 0;
      } catch {
        pending = 0;
      }
      return { online: error === '', origin, pending, error };
    },
  });
  ctx.effect(() => ctx.tools.register(health), 'pathmap-panel: health tool');
}
