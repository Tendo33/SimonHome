# SimonHome UI 与动效改进计划

> 起草：2026-12-14。来源：Claude 与 Gemini 4 Carbon 三轮讨论，加上对代码和真实渲染的逐条核实、CDP 实测。
> 状态：**草案，等待拍板**（第 2 节的 D1–D10）。不需要拍板的部分（P0–P2）可以先做。

---

## 0. 验收尺子

所有改动都要过这两把尺子，过不了的不做。

**A. 动效标准（主人给定）**
1. 动效是在解释发生了什么：东西从哪来、到哪去、和什么有关，而不是装饰。
2. 整个项目一套语言：同一类变化用同一种曲线和节奏，已有的统一下来，不要每处自己发明。
3. 克制：快、轻、不抢戏；反复做的操作要更快，宁可少动也不乱动。
4. 跟手、可打断：拖动和调整大小时直接跟手，动画进行中再次操作也能自然接上。
5. 不付性能代价：只动必要的东西，长内容里也要稳定满帧，自己量过再交付。
6. 不引入新问题：不抖、不闪、不重排、不溢出，尊重系统的"减少动态效果"。
7. 手机、窄窗口、宽屏、深浅色都要成立。

**B. 身份约束**：polish 是在原有风格里打磨，不是换风格。必须保留：模糊蓝色照片背景、半透明深色玻璃卡片、Pacifico 渐变 "SimonSun"、霓虹高亮词块、Ubuntu 字体、蓝色加载点、贪吃蛇。任何肉眼可见的改动，先出前后对比图，拍板后再合入。

---

## 1. 现状基线（2026-12-14 实测）

测量方式：基线最初用 headless Chrome 测得（软件合成，数字偏乐观）；之后一律改用 ego lite（真实 GPU）跑 `npm run perf`（`scripts/perf/ego.mjs`），不再使用 Chrome。

| 场景 | 1440×900 | 390×844 | 360×740 |
|---|---|---|---|
| 滚动全页 3s：帧间隔 p50 / p95 / >20ms 帧数 | 16.7 / 16.8 / 0 | 16.7 / 16.7 / 0 | 16.7 / 16.7 / 0 |
| 切换主题（圆形扩散）：p95 / >20ms 帧数 | 16.8 / 1 | 16.7 / 0 | 16.8 / 1 |
| CLS（本地） | 0.049 | 0 | 0 |
| 横向溢出 | 无 | 无 | 无 |
| **静置 3s：重排 / 样式重算 / 重绘** | **153 / 333 / 361** | 151 / 331 / 361 | 152 / 332 / 361 |
| 静置 3s 主线程耗时（重算加重绘） | 约 270ms | 约 280ms | 约 290ms |

**静置开销的来源**（对照实验，每组 2s）：

| 关掉的东西 | 重排 | 样式重算 | 重绘 |
|---|---|---|---|
| 不关（基线） | 101 | 221 | 241 |
| 贪吃蛇 | **0** | 120 | 241 |
| 全部 CSS 动画 | 100 | 114 | 201 |
| 两者都关 | 1 | 5 | 4 |

结论：
- 静置时的重排 100% 来自贪吃蛇 SVG。它用 350 个 CSS `@keyframes`，76.5 秒一轮，无限循环。
- 其余开销来自三个无限 CSS 循环：`.gradientText` 渐变流动、时间线 `focusPulse` 脉冲、首屏约 7 秒的打字机光标。

**已确认的缺陷清单**（都在代码里核实过，后文按编号引用）：

