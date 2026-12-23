# 治理进度与任务池

## 已完成（2026-12-22，分支 refactor/architecture）

1. 计算样式快照工具（`npm run styles`）。
2. `app.js` 拆为功能模块；删死代码；修复启动器输入后立即回车打开旧结果。
3. 图片预览改用原生 `<dialog>`。
4. CSS 清理；修复 800px 视口下汉堡按钮和侧栏同时消失。
5. 版本号、卡片计数、图片任务、主题规则单一来源；删除 `validate-links.mjs` 和三张无引用图片。
6. 架构、资源、主题、token 约束测试；卡片缩进归一。
7. 独立复审后修正：版本升到 1.4.2（沿用 1.4.1 会让老访客拿到新 HTML 配旧缓存脚本）；版本脚本支持预发布版本；收紧约束测试；消除 800–801px 的小数宽度空档。
8. 合并前审查（2026-12-23）：测试脚本限定 `tests/`，主目录不再跑 `.worktrees/` 里其他分支的测试；预览在无 `<dialog>` 支持的浏览器保留 Esc 和焦点；AGENTS.md 的 token 与版本号说明改为与实际一致。
9. 首页打磨（2026-12-23，1.4.3，看过对比图后采纳）：侧栏恢复深色玻璃，与贡献图、项目卡片、Skills 共用一条面板样式；贡献图对齐；标题关键词由色块改为加粗；卡片内容顶部对齐；Skills 去掉多余的外框。

验证：测试 61 项与 HTML 校验通过；`npm run perf -- --quick` 与改造前（895da52）同机对照无差异。

## 待确认（需要产品或外观决定）

1. **首次访问后不再跟随系统主题。** 页面加载就把判定结果写入 `localStorage`。若应跟随系统，只在用户点击开关时写入。
2. **是否引入 ESLint 与 `tsc --checkJs`。** 需要新增开发依赖。
3. **域名拼写。** 卡片名为 VariaGen，域名是 `variangen.simonsun.cc`。

## 任务池（低优先级，独立可做）

- `ci.yml` 用 `actions/checkout@v4`，`image.yml` 用 v7；升级后需在 CI 上确认。
- `nginx.conf` 中 `expires` 与 `Cache-Control` 重复；改动需本地起容器验证。
- `docs/plans/ui-motion-plan.md` 是历史计划，实施结果已在文末。
- `.gitignore` 有模板遗留条目（Next.js、Vercel、TypeScript）。
