# SimonHome

纯静态个人主页：原生 HTML / CSS / ES Module，没有框架和打包器，Nginx 直出。
架构、状态归属和依赖方向见 [docs/architecture/README.md](docs/architecture/README.md)，动手前先读。

## 改什么去哪里

| 需求 | 唯一修改点 |
| --- | --- |
| 增删改卡片 | `index.html` 对应 `.projectList`（复制任一张卡片；计数和 ⌘K 索引自动更新） |
| 颜色、时长、缓动 token | `static/css/root.css`（组件里写死的色值仍在 `style.css`，就地改） |
| 样式 | `static/css/style.css`，新样式优先用 token，只用既定断点 |
| 某项交互 | `static/js/features/<name>.js`，在 `static/js/app.js` 装配 |
| 媒体查询、读取 CSS token | `static/js/platform.js` |
| 图片压缩规则 | `scripts/image-tasks.mjs`（源图同时写进 `.dockerignore`） |
| 版本号 | `npm version <x.y.z> --no-git-tag-version`，不要手改 `?v=`（不带该参数会提交并打 `v*` tag，只在发版时用） |

## 验证

- `npm run validate`：单测（含架构约束）和 HTML 校验，CI 跑同一条。
- 声称“外观不变”的 CSS / DOM 改动：改前改后各跑 `npm run styles -- <file>`，再用 `node scripts/perf/styles-diff.mjs` 对比。
- 动效和性能：`npm run perf`。浏览器一律用 ego lite，不用 Chrome。

## 约束

- 打磨保留现有身份：模糊蓝色背景、深色玻璃卡片、Pacifico 渐变名字、贪吃蛇。肉眼可见的外观改动先给对比图。
- 测试失败时先判断是代码错了还是规则要变；改规则要同时更新 `docs/architecture/decisions.md`。