| # | 问题 | 位置 |
|---|---|---|
| B1 | "SimonSun" 最后一个 n 的连笔被 `background-clip:text` 削平 | `style.css:435` `.gradientText` |
| B2 | `.gradientText` 声明两次（10s，再被 15s 覆盖） | `style.css:444`、`style.css:467` |
| B3 | 4 处时长或曲线没走 token：`#line .focus` `0.25s ease`、`.launcher-highlight` `190ms`、`loaderFailsafe` `0.4s ease`、圆形扩散在 JS 里写死 `420` 和 `cubic-bezier` | `style.css:1850`、`style.css:2066`、`style.css:123`、`app.js:536` |
| B4 | 过渡了会引起重排的属性：`.launcher-highlight` 的 `height`、`.section-nav-top` 的 `width` 加 `margin-left`、`.section-nav-pill` 的 `width`、开关按下时的 `width` | `style.css:2066`、`style.css:844`、`style.css:775`、`style.css:1620` |
| B5 | 开关按下时 `width` 用 150ms、`transform` 用 260ms，时长不一致，按住会回抖 | `style.css:1620-1641` |
| B6 | 进场动效有四套写法：`heroFocusIn`（带模糊 540ms）、`riseIn`、`sideIn`（横移 18px）、`tagPop` 加 `tagFade` | `style.css:1698-1812` |
| B7 | 卡片进场的 `riseIn` 和悬停都用 `transform`，进场的 420ms 内悬停抬起被吞掉 | `style.css:1734`、`style.css:964` |
| B8 | 减少动态模式下强制了 `transition-duration`，但没处理延迟：抽屉、预览、提示的 `visibility` 先等 260ms 或 150ms，再走 150ms，比平时还慢 | `style.css:2259`，对应 `style.css:1248`、`1395`、`1428` |
| B9 | 3 处悬停没限定在支持悬停的设备上，手机点按后残留悬停态 | `style.css:305` `.left-tag-item:hover`、`style.css:924` `.title:hover`、`style.css:1855` `#line li:hover .focus` |
| B10 | 贪吃蛇在减少动态模式下照样播放 | `index.html:289` |
| B11 | `#tanChiShe` 没写宽高，还加了 `loading="lazy"`，冷加载时会把首屏往下顶 | `index.html:289` |
| B12 | Skills 图片（skillicons.dev）没写宽高 | `index.html:658` 附近 |
| B13 | Ubuntu 只加载了 400 和 700，代码里用了 500（3 处）和 800（1 处），中英文粗细对不上 | `style.css:2-20` |
| B14 | `root.css`（token）排在 `style.css` 后面加载 | `index.html:89-90` |
| B15 | `.simon-right` 是 flex 子项，没写 `min-width:0`；480px 就切双列，且用 `1fr` 而不是 `minmax(0,1fr)` | `style.css:396`、`style.css:1338` |
| B16 | 360px 下主题开关单独掉到第二行 | `.iconContainer` |
| B17 | 移动抽屉打开时，`#main-content` 没加 `inert`，Tab 焦点会跑到遮罩后面 | `app.js:586` `openMenu` |
| B18 | 主题开关缺 `role="switch"`，也没有图标和提示，看不出用途 | `index.html:276` |
| B19 | `.tc-main` 的 `max-width:220px`，竖版 QQ 二维码太小，不好扫 | `style.css:1455` |
| B20 | `<nav class="left-tag">` 里面全是不可点的 div，不该用 nav 地标 | `index.html:136` |
| B21 | ⌘K 搜索只读取卡片里的 `<img>`，图标换成内联 SVG 后会裂图 | `app.js:944`、`app.js:1065` |
| B22 | 导航点击后平滑滚动，途经的每个分区都会触发 scrollspy，滑块沿途一个个闪过 | `app.js:1350` |
| B23 | 缓存已热时，加载遮罩仍要等 `fonts.ready`，再等 80ms，再淡出 420ms | `app.js:651` |
| B24 | `blog.png`、`arxiv-md.png`、`cursor-usage-tracker.png` 没转 WebP | `scripts/optimize-images.mjs` |
| B25 | variagen 卡片的标题和域名对不上（`variangen.simonsun.cc`） | `index.html:396` |

**核实后不成立的说法**（避免以后重复讨论）：
- "移动端 390px 横向溢出"：是无头截图的假象，真实视口下是单列，没有溢出。
- "⌘K 关闭途中再按会硬切断"：`open()` 已经会把面板接回来（`app.js:1147`）。
- "主题开关 aria-label 语义反转"：勾选就是浅色模式开，"Light mode" 加勾选状态是对的，只缺 `role="switch"`。
- "打字机光标泄漏"：光标闪 4 次就会停，只是整个首屏动效拖了约 7 秒。

---

## 2. 待拍板决策（D1–D10）

每项都给了推荐默认值。**不回复就按推荐执行**；涉及外观的，执行前仍会先出对比图。

