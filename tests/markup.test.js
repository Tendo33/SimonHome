import { describe, expect, it } from "vitest";

import { parseHtml, read } from "./helpers/project.js";

const doc = parseHtml();
const styleCss = read("static/css/style.css");

describe("ui semantics", () => {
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
});

describe("skills badges", () => {
  it("renders every AI/LLM skill badge with an inline icon and label", () => {
    const badges = Array.from(doc.querySelectorAll(".skill-tags .skill-badge"));
    expect(badges.length).toBeGreaterThanOrEqual(7);
    badges.forEach((badge) => {
      expect(badge.querySelector(".skill-badge-icon svg")).not.toBeNull();
      expect(badge.textContent.trim().length).toBeGreaterThan(0);
    });
  });
});
