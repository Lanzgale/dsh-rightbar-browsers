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
- 文件/目录右键复制绝对路径，等于当前会话 cwd 加工作区相对路径；复制成功或失败都在面板底部短暂提示，拿不到 cwd 也提示。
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

- 只读展示会话费用账本：每个根会话显示今日与总计、cwd 和异常标签；展开后只列第一层子会话（师傅级），更深层的徒弟不再单列，金额并入师傅的总计。子会话按含子总计从高到低排列，默认只显示前 5 个，其余折叠；子会话行的费用只显示淡化的总计（不再显示今日）。会话浏览器里的「今日」「总计」和金额都不加粗。
- 根会话分正常 / 异常 / 已归档三组；后两组默认折叠，顺序为正常 → 异常 → 已归档。已归档根单独收在底部「已归档」组，仍保留今日 + 总计格式；行内归档状态只用名称和 cwd 的灰字表示，不在展开详情里重复显示，也不为归档本身增加展开箭头。归档根若还有第一层子会话，展开后仍可看。
- 归档根不再进入异常组，异常标签仍按原样在行内显示；已归档的第一层子会话留在父会话下，不拆树。归档只改变显示归属，不改变金额、排序和父子关系。
- 根会话和 cwd 与父会话不同的子会话显示蓝色 cwd；子会话默认继承父会话，相同时省略这一行。异常会话组头只显示数量，不展开细目；可见的异常行在 cwd 行右侧用橙色完整标签标出具体原因（CWD 失效、空壳、未命名、未登记、母会话缺失、无日志、日志不可读），标签放不下的行内换行。
- 登录 DeepSeek 账号时，输入框下方的「今日本会话」费用后追加当前账户余额；两者都按两位小数显示。余额来自官方 Account 设置页用的同一个 Remote，只算充值钱包，不含赠金；余额与「今日本会话」费用共用同一个 60 秒节拍（一个 timer）。
- 数据来自本地 DSH 会话日志；账本和价表保存在 DSH home 下的 `storages/cost-ledger/`，账本格式为 v3。
- 平时由 Host 监听 `session/event` 增量入账，并用 `usageSeq` 去重；打开档位不扫日志、不联网。只有点「刷新价表与账本」才抓取官方价表并从全部会话日志全量重建。
- 刷新不新增行、不挤动列表：状态接在「上次刷新 …」右侧，进行中显示「正在刷新中…」，完成后显示「已重算账本」（价表失败时带「（价表未更新）」）；完整重算数字与失败详情在提示的悬浮 `title` 里。价表和账本两份结果仍是一起更新，避免中途露出“价表已新、账本还旧”的半成品。
- 计费事件为 `assistant/message` 的 `data.usage` 和 `compaction/summary` 的 `data.usage`；标题生成、web search 等没有 usage 的旁路请求不计。
- 峰谷计价：北京时间的工作日 9–12、14–18 为高峰，其余时段以及周末、法定节假日为谷价；节假日表随仓库的 `holidays.json` 提供。
- 模型价表取不到时只记 token、不记金额，并在界面提示未定价模型。刷新价表失败时保留旧价表。
- 异常会话包括：空壳、未命名、CWD 失效、未登记、母会话缺失、无日志、日志不可读；异常原因标签始终在可见行内显示，不需要展开；普通根下的第一层异常子会话也在自己行上标出。

## 数据与网络

- 文件列表、读取、字节读取和 stat 走官方 `remote.workspaceFiles`；保存只改写已存在的普通文件，上限 8 MB。
- 仓库档只把 `GITHUB_TOKEN` 用在 Host 半边访问 GitHub API，不回传到浏览器，不写进日志。分组是本地数据，不上传 GitHub。
- 会话费用账本读取本地 DSH 会话日志和 workspace 索引；写回本地账本、价表和价表历史。插件不包含额外的遥测代码。
- 输入框下方的账户余额走官方 Account Remote，只使用 DSH 已登录的账号，不读取也不回传 API Key；未登录、账号服务不可用或读取失败时，余额部分不显示。
- 外部网络只涉及 GitHub API、DeepSeek 官方价格页，以及上述官方 Account Remote；插件不自建其它外部请求。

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
- 归档/取消归档只在全量刷新时重读 workspace 索引；在主界面归档后，会话浏览器要等下次「刷新价表与账本」才会换组。
- 费用账本不计标题生成、web search 这类没有 usage 记录的旁路请求。
- 会话浏览器只展开到第一层子会话（师傅级）；更深徒弟的金额并入师傅总计，不单独显示行、cwd 和异常标签。
- 输入框下方余额不含赠金；它与「今日本会话」费用共用同一个 60 秒 timer，登录状态变化时余额立即重读。余额不跟随设置页手动刷新或账本事件单独请求；「今日本会话」费用仍会在账本刷新、会话运行结束时即时重读。

## 构建

```sh
node build.cjs
```

把 `src/styles.css` 内联进 `src/column.js`，产出同目录的 `client.js`。`src/styles.css` 里不能出现反引号（build 会拦截）；`src/column.js` 里 `/*__CSS__*/` 只能出现一次（build 只替换第一处）。

宿主半（`index.js`、`holidays.json`）改了要重启 DSH；只改客户端时，build 后刷新页面即可。改了 `package.json` 的 `dsh.client.inject` 后要重开页面，必要时重启 DSH，让客户端依赖图重新装配。

## 许可与署名

本项目代码采用 MIT，版权人如下：

- **Lanzgale**：Windows 右栏浏览器组与 DSH 0.2.2 整合
- **joejojoking-cloud**：`dsh-file-explorer` 原作者，文件浏览器来源
- **dsh-cost-meter contributors**（仓库 `Han-1413141/dsh-cost-meter`）：费用账本来源

图标路径来自 **Material Design Icons**（Pictogrammers，包含 Google Material Design 图标来源），按 Apache License 2.0 使用。

完整许可文本在 `LICENSE`、`LICENSES/Apache-2.0.txt`；第三方声明在 `THIRD_PARTY_NOTICES.md`。
