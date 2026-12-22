/*
 * Architecture rules for static/js, documented in docs/architecture/README.md:
 *   script.js (entry) -> app.js (composition root) -> features/* -> platform.js
 * A feature may import another feature only along an edge listed here.
 */
import path from "node:path";

import { describe, expect, it } from "vitest";

import { listFiles, read } from "./helpers/project.js";

const FEATURE_EDGES = { "copy-email": ["toast"], launcher: ["catalog"] };

const modules = listFiles("static/js");
const features = modules.filter((file) => file.startsWith("static/js/features/"));
const code = (file) => read(file).replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gm, "");
const imports = (file) =>
  [...read(file).matchAll(/^import .*?"(\.[^"?]+)[^"]*";/gm)].map((m) => path.posix.join(path.posix.dirname(file), m[1]));

describe("module boundaries", () => {
  it("keeps to the three layers", () => {
    expect(modules.filter((file) => !features.includes(file)).sort()).toEqual([
      "static/js/app.js",
      "static/js/platform.js",
      "static/js/script.js"
    ]);
    expect(imports("static/js/script.js")).toEqual(["static/js/app.js"]);
    expect(imports("static/js/platform.js")).toEqual([]);
    expect(imports("static/js/app.js").sort()).toEqual(
      features.filter((file) => imports("static/js/app.js").includes(file)).sort()
    );
  });

  it("lets features reach only the platform and their listed neighbours", () => {
    for (const file of features) {
      const name = path.posix.basename(file, ".js");
      const allowed = [
        "static/js/platform.js",
        ...(FEATURE_EDGES[name] ?? []).map((other) => `static/js/features/${other}.js`)
      ];
      imports(file).forEach((target) => expect(allowed, `${file} imports ${target}`).toContain(target));
    }
  });

  it("has no import cycles", () => {
    const visit = (file, trail) => {
      expect(trail, `cycle: ${[...trail, file].join(" -> ")}`).not.toContain(file);
      imports(file).forEach((next) => visit(next, [...trail, file]));
    };
    modules.forEach((file) => visit(file, []));
  });

  it("reads CSS tokens and reduced-motion only through platform.js", () => {
    for (const file of [...features, "static/js/app.js"]) {
      expect(code(file), file).not.toMatch(/getPropertyValue\(|getComputedStyle\([^)]*\)\s*\.getPropertyValue/);
      expect(code(file), file).not.toContain("prefers-reduced-motion");
    }
  });

  it("receives window and document instead of reaching for the globals", () => {
    for (const file of features) {
      expect(code(file), file).not.toMatch(/(?<![.\w])window\./);
    }
  });
});
