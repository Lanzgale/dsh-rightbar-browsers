# Right column browsers

面向 DeepSeek Harness（DSH）Desktop 0.2.2 的右栏插件包。一个 bundle 接管右栏槽位，在一个不带标签页的列里提供三个浏览器：文件、仓库、会话费用。顶部下拉切换，当前浏览器独占整列。

## 环境

- DSH Desktop 0.2.2 的 web client；在 Windows 11 上开发与验证。
- 文件读取使用 DSH 官方 `remote.workspaceFiles`；保存文件、仓库管理和费用账本使用本插件的 Host 路由。
- 仓库档需要 User 级环境变量 `GITHUB_TOKEN`；设置或修改后重启 DSH。

## 安装

本目录是一个 DSH bundle。在 DSH Desktop 的 Plugins 页面使用 **Add plugin**，选择本目录并启用；启用后右栏由本插件接管。

修改 Host 半边（`index.js`、`holidays.json`）后需要重启 DSH；只改客户端时运行 `node build.cjs`，再刷新页面。

## 三个浏览器

### 文件浏览器

- 目录树懒加载；文件夹在前、文件在后，按名称升序；可切换隐藏文件。
- 文件/目录右键复制绝对路径，等于当前会话 cwd 加工作区相对路径；拿不到 cwd 时提示。
- 点文件进入预览，预览独占整列；返回后树仍在，并定位到该文件，滚动位置保留。
- 预览支持 Markdown、文本/代码（内置高亮）、图片（可切 1:1）、视频/音频（可复制当前时间码）、PDF、字体、HTML 源码；Office 家族（doc/docx、xls/xlsx、ppt/pptx、odt/ods/odp）在 Host 装有 office-kit 时转成 PDF，只读。只有文本类可以编辑。
- 编辑是显式保存：不自动写盘、不绑快捷键。读文件和保存前都用版本号做乐观锁；磁盘在这期间变过时先进入冲突确认。有未保存改动时，「重新读取」「返回」「换文件」要在 3 秒内再点一次才执行。
- 状态：目录缓存、展开状态、视图快照按工作区持久化；同一工作区的不同会话共用一份，不按会话拆。未保存草稿随视图快照保存，重新挂载时恢复。视图快照有 600ms 防抖，卸载前补写一次。

### 仓库浏览器

- 列出 GitHub 账户自己的仓库和 Starred；显示名称、描述、语言、star/fork、最近推送、topics，以及 Private / Fork / Archived 标记。
- 本地分组：全部 / Starred / 未分类 / 自定义组；可新建、重命名、删除分组和移动仓库。分组保存在 DSH home 下的 `storages/repo-browser/groups.json`。
- 可设为/取消私有、归档/取消归档；写操作需要 `GITHUB_TOKEN` 带 `repo` scope。点卡片在新窗口打开仓库。
- 列表有 60 秒内存缓存；标题行刷新按钮强制重新拉取。

### 会话浏览器（费用账本）

- 只读展示会话费用账本：每个会话显示今日与总计、子会话层级，异常会话折叠在列表底部；输入框下方显示当前会话今日金额。
- 数据来自本地 DSH 会话日志；账本和价表保存在 DSH home 下的 `storages/cost-ledger/`，账本格式为 v3。
- 平时由 Host 监听 `session/event` 增量入账，并用 `usageSeq` 去重；打开档位不扫日志、不联网。只有点「刷新价表与账本」才抓取官方价表并从全部会话日志全量重建。
- 计费事件为 `assistant/message` 的 `data.usage` 和 `compaction/summary` 的 `data.usage`；标题生成、web search 等没有 usage 的旁路请求不计。
- 峰谷计价：北京时间的工作日 9–12、14–18 为高峰，其余时段以及周末、法定节假日为谷价；节假日表随仓库的 `holidays.json` 提供。
- 模型价表取不到时只记 token、不记金额，并在界面提示未定价模型。刷新价表失败时保留旧价表。
- 异常会话包括：空壳、未命名、cwd 失效、未登记、母会话缺失、无日志、日志不可读。

## 数据与网络

- 文件列表、读取、字节读取和 stat 走官方 `remote.workspaceFiles`；保存只改写已存在的普通文件，上限 8 MB。
- 仓库档只把 `GITHUB_TOKEN` 用在 Host 半边访问 GitHub API，不回传到浏览器，不写进日志。分组是本地数据，不上传 GitHub。
- 会话费用账本读取本地 DSH 会话日志和 workspace 索引；写回本地账本、价表和价表历史。插件不包含额外的遥测代码。
- 除 GitHub API 和 DeepSeek 官方价格页外，插件不自建其它外部网络请求。

## Host 路由

以下路由都要求 `x-rightbar-browsers: 1` 请求头：

| 方法与路径 | 用途 |
|---|---|
| `GET /rightbar-browsers/raw?path=` | 原文直出（HTML 在浏览器中打开） |
| `POST /rightbar-browsers/write` | 保存文本文件 |
| `GET /rightbar-browsers/repos` | GitHub 仓库列表（可带 `view=starred`、`refresh=1`） |
| `GET\|POST /rightbar-browsers/groups` | 读取 / 提交本地仓库分组 |
| `POST /rightbar-browsers/repo` | 设置仓库私有或归档状态 |
| `GET\|POST /rightbar-browsers/ledger` | 读取 / 全量重建费用账本 |
| `POST /rightbar-browsers/prices` | 同步官方价表 |

`write`、`groups`、`repo` 的 POST 还要求 JSON 请求体；`ledger`、`prices` 的 POST 只要求请求头。

## 与 DSH 的集成

- 对话和交付物里的文件链接会打开到文件浏览器的预览；外部链接改用系统新窗口打开。
- Host 半边在插件卸载或热重载时还原被包装的 `sidebarRight` 方法。

## 已知限制

- 未实现搜索、键盘导航、行号显示和双击语义；文件树右键目前只有复制绝对路径。
- 视频、音频、PDF 和字体预览会把整个文件读进内存，没有 Range 流；超出官方上限的文件会读不出来。
- Office 预览依赖 Host 的 office-kit；转换不支持的格式（例如改名成 `.docx` 的 RTF/HTML、`.wps`）会提示无法预览。
- 费用账本打开时不自动扫描；只有点「刷新价表与账本」才会全量扫描。删掉的会话日志要等下次刷新才会从新账本消失。
- 费用账本不计标题生成、web search 这类没有 usage 记录的旁路请求。

## 构建

```sh
node build.cjs
```

把 `src/styles.css` 内联进 `src/column.js`，产出同目录的 `client.js`。`src/styles.css` 里不能出现反引号（build 会拦截）；`src/column.js` 里 `/*__CSS__*/` 只能出现一次（build 只替换第一处）。

宿主半（`index.js`、`holidays.json`）改了要重启 DSH；只改客户端时，build 后刷新页面即可。

## 许可与署名

本项目代码采用 MIT，版权人如下：

- **Lanzgale**：Windows 右栏浏览器组与 DSH 0.2.2 整合
- **joejojoking-cloud**：`dsh-file-explorer` 原作者，文件浏览器来源
- **dsh-cost-meter contributors**（仓库 `Han-1413141/dsh-cost-meter`）：费用账本来源

图标路径来自 **Material Design Icons**（Pictogrammers，包含 Google Material Design 图标来源），按 Apache License 2.0 使用。

完整许可文本在 `LICENSE`、`LICENSES/Apache-2.0.txt`；第三方声明在 `THIRD_PARTY_NOTICES.md`。
