/**
 * 右栏浏览器组：一个 rightbar 槽位，文件 / 仓库 / 会话费用三档。
 *
 * 文件读取走 DSH 0.2.2 官方 remote.workspaceFiles；保存文件、
 * 仓库管理与费用账本使用本插件 Host 路由。
 *
 * 本文件由 build.cjs 处理：把下面那行占位赋值里的占位注释换成
 * JSON.stringify(src/styles.css)，产出同目录的 client.js。
 * 因此本文件不能出现第二个占位注释（build 只替换第一处）。
 */
window.__ModuleLoader__.load({
  id: '@local/rightbar-browsers',
  factory(require) {
    const react = require('react')
    const h = react.createElement
    const { useState, useEffect, useRef, useCallback, useSyncExternalStore } = react

    const CSS = "\n/* 面板根：这一列由外壳（dsh-rightbar-shell）提供——位置、列宽、分隔线、背景、\n   标题行都归外壳，这里只负责铺满它给的那块地方。 */\n.fe-panel {\n  position: relative;\n  width: 100%; height: 100%; min-width: 0; max-width: none;\n  display: flex; flex-direction: column;\n  /* ---- 插件自有配色变量(浅色,默认) ---- */\n  --fe-bg: #f4f6f9;           /* 面板背景 */\n  --fe-bg-1: #ffffff;         /* layer-1: 搜索框/行悬停/代码区 */\n  --fe-bg-2: #e9ecf2;         /* layer-2: 行选中/md code */\n  --fe-border: #d7dbe3;       /* border-l1 */\n  --fe-border-2: #c3c9d4;     /* border-l2 */\n  --fe-fg: #1f2430;           /* 主文字 */\n  --fe-fg-2: #5c6470;         /* 次要文字 */\n  --fe-accent: #4d6bfe;       /* 品牌蓝 */\n  --fe-ok: #18a058;\n  --fe-err: #d03050;\n  --fe-warn: #b45309;\n  --fe-shadow: rgba(0,0,0,.12);\n  --fe-hl-comment: #6b7280; --fe-hl-string: #2e7d32; --fe-hl-number: #b45309;\n  --fe-hl-keyword: #7c3aed; --fe-hl-builtin: #0e7490; --fe-hl-type: #b45309;\n  --fe-hl-func: #1d4ed8; --fe-hl-prop: #be185d; --fe-hl-operator: #374151;\n  --fe-hl-attr: #b45309; --fe-hl-directive: #7c3aed;\n  background: transparent;\n  color: var(--fe-fg);\n  font-size: 13px; line-height: 1.45;\n  pointer-events: auto;\n  box-sizing: border-box;\n}\n/* ---- 深色方案(点太阳/月亮按钮切换;参考 DSH 官方配色 #1B1B1C/#2D2D2E/#679EFE) ---- */\n.fe-panel.fe-theme-dark {\n  --fe-bg: #1B1B1C;\n  --fe-bg-1: #2D2D2E;\n  --fe-bg-2: #2D2D2E;\n  --fe-border: #3a3a3b;\n  --fe-border-2: #4a4a4c;\n  --fe-fg: #e8eaee;\n  --fe-fg-2: #9aa2ad;\n  --fe-accent: #679EFE;\n  --fe-ok: #63c99a;\n  --fe-err: #f07178;\n  --fe-warn: #e5b13a;\n  --fe-shadow: rgba(0,0,0,.5);\n  --fe-hl-comment: #7f848e; --fe-hl-string: #98c379; --fe-hl-number: #d19a66;\n  --fe-hl-keyword: #c678dd; --fe-hl-builtin: #56b6c2; --fe-hl-type: #e5c07b;\n  --fe-hl-func: #61afef; --fe-hl-prop: #e06c75; --fe-hl-operator: #abb2bf;\n  --fe-hl-attr: #d19a66; --fe-hl-directive: #c678dd;\n}\n.fe-panel * { box-sizing: border-box; }\n/* 面板根容器：必须显式撑满，否则会缩成内容宽（跟列宽脱节）。 */\n.fe-overlay-root { width: 100%; height: 100%; min-width: 0; display: flex; flex-direction: column; }\n.fe-header {\n  display: flex; align-items: center; gap: 2px;\n  padding: 7px 8px;\n  border-bottom: 1px solid var(--fe-border);\n  flex: none;\n}\n.fe-title { font-weight: 600; flex: 1; padding: 0 4px; }\n.fe-iconbtn {\n  display: flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; padding: 0;\n  border: none; border-radius: 7px;\n  background: transparent;\n  /* 这些按钮现在长在外壳的标题行里（不在 .fe-panel 内），\n     --fe-* 那套变量在那里是不存在的 —— 所以以官方主题令牌为准，\n     这样和外壳自己的关闭按钮、以及预览页里的同类按钮完全一致。 */\n  color: var(--rb-fg-2, var(--fe-fg-2));\n  cursor: pointer;\n}\n.fe-iconbtn:hover { background: rgba(127,127,127,.16); color: var(--rb-fg, var(--fe-fg)); }\n.fe-iconbtn-on { color: var(--rb-accent, var(--fe-accent)); }\n/* 武装态：同一个按钮变实心警示色 —— 含义是\"再点一次才执行\"。\n   有未保存改动时，\"会丢改动\"的那几个按钮第一次点击只进入这个状态。 */\n.fe-iconbtn.fe-armed { color: #fff; background: var(--fe-err); border-radius: 7px; }\n.fe-iconbtn.fe-armed:hover { color: #fff; background: var(--fe-err); }\n/* 只读标记：长在按钮位、但按不动（Word 视图的\"划掉的铅笔\"）。\n   悬浮不给反馈，免得看起来像能点。 */\n.fe-iconbtn-static { cursor: default; color: var(--rb-fg-2, var(--fe-fg-2)); }\n.fe-iconbtn-static:hover { background: 0 0; color: var(--rb-fg-2, var(--fe-fg-2)); }\n/* 标题行里的灰色一句话：只在\"等你再点一次\"或\"磁盘已变\"时出现，平时不占位置 */\n.fe-head-hint { flex: none; margin-right: 4px; font-size: 12px; white-space: nowrap; color: var(--rb-fg-2, var(--fe-fg-2)); }\n.fe-head-hint.fe-err { color: var(--fe-err); }\n.fe-status { padding: 4px 10px; font-size: 11px; flex: none; }\n.fe-status-ok { color: var(--fe-ok); }\n.fe-status-err { color: var(--fe-err); }\n.fe-toast {\n  position: absolute; left: 50%; bottom: 14px; z-index: 30;\n  transform: translateX(-50%);\n  max-width: calc(100% - 24px);\n  padding: 5px 11px;\n  border: 1px solid var(--fe-border-2); border-radius: 7px;\n  background: var(--fe-bg-1); color: var(--fe-fg);\n  box-shadow: 0 4px 14px var(--fe-shadow);\n  font-size: 12px; line-height: 1.45;\n  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;\n  pointer-events: none;\n}\n.fe-toast.fe-err { color: var(--fe-err); }\n.fe-tree { flex: 1; overflow: auto; padding: 2px 0 8px; user-select: none; }\n.fe-row {\n  display: flex; align-items: center;\n  padding: 2px 8px; margin: 0 4px;\n  border-radius: 5px; cursor: pointer; white-space: nowrap;\n}\n/* 行内间距用外边距、**不用 gap**：gap 会在「名字 / 扩展名」这一对之间也塞进 4px，\n   而这两段本来就是拼成同一个文件名的 —— 短名字看起来就成了「a .md」（用户报的）。\n   只有真正相邻的两个图标元素之间才需要 4px。 */\n.fe-row:hover { background: var(--fe-bg-1); }\n.fe-row-selected { background: var(--fe-bg-2); }\n.fe-row-selected .fe-node-name { color: var(--fe-fg); }\n.fe-chevron {\n  width: 14px; height: 14px; flex: none; margin-right: 4px;\n  display: flex; align-items: center; justify-content: center;\n  color: var(--fe-fg-2);\n}\n.fe-chevron-none { visibility: hidden; }\n.fe-node-icon { display: flex; flex: none; margin-right: 4px; }\n.fe-node-dir { color: var(--fe-accent); }\n.fe-node-file { color: var(--fe-fg-2); }\n/* 名字拆成两段：可收缩的前半段 + 永不收缩的尾巴（尾巴就是扩展名）。\n   为什么要拆：**能放下多少字只有浏览器知道**（列宽、缩进、滚动条、字体都在变），\n   所以不去算宽度，而是把\"必须看见的那一截\"从字符串里拆出来，\n   让布局自己决定前面剩多少 —— 名字窄到极限也只是前半段收掉，扩展名那一截还在。\n   两段紧挨着渲染，宽裕时看起来就是一个完整文件名。\n   （max-width 只是布局兜底：扩展名天然很短，防的是有人写出 .超长扩展名 那种名字。）\n   注意：这段 CSS 是模板字符串，注释里**不许出现反引号**（会让模板提前闭合）。 */\n.fe-node-name { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }\n.fe-node-tail { flex: 0 0 auto; max-width: 60%; overflow: hidden; text-overflow: ellipsis; }\n.fe-node-size {\n  margin-left: auto; padding-left: 8px; flex: none;\n  color: var(--fe-fg-2); font-size: 11px;\n}\n/* 未使用（历史遗留：曾计划显示相对路径） */\n.fe-node-rel {\n  margin-left: auto; padding-left: 8px; flex: none; max-width: 45%;\n  color: var(--fe-fg-2); font-size: 11px;\n  overflow: hidden; text-overflow: ellipsis;\n}\n.fe-node-loading { margin-left: 4px; color: var(--fe-fg-2); font-size: 11px; }\n/* 目录行右端的「折叠以下全部」：只在真有东西可折的行上渲染，所以不藏 */\n.fe-collapse-btn {\n  display: flex; margin-left: auto; flex: none;\n  width: 20px; height: 20px; padding: 2px;\n  border: none; background: 0 0;\n  color: var(--rb-fg-2, var(--fe-fg-2)); cursor: pointer;\n  align-items: center; justify-content: center;\n}\n.fe-collapse-btn:hover { color: var(--rb-accent, var(--fe-accent)); }\n.fe-node-error { color: var(--fe-err); font-size: 12px; padding: 4px 8px; }\n.fe-empty { color: var(--fe-fg-2); padding: 14px 10px; font-size: 12px; }\n.fe-preview-body { flex: 1; display: flex; flex-direction: column; min-height: 0; }\n/* 预览时把文件树藏起来（注意是藏、不是卸载）：滚动位置和展开状态都留在 DOM 里，\n   返回时才有可能\"目标行已经看得见就不动它\"。 */\n.fe-panel-previewing .fe-tree { display: none; }\n.fe-preview-plain {\n  flex: 1; overflow: auto; margin: 0;\n  padding: 8px 10px;\n  background: var(--fe-bg-1);\n  color: var(--fe-fg);\n  font-family: ui-monospace, SFMono-Regular, Consolas, 'Courier New', monospace;\n  font-size: calc(var(--fe-preview-scale, 1) * 12px); line-height: 1.5;\n  white-space: pre-wrap; word-break: break-word;\n}\n/* 图片视图：默认\"适应宽度\"，点标题行那一格切成原始尺寸（超出就横竖都能滚）。\n   背景加一层很淡的棋盘格 —— 透明底的 png 在深色主题下不然看不出边界。 */\n.fe-image-wrap {\n  flex: 1; overflow: auto; padding: 10px;\n  display: flex; align-items: flex-start; justify-content: center;\n  background-color: var(--fe-bg-1);\n  background-image:\n    linear-gradient(45deg, rgba(127,127,127,.10) 25%, transparent 25%, transparent 75%, rgba(127,127,127,.10) 75%),\n    linear-gradient(45deg, rgba(127,127,127,.10) 25%, transparent 25%, transparent 75%, rgba(127,127,127,.10) 75%);\n  background-size: 16px 16px;\n  background-position: 0 0, 8px 8px;\n}\n/* 原始尺寸：图比面板宽是常态 —— 这时必须左对齐，居中 + 溢出会把左边缘裁掉。 */\n.fe-image-wrap.fe-image-zoom { justify-content: flex-start; }\n.fe-image { max-width: 100%; height: auto; display: block; border-radius: 4px; }\n.fe-image-wrap.fe-image-zoom .fe-image { max-width: none; }\n/* 视频视图：<video> 自带控件（进度条 / 音量 / 全屏），这里只负责摆放；\n   时间码复制收在标题行（见 editor head），播放器下方不再留一条工具栏。\n   字节由 /raw 现取 —— 那条路由支持 Range，能拖进度，且没有体积上限。 */\n.fe-video-wrap {\n  flex: 1; min-height: 0; display: flex; flex-direction: column;\n  background-color: var(--fe-bg-1);\n}\n.fe-video-stage { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; padding: 8px; }\n.fe-video { max-width: 100%; max-height: 100%; display: block; border-radius: 4px; background: #000; }\n.fe-video-bar {\n  flex: none; display: flex; align-items: center; gap: 8px;\n  padding: 6px 10px; border-top: 1px solid var(--fe-border);\n  color: var(--rb-fg-2, var(--fe-fg-2)); font-size: 12px;\n}\n.fe-video-btn {\n  margin-left: auto; display: inline-flex; align-items: center; gap: 4px;\n  padding: 3px 8px; border-radius: 6px; cursor: pointer;\n  background: transparent; color: inherit; font: inherit;\n  border: 1px solid var(--fe-border);\n}\n.fe-video-btn:hover { background: rgba(127,127,127,.16); }\n.fe-video-btn:active { background: rgba(127,127,127,.26); }\n/* 音频：居中一条播放条，上下留白 */\n.fe-audio-wrap { flex: 1; min-height: 0; display: flex; flex-direction: column; background-color: var(--fe-bg-1); }\n.fe-audio-stage { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; padding: 16px; }\n.fe-audio { width: 100%; max-width: 520px; }\n/* PDF：铺满，滚动交给阅读器自己 */\n.fe-pdf { width: 100%; height: 100%; border: 0; min-height: 0; }\n/* 字体样张：四档字号，看字形、字重、数字宽度 */\n.fe-font-wrap { flex: 1; overflow: auto; padding: 18px 16px; background-color: var(--fe-bg-1); }\n.fe-font-name { font-size: 12px; opacity: .6; margin-bottom: 14px; word-break: break-all; }\n.fe-font-sample {\n  font-family: \"fe-preview-font\", sans-serif;\n  color: var(--rb-fg-1, var(--fe-fg-1));\n  line-height: 1.5; margin-bottom: 14px; word-break: break-word;\n}\n.fe-font-1 { font-size: 40px; }\n.fe-font-2 { font-size: 26px; }\n.fe-font-3 { font-size: 20px; }\n.fe-font-4 { font-size: 14px; opacity: .8; }\n.fe-editor-head {\n  display: flex; align-items: center; gap: 2px;\n  /* 与外壳标题行同高（10 + 28 + 10 = 48），上下留白相等 */\n  padding: 10px 8px; flex: none;\n  border-bottom: 1px solid var(--fe-border);\n  color: var(--rb-fg-2, var(--fe-fg-2)); font-size: 13px;\n}\n.fe-editor-name { font-weight: 600; font-size: 14px; color: var(--rb-fg, var(--fe-fg)); flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.fe-btn {\n  padding: 2px 9px; flex: none;\n  border: 1px solid var(--fe-border-2); border-radius: 5px;\n  background: var(--fe-bg-1); color: var(--fe-fg);\n  font-size: 12px; cursor: pointer;\n}\n.fe-btn:hover { border-color: var(--fe-accent); color: var(--fe-accent); }\n.fe-editor-textarea {\n  flex: 1; width: 100%; resize: none;\n  padding: 8px; border: none; outline: none;\n  background: var(--fe-bg-1);\n  color: var(--fe-fg);\n  font-family: ui-monospace, SFMono-Regular, Consolas, 'Courier New', monospace;\n  /* 换行方式必须和只读态（.fe-preview-plain 的 pre-wrap）一致：\n     textarea 默认是软换行，但这里写死了 pre —— 于是同一个文件\"看的时候折行、\n     改的时候不折行\"，版式一进编辑就变，滚动比例也没法在两态之间对应。\n     pre-wrap + break-word 让它和只读态逐行对得上。 */\n  font-size: calc(var(--fe-preview-scale, 1) * 12px); line-height: 1.5;\n  white-space: pre-wrap; word-break: break-word; overflow-wrap: break-word;\n}\n.fe-editor-msg { padding: 10px 12px; font-size: 12px; color: var(--fe-fg-2); }\n.fe-editor-msg.fe-err { color: var(--fe-err); }\n.fe-md, .fe-doc {\n  flex: 1; overflow: auto; padding: 10px 14px;\n  font-size: calc(var(--fe-preview-scale, 1) * 13px); line-height: 1.6; word-break: break-word;\n}\n/* Word 视图（.fe-doc）：版式（居中、缩进、段间距、行距、字号）由 host 从文档里\n   的段落属性读出来写成**行内样式**，所以这里只给容器和表格的底子。 */\n.fe-doc p { margin: 0; }\n.fe-doc table { border-collapse: collapse; margin: 8px 0; width: 100%; font-size: 12.5px; }\n.fe-doc td { border: 1px solid var(--fe-border); padding: 4px 6px; vertical-align: top; }\n.fe-doc td p { margin: 0; }\n.fe-md h1 { font-size: calc(var(--fe-preview-scale, 1) * 20px); margin: 10px 0 6px; }\n.fe-md h2 { font-size: calc(var(--fe-preview-scale, 1) * 17px); margin: 10px 0 6px; }\n.fe-md h3 { font-size: calc(var(--fe-preview-scale, 1) * 15px); margin: 8px 0 4px; }\n.fe-md h4, .fe-md h5, .fe-md h6 { font-size: calc(var(--fe-preview-scale, 1) * 13px); margin: 8px 0 4px; }\n.fe-md p { margin: 6px 0; }\n.fe-md ul, .fe-md ol { margin: 6px 0; padding-left: 22px; }\n.fe-md li { margin: 2px 0; }\n.fe-md strong { font-weight: 700; }\n.fe-md em { font-style: italic; }\n.fe-md del { text-decoration: line-through; }\n.fe-md code {\n  background: var(--fe-bg-2); border-radius: 3px; padding: 1px 4px;\n  font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 12px;\n}\n.fe-md pre {\n  background: var(--fe-bg-2); border: 1px solid var(--fe-border);\n  border-radius: 6px; padding: 8px 10px; overflow: auto; margin: 8px 0;\n}\n.fe-md pre code { background: none; padding: 0; }\n.fe-md a { color: var(--fe-accent); }\n.fe-md blockquote {\n  border-left: 3px solid var(--fe-border-2);\n  margin: 6px 0; padding: 2px 10px;\n  color: var(--fe-fg-2);\n}\n.fe-md hr { border: none; border-top: 1px solid var(--fe-border); margin: 10px 0; }\n.fe-md table { border-collapse: collapse; margin: 8px 0; width: 100%; font-size: 12.5px; }\n.fe-md th, .fe-md td { border: 1px solid var(--fe-border); padding: 4px 8px; text-align: left; }\n.fe-md th { background: var(--fe-bg-2); font-weight: 600; }\n.fe-md table code { font-size: 11.5px; }\n.fe-md input[type=checkbox] { vertical-align: -2px; margin-right: 6px; }\n.fe-md img { max-width: 100%; border-radius: 4px; }\n.fe-hl { tab-size: 4; }\n.fe-hl .fe-tok-c { color: var(--fe-hl-comment); font-style: italic; }\n.fe-hl .fe-tok-s { color: var(--fe-hl-string); }\n.fe-hl .fe-tok-n { color: var(--fe-hl-number); }\n.fe-hl .fe-tok-k { color: var(--fe-hl-keyword); }\n.fe-hl .fe-tok-b { color: var(--fe-hl-builtin); }\n.fe-hl .fe-tok-t { color: var(--fe-hl-type); }\n.fe-hl .fe-tok-f { color: var(--fe-hl-func); }\n.fe-hl .fe-tok-p { color: var(--fe-hl-prop); }\n.fe-hl .fe-tok-o { color: var(--fe-hl-operator); }\n.fe-hl .fe-tok-a { color: var(--fe-hl-attr); }\n.fe-hl .fe-tok-d { color: var(--fe-hl-directive); }\n\n/* --- 新增（外壳侧规则下移）：列面 + 标题行 ---\n   下面这些规则原来长在 dsh-rightbar-shell 里（那套外壳负责标题行、列背景、\n   圆按钮、档位菜单）。本插件现在自己接管 rightbar 这一列，所以把它们搬进来。\n   上面原有的规则一个值都没改；新增规则全部挂在新类名上（.fe-col / .fe-head /\n   .fe-round-btn / …），因此不会覆盖任何既有声明。 */\n.fe-col {\n  /* 列面：跟中栏同一个底色（官方 --dsw-alias-bg-base）。原来用面板自己的\n     --fe-bg（浅 #f4f6f9 / 深 #1B1B1C）会跟左栏和总标题栏连成一片，\n     反而看不出\"这一列是内容区\"。 */\n  background: var(--dsw-alias-bg-base, var(--fe-bg));\n  border-left: 1px solid var(--fe-border);\n  overflow: hidden;\n}\n/* 底色变成中栏白之后，浅色主题下行悬停必须自己算一点灰，否则和白底同色 */\n.fe-col .fe-row:hover { background: color-mix(in srgb, var(--fe-fg) 8%, transparent); }\n/* 标题行：高度与中栏会话标题栏对齐 —— 官方 .header 在\"没有页签\"时是\n   10(上) + 30(标题行) + 10(下) = 50px，外加 0.5px 下边框\n   （ui-conversation/src/client/skeleton/ConversationRoot.module.css:33-38）。\n   28px 的按钮在 30px 的行里居中，所以 min-height 取 50、align-items 用 center。 */\n.fe-head {\n  position: relative; z-index: 10;\n  box-sizing: border-box; flex: none;\n  min-height: 51px; padding: 10px 28px 10px 6px;\n  display: flex; align-items: center; gap: 8px;\n  border-bottom: .5px solid var(--dsw-alias-border-l3, var(--fe-border));\n}\n/* 标题行左端：一个真的按钮盒（图标 + 档位名 + 翻转箭头），形状照 WSL 外壳的\n   .dsh-rb-modebtn（SH-C:533-540）：28px 高、padding 0 8px、圆角 6、hover 灰 .14；\n   菜单展开时按钮保持那块底，读得出来\"是我开着的\"。 */\n.fe-head-title { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 8px; color: var(--fe-fg); font-weight: 600; }\n.fe-mode-btn {\n  display: inline-flex; align-items: center; gap: 6px;\n  height: 28px; padding: 0 8px;\n  border: none; border-radius: 6px; background: 0 0;\n  color: var(--fe-fg); font: inherit; font-size: 14px; font-weight: 400;\n  cursor: pointer;\n}\n.fe-mode-btn:hover, .fe-mode-btn.is-open { background: rgba(127, 127, 127, .14); }\n.fe-mode-icon { display: flex; align-items: center; color: inherit; }\n.fe-head-title-icon { display: flex; align-items: center; color: inherit; }\n/* 标题行右端：左移 16px 抵掉右侧 28px 内边距里多出来的那截，按钮贴视觉右缘 */\n.fe-head-corner { margin-left: auto; margin-right: -16px; display: flex; align-items: center; gap: 2px; }\n.fe-head-actions { display: flex; align-items: center; gap: 2px; }\n/* 标题行按钮：28×28 圆（radius 28px），与外壳原按钮一致；\n   预览头里的 .fe-iconbtn 是 28×28 圆角 7px，两者刻意不同。 */\n.fe-round-btn {\n  display: inline-flex; align-items: center; justify-content: center;\n  width: 28px; height: 28px; padding: 6px;\n  border: none; border-radius: 28px; background: 0 0;\n  color: var(--fe-fg-2); cursor: pointer; flex: none;\n}\n.fe-round-btn:hover { background: rgba(127,127,127,.16); color: var(--fe-fg); }\n.fe-round-btn.is-on { color: var(--fe-accent); }\n/* 预览头里的文件名格：可收缩（原 .fe-editor-name 已给 flex:1 与省略号） */\n.fe-editor-name { min-width: 0; }\n\n/* --- 新增（档位下拉）：现在只有一档，形状照 WSL 外壳 SH-C:542-557 --- */\n.fe-mode-menu {\n  position: absolute; z-index: 20; top: 44px; left: 10px;\n  min-width: 148px; padding: 4px;\n  border: 1px solid var(--dsw-alias-border-l3, var(--fe-border)); border-radius: 8px;\n  background: var(--fe-bg-1); box-shadow: 0 6px 24px rgba(0, 0, 0, .18);\n  display: flex; flex-direction: column; gap: 2px;\n}\n.fe-mode-item {\n  display: block; width: 100%; text-align: left;\n  padding: 6px 10px; border: none; border-radius: 5px;\n  background: 0 0; color: inherit; font: inherit; font-size: 13px;\n  cursor: pointer; white-space: nowrap;\n}\n.fe-mode-item:hover { background: rgba(127, 127, 127, .14); }\n.fe-mode-item.is-current { color: var(--fe-accent); font-weight: 600; }\n.fe-mode-item-icon { display: flex; align-items: center; color: var(--fe-accent); }\n\n/* --- 新增（预览底色只留一个入口） ---\n   原版：纯文本预览自己铺 --fe-bg-1（暗色 #2D2D2E），markdown / docx 什么都不铺、\n   透出列底色（#151517）——同一件事两个来源，暗色下就是两条不同的灰。\n   现在统一成列面（= 中栏色），预览区不再自带底色层。 */\n.fe-col .fe-preview-plain,\n.fe-col .fe-md,\n.fe-col .fe-doc { background: transparent; }\n/* 媒体舞台（图片棋盘格 / 音频 / 字体）保留自己的一层，它们是有意做\"舞台\"的 */\n\n/* --- 新增（预览头接替标题行） ---\n   预览时整列顶部只剩这一行，所以它必须与列标题行同高（51px），\n   否则进出预览时那一行会跳 1~3px；分隔线沿用中栏的令牌。 */\n.fe-editor-head {\n  min-height: 51px;\n  box-sizing: border-box;\n  align-items: center;\n  border-bottom-color: var(--dsw-alias-border-l3, var(--fe-border));\n}\n/* 让位后这一行就是列顶：左右内边距与列标题行一致（左 6 / 右 12），\n   文件名与树上第一级对齐，右端按钮与文件树那行落在同一条竖线上。 */\n.fe-panel-previewing .fe-editor-head { padding-left: 6px; }\n.fe-editor-head { padding: 10px 12px 10px 6px; }\n/* 两行标题的字号统一 14px、字重统一常规（原来是 600，看着像加粗）；\n   左侧留 10px 呼吸，不再顶着列边。 */\n.fe-head-title { font-size: 14px; font-weight: 400; }\n.fe-editor-name { font-weight: 400; }\n.fe-head { padding-left: 10px; }\n.fe-editor-head { padding-left: 10px; }\n.fe-panel-previewing .fe-editor-head { padding-left: 10px; }\n\n/* 全屏：官方那套 fullscreen 绑在它自己的面板上，我们这列是栅格里的普通一列，\n   所以自己做成覆盖整个内容区的浮层（标题栏以下，右侧到底）。 */\n.fe-panel.fe-fullscreen {\n  position: fixed;\n  top: var(--dsh-windows-titlebar-height, 0px);\n  left: 0;\n  right: 0;\n  bottom: 0;\n  z-index: 40;\n  border-left: none;\n  box-shadow: 0 0 0 1px var(--fe-border);\n}\n/* 两行标题共用同一套按钮几何：28×28、正圆、hover 同一个灰。\n   （原版内容区用圆角 7 的方按钮，接管列顶之后同一个位置换形状，看着像两套控件） */\n.fe-editor-head .fe-iconbtn { border-radius: 28px; }\n/* 武装态跟着改成圆，否则警示色会露出方角 */\n.fe-editor-head .fe-iconbtn.fe-armed { border-radius: 28px; }\n\n/* ---------- 仓库档（第二档）：本地分组 + GitHub 仓库卡片 ----------\n   照 WSL 版 dsh-repo-browser 0.1.0 的样式搬来；配色变量沿用 .fe-panel 那一套，\n   所以这里不再重复 --fe-* 定义，深浅主题自动跟 .fe-theme-dark 走。 */\n.fe-rb-panel { position: relative; flex: 1; min-height: 0; min-width: 0; display: flex; flex-direction: column; overflow: hidden; }\n.fe-rb-panel * { box-sizing: border-box; }\n.fe-rb-status { padding: 4px 10px; font-size: 11px; flex: none; }\n.fe-rb-status-ok { color: var(--fe-ok); }\n.fe-rb-status-err { color: var(--fe-err); }\n.fe-rb-body { flex: 1; display: flex; min-height: 0; }\n.fe-rb-groups { width: 150px; flex: none; overflow: auto; border-right: 1px solid var(--fe-border); padding: 6px 4px; user-select: none; }\n.fe-rb-groups-head { display: flex; align-items: center; justify-content: space-between; padding: 2px 6px 6px; color: var(--fe-fg-2); font-size: 11px; }\n.fe-rb-group-new { border: none; background: transparent; color: var(--fe-accent); cursor: pointer; font-size: 12px; padding: 0 2px; line-height: 1; }\n.fe-rb-group { display: flex; align-items: center; gap: 4px; padding: 4px 6px; margin: 1px 0; border-radius: 5px; cursor: pointer; white-space: nowrap; }\n.fe-rb-group:hover { background: var(--fe-bg-2); }\n.fe-rb-group-selected { background: var(--fe-bg-2); color: var(--fe-fg); font-weight: 600; }\n/* 组名吃掉所有空隙，把后面的操作按钮与数字一起挤到右端 */\n.fe-rb-group-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }\n.fe-rb-group .fe-rb-count { color: var(--fe-fg-2); font-size: 11px; }\n.fe-rb-group-op { display: none; border: none; background: transparent; color: var(--fe-fg-2); cursor: pointer; padding: 0 2px; font-size: 12px; line-height: 1; }\n.fe-rb-group:hover .fe-rb-group-op { display: inline-block; }\n.fe-rb-group-op:hover { color: var(--fe-accent); }\n.fe-rb-group-op.danger:hover { color: var(--fe-err); }\n.fe-rb-rename-input { width: 100%; padding: 2px 4px; margin: 2px 0; font-size: 12px; background: var(--fe-bg-1); border: 1px solid var(--fe-accent); border-radius: 4px; color: var(--fe-fg); outline: none; }\n.fe-rb-repos { flex: 1; overflow: auto; padding: 6px; }\n.fe-rb-search { width: 100%; padding: 5px 8px; margin-bottom: 6px; border: 1px solid var(--fe-border); border-radius: 6px; background: var(--fe-bg-1); color: var(--fe-fg); font-size: 12px; outline: none; }\n.fe-rb-search:focus { border-color: var(--fe-accent); }\n.fe-rb-repo { position: relative; display: block; width: 100%; text-align: left; padding: 8px 10px; margin: 2px 0; border: 1px solid var(--fe-border); border-radius: 7px; background: var(--fe-bg-1); color: var(--fe-fg); cursor: pointer; }\n.fe-rb-repo:hover { border-color: var(--fe-accent); }\n.fe-rb-repo-top { display: flex; align-items: center; gap: 6px; }\n.fe-rb-repo-name { font-weight: 600; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.fe-rb-repo-ts { color: var(--fe-fg-2); font-size: 11px; flex: none; }\n.fe-rb-repo-badges { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }\n.fe-rb-repo-priv { color: var(--fe-ok); font-weight: 400; font-size: 11px; padding: 0 6px; border: 1px solid var(--fe-ok); border-radius: 8px; line-height: 1.5; }\n.fe-rb-repo-fork { color: var(--fe-accent); font-weight: 400; font-size: 11px; padding: 0 6px; border: 1px solid var(--fe-accent); border-radius: 8px; line-height: 1.5; }\n.fe-rb-repo-arch { color: var(--fe-err); font-weight: 400; font-size: 11px; padding: 0 6px; border: 1px solid var(--fe-err); border-radius: 8px; line-height: 1.5; }\n.fe-rb-repo-meta { display: flex; gap: 10px; margin-top: 4px; color: var(--fe-fg-2); font-size: 11px; }\n.fe-rb-repo-desc { margin-top: 4px; color: var(--fe-fg-2); font-size: 12px; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }\n.fe-rb-repo-topics { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }\n.fe-rb-topic { color: var(--fe-fg-2); font-weight: 400; font-size: 11px; padding: 0 6px; border: 1px solid var(--fe-border-2); border-radius: 8px; line-height: 1.5; }\n/* 卡片右下角的 ⋮ —— 放在 description/meta 的右侧，绝对定位 */\n.fe-rb-menu-btn { position: absolute; right: 6px; bottom: 6px; display: flex; align-items: center; justify-content: center; width: 24px; height: 22px; padding: 0; border: none; border-radius: 5px; background: transparent; color: var(--fe-fg-2); cursor: pointer; }\n.fe-rb-menu-btn:hover { background: var(--fe-bg-2); color: var(--fe-fg); }\n.fe-rb-card-menu { position: fixed; z-index: 300; min-width: 190px; max-width: 230px; max-height: 64vh; overflow-y: auto; background: var(--fe-bg-1); border: 1px solid var(--fe-border); border-radius: 8px; box-shadow: 0 8px 24px var(--fe-shadow); padding: 4px; font-size: 12px; color: var(--fe-fg); user-select: none; }\n.fe-rb-card-menu-head { padding: 4px 8px 3px; color: var(--fe-fg-2); font-size: 11px; font-weight: 600; }\n.fe-rb-card-menu-item { display: flex; align-items: center; gap: 6px; width: 100%; text-align: left; padding: 5px 8px; border: none; border-radius: 5px; background: transparent; color: var(--fe-fg); cursor: pointer; white-space: nowrap; }\n.fe-rb-card-menu-item:hover { background: var(--fe-bg-2); }\n.fe-rb-card-menu-item .chk { margin-left: auto; color: var(--fe-accent); flex: none; font-size: 12px; }\n.fe-rb-card-menu-sep { height: 1px; background: var(--fe-border); margin: 4px 6px; }\n.fe-rb-card-menu-item.danger { color: var(--fe-err); }\n.fe-rb-card-menu-item.danger:hover { background: var(--fe-err); color: #fff; }\n.fe-rb-empty { color: var(--fe-fg-2); padding: 20px 10px; text-align: center; font-size: 12px; }\n.fe-rb-loading { color: var(--fe-fg-2); padding: 20px 10px; text-align: center; font-size: 12px; }\n/* 第三档：会话浏览器（会话费用账本） */\n.fe-cb-panel { position: relative; flex: 1; min-height: 0; min-width: 0; display: flex; flex-direction: column; overflow: hidden; }\n.fe-cb-panel * { box-sizing: border-box; }\n.fe-cb-bar { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 8px 10px; border-bottom: 1px solid var(--fe-border); }\n.fe-cb-info { flex: 1 1 150px; min-width: 0; display: flex; flex-direction: column; gap: 2px; color: var(--fe-fg-2); font-size: 11px; }\n.fe-cb-info-line { display: flex; align-items: center; gap: 8px; min-width: 0; }\n.fe-cb-info-main { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.fe-cb-info-hint { flex: 0 0 auto; max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fe-fg); }\n.fe-cb-stale { color: var(--fe-warn); }\n.fe-cb-actions { display: flex; align-items: center; gap: 6px; margin-left: auto; }\n.fe-cb-btn { flex: none; padding: 3px 8px; border: 1px solid var(--fe-border); border-radius: 5px; background: var(--fe-bg-1); color: var(--fe-fg); font-size: 12px; cursor: pointer; white-space: nowrap; }\n.fe-cb-btn:hover { background: var(--fe-bg-2); }\n.fe-cb-btn:disabled { opacity: .55; cursor: default; }\n.fe-cb-msg { flex: none; padding: 4px 10px; font-size: 11px; color: var(--fe-fg-2); }\n.fe-cb-msg-err { color: var(--fe-err); }\n.fe-cb-warns { flex: none; display: flex; flex-direction: column; gap: 3px; padding: 4px 8px 2px; }\n.fe-cb-warn { padding: 4px 7px; border-left: 2px solid var(--fe-warn); background: var(--fe-bg-1); color: var(--fe-fg-2); font-size: 11px; line-height: 1.4; border-radius: 3px; }\n.fe-cb-list { flex: 1; min-height: 0; overflow-y: auto; padding: 4px 0 14px; }\n.fe-cb-node { flex: none; }\n.fe-cb-group { margin-top: 6px; border-top: 1px solid var(--fe-border); padding-top: 2px; }\n.fe-cb-group-head { flex-wrap: wrap; color: var(--fe-fg-2); }\n.fe-cb-group-head .fe-cb-name { flex: 0 0 auto; color: var(--fe-fg-2); font-size: 11.5px; font-weight: 600; }\n.fe-cb-group-meta { flex: none; margin-left: auto; color: var(--fe-fg-2); font-size: 10.5px; }\n.fe-cb-row { display: flex; align-items: center; gap: 5px; margin: 0 4px; padding: 5px 8px; border-radius: 5px; cursor: pointer; user-select: none; }\n.fe-cb-row:hover { background: var(--fe-bg-1); }\n.fe-cb-caret { flex: none; display: flex; align-items: center; color: var(--fe-fg-2); }\n.fe-cb-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; color: var(--fe-fg); }\n.fe-cb-session { display: flex; flex-direction: column; gap: 1px; margin: 0 4px; padding: 5px 8px; border-radius: 5px; cursor: pointer; user-select: none; }\n.fe-cb-session:hover { background: var(--fe-bg-1); }\n.fe-cb-session-static { cursor: default; }\n.fe-cb-session-static:hover { background: transparent; }\n.fe-cb-session-archived .fe-cb-name, .fe-cb-session-archived .fe-cb-cwd { color: var(--fe-fg-2); }\n.fe-cb-session-main { display: flex; align-items: center; gap: 5px; min-width: 0; }\n.fe-cb-session-sub { display: flex; flex-wrap: wrap; row-gap: 2px; align-items: center; min-width: 0; padding-left: 17px; color: var(--fe-fg-2); font-size: 10.5px; line-height: 1.3; }\n.fe-cb-cwd { flex: 1 1 120px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fe-accent); }\n.fe-cb-more { display: flex; align-items: center; gap: 5px; width: calc(100% - 8px); margin: 0 4px; padding: 4px 8px; border: 0; border-radius: 5px; background: transparent; color: var(--fe-fg-2); font: inherit; font-size: 11px; line-height: 1.3; text-align: left; white-space: nowrap; cursor: pointer; user-select: none; }\n.fe-cb-more:hover { background: var(--fe-bg-1); color: var(--fe-fg); }\n.fe-cb-issue-tags { flex: 0 0 auto; max-width: 100%; display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-left: 6px; }\n.fe-cb-issue-tag {\n  padding: 0 5px;\n  border: 1px solid color-mix(in srgb, var(--fe-warn) 45%, transparent);\n  border-radius: 8px;\n  background: color-mix(in srgb, var(--fe-warn) 10%, transparent);\n  color: var(--fe-warn);\n  font-size: 10px;\n  line-height: 1.6;\n  white-space: nowrap;\n}\n.fe-cb-session-metrics { flex: none; display: flex; align-items: center; gap: 10px; margin-left: auto; white-space: nowrap; }\n.fe-cb-total { flex: none; font-size: 12px; font-weight: 400; font-variant-numeric: tabular-nums; color: var(--fe-fg); }\n.fe-cb-total-dim { font-size: 10.5px; font-weight: 400; color: var(--fe-fg-2); }\n.fe-cb-today { font-size: 10px; font-weight: 400; color: var(--fe-fg-2); font-variant-numeric: tabular-nums; }\n.fe-cb-extra { margin: 0 4px; padding: 2px 8px 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--fe-fg-2); font-size: 10.5px; }\n.fe-cb-detail { padding-bottom: 2px; }\n.fe-cb-empty { padding: 22px 12px; text-align: center; color: var(--fe-fg-2); font-size: 12px; }\n\n/* 输入框下方那一行：当前会话（含子）的今日本会话费用 + 账户余额，跟官方用量胶囊同款轻读数。 */\n.fe-costdock { display: inline-flex; min-width: 0; font-size: calc(var(--dsh-content-font-size-secondary, 13px) - 1px); line-height: calc(20px + var(--dsh-content-font-delta-secondary, 0px)); }\n.fe-costdock-pill { display: inline-flex; align-items: center; gap: 6px; box-sizing: border-box; max-width: 100%; padding: 1px 8px; border: none; border-radius: var(--dsw-radius-sm); background: transparent; color: var(--dsw-alias-label-tertiary); font: inherit; font-variant-numeric: tabular-nums; line-height: inherit; white-space: nowrap; }\n.fe-costdock-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; }\n.fe-costdock-sep { margin: 0 6px; color: var(--dsw-alias-separator-primary); }\n";

    // ---------- 常量（值照 WSL 版，见规格 §2 / §3 / §4） ----------
    const MAX_TEXT_BYTES = 1000000 // 文本预览上限：1 MB（WSL 的 MAX_READ）
    const TEXT_PAGE_LINES = 2000 // 每次 read 的行数（官方默认/上限 5000）
    const MAX_TEXT_PAGES = 50 // 分页保险丝：最多只拼 50 页
    const MAX_CACHED_DIRS = 120 // localStorage 里最多留 120 个目录
    const TREE_BASE_LEFT = 6 // 树的基准左边距
    const TREE_INDENT = 8 // 每层缩进
    const SNAPSHOT_MS = 600 // 缓存 / 视图快照的写入防抖
    const HINT_MS = 5000 // 标题行灰字自动消失
    const REVEAL_TRIES = 12 // 定位时最多重试几次
    const VIEW_PREFIX = 'fe-panel-state:'
    const CACHE_PREFIX = 'fe-tree-cache:'
    const EXPANDED_PREFIX = 'fe-tree-expanded:'
    // 右栏状态按工作区共享（同工作区的不同会话共用一份），不按会话拆 localStorage。
    const stateKeyOf = (workspaceCwd, rootPath) =>
      workspaceCwd ? 'ws:' + encodeURIComponent(workspaceCwd) + '|' + rootPath : rootPath
    // 有未保存改动时，"会丢改动"的按钮第一次点击只进武装态，3 秒内再点才执行（规格 §3.9）
    const ARM_MS = 3000
    // host 半身（index.js）唯一的写通道：只改写已存在的普通文件，上限 8 MB
    const WRITE_URL = '/rightbar-browsers/write'
    const WRITE_HEADER = 'x-rightbar-browsers'
    // 第二档（仓库）用的三条宿主路由：读也要带同一个头（跨站页面打不过来）
    const REPOS_URL = '/rightbar-browsers/repos'
    const GROUPS_URL = '/rightbar-browsers/groups'
    const REPO_ACTION_URL = '/rightbar-browsers/repo'
    // 第三档（会话浏览器 / 费用账本）：读账本、刷新价表与账本。自动增量走宿主事件流。
    const LEDGER_URL = '/rightbar-browsers/ledger'
    const PRICES_ACTION_URL = '/rightbar-browsers/prices'
    const LEDGER_VERSION = 3 // v3 起会话带 usageSeq，账本由事件流增量更新
    const SUBSESSION_PREVIEW = 5 // 第一层子会话默认只列前五个，其余折叠
    const COST_ISSUE_LABELS = {
      blank: '空壳',
      untitled: '未命名',
      cwdMissing: 'CWD 失效',
      unregistered: '未登记',
      orphan: '母会话缺失',
      noLog: '无日志',
      unreadable: '日志不可读',
    }


    // 档位表：一个功能一档。加档只改这张表 + 内容分发。
    const MODES = [
      { id: 'files', label: '文件浏览器', icon: 'folderOpen' },
      { id: 'repos', label: '仓库浏览器', icon: 'repo' },
      { id: 'sessions', label: '会话浏览器', icon: 'forumOutline' },
    ]
    // 档位记忆：键只属于"档位"这一件事；别混进文件档的 fe-panel-state: / fe-tree-*
    const MODE_KEY = 'fe-mode'
    const loadMode = () => {
      try {
        const raw = localStorage.getItem(MODE_KEY)
        return MODES.some((mode) => mode.id === raw) ? raw : MODES[0].id
      } catch (error) {
        return MODES[0].id
      }
    }

    // 列的开合状态（本插件自己的信号，不进 React state）：
    // 列本体和标题栏那颗「展开右栏」按钮是两个座位，共用这一个值。
    // 不用轮询 —— 谁改了就通知谁。
    const panelOpen = {
      value: false,
      listeners: new Set(),
      getSnapshot: () => panelOpen.value,
      subscribe: (listener) => {
        panelOpen.listeners.add(listener)
        return () => { panelOpen.listeners.delete(listener) }
      },
      set: (next) => {
        if (panelOpen.value === next) return
        panelOpen.value = next
        for (const listener of [...panelOpen.listeners]) {
          try { listener() } catch (error) { log('开合通知失败', error) }
        }
      },
    }

    // 对话里点文件（官方 sidebarRight.openResource 的 dsh-resource://file/…）→ 本插件预览。
    // 用模块级信箱而不是 React state：面板可能没挂载（收起着、或正停在仓库档），
    // 请求不能丢。语义「取走即清空」；不是 file 地址就照旧交给官方。
    const fileOpenMailbox = {
      seq: 0,
      pending: null,
      listeners: new Set(),
      subscribe(listener) {
        fileOpenMailbox.listeners.add(listener)
        return () => fileOpenMailbox.listeners.delete(listener)
      },
      post(sessionId, path, line) {
        fileOpenMailbox.seq += 1
        fileOpenMailbox.pending = {
          seq: fileOpenMailbox.seq,
          sessionId: typeof sessionId === 'string' && sessionId !== '' ? sessionId : null,
          path,
          line: typeof line === 'number' ? line : null,
        }
        for (const listener of [...fileOpenMailbox.listeners]) {
          try {
            listener()
          } catch (error) {
            log('文件请求通知失败', error)
          }
        }
      },
      get() {
        return fileOpenMailbox.pending
      },
      takeFor(sessionId) {
        const request = fileOpenMailbox.pending
        if (!request) return null
        if (request.sessionId !== null && request.sessionId !== sessionId) return null
        fileOpenMailbox.pending = null
        return request
      },
    }

    // 解析 dsh-resource://file/session/<sid>/<path> 与 dsh-resource://file/absolute/<path>。
    // 与官方 @deepseek-ai/dsh-util-workspace-path 的 parseFileAddress 同形；只取本插件要的两样：
    // sessionId 与 path。路径可能是绝对值也可能是工作区相对值——workspaceFiles.read/stat
    // 两种都接受（见它的 README），所以原样往下传即可。
    const fileAddressOf = (address) => {
      if (typeof address !== 'string' || !address.startsWith('dsh-resource://file/')) return null
      const rest = address.slice('dsh-resource://file/'.length)
      const queryAt = rest.search(/[?#]/)
      const body = queryAt === -1 ? rest : rest.slice(0, queryAt)
      const parts = body.split('/')
      const scope = parts.shift()
      try {
        if (scope === 'session') {
          const sessionId = decodeURIComponent(parts.shift() || '')
          const path = parts.map((part) => decodeURIComponent(part)).join('/')
          if (sessionId === '' || path === '') return null
          return { sessionId, path }
        }
        if (scope === 'absolute') {
          const joined = parts.map((part) => decodeURIComponent(part)).join('/')
          if (joined === '') return null
          const path = /^[A-Za-z]:/.test(joined) ? joined : '/' + joined
          return { sessionId: null, path }
        }
      } catch (error) {
        return null
      }
      return null
    }

    // 官方那颗按钮用的是 ui-primitives 的 Button + 镜像的侧栏图标；
    // 那个包打进了 shell 的模块表（磁盘上没有目录），能 require 就用它，
    // 拿不到就退回自绘按钮，至少位置和语义不变。
    let primitives = null
    try {
      primitives = require('@deepseek-ai/dsh-client-ui-primitives')
    } catch (error) {
      primitives = null
    }

    const log = (...args) => {
      try {
        console.log('[rightbar-browsers]', ...args)
      } catch (error) {
        /* console 不可用 */
      }
    }

    // 右栏刷新后通知输入框那一行重新读账本。
    const ledgerRevision = {
      value: 0,
      listeners: new Set(),
      getSnapshot: () => ledgerRevision.value,
      subscribe: (listener) => {
        ledgerRevision.listeners.add(listener)
        return () => { ledgerRevision.listeners.delete(listener) }
      },
      bump: () => {
        ledgerRevision.value += 1
        for (const listener of [...ledgerRevision.listeners]) {
          try { listener() } catch (error) { log('账本通知失败', error) }
        }
      },
    }

    // 余额与输入框今日本会话费用共用这一个 60 秒节拍；不要再给费用单独开 timer。
    const minuteTick = {
      value: 0,
      listeners: new Set(),
      getSnapshot: () => minuteTick.value,
      subscribe: (listener) => {
        minuteTick.listeners.add(listener)
        return () => { minuteTick.listeners.delete(listener) }
      },
      bump: () => {
        minuteTick.value += 1
        for (const listener of [...minuteTick.listeners]) {
          try { listener() } catch (error) { log('分钟节拍通知失败', error) }
        }
      },
    }
    const MINUTE_REFRESH_MS = 60_000

    // 输入框下面的余额：全局共用一份；未登录、读取失败或不是充值钱包时为空白。
    // 这里只存显示文本，React 组件通过 useSyncExternalStore 读它。
    const accountBalance = {
      snapshot: { text: '' },
      listeners: new Set(),
      getSnapshot: () => accountBalance.snapshot,
      subscribe: (listener) => {
        accountBalance.listeners.add(listener)
        return () => { accountBalance.listeners.delete(listener) }
      },
      setText: (text) => {
        const next = typeof text === 'string' ? text : ''
        if (accountBalance.snapshot.text === next) return
        accountBalance.snapshot = { text: next }
        for (const listener of [...accountBalance.listeners]) {
          try { listener() } catch (error) { log('余额通知失败', error) }
        }
      },
    }
    // 账户余额只要分钟级新鲜度：不跟账本或官方设置页事件重复查。

    // 子会话默认继承父会话的工作区；显式 cwd 可以不同，所以只在相同时省略显示。
    // 这个插件跑在 Windows 上，路径比较按 Windows 的大小写不敏感口径。
    const workspaceKey = (value) => (typeof value === 'string' ? value.replace(/[\\/]+$/, '').toLowerCase() : '')
    const sameWorkspace = (a, b) => {
      const left = workspaceKey(a)
      return left !== '' && left === workspaceKey(b)
    }
    const formatYuan = (value) => '¥' + (Number.isFinite(value) ? value : 0).toFixed(4)
    // 输入框下那行要短：费用与账户余额都只留两位小数。
    const formatYuan2 = (value) => '¥' + (Number.isFinite(value) ? value : 0).toFixed(2)
    const CURRENCY_SYMBOL = { CNY: '¥', USD: '$' }
    const formatAccountBalance = (wallets) => {
      if (!Array.isArray(wallets)) return ''
      const parts = []
      for (const wallet of wallets) {
        if (!wallet || typeof wallet !== 'object') continue
        const raw = typeof wallet.balance === 'string' || typeof wallet.balance === 'number'
          ? String(wallet.balance).trim()
          : ''
        if (raw === '') continue
        const amount = Number(raw)
        if (!Number.isFinite(amount)) continue
        const currency = typeof wallet.currency === 'string' ? wallet.currency : ''
        const symbol = CURRENCY_SYMBOL[currency] || (currency ? currency + ' ' : '')
        if (symbol === '') continue
        parts.push(symbol + amount.toFixed(2))
      }
      return parts.join(' / ')
    }
    const beijingTodayKey = () => {
      const date = new Date(Date.now() + 8 * 3600 * 1000)
      const p = (n) => String(n).padStart(2, '0')
      return date.getUTCFullYear() + '-' + p(date.getUTCMonth() + 1) + '-' + p(date.getUTCDate())
    }

    // 会话树与子树汇总只留这里一份；右栏和输入框费用读同一套口径。
    const createSessionFamilies = (sessions) => {
      const source = sessions || {}
      const ids = Object.keys(source)
      const children = {}
      const roots = []
      for (const id of ids) {
        const parent = source[id] && source[id].parentId
        if (typeof parent === 'string' && parent !== id && source[parent]) {
          if (!children[parent]) children[parent] = []
          children[parent].push(id)
        } else {
          roots.push(id)
        }
      }
      const flatZero = () => ({ input: 0, cacheRead: 0, cacheWrite: 0, output: 0, calls: 0, cost: 0 })
      const flatAdd = (target, value) => {
        target.input += Number.isFinite(value && value.input) ? value.input : 0
        target.cacheRead += Number.isFinite(value && value.cacheRead) ? value.cacheRead : 0
        target.cacheWrite += Number.isFinite(value && value.cacheWrite) ? value.cacheWrite : 0
        target.output += Number.isFinite(value && value.output) ? value.output : 0
        target.calls += Number.isFinite(value && value.calls) ? value.calls : 0
        target.cost += Number.isFinite(value && value.cost) ? value.cost : 0
        return target
      }
      const totalCache = {}
      const daysCache = {}
      const subtreeTotal = (id, seen) => {
        if (totalCache[id]) return totalCache[id]
        const guard = seen || new Set()
        if (guard.has(id)) return flatZero()
        guard.add(id)
        const total = flatZero()
        flatAdd(total, source[id] && source[id].total)
        for (const child of children[id] || []) flatAdd(total, subtreeTotal(child, guard))
        guard.delete(id)
        totalCache[id] = total
        return total
      }
      const subtreeDays = (id, seen) => {
        if (daysCache[id]) return daysCache[id]
        const guard = seen || new Set()
        if (guard.has(id)) return {}
        guard.add(id)
        const out = {}
        for (const [day, value] of Object.entries((source[id] && source[id].days) || {})) {
          const target = out[day] || (out[day] = flatZero())
          flatAdd(target, value)
        }
        for (const child of children[id] || []) {
          for (const [day, value] of Object.entries(subtreeDays(child, guard))) {
            const target = out[day] || (out[day] = flatZero())
            flatAdd(target, value)
          }
        }
        guard.delete(id)
        daysCache[id] = out
        return out
      }
      return { children, roots, subtreeTotal, subtreeDays }
    }

    // ---------- 宿主路由调用（第二档：仓库） ----------
    // 所有请求都带 x-rightbar-browsers 头：宿主那三条路由只认这个头。
    const apiCall = async (url, init) => {
      const headers = Object.assign({ 'x-rightbar-browsers': '1' }, (init && init.headers) || {})
      const res = await fetch(url, Object.assign({}, init, { headers }))
      let data = null
      try {
        data = await res.json()
      } catch (error) {
        data = null
      }
      if (!res.ok) {
        const text = data && (data.message || data.error)
        throw new Error(text ? String(text) : 'HTTP ' + res.status)
      }
      if (data === null || data.ok === false) {
        throw new Error(String((data && (data.message || data.error)) || '响应格式不对'))
      }
      return data
    }

    const timeAgo = (iso) => {
      if (!iso) return ''
      const date = new Date(iso)
      if (isNaN(date.getTime())) return ''
      const days = Math.floor((Date.now() - date.getTime()) / 86400000)
      if (days <= 0) return '今天'
      if (days === 1) return '昨天'
      if (days < 30) return days + ' 天前'
      const months = Math.floor(days / 30)
      if (months < 12) return months + ' 个月前'
      return Math.floor(months / 12) + ' 年前'
    }

    // ---------- Remote 解包 ----------
    // 0.2.2 的 Remote 不 reject：回 { ok: true, value } | { ok: false, error }。
    // 解成 value 或 { __error, __code }，调用方只管这两种形状。
    const unwrap = (result) => {
      if (result && typeof result === 'object' && 'ok' in result) {
        if (result.ok) return result.value === undefined ? null : result.value
        const error = result.error || {}
        return {
          __error: String((error && (error.message || error.code)) || error || '调用失败'),
          __code: String((error && error.code) || ''),
        }
      }
      return result === undefined ? null : result
    }

    const workspaceFilesOf = (remote) => (remote && remote.workspaceFiles) || null

    // 树键与 API 返回值保持同一套：工作区相对路径，根目录是空串。
    // 但线上（gateway）不接受空串：list/read/stat 都先过 inspect()，
    // 而 inspect 第一行就是 path.length === 0 -> 'path is required'。
    // 所以根目录一律用 '.' 发出去，回来的还是 ''。
    const wirePath = (path) => (typeof path === 'string' && path !== '' ? path : '.')

    const callList = async (remote, sessionId, path) => {
      const ns = workspaceFilesOf(remote)
      if (!ns || typeof ns.list !== 'function') return { __error: 'workspaceFiles 服务不可用', __code: 'unavailable' }
      try {
        const args = path === undefined ? [sessionId] : [sessionId, wirePath(path)]
        return unwrap(await ns.list(...args))
      } catch (error) {
        return { __error: String((error && error.message) || error), __code: 'threw' }
      }
    }

    const callRead = async (remote, sessionId, path, offset) => {
      const ns = workspaceFilesOf(remote)
      if (!ns || typeof ns.read !== 'function') return { __error: 'workspaceFiles 服务不可用', __code: 'unavailable' }
      try {
        const range = offset ? { offset, limit: TEXT_PAGE_LINES } : { limit: TEXT_PAGE_LINES }
        return unwrap(await ns.read(sessionId, wirePath(path), range))
      } catch (error) {
        return { __error: String((error && error.message) || error), __code: 'threw' }
      }
    }

    const callReadBytes = async (remote, sessionId, path) => {
      const ns = workspaceFilesOf(remote)
      if (!ns || typeof ns.readBytes !== 'function') return { __error: 'workspaceFiles 服务不可用', __code: 'unavailable' }
      try {
        return unwrap(await ns.readBytes(sessionId, wirePath(path), {}))
      } catch (error) {
        return { __error: String((error && error.message) || error), __code: 'threw' }
      }
    }

    // stat 只读：拿 absolutePath（host 写通道要绝对路径）与内容版本号（判冲突）
    const callStat = async (remote, sessionId, path) => {
      const ns = workspaceFilesOf(remote)
      if (!ns || typeof ns.stat !== 'function') return { __error: 'workspaceFiles 服务不可用', __code: 'unavailable' }
      try {
        return unwrap(await ns.stat(sessionId, wirePath(path)))
      } catch (error) {
        return { __error: String((error && error.message) || error), __code: 'threw' }
      }
    }

    // 列表失败时把错误码也带上，否则面板上只有一句模糊的话
    const describeFailure = (result) => {
      const text = String((result && result.__error) || 'list failed')
      const code = String((result && result.__code) || '')
      return code ? text + ' [' + code + ']' : text
    }

    // 失败 → 面板上的一句话（二进制拒绝是最常见的一种）
    const readFailure = (result) => {
      const code = (result && result.__code) || ''
      const text = String((result && result.__error) || '')
      if (code === 'workspace-file/too-large' || /too-large/i.test(code)) return { tooLarge: true }
      if (code === 'workspace-file/not-text' || /not-text|binary file|FS_NOT_TEXT/i.test(code + ' ' + text)) {
        return { message: '二进制文件,不支持预览' }
      }
      return { message: text || '读取失败' }
    }

    // 脏 = 编辑态下正文与"读进来 / 上次保存的那一份"（基线）不同
    const isDirty = (ed) => !!(ed && ed.editing && typeof ed.text === 'string' && ed.text !== ed.baseline)

    // officeKit.render 的失败 → 面板上的一句话。
    // 注意：转换器没装/没起来不是"读取失败"，要如实说"转换不可用"。
    const officeFailure = (result) => {
      const error = (result && result.error) || {}
      const code = String(error.code || '')
      const reason = error.details && error.details.reason ? String(error.details.reason) : ''
      if (code === 'gateway/invocation-unavailable' || code === 'gateway/service-unavailable') {
        return 'Office 转换不可用（Host 没有可用的转换组件）'
      }
      if (code === 'document-render/failed') {
        switch (reason) {
          case 'input-too-large':
          case 'output-too-large':
            return '文件过大，转不出预览'
          case 'invalid-document':
          case 'unsupported-format':
            return '这不是可转换的 Office 文档'
          case 'timeout':
            return 'Office 转换超时，请稍后重试'
          case 'busy':
            return '转换器忙，请稍后重试'
          case 'source-changed':
            return '文件在转换期间变了，请重新读取'
          case 'unavailable':
            return 'Office 转换不可用（Host 未安装 LibreOffice 一类组件）'
          default:
            return 'Office 转换失败' + (error.message ? '：' + error.message : '')
        }
      }
      return 'Office 转换不可用' + (error.message ? '：' + error.message : '')
    }

    // ---------- 小工具 ----------
    const escapeHtml = (s) =>
      String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

    const fmtSize = (n) => {
      if (n === null || n === undefined || !isFinite(n)) return ''
      if (n < 1024) return n + ' B'
      if (n < 1048576) return (n / 1024).toFixed(1) + ' KB'
      if (n < 1073741824) return (n / 1048576).toFixed(1) + ' MB'
      return (n / 1073741824).toFixed(1) + ' GB'
    }

    const fmtTimecode = (sec) => {
      const t = Number.isFinite(sec) && sec > 0 ? sec : 0
      const hours = Math.floor(t / 3600)
      const minutes = Math.floor((t % 3600) / 60)
      const seconds = t % 60
      const pad = (n, w) => String(Math.floor(n)).padStart(w, '0')
      const ss = (seconds < 10 ? '0' : '') + seconds.toFixed(1)
      return hours > 0 ? pad(hours, 1) + ':' + pad(minutes, 2) + ':' + ss : pad(minutes, 2) + ':' + ss
    }

    const fallbackCopy = (text, done, fail) => {
      let ta = null
      try {
        ta = document.createElement('textarea')
        ta.value = text
        ta.setAttribute('readonly', '')
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        const copied = document.execCommand('copy')
        if (copied) done()
        else if (typeof fail === 'function') fail()
      } catch (error) {
        if (typeof fail === 'function') fail()
      } finally {
        if (ta && ta.parentNode) ta.parentNode.removeChild(ta)
      }
    }

    // 统一入口：能走异步剪贴板就走，失败退到 execCommand 兜底
    const copyToClipboard = (text, done, fail) => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done, fail))
          return
        }
      } catch (error) {
        /* 落到 fallback */
      }
      fallbackCopy(text, done, fail)
    }

    const extOf = (name) => {
      const n = String(name || '').toLowerCase()
      const i = n.lastIndexOf('.')
      return i >= 0 ? n.slice(i + 1) : n
    }

    // ---------- 路径工具（两种分隔符都认，相对路径也保证能用） ----------
    const trimTrailingSep = (p) => String(p).replace(/[/\\]+$/, '')
    const slashOf = (p) => String(p).replace(/\\/g, '/')

    const pathPartsOf = (path) => {
      const trimmed = String(path).replace(/[/\\]+$/, '')
      if (trimmed === '') return { directory: '', name: String(path) }
      const cut = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\')) + 1
      return { directory: trimmed.slice(0, cut), name: trimmed.slice(cut) }
    }

    const parentPathOf = (p) => trimTrailingSep(pathPartsOf(p).directory)

    const joinPath = (dir, name) => {
      const base = trimTrailingSep(String(dir === undefined || dir === null ? '' : dir))
      return base === '' ? String(name) : base + '/' + name
    }

    // 「某路径之下」的前缀：根（空串）要特殊处理，否则 '' + '/' 永远匹配不上相对路径
    const prefixUnder = (path) => {
      const s = trimTrailingSep(slashOf(path))
      return s === '' ? '' : s + '/'
    }

    const isUnder = (self, prefix, candidate) => {
      const s = slashOf(candidate)
      if (s === self) return false
      return prefix === '' ? s !== '' : s.indexOf(prefix) === 0
    }

    // 从 root 到 dir 这条目录链（含两端），定位时逐级展开用
    const dirChainFrom = (root, dir) => {
      if (typeof dir !== 'string' || dir === '') return []
      const r = trimTrailingSep(slashOf(root || ''))
      const d = trimTrailingSep(slashOf(dir))
      if (r !== '' && d !== r && d.indexOf(r + '/') !== 0) return []
      const chain = []
      for (let cur = d; ; ) {
        chain.unshift(cur)
        const parent = trimTrailingSep(pathPartsOf(cur).directory)
        if (parent === '' || parent === r || parent === cur) break
        cur = parent
      }
      return chain
    }

    const hasExpandedBelow = (expanded, path) => {
      const self = trimTrailingSep(slashOf(path))
      const prefix = prefixUnder(path)
      for (const p of expanded) if (isUnder(self, prefix, p)) return true
      return false
    }

    // 名字拆成"可收缩的前半段 + 必须看见的尾巴"：尾巴 = 扩展名，从最后一个点算
    const splitNameTail = (name) => {
      const s = String(name || '')
      const dot = s.lastIndexOf('.')
      if (dot <= 0) return { head: s, tail: '' }
      return { head: s.slice(0, dot), tail: s.slice(dot) }
    }

    const ratioOf = (el) => {
      if (!el) return 0
      const max = el.scrollHeight - el.clientHeight
      return max > 0 ? Math.min(1, Math.max(0, el.scrollTop / max)) : 0
    }

    // Chromium 自带 PDF 阅读器会给 embeds 加一层"下载/打印/更多"工具栏；
    // PDFium 认 URL 片段参数，toolbar=0 关掉那条、navpanes=0 关侧栏、view=FitH 按宽度铺满。
    const pdfSrc = (url) => (typeof url === 'string' && url !== '' ? url + '#toolbar=0&navpanes=0&view=FitH' : url)
    // ---------- 类型判据 ----------
    const IMAGE_EXT = { png: 1, jpg: 1, jpeg: 1, gif: 1, webp: 1, bmp: 1, ico: 1, avif: 1, svg: 1 }
    const VIDEO_EXT = { mp4: 1, m4v: 1, webm: 1, ogv: 1, mov: 1, mkv: 1 }
    const AUDIO_EXT = { mp3: 1, wav: 1, m4a: 1, aac: 1, flac: 1, ogg: 1, oga: 1, opus: 1, weba: 1 }
    const FONT_EXT = { ttf: 1, otf: 1, woff: 1, woff2: 1 }
    // office-kit（随 DSH 内置，含 win32-x64 引擎）能转 PDF 的家族。
    // 依据 libreoffice-kit README：二进制 .doc/.xls/.ppt 必须是 OLE 复合文档；
    // 改名成 .docx 的 RTF/HTML 和 .wps 不支持，会返 unsupported-format。
    const OFFICE_EXT = { docx: 1, doc: 1, xlsx: 1, xls: 1, pptx: 1, ppt: 1, odt: 1, ods: 1, odp: 1 }

    const kindOf = (name) => {
      const ext = extOf(name)
      if (VIDEO_EXT[ext]) return 'video'
      if (AUDIO_EXT[ext]) return 'audio'
      if (ext === 'pdf') return 'pdf'
      if (FONT_EXT[ext]) return 'font'
      if (OFFICE_EXT[ext]) return 'office'
      if (IMAGE_EXT[ext]) return 'image'
      return 'text'
    }

    const MIME = {
      png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
      bmp: 'image/bmp', ico: 'image/x-icon', avif: 'image/avif', svg: 'image/svg+xml',
      mp4: 'video/mp4', m4v: 'video/mp4', webm: 'video/webm', ogv: 'video/ogg', mov: 'video/quicktime',
      mkv: 'video/x-matroska',
      mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac',
      ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', weba: 'audio/webm',
      ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2', pdf: 'application/pdf',
    }
    const mimeOf = (name) => MIME[extOf(name)] || 'application/octet-stream'

    const isMarkdown = (name) => /\.(md|markdown|mdown|mkd)$/i.test(name)
    // HTML 在面板里仍然按源码显示（要能改），另外给一个"在浏览器中打开"的出口
    const isHtmlName = (name) => {
      const ext = extOf(name)
      return ext === 'html' || ext === 'htm'
    }

    // ---------- 排序：目录在前 + 名称升序（'en' 定死，numeric） ----------
    const byNameInGroup = (a, b) => {
      const an = String((a && a.name) || '')
      const bn = String((b && b.name) || '')
      const ad = a && a.type === 'directory' ? 1 : 0
      const bd = b && b.type === 'directory' ? 1 : 0
      if (ad !== bd) return bd - ad
      return an.localeCompare(bn, 'en', { numeric: true })
    }
    const sortEntries = (list) => (Array.isArray(list) ? list.slice().sort(byNameInGroup) : [])

    // 0.2.2 的目录条目只有 { name, type, size? }，**没有 path**（WSL 版是 host 拼好的）。
    // 树的键要在这里自己拼，否则 entry.path 是 undefined —— 展开目录时
    // list(sessionId, undefined) 会被网关拒掉：expected 2 business arguments, got 1。
    const withPaths = (base, entries) => (Array.isArray(entries) ? entries : []).map((entry) => {
      if (!entry || typeof entry.name !== 'string') return entry
      const own = typeof entry.path === 'string' && entry.path !== '' ? entry.path : joinPath(base, entry.name)
      const out = { name: entry.name, type: entry.type, path: own }
      if (typeof entry.size === 'number') out.size = entry.size
      return out
    })

    // ---------- 图标（Material Design Icons 24×24，与 WSL 版同源） ----------
    const ICONS = {
      chevronDown: 'M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z',
      chevronRight: 'M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z',
      close: 'M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z',
      chevronLeft: 'M15.41,16.58L10.83,12L15.41,7.41L14,6L8,12L14,18L15.41,16.58Z',
      fullscreen: 'M5,5H10V7H7V10H5V5M14,5H19V10H17V7H14V5M17,14H19V19H14V17H17V14M10,17V19H5V14H7V17H10Z',
      fullscreenExit: 'M14,14H19V16H16V19H14V14M5,14H10V19H8V16H5V14M8,5H10V10H5V8H8V5M19,8V10H14V5H16V8H19Z',
      chevronDoubleUp: 'M7.41,18.41L6,17L12,11L18,17L16.59,18.41L12,13.83L7.41,18.41M7.41,12.41L6,11L12,5L18,11L16.59,12.41L12,7.83L7.41,12.41Z',
      refresh: 'M17.65,6.35C16.2,4.9 14.21,4 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20C15.73,20 18.84,17.45 19.73,14H17.65C16.83,16.33 14.61,18 12,18A6,6 0 0,1 6,12A6,6 0 0,1 12,6C13.66,6 15.14,6.69 16.22,7.78L13,11H20V4L17.65,6.35Z',
      folder: 'M10,4H4C2.89,4 2,4.89 2,6V18A2,2 0 0,0 4,20H20A2,2 0 0,0 22,18V8C22,6.89 21.1,6 20,6H12L10,4Z',
      folderOpen: 'M19,20H4C2.89,20 2,19.1 2,18V6C2,4.89 2.89,4 4,4H10L12,6H19A2,2 0 0,1 21,8H21L4,8V18L6.14,10H23.21L20.93,18.5C20.7,19.37 19.92,20 19,20Z',
      file: 'M13,9V3.5L18.5,9M6,2C4.89,2 4,2.89 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2H6Z',
      eye: 'M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9M12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17M12,4.5C7,4.5 2.73,7.61 1,12C2.73,16.39 7,19.5 12,19.5C17,19.5 21.27,16.39 23,12C21.27,7.61 17,4.5 12,4.5Z',
      arrowExpand: 'M10,21V19H6.41L10.91,14.5L9.5,13.09L5,17.59V14H3V21H10M14.5,10.91L19,6.41V10H21V3H14V5H17.59L13.09,9.5L14.5,10.91Z',
      arrowCollapse: 'M19.5,3.09L15,7.59V4H13V11H20V9H16.41L20.91,4.5L19.5,3.09M4,13V15H7.59L3.09,19.5L4.5,20.91L9,16.41V20H11V13H4Z',
      clockOutline: 'M12,20A8,8 0 0,1 4,12A8,8 0 0,1 12,4A8,8 0 0,1 20,12A8,8 0 0,1 12,20M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12.5,7V12.25L17,14.92L16.25,16.15L11,13V7H12.5Z',
      // 编辑 / 保存同一格：铅笔 ⟷ 对勾
      pencilOutline: 'M14.06,9L15,9.94L5.92,19H5V18.08L14.06,9M17.66,3C17.41,3 17.15,3.1 16.96,3.29L15.13,5.12L18.88,8.87L20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18.17,3.09 17.92,3 17.66,3M14.06,6.19L3,17.25V21H6.75L17.81,9.94L14.06,6.19Z',
      checkOutline: 'M19.78,2.2L24,6.42L8.44,22L0,13.55L4.22,9.33L8.44,13.55L19.78,2.2M19.78,5L8.44,16.36L4.22,12.19L2.81,13.55L8.44,19.17L21.19,6.42L19.78,5Z',
      // Office 转换出来的只读预览：划掉的铅笔（同一位置回答"我能对它做什么"）
      pencilOffOutline: 'M10,10.2L14,6.2L17.8,10L13.8,14L12.4,12.6L15,9.9L14.1,9L11.5,11.6L10,10.2M20.7,5.6L18.4,3.3C18.2,3.1 17.9,3 17.7,3C17.5,3 17.2,3.1 17,3.3L15.2,5.1L19,8.9L20.7,7C21.1,6.7 21.1,6 20.7,5.6M19,21.7L17.7,23L11.2,16.5L6.8,21H3V17.2L7.5,12.7L1,6.3L2.3,5L19,21.7M9.8,15.1L8.9,14.2L5,18.1V19H5.9L9.8,15.1Z',
      // HTML：在系统浏览器的新窗口里打开
      openInNew: 'M14,3V5H17.59L7.76,14.83L9.17,16.24L19,6.41V10H21V3M19,19H5V5H12V3H5C3.89,3 3,3.9 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V12H19V19Z',
      // 仓库档（GitHub 标 + MD 的 ⋮ / ★ / 文件夹 / 重命名 / 删除）
      repo: 'M12,2A10,10 0 0,0 2,12C2,16.42 4.87,20.17 8.84,21.5C9.34,21.58 9.5,21.27 9.5,21C9.5,20.77 9.5,20.14 9.5,19.31C6.73,19.91 6.14,17.97 6.14,17.97C5.68,16.81 5.03,16.5 5.03,16.5C4.12,15.88 5.1,15.9 5.1,15.9C6.1,15.97 6.63,16.93 6.63,16.93C7.5,18.45 8.97,18 9.54,17.76C9.63,17.11 9.89,16.67 10.17,16.42C7.95,16.17 5.62,15.31 5.62,11.5C5.62,10.39 6,9.5 6.65,8.79C6.55,8.54 6.2,7.5 6.75,6.15C6.75,6.15 7.59,5.88 9.5,7.17C10.29,6.95 11.15,6.84 12,6.84C12.85,6.84 13.71,6.95 14.5,7.17C16.41,5.88 17.25,6.15 17.25,6.15C17.8,7.5 17.45,8.54 17.35,8.79C18,9.5 18.38,10.39 18.38,11.5C18.38,15.32 16.04,16.17 13.82,16.42C14.17,16.74 14.5,17.33 14.5,18.26C14.5,19.6 14.5,20.68 14.5,21C14.5,21.27 14.66,21.59 15.17,21.5C19.14,20.16 22,16.42 22,12A10,10 0 0,0 12,2Z',
      // 会话档（会话浏览器 / 费用账本）：WSL dsh-session-browser 的 mdiForumOutline
      forumOutline: 'M15,4V11H5.17L4,12.17V4H15M16,2H3A1,1 0 0,0 2,3V17L6,13H16A1,1 0 0,0 17,12V3A1,1 0 0,0 16,2M21,6H19V15H6V17A1,1 0 0,0 7,18H18L22,22V7A1,1 0 0,0 21,6Z',
      dots: 'M12,16A2,2 0 0,0 14,14A2,2 0 0,0 12,12A2,2 0 0,0 10,14A2,2 0 0,0 12,16M6,16A2,2 0 0,0 8,14A2,2 0 0,0 6,12A2,2 0 0,0 4,14A2,2 0 0,0 6,16M18,16A2,2 0 0,0 20,14A2,2 0 0,0 18,12A2,2 0 0,0 16,14A2,2 0 0,0 18,16Z',
      star: 'M12,17.27L18.18,21L16.54,13.97L22,9.24L14.81,8.62L12,2L9.19,8.62L2,9.24L7.45,13.97L5.82,21L12,17.27Z',
      folderMultiple: 'M22 4h-8l-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2M2 6H0v14a2 2 0 0 0 2 2h18v-2H2z',
      folderOutline: 'M20 18H4V8h16m0-2h-8l-2-2H4c-1.11 0-2 .89-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2',
      rename: 'm15 16l-4 4h10v-4zm-2.94-8.81L3 16.25V20h3.75l9.06-9.06zm6.65.85c.39-.39.39-1.04 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83l3.75 3.75z',
      delete: 'M19 4h-3.5l-1-1h-5l-1 1H5v2h14M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6z',
      close: 'M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z',
    }

    const Icon = (props) =>
      h(
        'svg',
        {
          width: props.size || 14,
          height: props.size || 14,
          viewBox: '0 0 24 24',
          fill: 'currentColor',
          style: { display: 'block' },
        },
        h('path', { d: ICONS[props.name] || '' }),
      )

    // ---------- 高亮（自研；lang 表照 WSL，内建表做了裁剪） ----------
    const HL_EXT = {
      js: 'js', mjs: 'js', cjs: 'js', jsx: 'js',
      ts: 'ts', mts: 'ts', cts: 'ts', tsx: 'ts',
      json: 'json', jsonc: 'json', map: 'json',
      yaml: 'yaml', yml: 'yaml',
      py: 'py', pyw: 'py',
      c: 'c', h: 'c',
      cpp: 'cpp', cc: 'cpp', cxx: 'cpp', hpp: 'cpp', hh: 'cpp', hxx: 'cpp',
      java: 'java',
      go: 'go',
      rs: 'rs',
      sh: 'sh', bash: 'sh', zsh: 'sh',
      sql: 'sql',
      toml: 'toml',
      ini: 'ini', cfg: 'ini', conf: 'ini',
    }
    const HL_ALIAS = {
      javascript: 'js', jsx: 'js', typescript: 'ts', tsx: 'ts',
      py: 'py', python: 'py', 'c++': 'cpp', sh: 'sh', bash: 'sh',
      yml: 'yaml', jsonc: 'json', rust: 'rs', golang: 'go',
    }
    const HL_KEYWORDS = {
      js: 'await async break case catch class const continue debugger default delete do else export extends finally for from function if import in instanceof let new of return static super switch this throw try typeof var void while with yield true false null undefined',
      ts: 'abstract as asserts async await break case catch class const continue declare default delete do else enum export extends finally for from function if implements import in infer instanceof interface is keyof let namespace new readonly return satisfies static super switch this throw try type typeof var void while yield true false null undefined',
      json: 'true false null',
      yaml: 'true false null yes no on off',
      py: 'and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case True False None',
      sh: 'if then else elif fi for while until do done case esac function in select time coproc echo printf read cd ls pwd cat grep sed awk find cp mv rm mkdir touch chmod chown export source unset test exit return set shift',
      c: 'auto break case char const continue default do double else enum extern float for goto if inline int long register restrict return short signed sizeof static struct switch typedef union unsigned void volatile while',
      cpp: 'alignas alignof asm auto bool break case catch char class const constexpr continue decltype default delete do double else enum explicit export extern false float for friend goto if inline int long mutable namespace new noexcept nullptr operator private protected public register return short signed sizeof static struct switch template this throw true try typedef typename union unsigned using virtual void volatile while',
      java: 'abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null var record sealed permits yield',
      go: 'break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var true false iota nil',
      rs: 'as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while',
      sql: 'select from where insert into values update set delete create table alter add drop index view join inner left right outer on as and or not null primary key foreign references unique default check constraint group by order having limit offset union all distinct case when then else end exists between like in is with recursive cast begin commit rollback',
      toml: 'true false',
      ini: 'true false',
    }
    // 注释风格：hash = #，否则 // 与 /* */
    const HL_HASH = { py: 1, yaml: 1, sh: 1, toml: 1, ini: 1 }
    const HL_MAX = 300000

    const HL_RE_SLASH = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\[\s\S])*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)/g
    const HL_RE_HASH = /(#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)/g

    const hlKeywordSets = {}
    const hlSetOf = (lang) => {
      if (!hlKeywordSets[lang]) {
        const set = new Set()
        String(HL_KEYWORDS[lang] || '').split(/\s+/).forEach((w) => {
          if (w) set.add(w)
        })
        hlKeywordSets[lang] = set
      }
      return hlKeywordSets[lang]
    }

    const hlLangFor = (name) => HL_EXT[extOf(name)] || ''
    const hlLangForFence = (label) => {
      const s = String(label || '').toLowerCase().trim()
      return HL_ALIAS[s] || HL_EXT[s] || (HL_KEYWORDS[s] ? s : '')
    }

    const tok = (cls, html) => '<span class="fe-tok-' + cls + '">' + html + '</span>'

    // 单趟扫描：注释 / 字符串 / 数字 / 标识符；其余片段一律转义后原样输出
    const highlight = (text, lang) => {
      const src = String(text === null || text === undefined ? '' : text)
      const keywords = hlKeywordSets[lang] ? hlKeywordSets[lang] : hlSetOf(lang)
      if (!HL_KEYWORDS[lang] || src.length > HL_MAX) return escapeHtml(src)
      const re = HL_HASH[lang] ? HL_RE_HASH : HL_RE_SLASH
      re.lastIndex = 0
      let out = ''
      let last = 0
      let m
      while ((m = re.exec(src)) !== null) {
        if (m.index > last) out += escapeHtml(src.slice(last, m.index))
        if (m[1]) out += tok('c', escapeHtml(m[1]))
        else if (m[2]) out += tok('s', escapeHtml(m[2]))
        else if (m[3]) out += tok('n', escapeHtml(m[3]))
        else if (m[4]) {
          const word = m[4]
          if (keywords.has(word)) out += tok('k', escapeHtml(word))
          else if (src.charAt(m.index + word.length) === '(') out += tok('f', escapeHtml(word))
          else out += escapeHtml(word)
        }
        last = m.index + m[0].length
        if (re.lastIndex === m.index) re.lastIndex += 1
      }
      out += escapeHtml(src.slice(last))
      return out
    }

    // ---------- Markdown（自研，照 WSL 版的行为） ----------
    const mdInline = (s) => {
      let t = escapeHtml(s)
      t = t.replace(/`([^`\n]+)`/g, (m, c) => '<code>' + c + '</code>')
      t = t.replace(/\*\*([^*]+)\*\*/g, (m, c) => '<strong>' + c + '</strong>')
      t = t.replace(/~~([^~]+)~~/g, (m, c) => '<del>' + c + '</del>')
      t = t.replace(/\*([^*\s][^*]*)\*/g, (m, c) => '<em>' + c + '</em>')
      t = t.replace(/!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g, (m, alt, src) => '<img src="' + src + '" alt="' + alt + '" />')
      t = t.replace(/(?<!!)\[([^\]]+)\]\(([^)\s]+)\)/g, (m, txt, href) => '<a href="' + href + '" target="_blank" rel="noreferrer">' + txt + '</a>')
      return t
    }

    const itemContent = (content) => {
      const task = /^\[([ xX])\]\s+(.*)$/.exec(content)
      if (task) return '<input type="checkbox" disabled' + (task[1] !== ' ' ? ' checked' : '') + ' /> ' + mdInline(task[2])
      return mdInline(content)
    }

    const splitRow = (line) => {
      let s = String(line).trim()
      if (s.startsWith('|')) s = s.slice(1)
      if (s.endsWith('|')) s = s.slice(0, -1)
      return s.split('|').map((c) => c.trim())
    }

    const isTableSep = (line) => /^\s*\|?[\s:|-]+\|?\s*$/.test(String(line)) && String(line).includes('-')

    const listItemOf = (line) => {
      const bl = /^(\s*)[-*+]\s+(.*)$/.exec(line)
      if (bl) return { indent: bl[1].length, type: 'ul', content: bl[2], value: 1 }
      const ol = /^(\s*)(\d+)\.\s+(.*)$/.exec(line)
      if (ol) return { indent: ol[1].length, type: 'ol', content: ol[3], value: parseInt(ol[2], 10) }
      return null
    }

    const buildListHtml = (entries, start, minIndent) => {
      let out = ''
      let i = start
      let currentType = null
      let open = false
      while (i < entries.length) {
        const e = entries[i]
        if (e.indent < minIndent) break
        if (e.indent === minIndent) {
          if (currentType !== e.type) {
            if (open) out += '</' + currentType + '>'
            currentType = e.type
            out += e.type === 'ol' && e.value > 1 ? '<ol start="' + e.value + '">' : '<' + e.type + '>'
            open = true
          }
          let itemHtml = '<li>' + itemContent(e.content)
          if (i + 1 < entries.length && entries[i + 1].indent > minIndent) {
            const sub = buildListHtml(entries, i + 1, entries[i + 1].indent)
            itemHtml += sub.out
            i = sub.next
          } else {
            i++
          }
          itemHtml += '</li>'
          out += itemHtml
        } else {
          i++
        }
      }
      if (open) out += '</' + currentType + '>'
      return { out, next: i }
    }

    const renderMarkdown = (text) => {
      const lines = String(text === null || text === undefined ? '' : text).replace(/\r\n/g, '\n').split('\n')
      const out = []
      let inCode = false
      let codeLines = []
      let codeLang = ''
      const flushCode = () => {
        if (!inCode) return
        const lang = hlLangForFence(codeLang)
        const body = lang ? highlight(codeLines.join('\n'), lang) : escapeHtml(codeLines.join('\n'))
        out.push('<pre class="fe-hl' + (lang ? ' lang-' + lang : '') + '"><code>' + body + '</code></pre>')
        codeLines = []
        inCode = false
        codeLang = ''
      }
      const tableFrom = (headerLine, sepLine, rowLines) => {
        const header = splitRow(headerLine)
        const aligns = splitRow(sepLine).map((c) => {
          if (/^:.*:$/.test(c)) return 'center'
          if (/^:/.test(c)) return 'left'
          if (/:$/.test(c)) return 'right'
          return ''
        })
        const cell = (content, tag, idx) => {
          const align = aligns[Math.min(idx, aligns.length - 1)]
          return '<' + tag + (align ? ' style="text-align:' + align + '"' : '') + '>' + mdInline(content) + '</' + tag + '>'
        }
        let html = '<table><thead><tr>'
        header.forEach((c, idx) => {
          html += cell(c, 'th', idx)
        })
        html += '</tr></thead><tbody>'
        for (const row of rowLines) {
          html += '<tr>'
          splitRow(row).forEach((c, idx) => {
            html += cell(c, 'td', idx)
          })
          html += '</tr>'
        }
        return html + '</tbody></table>'
      }
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        if (/^```/.test(line.trim())) {
          if (inCode) {
            flushCode()
          } else {
            inCode = true
            codeLines = []
            const fm = /^```\s*([\w+-]*)/.exec(line.trim())
            codeLang = fm && fm[1] ? fm[1] : ''
          }
          continue
        }
        if (inCode) {
          codeLines.push(line)
          continue
        }
        if (/^\s*\|/.test(line) && i + 1 < lines.length && isTableSep(lines[i + 1])) {
          const rowLines = []
          let k = i + 2
          while (k < lines.length && /^\s*\|/.test(lines[k]) && !isTableSep(lines[k])) {
            rowLines.push(lines[k])
            k++
          }
          out.push(tableFrom(line, lines[i + 1], rowLines))
          i = k - 1
          continue
        }
        const heading = /^(#{1,6})\s+(.*)$/.exec(line)
        if (heading) {
          out.push('<h' + heading[1].length + '>' + mdInline(heading[2]) + '</h' + heading[1].length + '>')
          continue
        }
        const listFirst = listItemOf(line)
        if (listFirst) {
          const entries = []
          let j = i
          while (j < lines.length) {
            const e = listItemOf(lines[j])
            if (e) {
              entries.push(e)
              j++
              continue
            }
            if (lines[j].trim() === '') {
              let k = j + 1
              while (k < lines.length && lines[k].trim() === '') k++
              const next = k < lines.length ? listItemOf(lines[k]) : null
              if (next && next.indent >= listFirst.indent) {
                j = k
                continue
              }
            }
            break
          }
          out.push(buildListHtml(entries, 0, entries[0].indent).out)
          i = j - 1
          continue
        }
        const quote = /^\s*>\s?(.*)$/.exec(line)
        if (quote) {
          const quoted = []
          let k = i
          while (k < lines.length && /^\s*>\s?(.*)$/.exec(lines[k])) {
            quoted.push(/^\s*>\s?(.*)$/.exec(lines[k])[1])
            k++
          }
          const inner = []
          let qi = 0
          while (qi < quoted.length) {
            const ql = quoted[qi]
            if (/^\s*\|/.test(ql) && qi + 1 < quoted.length && isTableSep(quoted[qi + 1])) {
              const rowLines = []
              let k2 = qi + 2
              while (k2 < quoted.length && /^\s*\|/.test(quoted[k2]) && !isTableSep(quoted[k2])) {
                rowLines.push(quoted[k2])
                k2++
              }
              inner.push(tableFrom(ql, quoted[qi + 1], rowLines))
              qi = k2
              continue
            }
            if (ql.trim() === '') {
              qi++
              continue
            }
            inner.push('<p>' + mdInline(ql) + '</p>')
            qi++
          }
          out.push('<blockquote>' + inner.join('') + '</blockquote>')
          i = k - 1
          continue
        }
        if (/^\s*-+\s*$/.test(line)) {
          out.push('<hr/>')
          continue
        }
        if (line.trim() === '') continue
        out.push('<p>' + mdInline(line) + '</p>')
      }
      flushCode()
      return out.join('')
    }

    // ---------- localStorage ----------
    const safeGet = (key) => {
      try {
        return window.localStorage.getItem(key)
      } catch (error) {
        return null
      }
    }
    const safeSet = (key, value) => {
      try {
        window.localStorage.setItem(key, value)
      } catch (error) {
        /* 配额满 / 隐私模式：存不下就退化成"下次回到文件树" */
      }
    }

    const loadView = (rootPath) => {
      try {
        const raw = safeGet(VIEW_PREFIX + rootPath)
        if (!raw) return null
        const v = JSON.parse(raw)
        return v && typeof v === 'object' ? v : null
      } catch (error) {
        return null
      }
    }
    const saveView = (rootPath, view) => {
      if (rootPath === null || rootPath === undefined) return
      safeSet(VIEW_PREFIX + rootPath, JSON.stringify(view))
    }

    const loadTreeCache = (rootPath) => {
      const cache = new Map()
      try {
        const raw = safeGet(CACHE_PREFIX + rootPath)
        if (!raw) return cache
        const arr = JSON.parse(raw)
        if (!Array.isArray(arr)) return cache
        for (const pair of arr) {
          if (!Array.isArray(pair) || typeof pair[0] !== 'string' || !Array.isArray(pair[1])) continue
          cache.set(pair[0], sortEntries(withPaths(pair[0], pair[1])))
        }
      } catch (error) {
        /* 坏数据当没有 */
      }
      return cache
    }
    const saveTreeCache = (rootPath, cache) => {
      if (!cache || cache.size === 0) return
      try {
        safeSet(CACHE_PREFIX + rootPath, JSON.stringify(Array.from(cache.entries()).slice(0, MAX_CACHED_DIRS)))
      } catch (error) {
        /* 静默 */
      }
    }

    const loadExpanded = (rootPath) => {
      try {
        const raw = safeGet(EXPANDED_PREFIX + rootPath)
        if (!raw) return null
        const arr = JSON.parse(raw)
        return Array.isArray(arr) ? arr.filter((p) => typeof p === 'string') : null
      } catch (error) {
        return null
      }
    }
    const saveExpanded = (rootPath, expanded) => {
      if (!expanded || expanded.size === 0) return
      safeSet(EXPANDED_PREFIX + rootPath, JSON.stringify(Array.from(expanded)))
    }

    // ---------- hooks ----------
    // 会话 id：uiSession.adapter.current 本身是个 HostObservable（getSnapshot/subscribe），
    // 直接订阅，不轮询。返回值是字符串，引用稳定，useSyncExternalStore 不会抖。
    function useSessionId(uiSession) {
      const source = uiSession && uiSession.adapter && uiSession.adapter.current
      const subscribe = useCallback((notify) => {
        if (!source || typeof source.subscribe !== 'function') return () => {}
        return source.subscribe(notify)
      }, [source])
      const getSnapshot = useCallback(() => {
        if (!source) return undefined
        try {
          const value = typeof source.getSnapshot === 'function'
            ? source.getSnapshot()
            : source.value
          return value && (value.key || value.id || (value.value && value.value.key))
        } catch (error) {
          return undefined
        }
      }, [source])
      return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
    }

    // 深色判定：应用主题在 <html data-theme>（有的构建用 class="dark"），
    // 都读不到才退化到 prefers-color-scheme；不自己加主题按钮。
    const readAppDark = () => {
      try {
        const value = document.documentElement.dataset.theme
        if (value === 'dark') return true
        if (value === 'light') return false
      } catch (error) {
        /* 读不到就往下走 */
      }
      try {
        const root = document.documentElement
        if (root && root.classList) {
          if (root.classList.contains('dark')) return true
          if (root.classList.contains('light')) return false
        }
        const body = document.body
        if (body && body.classList) {
          if (body.classList.contains('dark')) return true
          if (body.classList.contains('light')) return false
        }
      } catch (error) {
        /* 读不到就往下走 */
      }
      try {
        return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches)
      } catch (error) {
        return false
      }
    }

    function useAppDark() {
      const [dark, setDark] = useState(readAppDark)
      useEffect(() => {
        const el = document.documentElement
        const sync = () => setDark(readAppDark())
        let observer = null
        try {
          observer = new MutationObserver(sync)
          observer.observe(el, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] })
        } catch (error) {
          observer = null
        }
        let media = null
        try {
          media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null
          if (media && media.addEventListener) media.addEventListener('change', sync)
        } catch (error) {
          media = null
        }
        return () => {
          if (observer) observer.disconnect()
          try {
            if (media && media.removeEventListener) media.removeEventListener('change', sync)
          } catch (error) {
            /* 忽略 */
          }
        }
      }, [])
      return dark
    }

    // ---------- 树节点 ----------
    function TreeNode(props) {
      const { entry, depth, tree, showHidden, onToggle, onOpen, onCollapse, onContextMenu } = props
      const isDir = entry.type === 'directory'
      const expanded = tree.expanded.has(entry.path)
      const loading = tree.loading.has(entry.path)
      const error = tree.errors[entry.path]
      const children = tree.cache.get(entry.path)
      const selected = tree.selected === entry.path
      const nm = isDir ? { head: entry.name, tail: '' } : splitNameTail(entry.name)
      const nodes = []

      nodes.push(
        h(
          'div',
          {
            key: 'row',
            className: 'fe-row' + (selected ? ' fe-row-selected' : ''),
            style: { paddingLeft: TREE_BASE_LEFT + depth * TREE_INDENT },
            'data-fe-path': entry.path,
            title: entry.path,
            onClick: () => (isDir ? onToggle(entry.path) : onOpen(entry)),
            onContextMenu: (event) => {
              if (typeof onContextMenu === 'function') onContextMenu(event, entry.path)
            },
          },
          h(
            'span',
            { className: 'fe-chevron' + (isDir ? '' : ' fe-chevron-none') },
            isDir ? h(Icon, { name: expanded ? 'chevronDown' : 'chevronRight', size: 12 }) : null,
          ),
          h(
            'span',
            { className: 'fe-node-icon fe-node-' + (isDir ? 'dir' : 'file') },
            h(Icon, { name: isDir ? 'folder' : 'file', size: 16 }),
          ),
          h('span', { className: 'fe-node-name', title: entry.name }, nm.head),
          nm.tail ? h('span', { className: 'fe-node-tail' }, nm.tail) : null,
          isDir && loading ? h('span', { className: 'fe-node-loading' }, '…') : null,
          !isDir && typeof entry.size === 'number' ? h('span', { className: 'fe-node-size' }, fmtSize(entry.size)) : null,
          isDir && hasExpandedBelow(tree.expanded, entry.path)
            ? h(
                'button',
                {
                  className: 'fe-collapse-btn',
                  title: '折叠以下所有目录',
                  'aria-label': '折叠以下所有目录',
                  onClick: (event) => {
                    event.stopPropagation()
                    onCollapse(entry.path)
                  },
                },
                h(Icon, { name: 'chevronDoubleUp', size: 16 }),
              )
            : null,
        ),
      )

      if (isDir && expanded) {
        if (children) {
          for (const child of children) {
            if (!showHidden && child.name.charAt(0) === '.') continue
            nodes.push(
              h(TreeNode, {
                key: child.path,
                entry: child,
                depth: depth + 1,
                tree,
                showHidden,
                onToggle,
                onOpen,
                onCollapse,
                onContextMenu,
              }),
            )
          }
        } else if (!loading && error) {
          nodes.push(
            h(
              'div',
              { key: '__err', className: 'fe-node-error', style: { paddingLeft: TREE_BASE_LEFT + (depth + 1) * TREE_INDENT } },
              error,
            ),
          )
        }
      }

      return h('div', { className: 'fe-node' }, nodes)
    }

    // ---------- 仓库浏览器（第二档） ----------
    // 数据全部经宿主路由（token 只存在宿主半边）；UI 照 WSL 版 dsh-repo-browser 0.1.0 搬来，
    // 挂载点换成本插件的档位体系，配色/字体跟着本插件。
    function RepoBrowser(props) {
      const reloadKey = props.reloadKey
      const [repos, setRepos] = useState(null)
      const [starred, setStarred] = useState(null)
      const [groups, setGroups] = useState({})
      const [selectedGroup, setSelectedGroup] = useState('__all__')
      const [loadError, setLoadError] = useState(null)
      const [query, setQuery] = useState('')
      const [menuFor, setMenuFor] = useState(null)
      const [menuAnchor, setMenuAnchor] = useState(null)
      const [editingGroup, setEditingGroup] = useState(null)
      const [newGroupInput, setNewGroupInput] = useState(false)
      const panelRef = useRef(null)
      const menuRef = useRef(null)
      const loadedRef = useRef(false)

      useEffect(() => {
        let alive = true
        setLoadError(null)
        const url = REPOS_URL + (loadedRef.current ? '?refresh=1' : '')
        loadedRef.current = true
        apiCall(url)
          .then((data) => {
            if (!alive) return
            setRepos(Array.isArray(data.repos) ? data.repos : [])
          })
          .catch((error) => {
            if (!alive) return
            setRepos([])
            setLoadError(String((error && error.message) || error))
          })
        return () => {
          alive = false
        }
      }, [reloadKey])

      useEffect(() => {
        let alive = true
        apiCall(GROUPS_URL)
          .then((data) => {
            if (alive) setGroups(data.groups || {})
          })
          .catch((error) => {
            if (alive) setLoadError(String((error && error.message) || error))
          })
        return () => {
          alive = false
        }
      }, [])

      // ⋮ 菜单：点菜单外任意处关闭
      useEffect(() => {
        if (!menuFor) return undefined
        const onDown = (event) => {
          if (menuRef.current && menuRef.current.contains(event.target)) return
          if (event.target && event.target.closest && event.target.closest('.fe-rb-menu-btn')) return
          setMenuFor(null)
          setMenuAnchor(null)
        }
        document.addEventListener('mousedown', onDown)
        return () => document.removeEventListener('mousedown', onDown)
      }, [menuFor])

      const groupNames = Object.keys(groups)
      const ungrouped = (repos || []).filter((repo) => !groupNames.some((group) => (groups[group] || []).includes(repo.name)))

      const loadStarred = () => {
        if (starred !== null) return
        apiCall(REPOS_URL + '?view=starred')
          .then((data) => setStarred(Array.isArray(data.repos) ? data.repos : []))
          .catch((error) => setLoadError('Starred 列表失败：' + String((error && error.message) || error)))
      }
      const base = selectedGroup === '__starred__'
        ? (starred || [])
        : selectedGroup === '__all__'
          ? (repos || [])
          : selectedGroup === '__ungrouped__'
            ? ungrouped
            : (repos || []).filter((repo) => (groups[selectedGroup] || []).includes(repo.name))
      const needle = query.trim().toLowerCase()
      const visible = needle === ''
        ? base
        : base.filter((repo) =>
          (repo.name + ' ' + (repo.description || '') + ' ' + (repo.topics || []).join(' ')).toLowerCase().includes(needle))

      const saveGroups = (next) => {
        setGroups(next)
        apiCall(GROUPS_URL, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ groups: next }),
        }).catch((error) => setLoadError('分组保存失败：' + String((error && error.message) || error)))
      }
      const createGroup = (name) => {
        const value = String(name || '').trim()
        setNewGroupInput(false)
        if (value === '' || groups[value]) return
        saveGroups(Object.assign({}, groups, { [value]: [] }))
        setSelectedGroup(value)
      }
      const renameGroup = (oldName, newName) => {
        const value = String(newName || '').trim()
        setEditingGroup(null)
        if (value === '' || value === oldName || groups[value]) return
        const next = {}
        for (const key of groupNames) next[key === oldName ? value : key] = groups[key]
        saveGroups(next)
        if (selectedGroup === oldName) setSelectedGroup(value)
      }
      const deleteGroup = (name) => {
        if (!window.confirm('删除分组「' + name + '」？组内仓库将回到未分类。')) return
        const next = Object.assign({}, groups)
        delete next[name]
        saveGroups(next)
        if (selectedGroup === name) setSelectedGroup('__all__')
      }
      const moveRepo = (repoName, targetGroup) => {
        const next = {}
        for (const key of groupNames) next[key] = (groups[key] || []).filter((item) => item !== repoName)
        if (targetGroup && targetGroup !== '__ungrouped__') next[targetGroup] = (next[targetGroup] || []).concat([repoName])
        saveGroups(next)
      }
      const patchRepo = (name, patch) => {
        setRepos((list) => (list || []).map((item) => (item.name === name ? Object.assign({}, item, patch) : item)))
        setStarred((list) => (list === null ? list : list.map((item) => (item.name === name ? Object.assign({}, item, patch) : item))))
      }
      const closeMenu = () => {
        setMenuFor(null)
        setMenuAnchor(null)
      }
      const runRepoAction = (repo, action, value, label) => {
        apiCall(REPO_ACTION_URL, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ fullName: repo.fullName, action, value }),
        }).then(() => {
          closeMenu()
          patchRepo(repo.name, action === 'set-private' ? { private: value } : { archived: value })
        }).catch((error) => {
          closeMenu()
          setLoadError(label + '失败：' + String((error && error.message) || error))
        })
      }
      const togglePrivate = (repo) => {
        const next = !repo.private
        if (next && !window.confirm('确定将「' + repo.fullName + '」设为私有？仓库将对其他人不可见。')) return
        runRepoAction(repo, 'set-private', next, '设置私有')
      }
      const toggleArchived = (repo) => {
        const next = !repo.archived
        if (next && !window.confirm('确定归档「' + repo.fullName + '」？归档后仓库只读，可随时取消。')) return
        runRepoAction(repo, 'set-archived', next, '归档操作')
      }
      const openMenu = (event, repo) => {
        event.stopPropagation()
        const rect = event.currentTarget.getBoundingClientRect()
        setMenuAnchor({ left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom })
        setMenuFor((current) => (current === repo.name ? null : repo.name))
      }

      const renderGroupList = () => {
        const rows = []
        const builtins = [
          { id: '__starred__', label: 'Starred', icon: 'star', count: starred ? starred.length : null },
          { id: '__all__', label: '全部仓库', icon: 'folderMultiple', count: (repos || []).length },
          { id: '__ungrouped__', label: '未分类', icon: 'folderOutline', count: ungrouped.length },
        ]
        for (const item of builtins) {
          rows.push(h('div', {
            key: item.id,
            className: 'fe-rb-group' + (selectedGroup === item.id ? ' fe-rb-group-selected' : ''),
            onClick: () => {
              setSelectedGroup(item.id)
              if (item.id === '__starred__') loadStarred()
            },
          },
            h(Icon, { name: item.icon, size: 13 }),
            h('span', { className: 'fe-rb-group-name' }, item.label),
            item.count !== null ? h('span', { className: 'fe-rb-count' }, item.count) : null,
          ))
        }
        for (const group of groupNames) {
          rows.push(h('div', {
            key: group,
            className: 'fe-rb-group' + (selectedGroup === group ? ' fe-rb-group-selected' : ''),
            onClick: () => setSelectedGroup(group),
          },
            h(Icon, { name: 'folder', size: 13 }),
            h('span', { className: 'fe-rb-group-name' }, group),
            h('button', {
              className: 'fe-rb-group-op',
              title: '重命名',
              onClick: (event) => {
                event.stopPropagation()
                setEditingGroup(group)
              },
            }, h(Icon, { name: 'rename', size: 13 })),
            h('button', {
              className: 'fe-rb-group-op danger',
              title: '删除',
              onClick: (event) => {
                event.stopPropagation()
                deleteGroup(group)
              },
            }, h(Icon, { name: 'delete', size: 13 })),
            h('span', { className: 'fe-rb-count' }, (groups[group] || []).length),
          ))
        }
        return rows
      }

      const renderGroupInputs = () => {
        const inputs = []
        if (newGroupInput) {
          inputs.push(h('input', {
            key: 'new-group',
            className: 'fe-rb-rename-input',
            placeholder: '分组名，回车确认',
            autoFocus: true,
            onKeyDown: (event) => {
              if (event.key === 'Enter') createGroup(event.target.value)
              if (event.key === 'Escape') setNewGroupInput(false)
            },
            onBlur: () => setNewGroupInput(false),
          }))
        }
        if (editingGroup !== null) {
          inputs.push(h('input', {
            key: 'rename-group',
            className: 'fe-rb-rename-input',
            defaultValue: editingGroup,
            autoFocus: true,
            onKeyDown: (event) => {
              if (event.key === 'Enter') renameGroup(editingGroup, event.target.value)
              if (event.key === 'Escape') setEditingGroup(null)
            },
            onBlur: (event) => renameGroup(editingGroup, event.target.value),
          }))
        }
        return inputs
      }

      const renderRepoCard = (repo) => h('div', {
        key: repo.name,
        className: 'fe-rb-repo',
        role: 'button',
        tabIndex: 0,
        title: '在 GitHub 打开',
        onClick: () => {
          closeMenu()
          window.open(repo.htmlUrl, '_blank', 'noopener,noreferrer')
        },
        onKeyDown: (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            window.open(repo.htmlUrl, '_blank', 'noopener,noreferrer')
          }
        },
      },
        h('div', { className: 'fe-rb-repo-top' },
          h('span', { className: 'fe-rb-repo-name' }, repo.name),
          h('span', { className: 'fe-rb-repo-ts' }, timeAgo(repo.pushedAt)),
        ),
        (repo.private || repo.fork || repo.archived)
          ? h('div', { className: 'fe-rb-repo-badges' },
            repo.private ? h('span', { className: 'fe-rb-repo-priv' }, 'Private') : null,
            repo.fork ? h('span', { className: 'fe-rb-repo-fork' }, 'Fork') : null,
            repo.archived ? h('span', { className: 'fe-rb-repo-arch' }, 'Archived') : null,
          )
          : null,
        repo.description ? h('div', { className: 'fe-rb-repo-desc' }, repo.description) : null,
        repo.topics && repo.topics.length > 0
          ? h('div', { className: 'fe-rb-repo-topics' },
            repo.topics.slice(0, 2).map((topic) => h('span', { key: topic, className: 'fe-rb-topic' }, topic)),
            repo.topics.length > 2 ? h('span', { className: 'fe-rb-topic' }, '+' + (repo.topics.length - 2)) : null,
          )
          : null,
        h('div', { className: 'fe-rb-repo-meta' },
          repo.language ? h('span', null, repo.language) : null,
          h('span', null, '★ ' + repo.stars),
          h('span', null, '⑂ ' + repo.forks),
        ),
        selectedGroup === '__starred__'
          ? null
          : h('button', {
            className: 'fe-rb-menu-btn',
            title: '操作',
            'aria-label': '操作',
            onClick: (event) => openMenu(event, repo),
          }, h(Icon, { name: 'dots', size: 15 })),
      )

      const renderMenu = () => {
        if (menuFor === null || !menuAnchor) return null
        const repo = (repos || []).concat(starred || []).find((item) => item.name === menuFor)
        if (!repo) return null
        const inGroup = groupNames.filter((group) => (groups[group] || []).includes(repo.name))
        const W = 200
        const H = 260
        const panelEl = panelRef.current
        const panelLeft = panelEl === null ? 0 : panelEl.getBoundingClientRect().left
        let left = menuAnchor.right - W
        if (left < panelLeft + 6) left = panelLeft + 6
        let top = menuAnchor.bottom + 4
        if (top + H > window.innerHeight - 6) top = Math.max(6, menuAnchor.top - H - 4)
        const items = []
        items.push(h('div', { key: 'head', className: 'fe-rb-card-menu-head' }, '移动到'))
        items.push(h('button', {
          key: '__ungrouped__',
          className: 'fe-rb-card-menu-item',
          onClick: () => {
            moveRepo(repo.name, '__ungrouped__')
            closeMenu()
          },
        },
          h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, '未分类'),
          inGroup.length === 0 ? h('span', { className: 'chk' }, '✓') : null,
        ))
        for (const group of groupNames) {
          items.push(h('button', {
            key: group,
            className: 'fe-rb-card-menu-item',
            onClick: () => {
              moveRepo(repo.name, group)
              closeMenu()
            },
          },
            h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, group),
            inGroup.includes(group) ? h('span', { className: 'chk' }, '✓') : null,
          ))
        }
        items.push(h('div', { key: 'sep', className: 'fe-rb-card-menu-sep' }))
        items.push(h('button', {
          key: 'priv',
          className: 'fe-rb-card-menu-item' + (repo.private ? '' : ' danger'),
          onClick: () => togglePrivate(repo),
        }, repo.private ? '取消私有' : '设为私有'))
        items.push(h('button', {
          key: 'arch',
          className: 'fe-rb-card-menu-item' + (repo.archived ? '' : ' danger'),
          onClick: () => toggleArchived(repo),
        }, repo.archived ? '取消归档' : '归档'))
        return h('div', { className: 'fe-rb-card-menu', style: { left, top }, ref: menuRef }, items)
      }

      const renderList = () => {
        if (loadError && (repos === null || (repos || []).length === 0)) {
          return h('div', { className: 'fe-rb-empty' }, '加载失败')
        }
        if (selectedGroup === '__starred__' && starred === null) {
          return h('div', { className: 'fe-rb-loading' }, '加载 Starred 仓库中…')
        }
        if (repos === null) return h('div', { className: 'fe-rb-loading' }, '加载仓库中…')
        if (visible.length === 0) {
          return h('div', { className: 'fe-rb-empty' }, needle === '' ? '该分组暂无仓库' : '没有匹配的仓库')
        }
        return visible.map(renderRepoCard)
      }

      return h('div', { ref: panelRef, className: 'fe-rb-panel' },
        loadError ? h('div', { className: 'fe-rb-status fe-rb-status-err' }, '⚠ ' + loadError) : null,
        h('div', { className: 'fe-rb-body' },
          h('div', { className: 'fe-rb-groups' },
            h('div', { className: 'fe-rb-groups-head' },
              h('span', null, '分组'),
              newGroupInput
                ? null
                : h('button', {
                  className: 'fe-rb-group-new',
                  title: '新建分组',
                  onClick: () => setNewGroupInput(true),
                }, '＋'),
            ),
            renderGroupInputs(),
            renderGroupList(),
          ),
          h('div', { className: 'fe-rb-repos' },
            h('input', {
              className: 'fe-rb-search',
              placeholder: '搜索仓库…',
              spellCheck: false,
              value: query,
              onChange: (event) => setQuery(event.target.value),
            }),
            renderList(),
          ),
        ),
        renderMenu(),
      )
    }

    // ---------- 第三档：会话浏览器（会话费用账本） ----------
    // 只读账本；全新的消耗由宿主按 session/event 增量记入，只有点「刷新价表与账本」才扫日志和联网。
    // 每个会话存自己的一行；根会话显示今日与总计，展开后只列第一层子会话（师傅级），更深层徒弟并入其总计。
    function CostBrowser() {
      const [ledger, setLedger] = useState(null)
      const [prices, setPrices] = useState(null)
      const [loaded, setLoaded] = useState(false)
      const [busy, setBusy] = useState(null) // null | 'refresh'
      const [error, setError] = useState(null)
      const [note, setNote] = useState(null)
      const [expanded, setExpanded] = useState(() => new Set())
      const [allChildrenOpen, setAllChildrenOpen] = useState(() => new Set())
      const [abnormalOpen, setAbnormalOpen] = useState(false)
      const [archivedOpen, setArchivedOpen] = useState(false)
      const aliveRef = useRef(false)

      const applyState = (data) => {
        if (data && Object.prototype.hasOwnProperty.call(data, 'ledger')) setLedger(data.ledger || null)
        if (data && data.prices) setPrices(data.prices)
      }

      useEffect(() => {
        aliveRef.current = true
        let cancelled = false
        ;(async () => {
          try {
            const data = await apiCall(LEDGER_URL)
            if (cancelled) return
            applyState(data)
            setError(null)
          } catch (err) {
            if (!cancelled) setError('读取账本失败：' + String((err && err.message) || err))
          } finally {
            if (!cancelled) setLoaded(true)
          }
        })()
        return () => {
          cancelled = true
          aliveRef.current = false
        }
      }, [])

      // 一个入口：先抓官方价表，再全量重扫。抓价失败仍用旧价表扫，并明确说出来。
      const refreshAll = useCallback(async () => {
        if (busy) return
        setBusy('refresh')
        setNote(null)
        setError(null)
        let priceError = null
        let nextPrices = null
        // 价表先抓但先不落 UI；等 POST ledger 返回后再一起 apply，避免刷新中露出“价表已新、账本还旧”的半成品。
        try {
          const priceData = await apiCall(PRICES_ACTION_URL, { method: 'POST' })
          if (!aliveRef.current) return
          if (priceData && priceData.prices) nextPrices = priceData.prices
        } catch (err) {
          priceError = err
        }
        try {
          const data = await apiCall(LEDGER_URL, { method: 'POST' })
          if (!aliveRef.current) return
          applyState(data)
          if (nextPrices && !(data && data.prices)) setPrices(nextPrices)
          const meta = data.ledger && data.ledger.meta
          const count = data.ledger && data.ledger.sessions ? Object.keys(data.ledger.sessions).length : (meta ? meta.files : 0)
          let detail = meta ? '已重算账本：' + count + ' 个会话、' + meta.events + ' 次调用' : '已重算账本'
          if (priceError === null) detail += '（价表已更新）'
          else detail += '；价表未更新：' + String((priceError && priceError.message) || priceError)
          setNote({
            text: priceError === null ? '已重算账本' : '已重算账本（价表未更新）',
            title: detail,
          })
          ledgerRevision.bump()
        } catch (err) {
          if (aliveRef.current) {
            if (nextPrices) setPrices(nextPrices)
            setError('刷新失败：' + String((err && err.message) || err))
          }
        } finally {
          if (aliveRef.current) setBusy(null)
        }
      }, [busy])

      const toggle = (id) => setExpanded((current) => {
        const next = new Set(current)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        return next
      })
      const toggleAllChildren = (id) => setAllChildrenOpen((current) => {
        const next = new Set(current)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        return next
      })

      // v2 账本里每个会话都带 issues；旧账本（v1）没有，这里做最小兜底，点一次「刷新价表与账本」就补齐。
      const issuesOf = (session) => {
        if (session && Array.isArray(session.issues)) return session.issues
        const issues = []
        if (!session) return issues
        const calls = Number(session.total && session.total.calls)
        if (!session.title) issues.push(calls === 0 ? 'blank' : 'untitled')
        if (!session.cwd) issues.push('cwdMissing')
        return issues
      }
      const issueLabel = (issue) => COST_ISSUE_LABELS[issue] || issue

      const fmtWhen = (iso) => {
        if (typeof iso !== 'string' || iso === '') return ''
        const date = new Date(iso)
        if (isNaN(date.getTime())) return ''
        const p = (n) => String(n).padStart(2, '0')
        return date.getFullYear() + '-' + p(date.getMonth() + 1) + '-' + p(date.getDate()) + ' ' + p(date.getHours()) + ':' + p(date.getMinutes())
      }
      const todayKey = beijingTodayKey()
      const sessions = (ledger && ledger.sessions) || {}
      const ids = Object.keys(sessions)
      const { children, roots, subtreeTotal, subtreeDays } = createSessionFamilies(sessions)
      const sessionIssues = {}
      for (const id of ids) sessionIssues[id] = issuesOf(sessions[id])
      const archivedRoots = roots.filter((id) => sessions[id] && sessions[id].archived)
      const activeRoots = roots.filter((id) => !(sessions[id] && sessions[id].archived))
      const normalRoots = activeRoots.filter((id) => sessionIssues[id].length === 0)
      const abnormalRoots = activeRoots.filter((id) => sessionIssues[id].length > 0)

      // 根会话与子会话都按此顺序：含子总计高→低；再按今日、最近活跃、标题。
      const titleOf = (id) => String((sessions[id] && sessions[id].title) || '')
      const bySessionOrder = (a, b) => {
        const totalA = subtreeTotal(a)
        const totalB = subtreeTotal(b)
        if (totalB.cost !== totalA.cost) return totalB.cost - totalA.cost
        const todayA = subtreeDays(a)[todayKey]
        const todayB = subtreeDays(b)[todayKey]
        const todayCostA = todayA && Number.isFinite(todayA.cost) ? todayA.cost : 0
        const todayCostB = todayB && Number.isFinite(todayB.cost) ? todayB.cost : 0
        if (todayCostB !== todayCostA) return todayCostB - todayCostA
        const lastCompare = String((sessions[b] && sessions[b].lastAt) || '').localeCompare(String((sessions[a] && sessions[a].lastAt) || ''))
        if (lastCompare !== 0) return lastCompare
        const titleCompare = titleOf(a).localeCompare(titleOf(b), 'zh-Hans-CN')
        if (titleCompare !== 0) return titleCompare
        return String(a).localeCompare(String(b))
      }
      for (const list of Object.values(children)) list.sort(bySessionOrder)
      normalRoots.sort(bySessionOrder)
      abnormalRoots.sort(bySessionOrder)
      archivedRoots.sort(bySessionOrder)

      // 根会话展开后只铺第一层子会话（师傅级）；更深层的徒弟已并入 subtreeTotal，不再单独渲染。
      const renderNode = (id, depth) => {
        const session = sessions[id] || {}
        const isRoot = depth === 0
        const kids = children[id] || []
        const subtree = subtreeTotal(id)
        const today = subtreeDays(id)[todayKey]
        const todayCost = today && Number.isFinite(today.cost) ? today.cost : 0
        const extraParts = []
        const issues = sessionIssues[id] || issuesOf(session)
        const parent = session.parentId && session.parentId !== id ? sessions[session.parentId] : null
        const showCwd = !(parent && sameWorkspace(session.cwd, parent.cwd))
        const allKidsOpen = allChildrenOpen.has(id)
        const renderKids = isRoot ? kids : []
        const hasMoreKids = renderKids.length > SUBSESSION_PREVIEW
        const visibleKids = allKidsOpen ? renderKids : renderKids.slice(0, SUBSESSION_PREVIEW)
        if (session.total && session.total.unpriced) extraParts.push('含未定价模型')
        const expandable = (isRoot && renderKids.length > 0) || extraParts.length > 0
        const open = expandable && expanded.has(id)
        const pad = 6 + depth * 14
        return h('div', { key: id, className: 'fe-cb-node' },
          h('div', {
            className: 'fe-cb-session' + (expandable ? '' : ' fe-cb-session-static') + (session.archived ? ' fe-cb-session-archived' : ''),
            style: { paddingLeft: pad },
            role: expandable ? 'button' : undefined,
            tabIndex: expandable ? 0 : undefined,
            'aria-expanded': expandable ? open : undefined,
            title: (session.title || '(未命名)') + ' · ' + id + (session.archived ? ' · 已归档' : ''),
            onClick: expandable ? () => toggle(id) : undefined,
            onKeyDown: expandable
              ? (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  toggle(id)
                }
              }
              : undefined,
          },
            h('div', { className: 'fe-cb-session-main' },
              expandable
                ? h('span', { className: 'fe-cb-caret' }, h(Icon, { name: open ? 'chevronDown' : 'chevronRight', size: 12 }))
                : h('span', { className: 'fe-cb-caret', style: { visibility: 'hidden' }, 'aria-hidden': true }, h(Icon, { name: 'chevronRight', size: 12 })),
              h('span', { className: 'fe-cb-name' }, session.title || '(未命名)'),
              h('span', { className: 'fe-cb-session-metrics' },
                isRoot
                  ? h('span', {
                    className: 'fe-cb-today',
                    title: (kids.length > 0 ? '含子会话' : '本会话') + '今日',
                  }, '今日 ' + formatYuan(todayCost))
                  : null,
                h('span', {
                  className: 'fe-cb-total' + (isRoot ? '' : ' fe-cb-total-dim'),
                  title: (kids.length > 0 ? '含子会话' : '本会话') + '总计',
                }, '总计 ' + formatYuan(subtree.cost)),
              ),
            ),
            showCwd || issues.length > 0
              ? h('div', { className: 'fe-cb-session-sub' },
                showCwd
                  ? h('span', {
                    className: 'fe-cb-cwd',
                    title: session.cwd || '没有 cwd',
                  }, session.cwd || '—')
                  : null,
                issues.length > 0
                  ? h('span', { className: 'fe-cb-issue-tags' },
                    [...new Set(issues)].map((issue) => h('span', {
                      key: issue,
                      className: 'fe-cb-issue-tag',
                      title: issueLabel(issue),
                    }, issueLabel(issue))))
                  : null,
              )
              : null,
          ),
          open
            ? h('div', { className: 'fe-cb-detail' },
              extraParts.length > 0
                ? h('div', { className: 'fe-cb-extra', style: { paddingLeft: 22 + depth * 14 } }, extraParts.join(' · '))
                : null,
              visibleKids.map((child) => renderNode(child, depth + 1)),
              hasMoreKids
                ? h('button', {
                  key: 'more-' + id,
                  type: 'button',
                  className: 'fe-cb-more',
                  style: { paddingLeft: 6 + (depth + 1) * 14 },
                  'aria-expanded': allKidsOpen,
                  title: allKidsOpen
                    ? '只保留前 ' + SUBSESSION_PREVIEW + ' 个子会话'
                    : '展开按总计降序的其余子会话',
                  onClick: () => toggleAllChildren(id),
                },
                  h('span', { className: 'fe-cb-caret' }, h(Icon, { name: allKidsOpen ? 'chevronDown' : 'chevronRight', size: 12 })),
                  h('span', null, (allKidsOpen ? '收起其余 ' : '其余 ') + (renderKids.length - SUBSESSION_PREVIEW) + ' 个子会话'),
                )
                : null,
            )
            : null,
        )
      }

      const warnings = ledger && ledger.meta && Array.isArray(ledger.meta.warnings) ? ledger.meta.warnings : []
      const ledgerWhen = ledger ? fmtWhen(ledger.computedAt) : ''
      const priceWhen = prices && prices.fetchedAt ? fmtWhen(prices.fetchedAt) : ''
      const priceLine = !prices
        ? '价表未知'
        : (priceWhen
          ? (ledgerWhen && priceWhen === ledgerWhen ? '' : '价表 ' + priceWhen + ' 同步')
          : '内置价表 ' + (prices.builtinAt || ''))
      const ledgerLine = ledger ? '上次刷新 ' + ledgerWhen : '还没刷新'
      const priceAhead = !!ledger && !!prices && typeof prices.fetchedAt === 'string'
        && prices.fetchedAt !== (typeof ledger.priceFetchedAt === 'string' ? ledger.priceFetchedAt : '')
      const ledgerOld = !!ledger && Number(ledger.version || 0) < LEDGER_VERSION

      const renderRootGroup = (key, label, rootIds, open, toggle, hint) => h('div', { key, className: 'fe-cb-group' },
        h('div', {
          className: 'fe-cb-row fe-cb-group-head',
          role: 'button',
          tabIndex: 0,
          'aria-expanded': open,
          title: hint,
          onClick: toggle,
          onKeyDown: (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              toggle()
            }
          },
        },
          h('span', { className: 'fe-cb-caret' }, h(Icon, { name: open ? 'chevronDown' : 'chevronRight', size: 12 })),
          h('span', { className: 'fe-cb-name' }, label),
          h('span', { className: 'fe-cb-group-meta' }, rootIds.length + ' 个'),
        ),
        open ? rootIds.map((id) => renderNode(id, 0)) : null,
      )

      const infoHint = busy === 'refresh'
        ? { text: '正在刷新中…', title: null }
        : note

      let bodyEl
      if (!loaded) bodyEl = h('div', { className: 'fe-cb-empty' }, '读取账本…')
      else if (!ledger) bodyEl = h('div', { className: 'fe-cb-empty' }, '还没有账本。点「刷新价表与账本」抓价表并扫描全部会话日志。')
      else {
        const listChildren = normalRoots.map((id) => renderNode(id, 0))
        if (abnormalRoots.length > 0) {
          listChildren.push(renderRootGroup(
            'abnormal-group',
            '异常会话',
            abnormalRoots,
            abnormalOpen,
            () => setAbnormalOpen((value) => !value),
            '异常会话默认折叠；点开查看',
          ))
        }
        if (archivedRoots.length > 0) {
          listChildren.push(renderRootGroup(
            'archived-group',
            '已归档',
            archivedRoots,
            archivedOpen,
            () => setArchivedOpen((value) => !value),
            '已归档会话默认折叠；点开查看',
          ))
        }
        bodyEl = h('div', { className: 'fe-cb-list' }, listChildren.length > 0
          ? listChildren
          : h('div', { className: 'fe-cb-empty' }, ids.length === 0 ? '没有会话' : '没有可显示的会话根'))
      }

      return h('div', { className: 'fe-cb-panel' },
        h('div', { className: 'fe-cb-bar' },
          h('div', { className: 'fe-cb-info' },
            h('div', { className: 'fe-cb-info-line' },
              h('span', { className: 'fe-cb-info-main' }, ledgerLine),
              infoHint
                ? h('span', {
                  className: 'fe-cb-info-hint',
                  role: 'status',
                  'aria-live': 'polite',
                  title: infoHint.title || undefined,
                }, infoHint.text)
                : null,
            ),
            priceLine ? h('span', null, priceLine) : null,
            priceAhead ? h('span', { className: 'fe-cb-stale' }, '价表比账本新，点「刷新价表与账本」应用') : null,
            ledgerOld ? h('span', { className: 'fe-cb-stale' }, '账本格式较旧，点「刷新价表与账本」升级') : null,
          ),
          h('div', { className: 'fe-cb-actions' },
            h('button', {
              type: 'button',
              className: 'fe-cb-btn',
              disabled: busy !== null,
              title: '先抓官方人民币价表，再重扫全部会话日志并重算账本；只在你点击时执行',
              onClick: refreshAll,
            }, '刷新价表与账本'),
          ),
        ),
        error ? h('div', { className: 'fe-cb-msg fe-cb-msg-err' }, error) : null,
        warnings.length > 0
          ? h('div', { className: 'fe-cb-warns' }, warnings.map((warning, index) => h('div', { key: index, className: 'fe-cb-warn' }, warning)))
          : null,
        bodyEl,
      )
    }

    // ---------- 输入框下方：今日本会话（含子）费用 + 当前账户余额 ----------
    // 费用读本地账本；余额走官方 Account Remote，未登录时只显示本会话费用。
    function ComposerCostPill(props) {
      const sessionId = props.sessionId
      const running = props.useSession((snapshot) => snapshot.running)
      const revision = useSyncExternalStore(ledgerRevision.subscribe, ledgerRevision.getSnapshot, ledgerRevision.getSnapshot)
      const minuteRevision = useSyncExternalStore(minuteTick.subscribe, minuteTick.getSnapshot, minuteTick.getSnapshot)
      const balanceText = useSyncExternalStore(accountBalance.subscribe, accountBalance.getSnapshot, accountBalance.getSnapshot).text
      const [todayCost, setTodayCost] = useState(null)
      const aliveRef = useRef(true)
      const requestRef = useRef(0)
      const wasRunningRef = useRef(running)

      const load = useCallback(async () => {
        if (typeof sessionId !== 'string' || sessionId === '') return
        const request = requestRef.current + 1
        requestRef.current = request
        try {
          const data = await apiCall(LEDGER_URL)
          if (!aliveRef.current || request !== requestRef.current) return
          const ledger = data.ledger
          if (!ledger || Number(ledger.version || 0) < LEDGER_VERSION) {
            setTodayCost(null)
            return
          }
          const sessions = ledger.sessions
          if (!sessions || typeof sessions !== 'object' || !sessions[sessionId]) {
            setTodayCost(null)
            return
          }
          const today = beijingTodayKey()
          const { subtreeDays } = createSessionFamilies(sessions)
          const day = subtreeDays(sessionId)[today]
          setTodayCost(day && Number.isFinite(day.cost) ? day.cost : 0)
        } catch {
          if (aliveRef.current && request === requestRef.current) setTodayCost(null)
        }
      }, [sessionId])

      useEffect(() => {
        aliveRef.current = true
        return () => {
          aliveRef.current = false
        }
      }, [])

      useEffect(() => {
        load()
      }, [load, revision, minuteRevision])

      useEffect(() => {
        if (wasRunningRef.current === true && running === false) load()
        wasRunningRef.current = running
      }, [running, load])

      if (todayCost === null) return null
      return h('span', { className: 'fe-costdock' },
        h('span', {
          className: 'fe-costdock-pill',
          title: '今日本会话及全部子会话费用' + (balanceText ? '；当前 DeepSeek 账户余额（充值）' : ''),
        },
        h('span', { className: 'fe-costdock-label' },
          h('span', { title: '今日本会话及全部子会话费用' }, '今日本会话 ' + formatYuan2(todayCost)),
          balanceText ? h('span', { className: 'fe-costdock-sep', 'aria-hidden': true }, '·') : null,
          balanceText ? h('span', { title: '当前 DeepSeek 账户余额（充值钱包）' }, '余额 ' + balanceText) : null)))
    }

    // ---------- 主组件 ----------
    function Column(props) {
      const layout = props.layout
      const remote = props.remote
      const uiSession = props.uiSession
      const getSessionCwd = props.getSessionCwd
      const sessionId = useSessionId(uiSession)
      const currentWorkspaceCwd =
        sessionId !== undefined && typeof getSessionCwd === 'function' ? getSessionCwd(sessionId) || '' : ''
      const dark = useAppDark()

      const [showHidden, setShowHidden] = useState(false)
      const [mode, setMode] = useState(loadMode)
      const [reposReloadKey, setReposReloadKey] = useState(0)
      const [menuOpen, setMenuOpen] = useState(false)
      const [fullscreen, setFullscreen] = useState(false)
      const [reloadKey, setReloadKey] = useState(0)
      const [tree, setTree] = useState(null)
      const [editor, setEditor] = useState(null)
      const [failure, setFailure] = useState(null)
      const [revealPath, setRevealPath] = useState(null)
      const [hint, setHint] = useState(null)
      const [hintIsError, setHintIsError] = useState(false)
      // 武装态：'reload' | 'return' | 'open' | null（脏时第一次点击只到这里）
      const [armed, setArmed] = useState(null)
      const [mediaTime, setMediaTime] = useState(0)
      // 根目录只跟随"当前工作区"加载一次；同工作区换会话不重建树和编辑器
      const [rootSessionId, setRootSessionId] = useState(
        sessionId === undefined ? null : sessionId,
      )
      const [workspaceCwd, setWorkspaceCwd] = useState('')

      const treeRef = useRef(null)
      const docRef = useRef(null)
      const mediaRef = useRef(null)
      const revealTriesRef = useRef(0)
      const treeRatioRef = useRef(0)
      const docRatioRef = useRef(0)
      const pendingTreeRatio = useRef(null)
      const pendingDocRatio = useRef(null)
      const treeRestoredRef = useRef(false)
      const hintTimerRef = useRef(null)
      const rootRef = useRef(null)
      const editorRef = useRef(null)
      const openPathRef = useRef(null)
      const armedTimerRef = useRef(null)
      const armedRef = useRef(null)
      const dirtyRef = useRef(false)
      // 重新读取之前记下"旧基线"：读回来发现磁盘变了，用一句话告诉用户（规格 §3.9）
      const reloadCheckRef = useRef(null)
      // 保存的同步闸门：state 要等下一次渲染才变成 saving，连点两下会漏过它
      const savingRef = useRef(false)
      // 本次挂载里已经由"对话文件链接"打开过文件：别拿上次的视图快照盖掉它
      const linkOpenRef = useRef(false)
      const viewRef = useRef(null)
      const pendingRestoreRef = useRef(null)
      const workspaceCwdRef = useRef('')

      // 开合只有一条路：panelOpen 信号。列自己的 × 收起、标题栏那颗「展开右栏」
      // 展开，两处改的是同一个值，这里负责把它翻成布局状态。没有定时器。
      useEffect(() => {
        if (!layout) return undefined
        const apply = () => {
          try {
            if (panelOpen.getSnapshot()) layout.openRightbar(true, false)
            else layout.closeRightbar()
          } catch (error) {
            log('开合失败', error)
          }
        }
        const unsubscribe = panelOpen.subscribe(apply)
        panelOpen.set(true)
        apply()
        return () => {
          unsubscribe()
          try {
            layout.closeRightbar()
          } catch (error) {
            /* 已经关了 */
          }
        }
      }, [layout])

      // 全屏是我们自己的事：官方的 fullscreen 表现形式绑在它自己的面板上
      // （绝对定位 + data-sidebar-right-panel），我们这列是栅格里的普通一列，
      // 调 layout.openRightbar(true, true) 只会让轨道塌掉 —— 表现就是"按了没反应"。
      // 所以这里只切一个本地状态，由 CSS 把这一列做成覆盖整个内容区的浮层。
      useEffect(() => {
        if (!fullscreen) return undefined
        const onKey = (event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            setFullscreen(false)
          }
        }
        document.addEventListener('keydown', onKey, true)
        return () => document.removeEventListener('keydown', onKey, true)
      }, [fullscreen])

      useEffect(
        () => () => {
          if (hintTimerRef.current !== null) clearTimeout(hintTimerRef.current)
          if (armedTimerRef.current !== null) clearTimeout(armedTimerRef.current)
        },
        [],
      )

      // 点别处关掉档位菜单
      useEffect(() => {
        if (!menuOpen) return undefined
        const onDocDown = (event) => {
          const target = event.target
          if (target && target.closest && target.closest('.fe-mode-btn, .fe-mode-menu')) return
          setMenuOpen(false)
        }
        document.addEventListener('mousedown', onDocDown)
        return () => document.removeEventListener('mousedown', onDocDown)
      }, [menuOpen])

      // 档位记忆：只存这一件事（键 fe-mode），不碰文件档的三个键
      useEffect(() => {
        try {
          localStorage.setItem(MODE_KEY, mode)
        } catch (error) {
          log('档位记忆失败', error)
        }
      }, [mode])

      // 会话晚于组件出现时，补上只属于根目录的那次加载
      useEffect(() => {
        if (rootSessionId === null && sessionId !== undefined) setRootSessionId(sessionId)
      }, [rootSessionId, sessionId])

      // 工作区切换才重建根目录；同工作区换会话是零成本的，树、预览、草稿都留着
      useEffect(() => {
        if (sessionId === undefined || rootSessionId === null) return
        if (!workspaceCwd || !currentWorkspaceCwd) return
        if (currentWorkspaceCwd !== workspaceCwd) setRootSessionId(sessionId)
      }, [currentWorkspaceCwd, rootSessionId, sessionId, workspaceCwd])

      const showHint = useCallback((text, isError) => {
        if (hintTimerRef.current !== null) clearTimeout(hintTimerRef.current)
        setHint(text)
        setHintIsError(!!isError)
        hintTimerRef.current = setTimeout(() => {
          hintTimerRef.current = null
          setHint((cur) => (cur === text ? null : cur))
          setHintIsError(false)
        }, HINT_MS)
      }, [])

      // ---------- 树里右键：复制绝对路径 ----------
      // 绝对路径 = 会话 cwd + 工作区相对路径。cwd 从 client 的 sessions 服务拿
      // （chat 打开文件时也是这么拿的）；拿不到 cwd 就只报一句。右键即复制，不弹菜单。
      const absolutePathOf = (path) => {
        const cwd = typeof getSessionCwd === 'function' ? getSessionCwd(sessionId) : ''
        if (typeof cwd !== 'string' || cwd === '') return ''
        const base = cwd.replace(/[\\/]+$/, '')
        if (path === '') return base
        const sep = base.includes('\\') ? '\\' : '/'
        return base + sep + String(path).replace(/^[\\/]+/, '').split(/[\\/]+/).join(sep)
      }

      const copyTreePathOf = (event, path) => {
        if (event && typeof event.preventDefault === 'function') event.preventDefault()
        if (event && typeof event.stopPropagation === 'function') event.stopPropagation()
        const text = absolutePathOf(typeof path === 'string' ? path : '')
        if (text === '') {
          showHint('拿不到绝对路径（会话 cwd 还没到）', true)
          return
        }
        copyToClipboard(text, () => showHint('已复制路径'), () => showHint('复制失败，请手动复制', true))
      }

      // 拉一层目录
      const loadLevel = useCallback(
        (path) => {
          if (!remote || sessionId === undefined) return
          setTree((cur) => {
            if (!cur || cur.loading.has(path)) return cur
            const loading = new Set(cur.loading)
            loading.add(path)
            return { ...cur, loading }
          })
          callList(remote, sessionId, path).then((res) => {
            setTree((cur) => {
              if (!cur) return cur
              const cache = new Map(cur.cache)
              const errors = Object.assign({}, cur.errors)
              const loading = new Set(cur.loading)
              loading.delete(path)
              if (res && !res.__error) {
                cache.set(path, sortEntries(withPaths(path, res && res.entries)))
                delete errors[path]
              } else {
                errors[path] = describeFailure(res)
              }
              return { ...cur, cache, errors, loading }
            })
          })
        },
        [remote, sessionId],
      )

      // 打开一个文件（kind 由扩展名决定；能不能读出来由服务端回答）
      // restore 只在"从工作区共享的视图快照恢复"时传入：editing / content / version
      const openPath = useCallback((path, restore) => {
        if (typeof path !== 'string' || path === '') return
        const name = pathPartsOf(path).name || path
        const kind = kindOf(name)
        const wantEditing = kind === 'text' && !!(restore && restore.editing)
        const draft =
          kind === 'text' && restore && typeof restore.content === 'string' ? restore.content : null
        // 草稿等读完磁盘、拿到当前磁盘版本后再落进 editor（版本冲突也在那一步判断）
        pendingRestoreRef.current =
          draft !== null || wantEditing
            ? {
                path,
                content: draft,
                version: restore && restore.version ? restore.version : null,
                editing: wantEditing,
              }
            : null
        setHint(null)
        setMediaTime(0)
        // 新开的文件从顶部开始；只有"从快照恢复"才把比例带回来（见下面的根目录探测）
        pendingDocRatio.current = null
        docRatioRef.current = 0
        setTree((cur) => (cur ? { ...cur, selected: path } : cur))
        setEditor({
          path,
          name,
          kind,
          state: 'loading',
          nonce: 0,
          text: '',
          url: null,
          size: 0,
          message: '',
          zoom: false,
          // 编辑相关的字段：只有文本会用到，其余类型保持"不可编辑"
          editing: wantEditing,
          baseline: null,
          version: restore && restore.version ? restore.version : null,
          saving: false,
          conflict: false,
        })
      }, [])
      openPathRef.current = openPath
      workspaceCwdRef.current = workspaceCwd

      // 根目录探测：'.' 是网关唯一接受的根地址（空串会被 inspect 拒掉），
      // 回来的 path 是 ''（工作区相对路径），树键就用它，发请求时再由 wirePath 换回 '.'。
      // 依赖里只放 rootSessionId：同工作区换会话不重建树、预览和编辑器。
      useEffect(() => {
        if (!remote || rootSessionId === null) return undefined
        let cancelled = false
        const nextWorkspaceCwd =
          typeof getSessionCwd === 'function' ? getSessionCwd(rootSessionId) || '' : ''
        // 工作区切换 / 手动重载前先把上一份视图快照落盘，再清空内存状态
        if (rootRef.current !== null && viewRef.current) {
          saveView(stateKeyOf(workspaceCwdRef.current, rootRef.current), viewRef.current)
        }
        viewRef.current = null
        pendingRestoreRef.current = null
        setWorkspaceCwd(nextWorkspaceCwd)
        setTree(null)
        setEditor(null)
        setFailure(null)
        setMediaTime(0)
        // 这次挂载从头算：对话里刚点的文件（若有）由信箱/订阅那边负责，不能算"已经打开过"
        linkOpenRef.current = false
        ;(async () => {
          let lastError = ''
          for (const candidate of ['.']) {
            const data = await callList(remote, rootSessionId, candidate)
            if (cancelled) return
            if (data && data.__error) {
              lastError = data.__error
              continue
            }
            const listed = data && typeof data.path === 'string' ? data.path : candidate === undefined ? '' : candidate
            // 树键就用 list 回的路径本身（相对工作区根，根目录是空串）：
            // list/read 都接受"相对工作区根"的路径，不需要再猜绝对路径。
            // 根节点的名字因此也拿不到 —— 显示"工作区"，不为了一个标题去加
            // 不可靠的 stat 往返（'' / '.' 都可能被拒）。
            const resolved = listed
            const rootLabel = listed ? (pathPartsOf(listed).name || listed) : ''
            const storageRoot = stateKeyOf(nextWorkspaceCwd, resolved)
            const cache = loadTreeCache(storageRoot)
            cache.set(resolved, sortEntries(withPaths(resolved, data && data.entries)))
            const expanded = new Set(loadExpanded(storageRoot) || [])
            expanded.add(resolved)
            const view = loadView(storageRoot)
            pendingTreeRatio.current = view && typeof view.treeRatio === 'number' ? view.treeRatio : null
            treeRestoredRef.current = false
            setTree({
              rootPath: resolved,
              rootLabel,
              workspaceCwd: nextWorkspaceCwd,
              expanded,
              cache,
              loading: new Set(),
              errors: {},
              selected: null,
            })
            // 对话里点了文件链接的话（信箱里有请求 / 订阅那边已经开过），
            // 它比"恢复上次看到哪"新——不要拿旧视图盖掉（WSL 版同一条规矩）
            if (!linkOpenRef.current && view && typeof view.path === 'string' && view.path && openPathRef.current) {
              openPathRef.current(view.path, {
                editing: !!view.editing,
                content: typeof view.content === 'string' ? view.content : null,
                version: view.version || null,
              })
              // 顺序要紧：openPath 会把比例清成"从顶部开始"，快照里的比例必须在它之后落回去
              pendingDocRatio.current = typeof view.docRatio === 'number' ? view.docRatio : null
            } else {
              pendingDocRatio.current = null
            }
            return
          }
          if (!cancelled) setFailure('读不到工作目录：' + (lastError || '未知原因'))
        })()
        return () => {
          cancelled = true
        }
      }, [remote, rootSessionId, reloadKey])

      // 缺缓存的展开目录自动补拉（含"刷新"把缓存清空之后）
      useEffect(() => {
        if (!tree) return
        for (const p of tree.expanded) {
          if (!tree.cache.has(p) && !tree.loading.has(p) && !tree.errors[p]) loadLevel(p)
        }
      }, [tree, loadLevel])

      // 目录缓存 + 展开状态：600ms 防抖落盘
      useEffect(() => {
        if (!tree) return undefined
        const rootPath = tree.rootPath
        const cache = tree.cache
        const expanded = tree.expanded
        const storageRoot = stateKeyOf(tree.workspaceCwd, rootPath)
        const timer = setTimeout(() => {
          saveTreeCache(storageRoot, cache)
          saveExpanded(storageRoot, expanded)
        }, SNAPSHOT_MS)
        return () => clearTimeout(timer)
      }, [tree && tree.rootPath, tree && tree.workspaceCwd, tree && tree.cache, tree && tree.expanded])

      // 视图快照：同一工作区共享一份（不按会话拆），600ms 防抖 + 卸载补一次。
      // 草稿只存"未保存"的正文（text !== baseline），内容只在读完磁盘、进入 ready 后才写。
      rootRef.current = tree ? tree.rootPath : null
      editorRef.current = editor
      const editorInRoot = !!(
        tree &&
        editor &&
        typeof editor.path === 'string' &&
        editor.path.indexOf(tree.rootPath) === 0
      )
      if (tree && !(editor && editor.state === 'loading')) {
        viewRef.current = {
          path: editorInRoot ? editor.path : null,
          editing: editorInRoot && !!editor.editing,
          content: editorInRoot && isDirty(editor) ? editor.text : null,
          version: editorInRoot ? editor.version || null : null,
          docRatio: editorInRoot ? docRatioRef.current : 0,
          treeRatio: treeRatioRef.current,
        }
      }
      useEffect(() => {
        if (!tree) return undefined
        const rootPath = tree.rootPath
        const storageRoot = stateKeyOf(tree.workspaceCwd, rootPath)
        const snapshot = viewRef.current
        const timer = setTimeout(() => {
          if (snapshot) saveView(storageRoot, snapshot)
        }, SNAPSHOT_MS)
        return () => clearTimeout(timer)
      }, [
        tree && tree.rootPath,
        tree && tree.workspaceCwd,
        editor && editor.path,
        editor && editor.editing,
        editor && editor.text,
        editor && editor.baseline,
        editor && editor.version,
        editor && editor.state,
      ])
      useEffect(
        () => () => {
          const rootPath = rootRef.current
          if (rootPath === null || !viewRef.current) return
          saveView(stateKeyOf(workspaceCwdRef.current, rootPath), viewRef.current)
        },
        [],
      )

      // 载入当前预览（path / kind / nonce 变化时重跑；state 不进依赖，免得把刚建好的 Blob URL 撤掉）
      useEffect(() => {
        const ed = editor
        if (!ed || !ed.path || !remote || sessionId === undefined) return undefined
        if (ed.state !== 'loading') return undefined
        let cancelled = false
        let createdUrl = null
        const path = ed.path
        const kind = ed.kind
        // 这次读取是不是在恢复共享视图里的未保存草稿（只对文本有效）
        const restore =
          pendingRestoreRef.current && pendingRestoreRef.current.path === path
            ? pendingRestoreRef.current
            : null
        // officeKit 是可选能力：Host 上拿不到它时，Office 预览退化成一句话。
        // 用 getter 而不是把它塞进依赖数组 —— 它的身份每次渲染都可能变，进依赖会变成无限转换。
        let officeKit = null
        try {
          officeKit =
            (typeof props.getOfficeKit === 'function' ? props.getOfficeKit() : null) ||
            (remote && remote.officeKit) ||
            null
        } catch (error) {
          officeKit = null
        }
        const finish = (patch) => {
          if (cancelled) return
          setEditor((cur) => (cur && cur.path === path ? Object.assign({}, cur, patch) : cur))
        }
        ;(async () => {
          try {
            if (kind === 'office') {
              // Office 家族（doc/docx、xls/xlsx、ppt/pptx、odt/ods/odp）：
              // Host 用 office-kit 转成 PDF 字节，这里当 PDF 显示（只读版面）
              if (!officeKit || typeof officeKit.render !== 'function') {
                finish({ state: 'unsupported', message: 'Office 转换不可用（Host 没有 office kit 服务）' })
                return
              }
              // priority 是必填枚举（'foreground' | 'background'），预览按 foreground；
              // 不传 signal：面板关掉时转换继续跑完，只是结果不再落进 UI。
              const converted = await officeKit.render(sessionId, path, 'foreground')
              if (cancelled) return
              if (!converted || converted.ok !== true) {
                finish({ state: 'error', message: officeFailure(converted) })
                return
              }
              const value = converted.value || {}
              const data = value.data
              if (!data || typeof data.byteLength !== 'number') {
                finish({ state: 'error', message: 'Office 转换没有返回内容' })
                return
              }
              createdUrl = URL.createObjectURL(new Blob([data], { type: 'application/pdf' }))
              finish({
                state: 'ready',
                url: createdUrl,
                size: typeof value.bytes === 'number' ? value.bytes : data.byteLength,
              })
              return
            }
            if (kind === 'text') {
              const parts = []
              let offset = 0
              let pages = 0
              let size = 0
              let version = null
              // 先取走"旧基线"（无论这次读成功还是失败都不再留着，免得下次误报）
              const previousBaseline = reloadCheckRef.current
              reloadCheckRef.current = null
              for (;;) {
                const res = await callRead(remote, sessionId, path, offset)
                if (cancelled) return
                if (res && res.__error) {
                  const fail = readFailure(res)
                  if (fail.tooLarge) finish({ state: 'too-large', size: null })
                  else finish({ state: 'error', message: fail.message })
                  return
                }
                if (pages === 0) {
                  size = res && typeof res.bytes === 'number' ? res.bytes : 0
                  version = res && typeof res.version === 'string' ? res.version : null
                  if (size > MAX_TEXT_BYTES) {
                    finish({ state: 'too-large', size })
                    return
                  }
                }
                parts.push(typeof res.text === 'string' ? res.text : '')
                pages += 1
                if (!res || res.eof || !res.lines || pages >= MAX_TEXT_PAGES) break
                offset = (res.offset || 1) + res.lines
              }
              const text = parts.join('\n')
              // 重新读取：读回来跟"旧基线"不一样 = 磁盘在这期间变过，先说一句再覆盖
              if (previousBaseline !== null && text !== previousBaseline) showHint('磁盘已变', true)
              const draft = restore && typeof restore.content === 'string' ? restore.content : null
              if (draft !== null) {
                const oldVersion = ed.version || null
                pendingRestoreRef.current = null
                if (previousBaseline === null) showHint('已恢复未保存草稿')
                // baseline 仍用当前磁盘内容；草稿文本来自共享视图快照，不落盘
                finish({
                  state: 'ready',
                  text: draft,
                  baseline: text,
                  version: oldVersion,
                  size,
                  conflict: oldVersion ? oldVersion !== version : true,
                  editing: true,
                })
              } else {
                if (restore) pendingRestoreRef.current = null
                // baseline = 这次读到的磁盘内容；editing 保持原样（重新读取不会把你踢出编辑态）
                finish({ state: 'ready', text, baseline: text, version, size, conflict: false })
              }
              return
            }
            const res = await callReadBytes(remote, sessionId, path)
            if (cancelled) return
            if (res && res.__error) {
              const fail = readFailure(res)
              if (fail.tooLarge) finish({ state: 'too-large', size: null })
              else finish({ state: 'error', message: fail.message })
              return
            }
            const data = res && res.data
            if (!data) {
              finish({ state: 'error', message: '读不到文件内容' })
              return
            }
            createdUrl = URL.createObjectURL(new Blob([data], { type: mimeOf(path) }))
            finish({
              state: 'ready',
              url: createdUrl,
              size: res && typeof res.bytes === 'number' ? res.bytes : data.byteLength || 0,
            })
          } catch (error) {
            if (cancelled) return
            finish({ state: 'error', message: String((error && error.message) || error) })
          }
        })()
        return () => {
          cancelled = true
          if (createdUrl) {
            try {
              URL.revokeObjectURL(createdUrl)
            } catch (error) {
              /* 忽略 */
            }
          }
        }
      }, [editor && editor.path, editor && editor.kind, editor && editor.nonce, sessionId, remote])

      // 树滚动比例：首次恢复（快照里的 treeRatio）只落一次
      useEffect(() => {
        if (treeRestoredRef.current || !tree) return
        const box = treeRef.current
        if (!box || !box.querySelector('[data-fe-path]')) return
        treeRestoredRef.current = true
        const r = pendingTreeRatio.current
        pendingTreeRatio.current = null
        if (typeof r === 'number') {
          box.scrollTop = r * Math.max(0, box.scrollHeight - box.clientHeight)
          treeRatioRef.current = r
        } else {
          treeRatioRef.current = ratioOf(box)
        }
      }, [tree])

      // 文档滚动比例：换文件 / 换成 ready 之后落一次
      useEffect(() => {
        if (pendingDocRatio.current === null) return
        const el = docRef.current
        if (!el) return
        const r = pendingDocRatio.current
        pendingDocRatio.current = null
        el.scrollTop = r * Math.max(0, el.scrollHeight - el.clientHeight)
        docRatioRef.current = r
        // 只读 ⇄ 编辑 也是"换了一个滚动容器"，同样按比例落一次
      }, [editor && editor.path, editor && editor.state, editor && editor.editing])

      // 定位：目录链展开完、目标行渲染出来才滚；已经看得见就不动
      useEffect(() => {
        if (revealPath === null) return
        const box = treeRef.current
        if (!box) return
        let row = null
        const all = box.querySelectorAll('[data-fe-path]')
        for (const el of all) {
          if (el.getAttribute('data-fe-path') === revealPath) {
            row = el
            break
          }
        }
        if (!row) {
          revealTriesRef.current += 1
          if (revealTriesRef.current > REVEAL_TRIES) setRevealPath(null)
          return
        }
        revealTriesRef.current = 0
        const y = row.offsetTop - box.offsetTop
        const height = row.offsetHeight || 0
        const visible = y >= box.scrollTop && y + height <= box.scrollTop + box.clientHeight
        if (!visible) box.scrollTop = Math.max(0, y)
        setRevealPath(null)
      }, [revealPath, tree])

      const toggleDir = useCallback((path) => {
        setTree((cur) => {
          if (!cur) return cur
          const expanded = new Set(cur.expanded)
          if (expanded.has(path)) expanded.delete(path)
          else expanded.add(path)
          return { ...cur, expanded }
        })
      }, [])

      // 折叠这一层以下的所有子孙目录（本级保持展开，缓存不动）
      const collapseBelow = useCallback((path) => {
        setTree((cur) => {
          if (!cur) return cur
          const self = trimTrailingSep(slashOf(path))
          const prefix = prefixUnder(path)
          const next = new Set()
          for (const p of cur.expanded) if (!isUnder(self, prefix, p)) next.add(p)
          if (cur.expanded.has(path)) next.add(path)
          return { ...cur, expanded: next }
        })
      }, [])

      // 刷新：只重扫已展开的目录（清掉它们的缓存，由上面的自动补拉重新取）
      const refresh = useCallback(() => {
        setTree((cur) => {
          if (!cur) return cur
          const expanded = new Set(cur.expanded)
          expanded.add(cur.rootPath)
          const cache = new Map(cur.cache)
          for (const p of expanded) cache.delete(p)
          return { ...cur, expanded, cache, loading: new Set(), errors: {} }
        })
      }, [])

      const revealInTree = useCallback(
        (path) => {
          setEditor(null)
          setHint(null)
          setMediaTime(0)
          const cur = tree
          if (!cur || typeof path !== 'string') return
          const dir = parentPathOf(path)
          const chain = dirChainFrom(cur.rootPath, dir)
          const hiddenInChain = chain.some((p) => p !== cur.rootPath && pathPartsOf(p).name.charAt(0) === '.')
          if (!showHidden && hiddenInChain) setShowHidden(true)
          const added = chain.filter((p) => !cur.expanded.has(p))
          if (added.length > 0) {
            const expanded = new Set(cur.expanded)
            for (const p of added) expanded.add(p)
            setTree(Object.assign({}, cur, { expanded }))
          }
          revealTriesRef.current = 0
          setRevealPath(dir === '' ? cur.rootPath : dir)
        },
        [tree, showHidden],
      )

      // ---------- 编辑与未保存的改动（规格 §3.9 / §6.2 骨架 3） ----------
      // 每帧把最新的武装态 / 脏状态放进 ref：事件回调与异步流程都读 ref，
      // 这样"保存中你又打字"这类竞态也能拿到当前值。
      armedRef.current = armed
      dirtyRef.current = isDirty(editor)

      const disarm = useCallback(() => {
        if (armedTimerRef.current !== null) {
          clearTimeout(armedTimerRef.current)
          armedTimerRef.current = null
        }
        setArmed(null)
      }, [])

      const arm = useCallback((action) => {
        if (armedTimerRef.current !== null) clearTimeout(armedTimerRef.current)
        setArmed(action)
        armedTimerRef.current = setTimeout(() => {
          armedTimerRef.current = null
          setArmed(null)
        }, ARM_MS)
      }, [])

      // 脏时要点两次，不脏就直接执行
      const guarded = useCallback(
        (action, run) => {
          if (!dirtyRef.current) {
            disarm()
            run()
            return
          }
          if (armedRef.current === action) {
            disarm()
            run()
            return
          }
          arm(action)
        },
        [arm, disarm],
      )

      // 你继续打字 = 你还在编辑：内容一变就撤销武装（免得几秒后误触真丢了）
      useEffect(() => {
        if (armedRef.current !== null) disarm()
      }, [editor && editor.text, disarm])

      // 进编辑态：md 也一样 —— 编辑只有一种形态（源码），只读态永远是渲染结果
      const enterEdit = useCallback(() => {
        disarm()
        pendingDocRatio.current = ratioOf(docRef.current)
        setEditor((cur) =>
          cur && cur.state === 'ready' ? Object.assign({}, cur, { editing: true, conflict: false }) : cur,
        )
      }, [disarm])

      // 保存：显式动作。写盘前先 stat 拿绝对路径（host 只改写已存在的普通文件）。
      // 冲突用"读文件时拿到的内容版本号"判定：文件在编辑期间被改过，就先亮
      // 「磁盘已变」，再点一次（按钮此时是实心警示色 = 覆盖磁盘）才真写。
      const saveEditor = useCallback(async () => {
        const ed = editorRef.current
        if (!ed || ed.state !== 'ready' || !ed.editing || ed.saving || savingRef.current) return
        disarm()
        if (!isDirty(ed)) {
          // 没有改动时点保存只是退出编辑，不写盘
          pendingDocRatio.current = ratioOf(docRef.current)
          setEditor((cur) => (cur ? Object.assign({}, cur, { editing: false, saving: false }) : cur))
          return
        }
        if (!remote || sessionId === undefined) {
          showHint('保存失败：没有会话', true)
          return
        }
        savingRef.current = true
        setEditor((cur) => (cur && cur.path === ed.path ? Object.assign({}, cur, { saving: true }) : cur))
        try {
          const info = await callStat(remote, sessionId, ed.path)
          if (!info || info.__error || typeof info.absolutePath !== 'string' || info.absolutePath === '') {
            throw new Error('拿不到绝对路径：' + ((info && info.__error) || 'stat 没有返回 absolutePath'))
          }
          if (!ed.conflict && ed.version && typeof info.version === 'string' && info.version !== ed.version) {
            setEditor((cur) =>
              cur && cur.path === ed.path ? Object.assign({}, cur, { saving: false, conflict: true }) : cur,
            )
            showHint('磁盘已变', true)
            return
          }
          const res = await fetch(WRITE_URL, {
            method: 'POST',
            headers: { 'content-type': 'application/json', [WRITE_HEADER]: '1' },
            body: JSON.stringify({ path: info.absolutePath, content: ed.text }),
          })
          let payload = null
          try {
            payload = await res.json()
          } catch (error) {
            payload = null
          }
          if (!res.ok || !payload || payload.ok !== true) {
            const message = (payload && payload.message) || '保存失败（HTTP ' + res.status + '）'
            setEditor((cur) => (cur && cur.path === ed.path ? Object.assign({}, cur, { saving: false }) : cur))
            showHint(message, true)
            return
          }
          // 写完再 stat 一次：把新版本号记下来，否则下一次保存会把"自己刚写的"当冲突
          const after = await callStat(remote, sessionId, ed.path)
          const nextVersion =
            after && !after.__error && typeof after.version === 'string' ? after.version : null
          const latest = editorRef.current
          const typed = !!(latest && latest.path === ed.path && latest.text !== ed.text)
          pendingDocRatio.current = ratioOf(docRef.current)
          setEditor((cur) => {
            if (!cur || cur.path !== ed.path) return cur
            return Object.assign({}, cur, {
              saving: false,
              conflict: false,
              baseline: ed.text, // 写下去的就是这一刻的内容
              version: nextVersion,
              editing: typed, // 保存期间又打字了：留在编辑态，别假装"已经全存好了"
            })
          })
          if (!typed) showHint('已保存')
        } catch (error) {
          setEditor((cur) => (cur && cur.path === ed.path ? Object.assign({}, cur, { saving: false }) : cur))
          showHint(String((error && error.message) || error), true)
        } finally {
          savingRef.current = false
        }
      }, [disarm, remote, sessionId, showHint])

      // 重新读取：既是"从磁盘重读"，也是"丢弃本地改动"（脏时由按钮走 armed 二次确认）
      const reloadEditor = useCallback(() => {
        const cur = editorRef.current
        const dirtyNow =
          !!cur && cur.state === 'ready' && typeof cur.text === 'string' && typeof cur.baseline === 'string' && cur.text !== cur.baseline
        reloadCheckRef.current = dirtyNow ? cur.baseline : null
        pendingRestoreRef.current = null
        disarm()
        setEditor((cur2) =>
          cur2 ? Object.assign({}, cur2, { state: 'loading', nonce: (cur2.nonce || 0) + 1, message: '' }) : cur2,
        )
      }, [disarm])

      // 树里点开另一个文件：脏时要先武装一次（"换文件"也是会丢改动的那类动作）
      const openEntry = useCallback(
        (entry) => {
          if (!entry || typeof entry.path !== 'string') return
          const cur = editorRef.current
          if (cur && cur.path !== entry.path && isDirty(cur)) {
            if (armedRef.current === 'open') {
              disarm()
              openPath(entry.path)
              return
            }
            arm('open')
            return
          }
          openPath(entry.path)
        },
        [arm, disarm, openPath],
      )

      // 消费"对话里点文件链接"的请求（来自 fileOpenMailbox）。
      // 口径与树里点文件一致：有未保存改动时先武装一次（3 秒内再点才真换），不脏就直接换。
      const consumeFileOpen = useCallback(() => {
        const request = fileOpenMailbox.takeFor(sessionId)
        if (!request) return false
        const cur = editorRef.current
        if (cur && cur.path !== request.path && isDirty(cur)) {
          if (armedRef.current !== 'open') {
            arm('open')
            return false
          }
          disarm()
        }
        linkOpenRef.current = true
        panelOpen.set(true)
        setMode('files')
        openPath(request.path)
        return true
      }, [arm, disarm, openPath, sessionId])

      // 订阅信箱 + 挂载时先消费一次（面板收起着也攒得住，见 fileOpenMailbox 注释）
      useEffect(() => {
        const unsubscribe = fileOpenMailbox.subscribe(() => {
          consumeFileOpen()
        })
        consumeFileOpen()
        return unsubscribe
      }, [consumeFileOpen])

      const copyTimecode = useCallback(() => {
        const el = mediaRef.current
        const t = el && typeof el.currentTime === 'number' ? el.currentTime : mediaTime
        const text = fmtTimecode(t)
        copyToClipboard(text, () => showHint('已复制 ' + text), () => showHint('复制失败', true))
      }, [mediaTime, showHint])

      // HTML：在系统浏览器的新窗口里打开。发出去的是 HTTP 地址（Host 直出原文），
      // 响应带 CSP sandbox → 脚本能跑，但页面是不透明源，读不到 GUI 的同源数据。
      const openInBrowser = useCallback(async () => {
        const ed = editorRef.current
        if (!ed || typeof ed.path !== 'string') return
        if (!remote || sessionId === undefined) {
          showHint('拿不到绝对路径', true)
          return
        }
        const info = await callStat(remote, sessionId, ed.path)
        if (!info || info.__error || typeof info.absolutePath !== 'string' || info.absolutePath === '') {
          showHint('拿不到绝对路径', true)
          return
        }
        const url = location.origin + '/rightbar-browsers/raw?path=' + encodeURIComponent(info.absolutePath)
        try {
          window.open(url, '_blank', 'noopener,noreferrer')
        } catch (error) {
          showHint('打开失败：' + String((error && error.message) || error), true)
        }
      }, [remote, sessionId, showHint])

      const collapseColumn = useCallback(() => {
        // 只改信号：布局由上面那个 effect 统一报告，标题栏那颗按钮也就跟着回来
        panelOpen.set(false)
      }, [])

      const onTreeScroll = () => {
        treeRatioRef.current = ratioOf(treeRef.current)
      }
      const onDocScroll = () => {
        docRatioRef.current = ratioOf(docRef.current)
      }

      // ---------- 标题行 ----------
      const currentMode = MODES.find((item) => item.id === mode) || MODES[0]
      const headEl = h(
        'div',
        { className: 'fe-head' },
        h(
          'button',
          {
            type: 'button',
            className: 'fe-mode-btn' + (menuOpen ? ' is-open' : ''),
            title: '切换侧边栏内容',
            'aria-haspopup': 'menu',
            'aria-expanded': menuOpen ? 'true' : 'false',
            onClick: () => setMenuOpen((open) => !open),
          },
          h('span', { className: 'fe-mode-icon' }, h(Icon, { name: currentMode.icon, size: 16 })),
          h('span', null, currentMode.label),
          h(Icon, { name: menuOpen ? 'chevronDown' : 'chevronRight', size: 14 }),
        ),
        h(
          'div',
          { className: 'fe-head-corner' },
          h(
            'div',
            { className: 'fe-head-actions' },
            mode === 'files'
              ? h(
                'button',
                {
                  className: 'fe-round-btn' + (showHidden ? ' is-on' : ''),
                  title: showHidden ? '隐藏隐藏文件' : '显示隐藏文件',
                  'aria-label': '显示隐藏文件',
                  'aria-pressed': showHidden ? 'true' : 'false',
                  onClick: () => setShowHidden((v) => !v),
                },
                h(Icon, { name: 'eye', size: 16 }),
              )
              : null,
            mode === 'sessions'
              ? null
              : h(
                'button',
                {
                  className: 'fe-round-btn',
                  title: '刷新',
                  'aria-label': '刷新',
                  onClick: () => {
                    if (mode === 'files') refresh()
                    else setReposReloadKey((key) => key + 1)
                  },
                },
                h(Icon, { name: 'refresh', size: 16 }),
              ),
          ),
          h(
            'button',
            { className: 'fe-round-btn', title: '收起侧边栏', 'aria-label': '收起右侧边栏', onClick: collapseColumn },
            h(Icon, { name: 'close', size: 16 }),
          ),
        ),
      )

      // ---------- 树 ----------
      const renderTree = () => {
        if (sessionId === undefined) return h('div', { className: 'fe-empty' }, '等待会话…')
        if (failure) return h('div', { className: 'fe-empty', style: { color: 'var(--fe-err)' } }, failure)
        if (!tree) return h('div', { className: 'fe-empty' }, '读取工作目录…')

        const rootPath = tree.rootPath
        const rootOpen = tree.expanded.has(rootPath)
        const rows = [
          h(
            'div',
            {
              key: 'root',
              className: 'fe-row fe-row-root',
              style: { paddingLeft: TREE_BASE_LEFT },
              'data-fe-path': rootPath,
              title: rootPath || '工作区根目录',
              onClick: () => toggleDir(rootPath),
              onContextMenu: (event) => copyTreePathOf(event, rootPath),
            },
            h(
              'span',
              { className: 'fe-chevron' },
              h(Icon, { name: rootOpen ? 'chevronDown' : 'chevronRight', size: 12 }),
            ),
            h('span', { className: 'fe-node-icon fe-node-dir' }, h(Icon, { name: 'folder', size: 16 })),
            h('span', { className: 'fe-node-name', title: rootPath || '工作区根目录' }, tree.rootLabel || '<workspace>'),
            tree.loading.has(rootPath) ? h('span', { className: 'fe-node-loading' }, '…') : null,
            hasExpandedBelow(tree.expanded, rootPath)
              ? h(
                  'button',
                  {
                    className: 'fe-collapse-btn',
                    title: '折叠以下所有目录',
                    'aria-label': '折叠以下所有目录',
                    onClick: (event) => {
                      event.stopPropagation()
                      collapseBelow(rootPath)
                    },
                  },
                  h(Icon, { name: 'chevronDoubleUp', size: 16 }),
                )
              : null,
          ),
        ]

        if (rootOpen) {
          const children = tree.cache.get(rootPath)
          if (children) {
            for (const child of children) {
              if (!showHidden && child.name.charAt(0) === '.') continue
              rows.push(
                h(TreeNode, {
                  key: child.path,
                  entry: child,
                  depth: 1,
                  tree,
                  showHidden,
                  onToggle: toggleDir,
                  onOpen: (entry) => openEntry(entry),
                  onCollapse: collapseBelow,
                  onContextMenu: copyTreePathOf,
                }),
              )
            }
          } else if (!tree.loading.has(rootPath) && tree.errors[rootPath]) {
            rows.push(
              h(
                'div',
                { key: '__err', className: 'fe-node-error', style: { paddingLeft: TREE_BASE_LEFT + TREE_INDENT } },
                tree.errors[rootPath],
              ),
            )
          }
        }
        return rows
      }

      // ---------- 预览 ----------
      const renderPreview = () => {
        const ed = editor
        const ready = ed.state === 'ready'
        const kinds = ed.kind
        const dirty = isDirty(ed)
        // 标题行那句灰字只有一个位置，按"最急"的排：等你确认 > 磁盘已变 > 一次性提示
        const hintText = armed ? '修改未保存' : ed.conflict ? '磁盘已变' : hint
        const hintErr = !armed && !ed.conflict && !!hint && hintIsError

        const previewHead = h(
          'div',
          { className: 'fe-editor-head' },
          h('span', { className: 'fe-editor-name', title: ed.path }, ed.name),
          hintText ? h('span', { className: 'fe-head-hint' + (hintErr ? ' fe-err' : '') }, hintText) : null,
          // 编辑 / 保存：同一格，左边第一个（"我能对这个文件做什么"）。
          // 颜色即状态：编辑态有改动 = 蓝（等着你保存）；没改动 = 默认灰（点了只是退出）；
          // 冲突 = 实心警示色，含义是"这一下是覆盖磁盘"。
          kinds === 'text' && ready
            ? h(
                'button',
                {
                  className:
                    'fe-iconbtn' +
                    (ed.editing ? (ed.conflict ? ' fe-armed' : dirty ? ' fe-iconbtn-on' : '') : ''),
                  title: ed.editing
                    ? ed.conflict
                      ? '覆盖磁盘上的文件'
                      : ed.saving
                        ? '保存中…'
                        : dirty
                          ? '保存'
                          : '退出编辑'
                    : isMarkdown(ed.name)
                      ? '编辑源码'
                      : '编辑',
                  'aria-label': ed.editing ? '保存' : '编辑',
                  onClick: () => (ed.editing ? saveEditor() : enterEdit()),
                },
                h(Icon, { name: ed.editing ? 'checkOutline' : 'pencilOutline', size: 16 }),
              )
            : null,
          // Office 转换出来的 PDF 是只读的：同一格放"划掉的铅笔"，按不动、悬浮不给反馈
          kinds === 'office' && ready
            ? h(
                'span',
                {
                  className: 'fe-iconbtn fe-iconbtn-static',
                  title: '只读：Office 文档转成的版面，不能在面板里改（要改请用原程序）',
                  'aria-label': '只读预览',
                },
                h(Icon, { name: 'pencilOffOutline', size: 16 }),
              )
            : null,
          kinds === 'image' && ready
            ? h(
                'button',
                {
                  className: 'fe-iconbtn' + (ed.zoom ? ' fe-iconbtn-on' : ''),
                  title: ed.zoom ? '适应宽度' : '原始尺寸（1:1）',
                  'aria-label': '切换缩放',
                  onClick: () => setEditor((cur) => (cur ? Object.assign({}, cur, { zoom: !cur.zoom }) : cur)),
                },
                h(Icon, { name: ed.zoom ? 'arrowCollapse' : 'arrowExpand', size: 16 }),
              )
            : null,
          (kinds === 'video' || kinds === 'audio') && ready
            ? h(
                'button',
                {
                  className: 'fe-iconbtn',
                  title: '复制当前时间码 ' + fmtTimecode(mediaTime),
                  'aria-label': '复制当前时间码',
                  onClick: copyTimecode,
                },
                h(Icon, { name: 'clockOutline', size: 16 }),
              )
            : null,
          // HTML：面板里仍按源码显示（要能改），另外给一个"在浏览器中打开"的出口
          kinds === 'text' && ready && isHtmlName(ed.name)
            ? h(
                'button',
                {
                  className: 'fe-iconbtn',
                  title: '在浏览器中打开（新窗口，隔离运行）',
                  'aria-label': '在浏览器中打开',
                  onClick: openInBrowser,
                },
                h(Icon, { name: 'openInNew', size: 16 }),
              )
            : null,
          (kinds !== 'video' && kinds !== 'audio') && ready
            ? h(
                'button',
                {
                  className: 'fe-iconbtn' + (fullscreen ? ' fe-iconbtn-on' : ''),
                  title: fullscreen ? '退出全屏' : '全屏',
                  'aria-label': fullscreen ? '退出全屏' : '全屏',
                  onClick: () => setFullscreen((value) => !value),
                },
                h(Icon, { name: fullscreen ? 'fullscreenExit' : 'fullscreen', size: 16 }),
              )
            : null,
          h(
            'button',
            {
              className: 'fe-iconbtn' + (armed === 'reload' ? ' fe-armed' : ''),
              title: dirty ? '重新读取文件（会丢弃未保存的修改）' : '重新读取文件',
              'aria-label': '重新读取文件',
              onClick: () => guarded('reload', reloadEditor),
            },
            h(Icon, { name: 'refresh', size: 16 }),
          ),
          // 返回 = 回文件树 + 定位到这个文件；脏时必须点两次（它同时是文档态唯一的出口）
          h(
            'button',
            {
              className: 'fe-iconbtn' + (armed === 'return' ? ' fe-armed' : ''),
              title: dirty ? '返回文件树（会丢弃未保存的修改）' : '返回文件树（定位到这个文件）',
              'aria-label': '返回文件树',
              onClick: () => guarded('return', () => revealInTree(ed.path)),
            },
            h(Icon, { name: 'chevronLeft', size: 18 }),
          ),
        )

        let body = null
        if (ed.state === 'loading') body = h('div', { className: 'fe-editor-msg' }, '加载中…')
        else if (ed.state === 'error') body = h('div', { className: 'fe-editor-msg fe-err' }, ed.message || '读取失败')
        else if (ed.state === 'too-large') {
          body = h(
            'div',
            { className: 'fe-editor-msg' },
            '文件过大' + (ed.size ? '（' + fmtSize(ed.size) + '）' : '') + '，不支持预览',
          )
        } else if (ed.state === 'unsupported') {
          body = h('div', { className: 'fe-editor-msg' }, ed.message || '暂不支持预览')
        } else if (kinds === 'office') {
          // 转换出来的 PDF：跟 PDF 预览同一套摆放（浏览器自带阅读器里看）
          body = h(
            'div',
            { className: 'fe-video-wrap' },
            h(
              'div',
              { className: 'fe-video-stage' },
              h('embed', { className: 'fe-pdf', type: 'application/pdf', src: pdfSrc(ed.url) }),
            ),
            h(
              'div',
              { className: 'fe-video-bar' },
              h('span', null, '若这里是空白，说明当前浏览器没有内置 PDF 阅读器'),
              h('a', { className: 'fe-video-btn', href: ed.url, target: '_blank', rel: 'noreferrer' }, '新窗口打开'),
            ),
          )
        } else if (kinds === 'image') {
          body = h(
            'div',
            { className: 'fe-image-wrap' + (ed.zoom ? ' fe-image-zoom' : ''), ref: docRef, onScroll: onDocScroll },
            h('img', {
              className: 'fe-image',
              src: ed.url,
              alt: ed.name,
              title: ed.name,
              onError: () =>
                setEditor((cur) =>
                  cur && cur.path === ed.path ? Object.assign({}, cur, { state: 'error', message: '图像显示失败（格式不支持或文件过大）' }) : cur,
                ),
            }),
          )
        } else if (kinds === 'video') {
          body = h(
            'div',
            { className: 'fe-video-wrap' },
            h(
              'div',
              { className: 'fe-video-stage' },
              h(
                'video',
                {
                  className: 'fe-video',
                  ref: mediaRef,
                  src: ed.url,
                  controls: true,
                  preload: 'metadata',
                  playsInline: true,
                  onTimeUpdate: (event) => setMediaTime(event.currentTarget.currentTime || 0),
                  onSeeked: (event) => setMediaTime(event.currentTarget.currentTime || 0),
                  onError: () =>
                    setEditor((cur) =>
                      cur && cur.path === ed.path
                        ? Object.assign({}, cur, { state: 'error', message: '视频播放失败（编码不支持，或该文件不是有效视频）' })
                        : cur,
                    ),
                },
              ),
            ),
          )
        } else if (kinds === 'audio') {
          body = h(
            'div',
            { className: 'fe-audio-wrap' },
            h(
              'div',
              { className: 'fe-audio-stage' },
              h('audio', {
                className: 'fe-audio',
                ref: mediaRef,
                src: ed.url,
                controls: true,
                preload: 'metadata',
                onTimeUpdate: (event) => setMediaTime(event.currentTarget.currentTime || 0),
                onSeeked: (event) => setMediaTime(event.currentTarget.currentTime || 0),
                onError: () =>
                  setEditor((cur) =>
                    cur && cur.path === ed.path
                      ? Object.assign({}, cur, { state: 'error', message: '音频无法播放（编码不支持，或该文件不是有效音频）' })
                      : cur,
                  ),
              }),
            ),
          )
        } else if (kinds === 'pdf') {
          body = h(
            'div',
            { className: 'fe-video-wrap' },
            h('div', { className: 'fe-video-stage' }, h('embed', { className: 'fe-pdf', type: 'application/pdf', src: pdfSrc(ed.url) })),
            h(
              'div',
              { className: 'fe-video-bar' },
              h('span', null, '若这里是空白，说明当前浏览器没有内置 PDF 阅读器'),
              h('a', { className: 'fe-video-btn', href: ed.url, target: '_blank', rel: 'noreferrer' }, '新窗口打开'),
            ),
          )
        } else if (kinds === 'font') {
          body = h(
            'div',
            { className: 'fe-font-wrap' },
            h('style', {
              dangerouslySetInnerHTML: {
                __html: '@font-face{font-family:"fe-preview-font";src:url("' + ed.url + '");}',
              },
            }),
            h('div', { className: 'fe-font-name' }, ed.name),
            h('div', { className: 'fe-font-sample fe-font-1' }, '人工智能协作系统 AICS'),
            h('div', { className: 'fe-font-sample fe-font-2' }, '永和九年，岁在癸丑，暮春之初'),
            h('div', { className: 'fe-font-sample fe-font-3' }, '0123456789 · ABCDEFG · ￥1,234.56'),
            h('div', { className: 'fe-font-sample fe-font-4' }, 'abcdefghijklmnopqrstuvwxyz0123456789'),
          )
        } else {
          const lang = hlLangFor(ed.name)
          if (ed.editing) {
            // 编辑只有一种形态：纯文本 textarea（md 也是改源码，只读态永远是渲染结果）
            body = h('textarea', {
              className: 'fe-editor-textarea',
              ref: docRef,
              onScroll: onDocScroll,
              spellCheck: false,
              value: ed.text || '',
              onChange: (event) =>
                setEditor((cur) =>
                  cur && cur.path === ed.path ? Object.assign({}, cur, { text: event.target.value }) : cur,
                ),
            })
          } else if (isMarkdown(ed.name)) {
            let html = ''
            try {
              html = renderMarkdown(ed.text || '')
            } catch (error) {
              log('markdown 渲染失败，退回纯文本', error)
              html = escapeHtml(ed.text || '')
            }
            body = h('div', {
              className: 'fe-md',
              ref: docRef,
              onScroll: onDocScroll,
              dangerouslySetInnerHTML: { __html: html },
            })
          } else if (lang) {
            let html = ''
            try {
              html = highlight(ed.text || '', lang)
            } catch (error) {
              log('高亮失败，退回纯文本', error)
              html = escapeHtml(ed.text || '')
            }
            body = h('pre', {
              className: 'fe-preview-plain fe-hl lang-' + lang,
              ref: docRef,
              onScroll: onDocScroll,
              dangerouslySetInnerHTML: { __html: html },
            })
          } else {
            body = h('pre', { className: 'fe-preview-plain', ref: docRef, onScroll: onDocScroll }, ed.text || '')
          }
        }

        return h('div', { className: 'fe-preview-body' }, previewHead, body)
      }

      if (props.canShow === false) return null

      const menuEl = menuOpen
        ? h(
          'div',
          { className: 'fe-mode-menu', role: 'menu' },
          MODES.map((item) => h(
            'div',
            {
              key: item.id,
              className: 'fe-mode-item' + (mode === item.id ? ' is-current' : ''),
              role: 'menuitemradio',
              'aria-checked': mode === item.id ? 'true' : 'false',
              onClick: () => {
                setMode(item.id)
                setHint(null)
                setMenuOpen(false)
              },
            },
            h('span', { className: 'fe-mode-item-label' }, item.label),
          )),
        )
        : null

      const previewing = mode === 'files' && !!editor

      // 预览时标题行让位（WSL 版是外壳的 headless 协议）：整列顶部换成预览自己的那一行，
      // 不是把预览头排在标题行下面。
      return h(
        'div',
        {
          className:
            'fe-panel fe-col'
            + (dark ? ' fe-theme-dark' : '')
            + (previewing ? ' fe-panel-previewing' : '')
            + (fullscreen ? ' fe-fullscreen' : ''),
        },
        previewing ? null : headEl,
        previewing ? null : menuEl,
        mode === 'repos'
          ? h(RepoBrowser, { reloadKey: reposReloadKey })
          : mode === 'sessions'
            ? h(CostBrowser, {})
            : h('div', { className: 'fe-tree', ref: treeRef, onScroll: onTreeScroll }, renderTree()),
        previewing ? renderPreview() : null,
        !previewing && hint
          ? h('span', {
            className: 'fe-toast' + (hintIsError ? ' fe-err' : ''),
            role: 'status',
            'aria-live': 'polite',
            title: hint,
          }, hint)
          : null,
      )
    }

    // ---------- 标题栏入口 ----------
    // 会话标题栏右上角那颗「展开右栏」：座位是 single，我们用 priority -1 遮蔽官方那颗
    // （它读官方 store，我们接管右栏后那个 store 永远不会变，所以它不会自己回来）。
    // 形状照官方：同一个 Button + 镜像的侧栏图标；拨的是我们自己的 panelOpen。
    function ExpandEntry() {
      const open = useSyncExternalStore(panelOpen.subscribe, panelOpen.getSnapshot, panelOpen.getSnapshot)
      if (open) return null
      const onClick = () => panelOpen.set(true)
      const Button = primitives && primitives.Button
      const Glyph = primitives && primitives.IconPanelLeftOutlineRegular
      if (Button) {
        return h(
          Button,
          {
            size: 'sm',
            'aria-label': '展开右栏',
            'data-rightbar-browsers-expand': '',
            onClick,
          },
          Glyph ? h(Glyph, null) : h(Icon, { name: 'chevronLeft', size: 16 }),
        )
      }
      return h(
        'button',
        {
          type: 'button',
          'aria-label': '展开右栏',
          'data-rightbar-browsers-expand': '',
          onClick,
          style: {
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: '28px', height: '28px', padding: 0,
            border: 'none', borderRadius: '28px', background: 'transparent',
            color: 'inherit', cursor: 'pointer',
          },
        },
        h(Icon, { name: 'chevronLeft', size: 16 }),
      )
    }

    // ---------- 插件 ----------
    function apply(ctx) {
      const styleEl = document.createElement('style')
      styleEl.dataset.plugin = 'rightbar-browsers'
      styleEl.textContent = CSS
      document.head.appendChild(styleEl)
      ctx.effect(
        () => () => {
          styleEl.remove()
        },
        'rightbar-browsers: styles',
      )

      // 全插件只有一个分钟 timer：余额和输入框今日本会话费用都订阅 minuteTick。
      ctx.effect(() => {
        const timer = setInterval(() => minuteTick.bump(), MINUTE_REFRESH_MS)
        return () => clearInterval(timer)
      }, 'rightbar-browsers: minute tick')

      // officeKit：Host 上装了转换组件（office-kit）才存在。用 ctx.inject 的
      // "可用即注入"形式拿它，而不是写进顶层 inject —— 写死的话缺服务时整个插件
      // 停在 pending，整列都出不来；现在的退化只是 Word 预览报一句"转换不可用"。
      let officeKit = null
      ctx.inject(['remote', 'remote.officeKit'], (scope) => {
        try {
          officeKit = (scope.remote && scope.remote.officeKit) || null
        } catch (error) {
          officeKit = null
        }
        scope.effect(
          () => () => {
            officeKit = null
          },
          'rightbar-browsers: officeKit',
        )
      })

      ctx.inject(['sidebarRight'], (scope) => {
        try {
          const sidebarRight = scope.sidebarRight
          if (!sidebarRight || typeof sidebarRight.openResource !== 'function') return
          const previousOpen = sidebarRight.openResource
          const previousTab = typeof sidebarRight.openTab === 'function' ? sidebarRight.openTab : null
          const hookedOpen = function (address, options) {
            const file = fileAddressOf(address)
            if (file !== null) {
              const params = (options && options.params) || {}
              fileOpenMailbox.post(file.sessionId, file.path, params.line)
              // 面板可能收起着：我们的 Column 还没挂载，没人替我们报 layout，这里先报。
              // （Column 挂载后也会自己报一次，幂等。）
              try {
                panelOpen.set(true)
                if (ctx.layout && typeof ctx.layout.openRightbar === 'function') ctx.layout.openRightbar(true, false)
              } catch (error) {
                log('展开右栏失败', error)
              }
              return undefined
            }
            return previousOpen.call(sidebarRight, address, options)
          }
          // 外链：chat 默认 linkOpening='sidebar'，会开官方 browser 标签；那个标签树也被我们挡着。
          // 退回 WSL 时的行为——用系统新窗口打开。
          const hookedTab = function (kind, options) {
            if (kind === 'browser') {
              const url = options && options.params && options.params.url
              if (typeof url === 'string' && url !== '') {
                try {
                  window.open(url, '_blank', 'noopener,noreferrer')
                } catch (error) {
                  log('打开外链失败', error)
                }
                return undefined
              }
            }
            return previousTab ? previousTab.call(sidebarRight, kind, options) : undefined
          }
          sidebarRight.openResource = hookedOpen
          if (previousTab !== null) sidebarRight.openTab = hookedTab
          scope.effect(() => () => {
            if (sidebarRight.openResource === hookedOpen) sidebarRight.openResource = previousOpen
            if (previousTab !== null && sidebarRight.openTab === hookedTab) sidebarRight.openTab = previousTab
          }, 'rightbar-browsers: sidebarRight hook')
          log('sidebarRight.openResource / openTab 已接管（文件 → 本插件预览；browser → 系统窗口）')
        } catch (error) {
          log('接管 sidebarRight 失败', error)
        }
      })

      // 会话 cwd：右键"复制路径"要拼出绝对路径。client 的 sessions 服务里每一行都有 cwd
      // （chat 打开文件也是这么拿的）。同样走"可用即注入"，拿不到就只给相对路径。
      let sessionsService = null
      ctx.inject(['sessions'], (scope) => {
        try {
          const service = scope.sessions
          sessionsService = service && service.list && typeof service.list.getSnapshot === 'function' ? service : null
        } catch (error) {
          sessionsService = null
        }
        scope.effect(() => () => { sessionsService = null }, 'rightbar-browsers: sessions')
      })
      const getSessionCwd = (id) => {
        try {
          if (!sessionsService || typeof id !== 'string' || id === '') return ''
          const snapshot = sessionsService.list.getSnapshot()
          const row = snapshot && snapshot.byId ? snapshot.byId[id] : null
          return row && typeof row.cwd === 'string' ? row.cwd : ''
        } catch (error) {
          return ''
        }
      }

      // 输入框下面的账户余额：读官方 Account 设置页用的同一个 Remote，只认登录账号的充值钱包。
      // 账号服务可选：当前组合没有 accountUi 时余额保持空白，右栏和本会话费用照常工作。
      // 余额在建立时读一次，之后每分钟轮询；登录状态变化时立即重读。
      ctx.inject(['remote', 'remote.account', 'accountUi', 'locale'], (scope) => {
        try {
          const accountUi = scope.accountUi
          const remote = scope.remote
          const locale = scope.locale
          if (!accountUi || !remote || !remote.account || typeof remote.account.getBalance !== 'function') return
          let disposed = false
          let generation = 0
          let inFlight = null
          const invalidate = () => {
            generation += 1
            inFlight = null
            accountBalance.setText('')
          }
          const refresh = async () => {
            if (disposed) return
            const state = accountUi.getSnapshot()
            if (!state || state.failed || !state.view || state.view.status !== 'credential-stored') {
              invalidate()
              return
            }
            if (inFlight) return inFlight
            const requestGeneration = ++generation
            const request = (async () => {
              try {
                const metadata = accountUi.clientMetadata(locale.getSnapshot().active)
                const value = unwrap(await remote.account.getBalance(metadata))
                if (disposed || requestGeneration !== generation) return
                if (!value || value.__error || value.status !== 'ready') {
                  accountBalance.setText('')
                  return
                }
                accountBalance.setText(formatAccountBalance(value.value))
              } catch (error) {
                if (!disposed && requestGeneration === generation) accountBalance.setText('')
              }
            })()
            inFlight = request
            try { await request } finally { if (inFlight === request) inFlight = null }
            return request
          }
          scope.on('account-ui/change', (state, reset) => {
            if (!state || state.failed || !state.view || state.view.status !== 'credential-stored') {
              invalidate()
              return
            }
            if (reset) {
              invalidate()
              void refresh()
            }
          })
          scope.effect(() => {
            const unsubscribe = minuteTick.subscribe(() => { void refresh() })
            void refresh()
            return () => {
              unsubscribe()
              disposed = true
              invalidate()
            }
          }, 'rightbar-browsers: account balance')
        } catch (error) {
          log('账户余额初始化失败')
        }
      })

      ctx.slots.inject('rightbar', () =>
        ctx.slots.register(
          {
            name: 'rightbar',
            priority: -1,
            inject: () => ({
              layout: ctx.layout,
              remote: ctx.remote,
              uiSession: ctx.uiSession,
              // officeKit 走"可用即注入"：顶层 inject 写死它的话，Host 上没这个服务时
              // 整个插件会停在 pending —— 整列都出不来，而 Word 预览只是其中一个功能。
              getOfficeKit: () => officeKit,
              getSessionCwd,
            }),
          },
          Column,
        ),
      )

      // 标题栏那颗入口：遮蔽官方 ExpandButton（它绑的是官方 store，接管后不会工作）
      ctx.slots.inject('conversation.session.header.corner', () =>
        ctx.slots.register(
          { name: 'conversation.session.header.corner', priority: -1 },
          ExpandEntry,
        ),
      )

      // 输入框下面的今日本会话费用：只排一行字，放在官方 activity/usage 两颗之后。
      ctx.slots.inject('conversation.composer.dock', () =>
        ctx.slots.register(
          { name: 'conversation.composer.dock', id: 'session-cost', order: 2 },
          ComposerCostPill,
        ),
      )
    }

    return {
      inject: ['slots', 'layout', 'remote', 'remote.workspaceFiles', 'uiSession'],
      apply,
    }
  },
})
