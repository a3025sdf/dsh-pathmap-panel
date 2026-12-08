// 治理审批的浏览器半边：只注册卡片主体。
// 框架、状态、动作通道全部由官方的 dsh-client-ui-action-cards + dsh-action-cards 提供。
window.__ModuleLoader__.load({
  id: 'dsh-pathmap-panel',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState } = React;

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
        if (typeof ctx.inject !== 'function') return;
        ctx.inject(['actionCards'], (inner) => {
          const registry = inner.actionCards || inner.get?.('actionCards');
          if (!registry || typeof registry.register !== 'function') return;
          inner.effect(() => registry.register({
            action: 'pathmap-governance',
            locale: 'actionCards',
            Body: GovernanceCardBody,
          }), 'pathmap: governance card body');
        });
      },
    };
  },
});