| # | 决策 | 选项 | 推荐 | 理由 |
|---|---|---|---|---|
| D1 | SimonSun 渐变流动 | A 无限流动，滚出首屏或切到后台时暂停；B 进场流动一轮后停住 | **A** | 它是身份签名；实测只占一行字的重绘，滚出首屏后开销归零 |
| D2 | 贪吃蛇 | A 平时显示静态网格，悬停或聚焦时才播放；B 常驻播放，滚出首屏时换成静态版；C 维持现状 | **A** | 首屏静置的重排开销直接归零，还能兼顾减少动态模式；签名部件仍在 |
| D3 | 背景视差 | A 保留（静止时本来就不耗资源）；B 删除 | **A，幅度减半**（22/14px 改为 12/8px） | 按标准它属于装饰，但它让"玻璃浮在照片上"更有景深，是你氛围的一部分；减半后更克制 |
| D4 | 打字机 | A 删除，改为和 hero 一起整体进场；B 保留但压到约 1.2s，光标打完就淡出，不再闪 4 次 | **B** | 首屏动效从约 7 秒降到约 1.5 秒；"Stay hungry, Stay foolish" 逐字出现有态度 |
| D5 | 深色主题卡片太平 | A 复用模糊照片背景，叠一层深夜蓝遮罩；B 保持纯色背景，只加强卡片顶部高光和边框层次；C 不动 | **先做 B，A 只出对比图** | A 会改掉现有的紫粉暗色调，必须看图再说 |
| D6 | 2560 宽屏 | A ≥1600px 时内容放宽到约 1460px、卡片 4 列；B 不动 | **A，先出对比图** | 现在内容只占约 900px，两边留白超过一半 |
| D7 | 重复条目（IdeaGo×2、Simon's Star/MyNebula、moodshaker/MoodShakerFront） | A 合并成一张卡，上面放 Live 和 Repo 两个按钮；B 都保留，Projects 里的卡加"Repo"标识，⌘K 里标注 Live/Repo；C 不动 | **B 先做，A 出原型** | B 零结构风险；A 要把 `<a>` 卡片改成 `<article>`，牵动测试和 ⌘K |
| D8 | 滚动条 | A 恢复成细玻璃滚动条（仅桌面）；B 维持全部隐藏 | **A** | 2600px 长的页面没有位置感；手机端照旧隐藏 |
| D9 | Skills 内容 | 是否去掉 anaconda / matlab / jenkins，加上 LLM / Agent 相关技术栈 | **你来列** | 纯内容问题 |
| D10 | variagen 还是 variangen | 正确的名字是哪个？ | **你来定** | 事实问题 |

---

## 3. 统一动效语法（最终版）

所有动效都必须归到下表的某一行，归不进去的删掉或合并。时长和曲线只能用 `root.css` 里的 token。

| 类型 | 解释什么 | 允许的属性 | 时长 | 曲线 | 幅度上限 |
|---|---|---|---|---|---|
| **进场：内容** | 内容首次出现 | `opacity`、`translate` | `--dur-slow` 420ms，错开最多 6 步，每步 `--stagger` | `--ease-out` | 位移 = `--rise-distance` 10px，**不用 blur 和 scale** |
| **进场：浮层** | 浮层从哪个按钮来 | `opacity`、`scale`（`transform-origin` = 触发点） | `--dur-base` 260ms；⌘K 这种高频操作用 `--dur-fast` 150ms | `--ease-out` | scale ≥ 0.97，**不用 blur** |
| **退出** | 收回去 | 同进场 | `--dur-fast` 150ms，永远比进场快 | `--ease-in` | 同进场 |
| **悬停** | 这个可以点 | `translate`、颜色、边框、阴影、透明度 | 位移 `--dur-base`；颜色 `--dur-fast` | `--ease-out`（**不回弹**） | 卡片 `--lift` 2.5px；卡片内部元素 ≤1.5px |
| **按下** | 已经点中 | `scale` | `--dur-instant` 80ms | `--ease-out` | 卡片 0.984，小按钮 0.95 |
| **跟随移动** | 焦点从哪到哪 | `transform`，宽度需要时可用（容器加 `contain`） | 导航滑块 `--dur-base`；⌘K 高亮 `--dur-fast` | `--ease-in-out` | 容器内的真实坐标 |
| **状态切换** | 两种状态的因果 | `transform`、`opacity`、`clip-path` | 控件 `--dur-base`；圆形扩散 `--dur-slow` | `--ease-in-out` | — |
| **反馈** | 操作成功还是失败 | `opacity`、`scale`、`translate` | `--dur-base` | `--ease-out` | 抖动 ±`--lift` |
| **常驻循环** | 只允许身份签名 | — | `--dur-ambient` 15s（新增） | `ease-in-out` | **离开视口或切到后台必须暂停**；减少动态时不播放 |

规则补充：
- `--ease-spring` 只保留给"按下后松开回弹"这一处，其他地方一律不用。悬停改用 `--ease-out`。
- JS 里出现的时长和曲线，一律用 `getComputedStyle(document.documentElement).getPropertyValue('--dur-…')` 从 token 读取，不写死。
- 动画进行中再次操作：用 CSS `transition` 的，天然从当前值接上；用 keyframes 的（⌘K、预览），JS 要负责反向接回，现有 ⌘K 已经这样做，预览要补上。

**现有动效归类表**（执行时逐行对照）：

