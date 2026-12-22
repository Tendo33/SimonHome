#!/usr/bin/env node
/* Compare two `npm run styles` snapshots; exits 1 when anything differs. */
import { readFileSync } from "node:fs";

const [beforeFile, afterFile] = process.argv.slice(2);
// The local server picks a free port each run, so it is not a difference.
const read = (file) => JSON.parse(readFileSync(file, "utf8").replace(/127\.0\.0\.1:\d+/g, "localhost"));
const before = read(beforeFile);
const after = read(afterFile);
let total = 0;

for (const name of new Set([...Object.keys(before), ...Object.keys(after)])) {
  const a = before[name] ?? {};
  const b = after[name] ?? {};
  const lines = [];
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!a[key] || !b[key]) {
      lines.push(`  ${key}: ${a[key] ? "removed" : "added"}`);
      continue;
    }
    const changed = Object.keys({ ...a[key], ...b[key] }).filter((prop) => a[key][prop] !== b[key][prop]);
    if (changed.length) {
      lines.push(`  ${key}: ${changed.slice(0, 6).map((p) => `${p} ${a[key][p]} -> ${b[key][p]}`).join(" | ")}`);
    }
  }
  if (lines.length) {
    total += lines.length;
    console.log(`${name}: ${lines.length} differing boxes`);
    console.log(lines.slice(0, 25).join("\n"));
  }
}

console.log(total ? `${total} differences` : "identical");
process.exit(total ? 1 : 0);
