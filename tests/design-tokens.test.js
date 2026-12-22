import { describe, expect, it } from "vitest";

import { COMPACT_MAX_WIDTH } from "../static/js/platform.js";
import { listFiles, read } from "./helpers/project.js";

const strip = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "");
const rootCss = strip(read("static/css/root.css"));
const styleCss = strip(read("static/css/style.css"));
const scripts = listFiles("static/js").map(read).join("\n");

const names = (text, pattern) => new Set([...text.matchAll(pattern)].map((m) => m[1]));
const DEFINITION = /(--[\w-]+)\s*:/g;
const rootTokens = names(rootCss, DEFINITION);
const localTokens = names(styleCss, DEFINITION);
const setByScript = names(scripts, /["'](--[\w-]+)["']/g);
const used = names(rootCss + styleCss, /var\((--[\w-]+)/g);
// Read by the contribution snake's shadow root, which inherits them from .tanChiShe-canvas.
const SNAKE_PALETTE = /^--c[bse0-4]$/;

describe("design tokens", () => {
  it("defines every variable that is used", () => {
    const known = new Set([...rootTokens, ...localTokens, ...setByScript]);

    expect([...used].filter((name) => !known.has(name))).toEqual([]);
  });

  it("keeps no unused variable", () => {
    const unused = [...rootTokens, ...localTokens].filter(
      (name) => !used.has(name) && !setByScript.has(name) && !SNAKE_PALETTE.test(name)
    );

    expect(unused).toEqual([]);
  });

  it("never repeats a root token as a var() fallback", () => {
    const fallbacks = [...styleCss.matchAll(/var\((--[\w-]+)\s*,/g)].map((m) => m[1]);

    expect(fallbacks.filter((name) => rootTokens.has(name))).toEqual([]);
  });

  it("gives the dark theme no token the light theme lacks", () => {
    const [light, dark] = rootCss.split('html[data-theme="Dark"]');

    expect([...names(dark, DEFINITION)].filter((name) => !names(light, DEFINITION).has(name))).toEqual([]);
  });

  it("switches to the compact layout at the width scripts assume", () => {
    expect(styleCss).toContain(`@media (max-width: ${COMPACT_MAX_WIDTH}px)`);
    // The complement, so fractional widths under zoom never fall between the two.
    expect(styleCss).toContain(`@media not all and (max-width: ${COMPACT_MAX_WIDTH}px)`);
  });

  it("uses only the agreed breakpoints", () => {
    const queries = names(styleCss, /\((m(?:ax|in)-(?:width|height): \d+px)\)/g);

    expect([...queries].sort()).toEqual(
      [
        "max-height: 760px",
        "max-width: 380px",
        "max-width: 800px",
        "min-width: 560px",
        "min-width: 801px",
        "min-width: 1600px",
        "max-width: 1150px"
      ].sort()
    );
  });
});