| 现有动效 | 归到 | 处理 |
|---|---|---|
| `heroFocusIn` | 进场：内容 | 去掉 blur 和 scale，540ms 改为 420ms → 和 `riseIn` 合并 |
| `riseIn`（标题、卡片、Skills） | 进场：内容 | `transform` 改为 `translate`，修 B7 |
| `sideIn`（侧栏块） | 进场：内容 | 改用 `riseIn` |
| `tagPop` 加 `tagFade`（13 个标签逐个弹出） | — | **删**，标签随 `.left-tag` 整块进场 |
| `lineFocus`（时间线滚动联动） | 跟随移动 | 保留，实测后再定；如果和 `mask-image` 叠加后显得双重发虚，就删 |
| `focusPulse`（时间线脉冲点） | 常驻循环，但不是身份签名 | **删**，保留静态亮绿点 |
| `.gradientText` 流动 | 常驻循环 | 按 D1 |
| 贪吃蛇 | 常驻循环 | 按 D2 |
| 视差 | 跟随移动 | 按 D3 |
| 打字机加光标 | 进场：内容 | 按 D4 |
| `launcherIn` / `launcherOut` | 进场 / 退出：浮层 | 去掉 blur；进场改为 150ms |
| `.tc-main`（预览） | 进场 / 退出：浮层 | 去掉 blur；保留"从触发按钮展开" |
| 导航滑块 | 跟随移动 | 保留 `width`，`.section-nav` 加 `contain: layout`；修 B22 |
| `.launcher-highlight` | 跟随移动 | 去掉 `height` 过渡，改为 150ms |
| `.section-nav-top` 出现 | 进场：浮层 | 见 P1-4 |
| 卡片悬停抬起 | 悬停 | 曲线从 spring 改为 ease-out |
| 卡片图标悬停 `translateY(-2px) scale(1.06)` | 悬停 | 改为只位移 ≤1.5px，不缩放（和 P4 图标系统一起做） |
| 卡片按下 | 按下 | 保留 |
| 指针高光 | 跟随移动（CSS 变量直接驱动，无过渡） | 保留；颜色见 P4-3 |
| 侧栏头像悬停 `scale(1.035) rotate(-3deg)` | 悬停 | 保留，曲线改 ease-out |
| `.left-tag-item` 悬停上浮 | — | **删上浮**，只留颜色变化（标签不能点，上浮是假交互） |
| `copyNudge` | 反馈 | 保留 |
| 主题圆形扩散 | 状态切换 | 保留；起点改到开关圆点（P4-2） |
| 汉堡按钮变 × | 状态切换 | 保留，核对 token |
| 移动抽屉 | 进场 / 退出：浮层 | 保留；修 B8 |
| 提示框 | 进场 / 退出：浮层 | 保留；修 B8 |
| 加载点 `zoom` | 常驻循环（加载期间） | 保留，修 B23 让它尽量不出现 |

---

## 4. 分阶段执行

### P0 准备：测量工具入仓（约 0.5 天，不改外观）

| 任务 | 内容 | 产出 |
|---|---|---|
| P0-1 | 把 `/tmp/simonhome-perf/measure.mjs` 和 `bisect.mjs` 移到 `scripts/perf/`，加 `npm run perf`（需要本机 Chrome，不进 CI） | 可重复运行的测量脚本 |
| P0-2 | 补齐测量场景：悬停扫过卡片时记录帧间隔；⌘K、预览、移动抽屉快速连按 5 次；`Emulation.setEmulatedMedia` 模拟减少动态和深色；`Network.emulateNetworkConditions` 模拟 4G 冷加载测 CLS；320/360/390/480/560/800/1440/2560 宽度下检查横向溢出；360px 下检查开关是否和其他按钮在同一行 | 完整测量矩阵 |
| P0-3 | 跑一次完整基线，结果存到 `scripts/perf/baseline.json` | 对比基准 |

### P1 动效修复（约 1 天，不改外观）

