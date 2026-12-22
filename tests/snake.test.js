import { describe, expect, it } from "vitest";

import { prepareSnakeSvg, setupSnake } from "../static/js/features/snake.js";
import { read } from "./helpers/project.js";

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
