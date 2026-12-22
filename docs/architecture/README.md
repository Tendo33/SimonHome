# 架构

## 地图

```text
index.html ── 内容唯一来源（卡片、文案、图标引用）
  ├─ 首帧内联脚本：主题、入场状态（app.js 之前运行）
  ├─ static/css/root.css   设计与动效 token（浅色、深色）
  ├─ static/css/style.css  全部样式
  └─ static/js/script.js   入口
        └─ app.js          装配层，唯一认识所有功能的模块
              └─ features/*.js
                    └─ platform.js  媒体查询、CSS token
404.html ── 自包含错误页（只共享主题规则）
nginx.conf / Dockerfile ── 托管与缓存：HTML 不缓存，/static/ immutable 一年
```

依赖只能向下。功能之间仅允许两条边：`copy-email → toast`、`launcher → catalog`。
由 `tests/architecture.test.js` 检查。

## 功能模块

统一接口：`setupX(window, document, …)`，自己找节点、自己绑事件。

| 模块 | 职责 |
| --- | --- |
| theme | 主题状态、切换与圆形扩散 |
| catalog | 从卡片 DOM 读出条目列表 |
| launcher | ⌘K 搜索弹窗与过滤排序 |
| section-nav | 分区导航滑块、scrollspy、回顶 |
| snake | 贡献图加载、清洗、播放控制 |
| image-preview | 二维码预览 `<dialog>` |
| mobile-menu | 窄屏侧栏抽屉 |
| copy-email / toast | 复制邮箱与提示 |
| loading / typewriter / scroll-reveal | 首屏与分区入场 |
| card-pointer / parallax | 指针按压、高光、背景视差 |

## 状态归属

| 状态 | 所有者 | 存放处 |
| --- | --- | --- |
| 主题 | theme | `localStorage.themeState`、`html[data-theme]`；首帧脚本只读 |
| 页面就绪 | loading（首帧脚本 4s 兜底） | `html.is-ready` |
| 分区显现 | scroll-reveal | `html.reveal-ready`、`.is-visible`、`--i` |
| 当前分区、页头离屏 | section-nav | `.is-active`、`html.is-header-off` |
| 抽屉开合 | mobile-menu | `.simon-left.active` |
| 弹窗开合 | image-preview、launcher | 原生 `dialog[open]` |
| 贪吃蛇播放意图 | snake | 模块闭包，不持久化 |

## 自动化约束

| 规则 | 测试 |
| --- | --- |
| 分层、无环、不直接读 token 或 `window` | `architecture.test.js` |
| 引用带当前版本、文件存在、无孤儿资源、镜像边界 | `assets.test.js` |
| 首帧脚本与 theme.js 判定一致 | `theme.test.js` |
| 无未定义或闲置 token、无重复兜底值、断点固定 | `design-tokens.test.js` |
| 卡片结构一致 | `catalog.test.js` |
| 动效语法 | `motion.test.js` |
