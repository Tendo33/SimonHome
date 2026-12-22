import { describe, expect, it } from "vitest";

import { read } from "./helpers/project.js";

const styleCss = read("static/css/style.css");
const rootCss = read("static/css/root.css");

function extractCssRule(css, selector) {
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return css.match(new RegExp(`${escapedSelector}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
}

describe("layout and contrast", () => {
  it("keeps the social icon bar readable without horizontal scrolling", () => {
    const iconRule = extractCssRule(styleCss, ".iconContainer");
    const mobileRule = styleCss.match(/@media \(max-width: 800px\)[\s\S]*?\.iconContainer\s*\{([^}]*)\}/)?.[1] ?? "";

    expect(iconRule).toContain("width: max-content;");
    expect(iconRule).toContain("max-width: 100%;");
    expect(iconRule).toContain("flex-wrap: wrap;");
    expect(iconRule).toContain("overflow-x: visible;");
    expect(mobileRule).not.toContain("overflow-x: auto;");
  });

  it("uses high-contrast tooltip colors instead of light text on a light panel", () => {
    const iconTipRule = extractCssRule(styleCss, ".iconTip");

    expect(rootCss).toContain("--tooltip-bg-color: #0c2336;");
    expect(rootCss).toContain("--tooltip-text-color: #f7fbff;");
    expect(iconTipRule).toContain("background: var(--tooltip-bg-color);");
    expect(iconTipRule).toContain("color: var(--tooltip-text-color);");
  });
});
