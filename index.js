/**
 * dsh-pathmap-panel — 治理审批的浏览器半边
 *
 * 审批已经全部走官方的 actionCards：宿主那半在 dsh-pathmap 里注册 kind，
 * 浏览器这半（client.js）注册卡片主体，按钮动作走 ctx.remote.actionCards.act。
 *
 * 所以这里不再挂任何 HTTP 路由，也不再有设置页/薄栏——这个文件保留成空插件，
 * 只为让 package.json 的 bundle 行仍能正常加载。
 */
export const name = 'pathmap-panel';
export const inject = [];
export function apply() {}