| 任务 | 做什么 | 文件 | 验收 |
|---|---|---|---|
| P1-1 token 收口 | 修 B2、B3：合并 `.gradientText` 的两次声明；新增 `--dur-ambient: 15s`；三处写死的值改用 token；`app.js:536` 圆形扩散的时长和曲线从 CSS token 读取 | `root.css`、`style.css`、`app.js` | `grep` 不到 `ease;`、`0.25s`、`190ms`、`0.4s` |
| P1-2 进场统一 | 修 B6、B7：`heroFocusIn` 和 `sideIn` 都改用 `riseIn`；`riseIn` 改用 `translate`；hero 时长改为 `--dur-slow` | `style.css:1698-1812` | 进场时悬停卡片能立即抬起；首屏截图逐帧无模糊帧 |
| P1-3 去掉会重排的过渡 | 修 B4、B5：`.launcher-highlight` 的 `height` 改为直接设置、不做过渡，时长改为 `--dur-fast`；`.section-nav` 加 `contain: layout`；开关按下时 `width` 和 `transform` 统一用 `--dur-base`（P4-2 会重做开关） | `style.css` | ⌘K 键盘上下切换选项期间重排为 0；滑块移动时重排耗时 <0.5ms |
| P1-4 回顶按钮 | `.section-nav-top` 的 `width` 加 `margin-left` 展开，改成先实测：如果 `contain` 之后单次重排 <0.5ms 且不掉帧，就保留；否则改成按钮常驻占位，只用 `opacity` 加 `scale` 出现（会多出一个空位，需要截图确认） | `style.css:820-850` | trace 数据 |
| P1-5 减少动态 | 修 B8：减少动态模式下，`.simon-left`、`.tc`、`#toast-notification` 显式写 `transition: opacity var(--dur-instant), visibility 0s linear var(--dur-instant)`。修 B10：减少动态时贪吃蛇用静态版（依赖 D2 的静态资源，没有的话先隐藏动画版） | `style.css:2253+` | 减少动态模式下关闭后 ≤160ms 隐藏；位移、缩放动画数为 0 |
| P1-6 悬停限定 | 修 B9：三处悬停放进 `@media (hover: hover)` | `style.css` | 移动端模拟点按后不残留悬停 |
| P1-7 静置开销 | `focusPulse` 先改为离开视口时暂停（删除放到 P3）；SimonSun 按 D1 加暂停：复用 `app.js:1336` 的 `stuckObserver`，给 `<html>` 切换 `is-header-off`，CSS 里设 `animation-play-state: paused` | `app.js`、`style.css` | 滚出首屏静置 3s：重排 0、样式重算 ≤2、重绘 ≤2 |
| P1-8 导航滚动 | 修 B22：点击导航时锁住 scrollspy，直到 `scrollend`（后备 1000ms）再解锁，滑块直接到目标 | `app.js:1243+` | 从 Sites 点到 Skills，滑块只移动一次 |
| P1-9 加载遮罩 | 修 B23：脚本执行时 `document.fonts.status === "loaded"` 的话，直接移除遮罩，不等 80ms，也不淡出 | `app.js:651` | 缓存已热时遮罩不可见 |
| P1-10 预览可打断 | 预览关闭途中再次打开，从当前状态接回，不从头重播 | `app.js:96-165` | 快速连按 5 次无闪烁 |

### P2 UI 修复（约 1 天，不改外观或几乎看不出）

| 任务 | 做什么 | 文件 | 验收 |
|---|---|---|---|
| P2-1 SimonSun 尾巴 | 修 B1：`.gradientText` 加 `display:inline-block; padding-right:0.1em; margin-right:-0.1em` | `style.css:435` | 2 倍截图里 n 的连笔完整 |
| P2-2 加载顺序 | 修 B14：`root.css` 放到 `style.css` 前面（先确认 `style.css` 没有重复定义同名 token） | `index.html:89-90` | 截图逐像素对比无差异 |
| P2-3 字重 | 修 B13：500 改 400，800 改 700 | `style.css` | 中英文粗细一致 |
| P2-4 窄屏 | 修 B15、B16：`.simon-right` 加 `min-width:0`；双列断点从 480 改到 560，用 `repeat(2, minmax(0,1fr))`；`h3` 加 `overflow-wrap:anywhere`；≤380px 时 `.iconContainer` 间距收紧到 7px、按钮宽 42px；`.section-nav` 可横向滚动时右侧加渐隐遮罩 | `style.css:1223-1345` | 320–800px 全部无溢出；360px 下 6 个控件同一行；现有 smoke test 通过 |
| P2-5 布局跳动 | 修 B11、B12：`#tanChiShe` 写 `width="880" height="192"`，去掉 lazy；Skills 图片写宽高；首屏 5 张卡片图标去掉 lazy；卡片图标 `alt=""`（标题已经在 h3 里） | `index.html` | 4G 冷加载 CLS ≤0.01 |
| P2-6 图片压缩 | 修 B24：三张 PNG 加进 `optimize-images.mjs`，引用改成 WebP | `scripts/optimize-images.mjs`、`index.html` | 体积下降，显示无差异 |
| P2-7 无障碍 | 修 B17、B18（只加 `role="switch"`）、B20：抽屉打开时给 `#main-content` 加 `inert`，关闭时移除；`<nav class="left-tag">` 改为 `<section aria-label="个人标签">` | `app.js:586-611`、`index.html` | 抽屉打开时 Tab 不会跑出抽屉 |
| P2-8 二维码弹窗 | 修 B19：`max-width: min(300px, 84vw)` | `style.css:1455` | 390px 下二维码宽 ≥280px |
| P2-9 ⌘K 支持 SVG | 修 B21：`collectLauncherItems` 读不到 `img` 时取 `.projectItemRight svg` 克隆；渲染时 SVG 优先 | `app.js:938-946`、`app.js:1065` | 新增单测 |

### P3 克制性裁剪（约 0.5 天，有细微可见变化，出前后录屏给你看一眼）

