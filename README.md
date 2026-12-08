# 路径地图治理面板（dsh-pathmap-panel）

> **English**: The browser half of `dsh-pathmap`'s governance approval — it registers the card body. The card frame, state and action channel come from the official `@deepseek-ai/dsh-action-cards` plugins.

> **注意**：这份 README 我让 DSH 审过两次，仍然不一定可靠。**以代码为准。**

## 这是什么

[`dsh-pathmap`](https://github.com/a3025sdf/dsh-pathmap) 的治理闸门拦下写入之后，agent 载入 `pathmap-governance` 技能并调用 `propose_action`，对话里就会出现一张卡片；卡片上四个按钮（本会话 / 全局 / 一次 / 不做），你点一下就是授权。

本插件只做一件事：**往官方卡片框架里注册这张卡的主体**。框架、状态、动作通道全部由 `@deepseek-ai/dsh-client-ui-action-cards` 和 `@deepseek-ai/dsh-action-cards` 提供，按钮动作走 `ctx.remote.actionCards.act`——带连接鉴权。

## 它不再有的东西

- **没有 HTTP 端点。** 以前有两个（`/pathmap-api/pending`、`/pathmap-api/decide`），没有任何鉴权，谁都能调；现在整个删掉了。
- **没有设置页面板，也没有输入框下方的薄栏。** 审批只在对话里，用卡片。

代价：没有全局视图。同时开五个会话，卡片就散在五个地方。

## 需要什么

1. `dsh-pathmap` 已装好
2. profile 里启用两个官方插件：
   ```yaml
   - insert:
       - id: action-cards
         name: '@deepseek-ai/dsh-action-cards'
       - id: ui-action-cards
         name: '@deepseek-ai/dsh-client-ui-action-cards'
   ```
3. 技能 `pathmap-governance` 放在 `<工作区>/.dsh/skills/pathmap-governance/SKILL.md`——没有它，模型不知道该调 `propose_action`

## 安装

1. `git clone https://github.com/a3025sdf/dsh-pathmap-panel.git`（配了 SSH key 的可以换成 `git@github.com:a3025sdf/dsh-pathmap-panel.git`）
2. 在 profile（`~/.dsh/profiles/<名字>/`）的 `package.json` 里加一行：
   `"dsh-pathmap-panel": "link:<clone 下来的绝对路径>"`（Windows 路径里的反斜杠要么写成 `\\`，要么直接用 `/`）
3. 把插件加进该 profile 的 bundle / patch 列表
4. **完全退出 DSH 再打开**

## 它会写你磁盘的哪里

**它自己不写任何文件。** 授权由 `dsh-pathmap` 的卡片处理函数写进 `dataDir\governance-grant.json`，日志写进 `dataDir\journal.jsonl`；本插件只是按钮的界面。

## 配置

没有配置项。

## 更新说明（2026-12-08）

我本来只是想要给授权加一个回调。然后鲸鱼告诉我，好像这个插件有什么 web 服务，有可能有点安全性问题。于是我让它修了修，现在似乎依赖官方插件了，大概吧——反正我也看不懂。

结果就是：**两个没鉴权的 HTTP 端点、设置页面板、输入框薄栏全删了**，审批只剩对话里的卡片。顺带说明它拦不住什么——那些限制在 `dsh-pathmap` 的 README 里，简单说：命令行和 `git` 写文件，闸门看不见；它只防手滑。

## 授权

MIT，见 [LICENSE](LICENSE)。

## 作者

洛雪曦（笔名）。代码由 DSH 编写，我根本没读。

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
