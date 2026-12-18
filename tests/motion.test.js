import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { collectLauncherItems, prepareSnakeSvg, setupSnake } from "../static/js/app.js";

const read = (file) => readFileSync(path.join(process.cwd(), file), "utf8");
const styleCss = read("static/css/style.css");
const rootCss = read("static/css/root.css");
const indexHtml = read("index.html");

/** Returns the bodies of every `@media <query> { ... }` block (brace-balanced). */
function mediaBlocks(css, query) {
  const blocks = [];
  let from = 0;
  for (;;) {
    const start = css.indexOf(`@media ${query}`, from);
    if (start === -1) return blocks;
    const open = css.indexOf("{", start);
    let depth = 1;
    let i = open + 1;
    for (; i < css.length && depth; i++) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}") depth--;
    }
    blocks.push({ start, end: i, body: css.slice(open + 1, i - 1) });
    from = i;
  }
}

/** The stylesheet with the given @media blocks cut out. */
function withoutMedia(css, queries) {
  const cuts = queries.flatMap((q) => mediaBlocks(css, q)).sort((a, b) => b.start - a.start);
  let out = css;
  for (const { start, end } of cuts) out = out.slice(0, start) + out.slice(end);
  return out;
}

/** Every `transition:` / `transition-property:` value in the sheet, with the selector it belongs to. */
function transitions(css) {
  const out = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(css))) {
    const decl = m[2].match(/transition(?:-property)?\s*:\s*([^;]+);/g) || [];
    decl.forEach((d) => out.push({ selector: m[1].trim(), value: d }));
  }
  return out;
}

describe("motion grammar", () => {
  it("only uses duration and easing tokens, never ad-hoc timings", () => {
    const all = transitions(styleCss).map((t) => t.value).join("\n");
    // literal 0.25s / 190ms outside var(); `0s` is allowed (an instant visibility flip)
    expect(all.replace(/visibility 0s/g, "")).not.toMatch(/\b\d*\.?\d+m?s\b(?![^(]*\))/);
    expect(all).not.toMatch(/(?<![-\w])(?:ease|ease-in|ease-out|ease-in-out)(?![-\w])/);
    expect(styleCss).not.toMatch(/animation:\s*[\w-]+\s+\d*\.?\d+m?s/); // animation shorthand with a literal duration
    expect(rootCss).toContain("--dur-ambient:");
  });

  // Layout-affecting transitions are allowed only inside the section nav, which has
  // `contain: layout`: the pill resizes per label, and the back-to-top slot opens once when the
  // bar sticks (measured by scripts/perf/run.mjs, see docs/plans/ui-motion-plan.md P1-4).
  const LAYOUT_WHITELIST = /\.section-nav-(pill|top)\b/;

  it("never transitions height, and width/margin only inside the contained section nav", () => {
    expect(styleCss).toMatch(/\.section-nav \{[^}]*contain: layout;/);
    for (const { selector, value } of transitions(styleCss)) {
      expect(value, selector).not.toMatch(/(?<![-\w])(?:height|top|left)(?![-\w])|padding|filter/);
      if (/\bwidth\b|margin/.test(value)) {
        expect(selector).toMatch(LAYOUT_WHITELIST);
      }
    }
  });

  it("does not blur entrances or overlays", () => {
    const keyframes = styleCss.match(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g) || [];
    keyframes.forEach((k) => expect(k).not.toMatch(/filter/));
  });

  it("keeps hover-only affordances behind a real pointer", () => {
    const outside = withoutMedia(styleCss, ["(hover: hover)", "(prefers-reduced-motion: reduce)"]);
    [".left-tag-item:hover", ".title:hover", "#line li:hover", ".projectItem:hover"].forEach((selector) => {
      expect(outside, selector).not.toContain(selector);
    });
  });

  it("hides overlays quickly under reduced motion instead of waiting for the full delay", () => {
    const reduce = mediaBlocks(styleCss, "(prefers-reduced-motion: reduce)").map((b) => b.body).join("\n");
    expect(reduce).toMatch(/visibility 0s linear var\(--dur-instant\)/);
    expect(reduce).toContain(".tc");
    expect(reduce).toContain(".simon-left");
    expect(reduce).toContain("#toast-notification");
  });

  it("keeps decorative loops out: no infinite pulse on the timeline", () => {
    expect(styleCss).not.toMatch(/focusPulse/);
    expect(styleCss).not.toMatch(/tagPop/);
  });
});