| 任务 | 做什么 |
|---|---|
| P3-1 | 删 `focusPulse`，保留静态亮绿点 |
| P3-2 | 删 `tagPop` 和 `tagFade` 的逐个弹出，标签随整块进场；删 `.left-tag-item` 的悬停上浮，只留颜色变化 |
| P3-3 | 删 `launcherIn` / `launcherOut` 和 `.tc-main` 的 blur；⌘K 进场改为 150ms |
| P3-4 | 卡片悬停曲线从 `--ease-spring` 改为 `--ease-out`；卡片内图标从 `translateY(-2px) scale(1.06)` 改为 `translate(1.5px, -1.5px)` |
| P3-5 | 按 D3 把视差幅度减半 |
| P3-6 | 按 D4 处理打字机：字间隔 55ms 改为约 28ms，行间 260ms 改为 120ms，光标打完 400ms 后淡出 |
| P3-7 | 按 D8 加桌面端细玻璃滚动条（`scrollbar-width: thin` 加 `scrollbar-color`，WebKit 下 6px 半透明） |
| P3-8 | `lineFocus` 实测后决定去留 |

### P4 亮点（约 2–3 天；**每项先出对比图，拍板后才合入**）

**P4-1 图标系统**
- 新增 token（`root.css`）：
  - 浅色：`--icon-accent: #7de2ff`、`--icon-tint: rgb(125 226 255 / 16%)`、`--icon-tile-border: rgb(125 226 255 / 22%)`、`--icon-tile-border-hover: rgb(125 226 255 / 44%)`
  - 深色：`--icon-accent: #8ab4ff`，其他按同一色相推导
- 图标底座分三种，替换现在的 `.icon-mid` 和 `.icon-light`：
  - `.icon-bleed`：自带底色的图标铺满底座，去掉"框套框"。Simon's Star、ApiMux、Canvas、newsnow、moodist、zhihu2md、arxiv2md、journal2md、cursor-usage-tracker
  - `.icon-frost`：透明底的图标放在柔和冰雾底上，约束在 32px 的视觉框内。Simon's Blog（替掉现在惨白的底）、Komari（救回看不清的黑线）、IdeaGo、uptime-polaris、variagen、filecodebox、ImgHub、drawnix、moodshaker、lunatv
  - `.icon-duo`：Projects 的 8 个自绘 SVG
- 底座尺寸：桌面 52×52、圆角 13px；≤800px 时 46×46、圆角 11px
- 8 个项目图标规格：24 网格，统一 `stroke-width: 2`，圆头圆角，分为 `<g class="ic-base">`（白色主线加浅色填充）和 `<g class="ic-accent">`（强调色）两层，和分区标题的图标出自同一支笔。构图：
  - Markio：文档外框，下面一个向下的 Markdown 箭头
  - SimonHome：浏览器窗口，左边一条竖线代表侧栏，右边一颗星
  - data-tagger：叠在一起的数据卡片，右上角一个标签吊牌
  - parq-cli：方框里左边是 `>` 提示符，右边三根列式数据柱
  - uvm：六边形容器，中间一道闪电
  - MyNebula：中心一颗星，三条星轨连到三个节点
  - IdeaGo：雷达圆盘，一片扫描扇区
  - MoodShakerFront：马天尼杯，杯沿挂柠檬片
- **悬停动效只有一条规则**：卡片悬停或聚焦时，`.ic-accent` 移动 `translate(1.5px, -1.5px)` 并提亮，`--dur-base` 加 `--ease-out`，和标题旁 ↗ 方向一致。不给每个图标单独设计动画。
- 卡片描述末尾的 emoji 去掉（侧栏标签和 hero 的保留）。同步改 smoke test 里 `"自建的图床📷"` 这一条断言。
- 依赖 P2-9。

**P4-2 日/月主题开关**
- 开关圆点里放日/月 SVG：切换时图标旋转 90° 并交叉淡入淡出（状态切换，`--dur-base`）。
- 圆形扩散的起点从 `.switch` 中心改到 `.onoffswitch-switch` 圆点中心（`app.js:500`）。
- 按下时用 `scale` 代替改 `width`，彻底解决 B5。
- 加 `.iconTip`："切换主题"。
- 深浅两套主题下都要截图。

**P4-3 指针高光改冰青色**
- 浅色：`--spot-1: rgb(125 226 255 / 78%)`、`--spot-2: rgb(125 226 255 / 18%)`
- 深色：从 `#8ab4ff` 推导
- 不新增任何动画。

