import { describe, expect, it } from "vitest";

import { resolveTheme, THEME_COLORS, THEME_STORAGE_KEY } from "../static/js/features/theme.js";
import { parseHtml } from "./helpers/project.js";

/** The inline script a page runs before first paint. */
const bootScript = (page) =>
  [...parseHtml(page).querySelectorAll("head script:not([type])")].find((node) =>
    node.textContent.includes("data-theme")
  ).textContent;

const CASES = [null, "Light", "Dark"].flatMap((saved) => [false, true].map((prefersDark) => ({ saved, prefersDark })));

function fakeWindow({ saved, prefersDark }) {
  return {
    localStorage: { getItem: (key) => (key === THEME_STORAGE_KEY ? saved : null) },
    matchMedia: () => ({ matches: prefersDark })
  };
}

describe.each(["index.html", "404.html"])("first paint theme in %s", (page) => {
  it.each(CASES)("matches theme.js for saved=$saved prefersDark=$prefersDark", (input) => {
    document.documentElement.removeAttribute("data-theme");
    document.head.innerHTML = `<meta name="theme-color" content="${THEME_COLORS.Light}">`;
    const win = fakeWindow(input);

    new Function("window", "localStorage", "setTimeout", bootScript(page))(win, win.localStorage, () => {});

    const expected = resolveTheme(win);
    expect(document.documentElement.getAttribute("data-theme") ?? "Light").toBe(expected);
    if (page === "index.html") {
      expect(document.querySelector("meta").getAttribute("content")).toBe(THEME_COLORS[expected]);
    }
  });
});
