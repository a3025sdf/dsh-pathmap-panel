// 治理授权：两处入口共用一份数据
//   1) 设置 → 治理授权（完整列表）
//   2) 输入框下方的薄栏（有待批才出现，就地批准）
window.__ModuleLoader__.load({
  id: 'dsh-pathmap-panel',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useCallback } = React;

    const ENDPOINT = '/pathmap-api/pending';
    const DECIDE = '/pathmap-api/decide';

    const styleBtn = {
      cursor: 'pointer',
      borderRadius: 6,
      border: '1px solid var(--dsh-border-subtle, rgba(127,127,127,.35))',
      background: 'transparent',
      color: 'inherit',
      padding: '3px 10px',
      fontSize: 12,
      whiteSpace: 'nowrap',
    };
    const stylePrimary = { ...styleBtn, background: 'var(--dsh-accent, #247bbf)', color: '#fff', borderColor: 'transparent' };

    /** 共用的待批数据源：轮询宿主端点。 */
    function usePending(intervalMs) {
      const [items, setItems] = useState([]);
      const [error, setError] = useState('');

      const load = useCallback(() => {
        fetch(ENDPOINT, { credentials: 'same-origin' })
          .then((r) => r.json())
          .then((d) => { setItems(Array.isArray(d.items) ? d.items : []); setError(''); })
          .catch((e) => setError(String(e)));
      }, []);

      useEffect(() => {
        load();
        const timer = setInterval(load, intervalMs);
        return () => clearInterval(timer);
      }, [load, intervalMs]);

      const decide = useCallback((id, action) => {
        return fetch(DECIDE, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id, action }),
        })
          .then((r) => r.json())
          .then((d) => { if (!d.ok) setError(d.error || '操作失败'); load(); return d; })
          .catch((e) => { setError(String(e)); return { ok: false }; });
      }, [load]);

      return { items, error, decide };
    }

    /** 输入框下方的薄栏：只有待批时才渲染。 */
    function Dock() {
      const { items, decide } = usePending(4000);
      const [busy, setBusy] = useState('');
      if (items.length === 0) return null;
      const head = items[0];
      const act = (id, action) => { setBusy(id); Promise.resolve(decide(id, action)).finally(() => setBusy('')); };

      return h('div', {
        style: {
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '6px 12px',
          marginTop: 6,
          borderRadius: 8,
          border: '1px solid var(--dsh-border-subtle, rgba(200,140,60,.45))',
          background: 'var(--dsh-warning-surface, rgba(200,140,60,.10))',
          fontSize: 12,
        },
      },
        h('span', { style: { fontWeight: 600, whiteSpace: 'nowrap' } },
          `治理写入待批 ${items.length}`),
        h('span', {
          style: { fontFamily: 'monospace', fontSize: 11, opacity: 0.85, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 },
          title: head.path,
        }, head.path),
        h('button', { style: styleBtn, disabled: busy === head.id, title: '所有会话，10 分钟内有效', onClick: () => act(head.id, 'once') }, '一次'),
        h('button', { style: stylePrimary, disabled: busy === head.id, title: '只有发起这次写入的会话可以写，永久', onClick: () => act(head.id, 'session') }, '本会话'),
        h('button', { style: styleBtn, disabled: busy === head.id, title: '所有会话都可以写，永久', onClick: () => act(head.id, 'global') }, '全局'),
        h('button', { style: styleBtn, disabled: busy === head.id, onClick: () => act(head.id, 'deny') }, '拒绝'),
      );
    }

    /** 设置页的完整列表。 */
    function Panel() {
      const { items, error, decide } = usePending(5000);
      const [busy, setBusy] = useState('');

      const act = (id, action) => { setBusy(id); Promise.resolve(decide(id, action)).finally(() => setBusy('')); };

      const itemStyle = {
        border: '1px solid var(--dsh-border-subtle, rgba(127,127,127,.25))',
        borderRadius: 8,
        padding: '10px 12px',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      };

      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 } },
        h('div', { style: { opacity: 0.7, lineHeight: 1.6 } },
          '被治理闸门挡下的写入会出现在这里，也常驻在输入框下方。「一次」＝所有会话可用 10 分钟；「本会话」＝只给发起这次写入的那个会话，长期；「全局」＝所有会话都可以，长期；「拒绝」＝丢弃这条记录（写入仍然被拦）。'),
        error ? h('div', { style: { color: '#d9534f' } }, error) : null,
        items.length === 0
          ? h('div', { style: { opacity: 0.6, padding: '18px 0' } }, '目前没有待批的写入。')
          : items.map((it) => h('div', { key: it.id, style: itemStyle },
            h('div', { style: { fontFamily: 'monospace', fontSize: 12, wordBreak: 'break-all' } }, it.path),
            h('div', { style: { opacity: 0.65, fontSize: 12, wordBreak: 'break-all' } }, `命中治理规则：${it.govPath}`),
            h('div', { style: { opacity: 0.65, fontSize: 12 } }, `${it.tool} · ${it.at}`),
            h('div', { style: { display: 'flex', gap: 8, marginTop: 2 } },
              h('button', { style: styleBtn, disabled: busy === it.id, title: '所有会话，10 分钟内有效', onClick: () => act(it.id, 'once') }, '一次'),
              h('button', { style: stylePrimary, disabled: busy === it.id, title: '只有发起这次写入的会话可以写，永久', onClick: () => act(it.id, 'session') }, '本会话'),
              h('button', { style: styleBtn, disabled: busy === it.id, title: '所有会话都可以写，永久', onClick: () => act(it.id, 'global') }, '全局'),
              h('button', { style: styleBtn, disabled: busy === it.id, onClick: () => act(it.id, 'deny') }, '拒绝'),
            ),
          )),
      );
    }

    /** 治理写入卡片的主体：三个作用域按钮，动作走官方 remote（带鉴权）。 */
    function GovernanceCardBody(props) {
      const { proposal, act, summary } = props;
      const [busy, setBusy] = useState('');
      const d = (proposal && proposal.details) || {};
      const run = (verb) => {
        setBusy(verb);
        Promise.resolve(act(verb)).finally(() => setBusy(''));
      };
      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 } },
        summary,
        h('div', { style: { fontFamily: 'monospace', fontSize: 12, opacity: 0.85, wordBreak: 'break-all' } }, d.path || ''),
        h('div', { style: { opacity: 0.65, fontSize: 12 } }, '选择授权范围：'),
        h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
          h('button', { style: stylePrimary, disabled: !!busy, title: '只有发起这次写入的会话可以写，永久', onClick: () => run('session') }, '本会话'),
          h('button', { style: styleBtn, disabled: !!busy, title: '所有会话都可以写，永久', onClick: () => run('global') }, '全局'),
          h('button', { style: styleBtn, disabled: !!busy, title: '所有会话，10 分钟内有效', onClick: () => run('once') }, '一次'),
          h('button', { style: styleBtn, disabled: !!busy, title: '不授权，这次写入继续被拦', onClick: () => run('dismiss') }, '不做'),
        ),
        busy ? h('div', { style: { opacity: 0.6, fontSize: 12 } }, '处理中…') : null,
      );
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        // 卡片主体：注册进官方的 actionCards 注册表，等那个客户端服务就绪
        if (typeof ctx.inject === 'function') {
          ctx.inject(['actionCards'], (inner) => {
            const registry = inner.actionCards || inner.get?.('actionCards');
            if (!registry || typeof registry.register !== 'function') return;
            inner.effect(() => registry.register({
              action: 'pathmap-governance',
              locale: 'actionCards',
              Body: GovernanceCardBody,
            }), 'pathmap: governance card body');
          });
        }
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'pathmap-approvals',
          order: 5,
        }, Dock));
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'pathmap-governance',
          order: 80,
          label: '治理授权',
        }, Panel));
      },
    };
  },
});