**P4-4 贪吃蛇玻璃容器**（按 D2）
- `.tanChiShe` 宽度改为 100%，和卡片网格对齐；外面套一层薄玻璃面板（圆角 14px，内边距 10px 14px）。
- 顶部一行：左边 `@Tendo33 · contributions`；右边可选一句静态的 "Now: …"，文案你来给。
- 底部那条孤立的进度条：容器加 `aspect-ratio` 和 `overflow:hidden`，配合 `object-position: top` 裁掉。
- D2 选 A 的实现：在 `nginx.conf` 加两个同源路径，反向代理 raw.githubusercontent.com 的贪吃蛇 SVG（浅色和深色）；静态版用 `sub_filter '</style>' '*{animation-play-state:paused!important}</style>'` 注入暂停。好处：同源，CSP 不用改；国内访问走服务器；snk 每天更新也能同步；减少动态模式直接用静态版。悬停或聚焦时切换到动画版。
  - 需要验证：nginx 的 `resolver`、`proxy_ssl_server_name on`、`sub_filter_types image/svg+xml`、上游 gzip 要关掉（`proxy_set_header Accept-Encoding ""`）、加 `proxy_cache`。
  - 在本地 `docker compose -f docker-compose.build.yml` 里验证后才能上线。
  - **改服务器配置，属于部署层改动，需要你确认。**
- 备选方案（不改 nginx）：在 GitHub Actions 里定时抓取，生成静态版提交进仓库。缺点是要多一个定时 workflow，而且会产生自动提交。

**P4-5 深色主题层次**（D5）：先做 B 方案，卡片加 `inset 0 1px 0` 顶部高光，边框提亮到 `rgb(255 255 255 / 12%)`，背景改成带一点冷蓝的颜色；A 方案只出对比图。

**P4-6 宽屏**（D6）：`@media (min-width: 1600px)` 时 `.simon-main` 宽度改为 `min(1460px, 86vw)`，`.projectList` 改为 4 列；1440 和 2560 都截图。

**P4-7 重复条目**（D7）：先做 B 方案，Projects 卡加 "Repo" 小标识，⌘K 结果里显示 Live/Repo；A 方案做一张原型卡截图。

**P4-8 侧栏**：标签云的内边距和间距收紧（8 行压到 6 行左右），给时间线腾出约 75px；时间线加一个小标题 "Timeline · 2023—2026"。在 1440×900 下截图确认能看到约 6 条。

### P5 验收与交付（贯穿全程，收尾约 0.5 天）

**性能门槛**（`npm run perf`，所有数字都要达到）：

| 指标 | 门槛 | 基线 |
|---|---|---|
| 滚出首屏后静置 3s：重排 / 样式重算 / 重绘 | 0 / ≤2 / ≤2 | 153 / 333 / 361 |
| 首屏静置 3s：重排 | 0（D2 选 A 时） | 153 |
| 首屏静置 3s：主线程耗时（D1 选 A 时只剩渐变） | <30ms | 约 270ms |
| 滚动、悬停、圆形扩散、⌘K、抽屉、预览的帧间隔 | p95 ≤16.9ms，>20ms 的帧 ≤1 | 已达标 |
| 悬停扫过卡片、⌘K 键盘切换选项期间的重排 | 0 | 待测 |
| 4G 冷加载 CLS | ≤0.01（桌面和手机） | 本地 0.049 |
| 横向溢出（320–2560 共 8 个宽度，加 200% 缩放） | 无 | 无 |
| 减少动态模式 | 位移和缩放动画数为 0，浮层关闭 ≤160ms | 偏慢（B8） |

上面每一项都要在 1440×900、2560×1440、390×844、360×740 四种视口，深浅两种主题下各跑一遍。

**截图矩阵**：4 种视口 × 深浅两种主题 = 8 张，改动前后各一套，放在 `/tmp` 给你看，不进仓库。

**测试**：
- 更新：`homepage.smoke.test.js` 里图床描述的断言（P4-1 去掉 emoji 后）。
- 新增：
  - 减少动态模式那段规则里包含浮层的 `visibility` 修正（B8）
  - `transition` 声明里不出现 `height`；`width` 只允许出现在白名单选择器上（B4）
  - 列出的悬停选择器都在 `@media (hover: hover)` 里面（B9）
  - ⌘K 能收集到 SVG 图标（P2-9）
  - 开关有 `role="switch"`（B18）
- `npm run validate`（单测、HTML 校验、链接校验）全部通过。

**版本**：`package.json` 从 1.3.7 升到 1.4.0，所有 `?v=` 引用同步（有测试保证）。

**README**：收尾时用新截图更新 `docs/assets/showcase.webp`（可选，你来定）。

---

## 5. 提交拆分

按阶段一个提交，每个都能单独回滚。是否提交、推送、开 PR 由你决定。

