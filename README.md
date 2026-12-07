<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/hero-light.svg">
  <img alt="SimonHome" src="docs/assets/hero-light.svg" width="100%">
</picture>

<br/>

<p><strong>SimonSun 的个人主页：原生 HTML + CSS + ES2022 纯静态站点，零框架、零打包器，由 Nginx Alpine 与 Docker 直接托管。</strong></p>

<p>
  <a href="package.json"><img src="https://img.shields.io/badge/Version-1.3.7-0EA5E9?style=flat-square&labelColor=18181B" alt="Version 1.3.7" /></a>
  <a href="index.html"><img src="https://img.shields.io/badge/Stack-HTML_%2F_CSS_%2F_ES2022-27272A?style=flat-square&labelColor=18181B&logo=html5&logoColor=E4E4E7" alt="Vanilla HTML/CSS/ES2022" /></a>
  <a href="nginx.conf"><img src="https://img.shields.io/badge/Server-Nginx_Alpine-27272A?style=flat-square&labelColor=18181B&logo=nginx&logoColor=E4E4E7" alt="Nginx Alpine" /></a>
  <a href="package.json"><img src="https://img.shields.io/badge/Testing-Vitest-3F3F46?style=flat-square&labelColor=18181B&logo=vitest&logoColor=E4E4E7" alt="Vitest" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-3F3F46?style=flat-square&labelColor=18181B" alt="MIT License" /></a>
</p>

<p>
  <a href="#核心特性">核心特性</a> &nbsp;&middot;&nbsp;
  <a href="#视觉预览">视觉预览</a> &nbsp;&middot;&nbsp;
  <a href="#快速开始">快速开始</a> &nbsp;&middot;&nbsp;
  <a href="#构建与交付">构建与交付</a> &nbsp;&middot;&nbsp;
  <a href="#参考手册">参考手册</a>
</p>

<sub><strong>简体中文</strong></sub>

</div>

---

## 核心特性

