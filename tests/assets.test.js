import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { listFiles, read, ROOT, version } from "./helpers/project.js";

const SOURCES = ["index.html", ...listFiles("static/css"), ...listFiles("static/js")];

describe("cache busting", () => {
  // /static/ is served immutable, so a reference without the current version can go stale for a year.
  it("uses the package version everywhere a version is written", () => {
    const refs = SOURCES.flatMap((file) => [...read(file).matchAll(/\?v=([\d.]+)/g)].map((m) => m[1]));

    expect(new Set(refs)).toEqual(new Set([version]));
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