1. `chore(perf): add CDP measurement scripts and baseline`（P0）
2. `fix(motion): unify tokens, entrances, layout-free transitions, reduced-motion`（P1）
3. `fix(ui): title clipping, narrow layout, CLS, a11y, launcher svg support`（P2）
4. `refactor(motion): trim decorative loops per motion standard`（P3）
5. P4 每项一个提交，比如 `feat(icons): unified duotone project icons and icon tiles`
6. `chore(release): v1.4.0`

---

## 6. 风险与回滚

| 风险 | 应对 |
|---|---|
| 外观偏离身份（上次的教训） | P3 和 P4 都先出对比图；对比图保持同一视口、同一主题 |
| nginx 代理贪吃蛇出问题，导致首屏空白 | `<img>` 加 `onerror` 回退到 raw.githubusercontent.com 的原地址；本地 docker 验证后才上线；回滚用 `IMAGE_TAG=sha-xxxxxxx docker compose up -d` |
| `contain: layout` 让导航的阴影或提示被裁掉 | 只用 `layout`，不用 `paint`；截图验证 |
| 改成 `translate` 后和现有 `transform` 叠加出意外的位移 | 逐个检查用到 `riseIn` 的元素，录屏逐帧看 |
| 无头 Chrome 的数据比真机乐观 | 收尾时在你的 Mac 上用 Chrome 和 Safari 各跑一次 Performance 面板；120Hz 屏幕下帧间隔门槛换算成 p95 ≤8.4ms |

---

## 7. 工作量与顺序

```
P0 (0.5d) ──► P1 (1d) ─┬─► P3 (0.5d, 录屏确认) ─┐
                       └─► P2 (1d) ──────────────┼─► P4 (2–3d, 每项先出对比图) ─► P5 收尾 (0.5d)
                         D1–D10 拍板 ────────────┘
```

合计约 5.5–6.5 天。P0、P1、P2 不依赖任何拍板，可以马上开始。

## 8. 实施结果（2026-12-14，ego lite 实测）

测量：`npm run perf`（`scripts/perf/ego.mjs`，ego lite，真实 GPU）。ego lite 的自动化窗口自身按约 10fps/1fps 节流出帧，空白页也一样，所以帧数只和同次的空白页对照比；判断页面本身用长动画帧阻塞时间（LoAF blocking）和 trace 里的主线程开销。

| 指标 | 结果 |
| --- | --- |
| 滚动、悬停、主题切换、启动器、抽屉、预览的主线程阻塞 | 0ms（主题切换原来最高 691ms：贪吃蛇不再随主题重建，配色改由 CSS 提供） |
| 首屏静置主线程（3s） | 约 29–36ms，只剩 SimonSun 渐变；**略超 <30ms 目标**，已用独立图层压低 |
| 滚过页头后静置 | 接近 0（渐变在页头离开视口后暂停） |
| 悬停扫卡片的重排 | 14–16 次（基线约 210 次） |
| 启动器键盘上下选择的重排 | 0 |
| CLS（节流冷启动） | 0 / 0 |
| 320–2560 横向溢出 | 无；社交图标 ≥360 一行 |
| 减少动态效果下预览/抽屉隐藏 | 约 85ms / 100ms |
| 吸顶切换的额外开销 | 跨越边界和不跨越边界的同距离滚动几乎相同（样式重算每次约 0.5ms） |

偏离计划的地方：
- D7 没有在页面卡片上加 Repo 标签，启动器里已显示 GitHub 地址，避免卡片变吵。
- 贪吃蛇两个主题共用一套暗玻璃配色（空格为浅霜、活跃格升到 GitHub 最亮的绿），因为底板在两个主题下都是深色玻璃。
- 旧的像素项目图标（`static/img/projects/i*.png`，其中一个是皮卡丘背包）已删除。
- D9（Skills 内容）：图标墙按 GitHub 仓库里实际用到的技术重排为 24 个（去掉 Anaconda、MATLAB、Jenkins、Django、C++、Postman、Notion、HTML、CSS；加上 Go、Node.js、React、Next.js、Vite、Tailwind、Bash、Obsidian、Markdown），桌面每行 12、手机每行 6。skillicons.dev 没有 LLM 类图标，LLM / Agent 方向用图标墙下方一行小胶囊（LLM 应用、Agent、MCP、vLLM、LangChain、OpenAI API、SFT 数据标注），样式沿用 title-count。
- D10：名字定为 VariaGen（域名仍是 variangen.simonsun.cc，没动）。
- 顺手修了一个导航问题：页面滚到底时最后一节（Skills）的顶部进不了判定带，导航一直高亮 Plugins。现在页脚进入视野时高亮最后一节；同时把导航条的 `scrollIntoView` 换成只横向滚动导航本身，原来的调用会顺带把整页往回拽约 100px（窄屏），和页脚判定互相打架。ego lite 实测 390/360/1440 都能滚到底并高亮 Skills，往回滚交还给判定带，点击导航仍以点击为准。
