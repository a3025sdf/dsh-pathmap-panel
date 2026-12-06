# 路径地图治理面板（dsh-pathmap-panel）

> **English**: Settings-page panel for `dsh-pathmap`'s governance gate — lists blocked writes and lets you approve once, always allow, or reject. **Experimental.**

## 这是什么

`dsh-pathmap` 有个写入闸门：agent 想改治理文件（比如 `路径映射.md`）却没有授权时会被挡下，申请写进 `pending-approvals.json`。

这个插件把那些申请列进设置页，给你三个按钮：

- **一次性放行**：10 分钟内有效
- **长期放行**：这条路径以后不再拦
- **拒绝**：只记日志，把这条从队列里清掉

## 实验性

我自己基本没用过。界面、接口、行为都可能变，装之前先备份 `dataDir`。

## 必须和 dsh-pathmap 用同一个 dataDir

两个插件各有一份 `dataDir` 配置，必须指向同一个目录。不一致的话面板读不到申请，界面永远是空的。

## 安装

1. `git clone https://github.com/a3025sdf/dsh-pathmap-panel.git`（配了 SSH key 的可以用 `git@github.com:a3025sdf/dsh-pathmap-panel.git`）
2. 在 profile（`~/.dsh/profiles/<名字>/`）的 `package.json` 里加一行：
   `"dsh-pathmap-panel": "link:<clone 下来的绝对路径>"`（Windows 路径里的反斜杠要么写成 `\\`，要么直接用 `/`）
3. 把插件加进该 profile 的 bundle / patch 列表
4. **完全退出 DSH 再打开**。别依赖热启动。
5. 把 `dsh-pathmap` 和本插件的 `dataDir` 改成同一个、你自己的目录

## 它做了什么

- 两个 HTTP 端点：`GET /pathmap-api/pending` 列待批、`POST /pathmap-api/decide` 提交决定
- 设置页里的一块界面（`client.js`，web 客户端插件）
- 一个工具 `pathmap_panel_health`，用来确认宿主半边在线、路由地址、待批条数

## 它会写你磁盘的哪里

只动 `dataDir` 里的三个文件：

- `governance-grant.json` — 放行时写入或修改授权
- `pending-approvals.json` — 已决的条目被删掉
- `journal.jsonl` — 追加一行决定记录

**它不直接改你的任何文件。** 它只记下“允许”，真正的写入仍由 `dsh-pathmap` 的闸门按授权放行。

## 配置

| 键 | 类型 | 说明 |
|---|---|---|
| `dataDir` | string | 数据目录，**必须与 `dsh-pathmap` 一致** |

## 授权

MIT，见 [LICENSE](LICENSE)。

## 作者

洛雪曦（笔名）。代码由 DSH 编写，我根本没读。
