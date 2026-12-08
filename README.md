# 路径地图治理面板（dsh-pathmap-panel）

> **English**: A small add-on to `dsh-pathmap` that moves its write approvals into the settings page. **Experimental and less tested than dsh-pathmap itself** — read the code, or have your AI read it, before using.

> **注意**：这份 README 我让 DSH 审过两次，仍然不一定可靠。**以代码为准。**

## 这是什么

它是 [`dsh-pathmap`](https://github.com/a3025sdf/dsh-pathmap) 的附属插件，给 pathmap 的**治理闸门**做图形化审批。

pathmap 把某些路径登记成「治理文件」之后，agent 想改这些文件会被闸门拦下，申请记进 `pending-approvals.json`，等人签字。没有这个插件时，签字只能自己去改 `governance-grant.json`；有了它，被拦下的申请会列在设置页的「治理授权」里，每条给四个按钮：

- **一次**：所有会话都能写，10 分钟内有效，用掉就消失
- **本会话**：只有发起这次写入的那个会话能写，永久
- **全局**：所有会话都能写，永久
- **拒绝**：只记日志，把这条从队列里清掉（写入仍然被拦）

我喜欢把权限开满，只让少数路径不能被碰——这就是它存在的原因。某天晚上，我大概还让 DSH 借鉴了 DSH 自己那套审批做法，总之，我让 DSH 在 pathmap 的闸门边界的基础上整出来了一个极为粗糙的图形化，但是显然这比手动改配置文件方便一点，所以就这么用了。

这个插件毫无设计，也没有思考，它可能纯粹是在绕远路——我不确定。

必须说清楚：**这玩意的可靠性比 pathmap 还差**。请先审代码，或者让你的 AI 审代码，再用。（尽管我猜这不是一个充分有用的插件）

**语气声明**：这玩意儿如果有用，纯属意外。以下内容（包括下面的注意事项）均由 DSH 生成，请谨慎对待；阅读时请自动把其中的确定性词降一档——「会」读作「大概会」，「是」读作「大概是」，「保证」读作「但愿」。

## ⚠️ 先看：它会写文件，还会开 HTTP 端点

- **它会写 `dataDir` 里的文件**：放行时写 `governance-grant.json`（等于替你签授权），已决条目从 `pending-approvals.json` 删掉，另外往 `journal.jsonl` 追加一行。
- **“一次”和“全局”是所有会话共用的授权**：别的会话也能写那个文件。“本会话”只对发起的那个会话有效——但要知道，它是按会话 id 记的，那个会话删了、或者你换了新会话，授权就对不上了。
- **“全局”和“本会话”都是永久的**：写入的授权没有 `expiresAt`，不做就不会过期。“一次”只有 10 分钟。
- **它在 DSH 的 web 服务上开了两个端点**（`/pathmap-api/pending`、`/pathmap-api/decide`），**这两个端点没有鉴权**。谁能访问 DSH 的那个 origin，谁就能列待批、能批准。默认只监听本机时风险有限，但这取决于你的网络配置，不是这个插件保证的。
- **`dataDir` 必须和 `dsh-pathmap` 一致**：不一致就读不到申请，界面永远空着，你会以为是坏了。
- **它不直接改你的任何文件**：只记下“允许”，真正的写入仍由 `dsh-pathmap` 的闸门按授权放行。
- **没有备份机制**：两个 JSON 写坏了就是写坏了，自己先备份 `dataDir`。
- **实验性**：我自己基本没用过，界面和接口都可能变。

## 必须和 dsh-pathmap 用同一个 dataDir

两个插件各有一份 `dataDir` 配置，必须指向同一个目录。不一致的话面板读不到申请，界面永远是空的。

## 安装

前置：先装好 `dsh-pathmap` 并让它能跑。这个插件只是它的面板，单独装没有意义。

1. `git clone https://github.com/a3025sdf/dsh-pathmap-panel.git`（配了 SSH key 的可以用 `git@github.com:a3025sdf/dsh-pathmap-panel.git`）
2. 在 profile（`~/.dsh/profiles/<名字>/`）的 `package.json` 里加一行：
   `"dsh-pathmap-panel": "link:<clone 下来的绝对路径>"`（Windows 路径里的反斜杠要么写成 `\\`，要么直接用 `/`）
3. 把插件加进该 profile 的 bundle / patch 列表
4. **完全退出 DSH 再打开**。别依赖热更新：它虽然当场生效，但真出问题时往往不报错，只是行为诡异——能重启就重启。
5. 把 `dsh-pathmap` 和本插件的 `dataDir` 改成同一个、你自己的目录

## 它做了什么

- 两个 HTTP 端点：`GET /pathmap-api/pending` 列待批、`POST /pathmap-api/decide` 提交决定（`once` / `always` / `deny`）
- 设置页里的一块界面（`client.js`，web 客户端插件）
- 一个工具 `pathmap_panel_health`，用来确认宿主半边在线、路由地址、待批条数

## 它会写你磁盘的哪里

只动 `dataDir` 里的三个文件：

- `governance-grant.json` — 放行时写入或修改授权
- `pending-approvals.json` — 已决的条目被删掉
- `journal.jsonl` — 追加一行决定记录

## 配置

| 键 | 类型 | 说明 |
|---|---|---|
| `dataDir` | string | 数据目录，**必须与 `dsh-pathmap` 一致** |

## 授权

MIT，见 [LICENSE](LICENSE)。

## 作者

洛雪曦（笔名）。代码由 DSH 编写，我根本没读。

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
