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

// The whole semver, prerelease included: matching only x.y.z left "-beta.1" behind on the next bump.
const VERSION_QUERY = /\?v=\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]*[0-9A-Za-z])?/g;

for (const file of files) {
  const before = readFileSync(file, "utf8");
  const after = before
    .replace(VERSION_QUERY, `?v=${version}`)
    // README badge (shields.io writes a literal hyphen as two)
    .replace(/Version-.+?-38BDF8/g, `Version-${version.replaceAll("-", "--")}-38BDF8`)
    .replace(/alt="Version [^"]+"/g, `alt="Version ${version}"`);

  if (after !== before) {
    writeFileSync(file, after);
    console.log(`${file} -> ${version}`);
  }
}
