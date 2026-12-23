import { describe, expect, it } from "vitest";

import { read } from "./helpers/project.js";

const styleCss = read("static/css/style.css");
const rootCss = read("static/css/root.css");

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
  // bar sticks (measured by scripts/perf/run.ego.js, see docs/plans/ui-motion-plan.md P1-4).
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