describe("ui semantics", () => {
  const doc = new DOMParser().parseFromString(indexHtml, "text/html");

  it("exposes the theme toggle as a switch", () => {
    expect(doc.querySelector("#myonoffswitch")?.getAttribute("role")).toBe("switch");
  });

  it("does not use a nav landmark for the non-interactive tag cloud", () => {
    expect(doc.querySelector(".left-tag")?.tagName).toBe("SECTION");
  });

  it("reserves space for the contribution grid so it cannot shift the page", () => {
    const snake = doc.querySelector(".tanChiShe");
    expect(snake).not.toBeNull();
    expect(snake.querySelector("img[loading=lazy]")).toBeNull();
    expect(styleCss).toMatch(/\.tanChiShe-canvas\s*\{[^}]*aspect-ratio/);
  });

  it("indexes card icons for the launcher", () => {
    const items = collectLauncherItems(doc);
    const markio = items.find((item) => item.title === "Markio");
    expect(markio.icon).toMatch(/projects\/markio-card\.webp$/);
    const blog = items.find((item) => item.title === "Simon's Blog");
    expect(blog.icon).toMatch(/blog/);
    expect(blog.iconFrost).toBe(true);
    expect(markio.iconFrost).toBe(false);
  });
});

describe("contribution snake", () => {
  const raw = `<svg viewBox="-16 -32 880 192" width="880" height="192" xmlns="http://www.w3.org/2000/svg"><desc>x</desc><style>:root{--c1:#9be9a8}.c{fill:var(--c1)}</style><rect class="c" x="0" y="0" width="12" height="12" onload="alert(1)"/><script>alert(1)</script><foreignObject></foreignObject><rect class="u uj" x="0" y="144" width="11" height="12"/></svg>`;

  it("drops the snake's own palette (CSS themes it) and strips anything executable", () => {
    const svg = prepareSnakeSvg(raw);
    expect(svg).toContain(".c{fill:var(--c1)}");
    expect(svg).not.toContain("#9be9a8");
    expect(svg).not.toContain(":root");
    expect(svg).not.toMatch(/script|foreignObject|onload/i);
  });

  it("drops the progress bar row and crops the view box to the grid", () => {
    const svg = prepareSnakeSvg(raw);
    expect(svg).not.toMatch(/class="u/);
    expect(svg).toMatch(/viewBox="-16 -32 880 168"/);
  });

  it("themes the grid from CSS with one dark-glass ramp for both themes", () => {
    const css = read("static/css/style.css");
    expect(css).toMatch(/\.tanChiShe-canvas \{[^}]*--ce: rgb\(255 255 255 \/ 9%\)[^}]*--c4: #39d353/);
    expect(css).not.toMatch(/html\[data-theme="Dark"\] \.tanChiShe-canvas/);
  });

  it("returns null for markup that is not an svg", () => {
    expect(prepareSnakeSvg("<html><body>rate limited</body></html>")).toBeNull();
  });

  it("auto-plays while visible, toggles via button, and pauses off-screen or under reduced motion", () => {
    function mountSnake({ reduced = false } = {}) {
      document.body.innerHTML = `
        <figure class="tanChiShe">
          <button class="tanChiShe-play" type="button" hidden></button>
          <div id="tanChiShe" class="tanChiShe-canvas"></div>
        </figure>
      `;
      let onIntersect = null;
      const win = {
        fetch: () => Promise.resolve({ ok: true, text: () => Promise.resolve(raw) }),
        requestIdleCallback: () => {},
        matchMedia: (query) => ({
          matches: reduced && query === "(prefers-reduced-motion: reduce)",
          addEventListener: () => {}
        }),
        IntersectionObserver: class {
          constructor(cb) {
            onIntersect = cb;
          }
          observe() {}
        }
      };
      setupSnake(win, document);
      return {
        figure: document.querySelector(".tanChiShe"),
        canvas: document.getElementById("tanChiShe"),
        button: document.querySelector(".tanChiShe-play"),
        setInView: (isIntersecting) => onIntersect?.([{ isIntersecting }])
      };
    }

    const normal = mountSnake({ reduced: false });
    expect(normal.figure.classList.contains("is-playing")).toBe(true);
    expect(normal.canvas.classList.contains("is-playing")).toBe(true);
    expect(normal.button.getAttribute("aria-label")).toBe("暂停贪吃蛇");

    normal.setInView(false);
    expect(normal.figure.classList.contains("is-playing")).toBe(false);
    normal.setInView(true);
    expect(normal.figure.classList.contains("is-playing")).toBe(true);

    normal.button.click();
    expect(normal.figure.classList.contains("is-playing")).toBe(false);
    expect(normal.button.getAttribute("aria-label")).toBe("播放贪吃蛇");
    normal.button.click();
    expect(normal.figure.classList.contains("is-playing")).toBe(true);

    const calm = mountSnake({ reduced: true });
    expect(calm.figure.classList.contains("is-playing")).toBe(false);
    calm.button.click();
    expect(calm.figure.classList.contains("is-playing")).toBe(true);
  });
});

describe("skills badges", () => {
  const doc = new DOMParser().parseFromString(indexHtml, "text/html");

  it("renders every AI/LLM skill badge with an inline icon and label", () => {
    const badges = Array.from(doc.querySelectorAll(".skill-tags .skill-badge"));
    expect(badges.length).toBeGreaterThanOrEqual(7);
    badges.forEach((badge) => {
      expect(badge.querySelector(".skill-badge-icon svg")).not.toBeNull();
      expect(badge.textContent.trim().length).toBeGreaterThan(0);
    });
  });
});