基于 [ZYYO666/homepage](https://github.com/ZYYO666/homepage) 二次开发，保留纯静态站点的轻量化部署方式，并补齐了自动化测试、HTML 校验、断链检查与图片优化流水线：

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>01 · 零框架与零打包器</h3>
      首页核心内容直接编写在 <code>index.html</code> 保证首屏直出；交互逻辑由原生 ES Module（<code>static/js/</code>）完成，无需前端框架或构建打包器。
    </td>
    <td width="50%" valign="top">
      <h3>02 · Nginx 静态直出与分层缓存</h3>
      基于 <code>nginx:1.30.6-alpine</code> 镜像托管：HTML 禁用缓存以即时生效，<code>/static/</code> 启用 1 年 <code>immutable</code> 缓存与 Gzip 压缩，并配置自定义 <code>404.html</code>。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>03 · Sharp 图片离线优化</h3>
      <code>npm run optimize:images</code> 将源图批量生成预模糊背景、社交预览图与多尺寸 WebP 至 <code>static/img/optimized/</code>，大体积源图由 <code>.dockerignore</code> 排除在镜像之外。
    </td>
    <td width="50%" valign="top">
      <h3>04 · 三重 CI 质量门禁</h3>
      <code>npm run validate</code> 串联 Vitest + jsdom 冒烟测试、<code>html-validate</code> 结构校验与 <code>validate-links.mjs</code> 本地路径/外链检查，任何一项失败都会阻断镜像推送。
    </td>
  </tr>
</table>

---

## 视觉预览

<table>
  <tr>
    <td width="72%" align="center" valign="middle">
      <img src="docs/screenshots/background.webp" alt="站点背景：蓝天、飞鸟与山间城堡的插画" width="100%">
      <br/><sub><strong>站点背景</strong> · 蓝天、飞鸟与山间城堡插画（运行时加载预模糊 WebP）</sub>
    </td>
    <td width="28%" align="center" valign="middle">
      <img src="docs/screenshots/logo.webp" alt="SimonHome 手绘头像" width="160">
      <br/><sub><strong>站点头像</strong> · 手绘形象与 OG 预览源图</sub>
    </td>
  </tr>
</table>

---

## 快速开始

### 本地开发与预览

```bash
npm install
python3 -m http.server 8000
```

浏览器打开 `http://localhost:8000` 即可预览。

> [!NOTE]
> Node.js 仅用于开发与 CI 阶段的校验、测试和图片优化，不会进入线上 Nginx 镜像。本地预览请使用静态 HTTP 服务器，避免直接以 `file://` 协议打开 `index.html` 触发资源加载限制。

### 图片优化与完整校验

```bash
npm run optimize:images    # 生成 static/img/optimized/ 下的 WebP 与 OG 产物
npm run validate           # 依次执行冒烟测试 + HTML 校验 + 链接校验
```

> [!TIP]
> 更新首页 `Sites`、`Projects`、`Plugins` 卡片时请保留现有 DOM 结构与类名；替换背景图、头像或卡片图标源图后，务必先运行 `npm run optimize:images`，再跑 `npm run validate` 确认没有断链。

### Docker 部署

镜像由 CI 构建并推送至 `ghcr.io/tendo33/simonhome`（`linux/amd64`、`linux/arm64`），默认映射宿主机 `8443` 端口到容器 `80` 端口。生产服务器只需拉取运行：

```bash
docker compose pull && docker compose up -d
```

固定或回滚版本可指定标签，例如 `IMAGE_TAG=sha-abc1234 docker compose up -d`。如需基于当前代码本地构建，叠加 build override：

```bash
docker compose -f docker-compose.yml -f docker-compose.build.yml up -d --build
```

---

## 构建与交付

纯静态站点没有运行时后端链路，变更沿「静态源码 → 图片优化 → 门禁校验 → 轻量 Nginx 镜像」单向交付：

```mermaid
%%{init: {'theme': 'base', 'themeVariables': {'primaryColor': '#18181B', 'primaryTextColor': '#F4F4F5', 'primaryBorderColor': '#3F3F46', 'lineColor': '#71717A', 'secondaryColor': '#27272A', 'tertiaryColor': '#09090B', 'fontFamily': 'ui-sans-serif, system-ui, sans-serif'}}}%%
flowchart LR
    A["index.html & 404.html<br/>首屏内容"] --> D{"npm run validate"}
    B["静态资源<br/>static/css · js · img"] --> C["npm run optimize:images<br/>Sharp 生成 WebP"]
    C --> D
    D -->|"失败"| E["CI 阻断<br/>不推镜像"]
    D -->|"通过"| F["Docker 镜像<br/>nginx:1.30.6-alpine"]
    F --> G[("ghcr.io/tendo33/simonhome")]
    G --> H["生产服务器<br/>docker compose pull"]

    classDef surface fill:#18181B,stroke:#3F3F46,color:#F4F4F5,stroke-width:1.2px
    classDef accent fill:#0EA5E9,stroke:#0EA5E9,color:#FFFFFF,stroke-width:1.2px
    class A,B,C,E,F,G,H surface
    class D accent
```

---

## 参考手册

<details>
<summary><strong>校验命令与质量门禁明细</strong></summary>

```bash
npm test              # Vitest + jsdom 冒烟测试
npm run smoke         # 仅运行 tests/homepage.smoke.test.js
npm run validate      # 完整门禁：test + validate:html + validate:links
```

`npm run validate` 按顺序执行三项检查（CI 在每次 PR 上执行同一命令）：

| 步骤 | 命令 | 检查内容 |
| --- | --- | --- |
| 冒烟测试 | `vitest run --environment jsdom` | 页面可加载，关键区块、主题脚本与交互元素完整 |
| HTML 校验 | `html-validate index.html 404.html` | HTML 标签结构与属性合法性（遵循 `.htmlvalidate.json`） |
| 链接校验 | `node scripts/validate-links.mjs` | 校验 `index.html` 中所有本地资源路径存在且外链协议合法 |

</details>

<details>
<summary><strong>技术栈与目录结构</strong></summary>

| 层级 | 实现 |
| --- | --- |
| 页面与交互 | 原生 HTML5 / CSS3 / JavaScript（ES Module） |
| 静态服务器 | `nginx:1.30.6-alpine`，内置 `/etc/nginx/nginx.conf` 与健康检查 |
| 容器部署 | Docker / Docker Compose（GHCR 多架构镜像） |
| 开发期工具 | Node.js 22 + Vitest + jsdom + html-validate + Sharp（不进入线上镜像） |

```text
index.html                主页入口与首屏内容
404.html                  自定义 404 页面
static/css/               主题变量（root.css）与主样式（style.css）
static/js/                页面交互逻辑（app.js / script.js，ES Module）
static/img/optimized/     运行时使用的优化图片产物
scripts/                  optimize-images.mjs、validate-links.mjs
tests/                    homepage.smoke.test.js（Vitest + jsdom）
nginx.conf                静态托管、Gzip 与分层缓存配置
Dockerfile                nginx:1.30.6-alpine 镜像定义与健康检查
docker-compose*.yml       生产拉取配置与本地构建 override
```

</details>

<details>
<summary><strong>内容维护与镜像打包边界</strong></summary>

- **镜像瘦身**：`Dockerfile` 仅复制 `index.html`、`404.html`、`static/` 与 `nginx.conf`；`.dockerignore` 排除了 `docs/`、`node_modules/` 以及约 12 MB 的原始未压缩 PNG 源图（保留在仓库中供 `npm run optimize:images` 使用）。
- **缓存策略**：`nginx.conf` 对 `/` 设置 `Cache-Control: no-cache, no-store, must-revalidate`；对 `/static/` 设置 `expires 1y` 与 `immutable`，资源 URL 通过查询参数版本号（如 `?v=1.3.7`）控制刷新。
- **容器健康检查**：容器每 30 秒通过 `wget -q -O /dev/null http://127.0.0.1/` 探测服务状态。

</details>

<details>
<summary><strong>CI/CD 工作流与发布规则</strong></summary>

| 触发条件 | Workflow | 执行动作 |
| --- | --- | --- |
| Pull Request | `ci.yml`、`image.yml` | 执行 `npm run validate`，并试构建 Docker 镜像（不推送） |
| 推送 `main` | `image.yml` | 校验通过后推送 `sha-<7 位>` 与 `latest` 到 GHCR |
| 推送 `v*` 标签 | `image.yml`、`release.yml` | 校验通过后推送 `<版本>`、`<主>.<次>`，并创建 GitHub Release |

校验失败时不会推送镜像，也不会创建 GitHub Release。

</details>

---

<div align="center">
  <sub>MIT License &copy; <a href="https://github.com/Tendo33">Simon Sun (Tendo33)</a> · Based on <a href="https://github.com/ZYYO666/homepage">ZYYO666/homepage</a> · <a href="LICENSE">LICENSE</a></sub>
</div>
