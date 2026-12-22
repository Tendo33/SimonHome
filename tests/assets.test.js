import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import imageTasks from "../scripts/image-tasks.mjs";
import { listFiles, parseHtml, read, ROOT, version } from "./helpers/project.js";

const PAGES = ["index.html", "404.html"];
const SOURCES = [...PAGES, ...listFiles("static/css"), ...listFiles("static/js")];
const inputs = imageTasks.map((task) => task.input);

/** Every static file a page, stylesheet or script points at, as repo-relative paths. */
function references() {
  const found = [];
  for (const file of SOURCES) {
    const text = read(file);
    // "./static/…", "/static/…" and the absolute og:image URL are relative to the site root…
    for (const [, target] of text.matchAll(/(?:\.?\/|https:\/\/simonsun\.cc\/)(static\/[\w./-]+\.\w+)/g)) {
      found.push({ file, target });
    }
    // …while url() in a stylesheet is relative to the stylesheet.
    for (const [, target] of text.matchAll(/url\((\.\.\/[^)?]+)/g)) {
      found.push({ file, target: path.posix.join(path.posix.dirname(file), target) });
    }
  }
  return found;
}

describe("static assets", () => {
  const used = new Set(references().map((ref) => ref.target));

  it("points only at files that exist", () => {
    references().forEach(({ file, target }) => {
      expect(existsSync(path.join(ROOT, target)), `${file} -> ${target}`).toBe(true);
    });
  });

  it("keeps no file that nothing uses", () => {
    const orphans = listFiles("static").filter(
      (file) => !used.has(file) && !inputs.includes(file) && !file.endsWith("/prompts.json")
    );

    // Modules are reached through imports; architecture.test.js checks none is left behind.
    expect(orphans.filter((file) => !file.startsWith("static/js/"))).toEqual([]);
  });

  it("ships image outputs but not their sources", () => {
    const ignored = read(".dockerignore")
      .split("\n")
      .filter((line) => line.startsWith("static/"));
    const excluded = (file) => ignored.some((rule) => (rule.endsWith("/") ? file.startsWith(rule) : file === rule));

    inputs.forEach((file) => expect(used.has(file) || excluded(file), `${file} should be in .dockerignore`).toBe(true));
    used.forEach((file) => expect(excluded(file), `${file} is used but left out of the image`).toBe(false));
    imageTasks.forEach((task) => expect(existsSync(path.join(ROOT, task.output)), task.output).toBe(true));
  });

  it("uses only http(s) links to other sites", () => {
    PAGES.flatMap((page) => [...parseHtml(page).querySelectorAll("a[href]")])
      .map((link) => link.getAttribute("href"))
      .filter((href) => !/^[#./]/.test(href))
      .forEach((href) => expect(new URL(href).protocol, href).toMatch(/^https?:$/));
  });
});

describe("cache busting", () => {
  // /static/ is served immutable, so a reference without the current version can go stale for a year.
  it("uses the package version everywhere a version is written", () => {
    const refs = SOURCES.flatMap((file) => [...read(file).matchAll(/\?v=([\w.-]+)/g)].map((m) => m[1]));

    expect(new Set(refs)).toEqual(new Set([version]));
  });

  it("versions every local reference", () => {
    // HTML attributes (og:image included), CSS url() and path strings in scripts.
    const local = /(?:["'(])((?:(?:\.{1,2}|https:\/\/simonsun\.cc)?\/(?:static\/)?)(?:[\w-]+\/)*[\w-]+\.(?:css|js|svg|png|jpe?g|webp|ico|woff2))([^"')\s]*)/g;
    let checked = 0;
    for (const file of SOURCES) {
      for (const [, target, query] of read(file).matchAll(local)) {
        expect(query, `${file} -> ${target}`).toBe(`?v=${version}`);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(40);
  });

  it("versions every module import", () => {
    for (const file of listFiles("static/js")) {
      for (const [, spec] of read(file).matchAll(/from "(\.[^"]+)"/g)) {
        expect(spec, file).toMatch(/\.js\?v=/);
        const target = path.join(ROOT, path.dirname(file), spec.split("?")[0]);
        expect(existsSync(target), `${file} -> ${spec}`).toBe(true);
      }
    }
  });

  it("preloads the background the stylesheet shows", () => {
    const preload = read("index.html").match(/<link rel="preload" href="\.\/static\/(img\/[^"]+)" as="image" \/>/)?.[1];

    expect(preload).toBeTruthy();
    expect(read("static/css/root.css")).toContain(`--main-bg-color: url(../${preload});`);
  });

  it("preloads the same fonts the stylesheet declares", () => {
    const preloads = [...read("index.html").matchAll(/href="\.\/static\/fonts\/([^"]+)" as="font"/g)].map((m) => m[1]);
    const declared = [...read("static/css/style.css").matchAll(/url\(\.\.\/fonts\/([^)]+)\) format/g)].map((m) => m[1]);

    expect(preloads.sort()).toEqual(declared.sort());
  });
});
