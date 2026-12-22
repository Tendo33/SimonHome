#!/usr/bin/env node
/*
 * Local perf + screenshot tooling, driven through ego lite (`ego-browser` CLI). Never Chrome.
 *
 *   npm run perf                               # full matrix -> scripts/perf/last-run.json
 *   npm run perf -- --quick                    # 1440 light + 390 light only
 *   npm run perf -- --out baseline             # also writes scripts/perf/baseline.json
 *   npm run perf -- --only=390-Dark            # one cell of the matrix, no page-wide checks
 *   npm run shots -- /tmp/out [--full] [--only=1440-Dark]
 *
 * ego-browser runs scripts in its own embedded Node with the browser API in scope (and no
 * sockets), so this launcher serves the repo itself, concatenates lib.ego.js +
 * <scenario>.ego.js with the URL, repo root and CLI args injected, pipes that into
 * `ego-browser nodejs`, then finishes the task space in a second round.
 */
import { spawn } from "node:child_process";
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const [scenario = "run", ...args] = process.argv.slice(2);
if (!["run", "shots", "styles"].includes(scenario)) {
  console.error(`unknown scenario "${scenario}" (run | shots | styles)`);
  process.exit(2);
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2"
};
const server = createServer((req, res) => {
  if (req.url === "/__perf_blank__")
    return res.writeHead(200, { "content-type": "text/html" }).end("<!doctype html><title>blank</title>");
  let file = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!file.startsWith(ROOT)) return res.writeHead(403).end();
  if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "cache-control": "no-store" });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/`;

const ego = (source) =>
  new Promise((resolve) => {
    const child = spawn("ego-browser", ["nodejs"], { stdio: ["pipe", "inherit", "inherit"] });
    child.on("error", (e) => {
      console.error(e.code === "ENOENT" ? "ego-browser not found: install ego lite first." : e.message);
      resolve(1);
    });
    child.on("close", (code) => resolve(code ?? 1));
    child.stdin.end(source);
  });

const status = await ego(
  [
    `const PERF = ${JSON.stringify({ root: ROOT, base, args })};`,
    readFileSync(path.join(HERE, "lib.ego.js"), "utf8"),
    readFileSync(path.join(HERE, `${scenario}.ego.js`), "utf8"),
    "await finishRun();"
  ].join("\n")
);
server.close();
// The ego guide asks for task.finish() in its own round once the goal is done.
await ego(`const s = (await listTaskSpaces()).find((x) => x.name === "simonhome perf");
if (s && s.ownership === "agent") await (await useTaskSpace("simonhome perf")).finish({ keep: [] });`);
process.exit(status);
