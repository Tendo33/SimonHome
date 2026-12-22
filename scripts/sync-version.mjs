/*
 * package.json is the only place the release version is edited. /static/ is cached immutably, so
 * every reference carries it as ?v=; this rewrites them all. Runs from `npm version <x.y.z>`.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const files = [
  "index.html",
  "404.html",
  "README.md",
  ...["static/css", "static/js"].flatMap((dir) =>
    readdirSync(dir, { recursive: true })
      .filter((name) => /\.(css|js)$/.test(name))
      .map((name) => path.join(dir, name))
  )
];

for (const file of files) {
  const before = readFileSync(file, "utf8");
  const after = before
    .replace(/\?v=\d+\.\d+\.\d+/g, `?v=${version}`)
    // README badge
    .replace(/Version-\d+\.\d+\.\d+-/g, `Version-${version}-`)
    .replace(/alt="Version \d+\.\d+\.\d+"/g, `alt="Version ${version}"`)
    .replace(/（如 `\?v=[\d.]+`）/g, `（如 \`?v=${version}\`）`);

  if (after !== before) {
    writeFileSync(file, after);
    console.log(`${file} -> ${version}`);
  }
}
