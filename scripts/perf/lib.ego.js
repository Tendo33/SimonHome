/*
 * Shared ego-side helpers (runs inside `ego-browser nodejs`; see ego.mjs).
 * Provides: fs, path, ROOT, ARGS, sleep, BASE (served by ego.mjs), page, send, evalJs, trace,
 * load, FRAME_PROBE, finishRun.
 */
const fs = await import("node:fs");
const path = await import("node:path");
const ROOT = PERF.root;
const ARGS = PERF.args;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The launcher (ego.mjs) serves the repo; the embedded runtime cannot listen on sockets.
const BASE = PERF.base;

/* ---------- ego task space: one space, one fresh page ---------- */
const SPACE = "simonhome perf";
const spaceEntry = (await listTaskSpaces()).find((s) => s.name === SPACE);
const task = !spaceEntry
  ? await createTaskSpace(SPACE)
  : spaceEntry.ownership === "user"
    ? await claimTaskSpace(SPACE)
    : spaceEntry.ownership === "agentDelegatedToUser"
      ? await takeOverTaskSpace(SPACE)
      : await useTaskSpace(SPACE);
const page = await task.newPage();
await page.goto(BASE);

const send = (method, params = {}) => page.cdp(method, params);
const evalJs = (expression) => page.evaluate(expression);
await send("Network.enable");
await send("Network.setCacheDisabled", { cacheDisabled: true });

async function finishRun() {
  await page.close().catch(() => {});
}

/* ---------- tracing ---------- */
async function trace(fn) {
  await page.events();
  await send("Tracing.start", {
    categories: "devtools.timeline,disabled-by-default-devtools.timeline",
    transferMode: "ReportEvents"
  });
  const extra = (await fn()) || {};
  await send("Tracing.end");
  const events = [];
  const t0 = Date.now();
  let done = false;
  while (!done && Date.now() - t0 < 15000) {
    for (const e of await page.events()) {
      if (e.method === "Tracing.dataCollected") events.push(...e.params.value);
      if (e.method === "Tracing.tracingComplete") done = true;
    }
    if (!done) await sleep(100);
  }
  const pick = (n) => events.filter((e) => e.name === n && (e.ph === "X" || e.ph === "B"));
  const ms = (n) => +(pick(n).reduce((a, e) => a + (e.dur || 0), 0) / 1000).toFixed(1);
  return {
    layout: pick("Layout").length,
    layoutMs: ms("Layout"),
    recalc: pick("UpdateLayoutTree").length,
    recalcMs: ms("UpdateLayoutTree"),
    paint: pick("Paint").length,
    paintMs: ms("Paint"),
    ...extra
  };
}

// Frame pacing probe that runs inside the page; `body` runs every frame with `now` and `t0`.
// ego lite's automated window paces presentation itself (10 fps / 1 fps gaps even on a blank
// page), so p95/over20 are only meaningful next to the blank-page `control` run. `block` is the
// page-side number: total long-animation-frame blocking time (main thread busy >50ms) in the window.
const FRAME_PROBE = `window.__probe = (ms, body) => new Promise((res) => {
  let block = 0;
  const po = new PerformanceObserver((l) => { for (const e of l.getEntries()) { block += e.blockingDuration; } });
  try { po.observe({ type: "long-animation-frame" }); } catch (e) {}
  const d = []; let last = performance.now(); const t0 = last;
  const step = (now) => { d.push(now - last); last = now; if (body) body(now, t0);
    if (now - t0 < ms) requestAnimationFrame(step);
    else { po.disconnect(); d.shift(); d.sort((a, b) => a - b);
      res({ frames: d.length, p95: +(d[Math.floor(d.length * 0.95)] || 0).toFixed(1), over20: d.filter((x) => x > 20).length, block: Math.round(block) }); } };
  requestAnimationFrame(step); }); 1`;

// Same probe on an empty page: what the browser's own pacing looks like right now.
async function controlFrames(ms = 3000) {
  await page.goto(`${BASE}__perf_blank__`);
  await evalJs(FRAME_PROBE);
  return evalJs(`__probe(${ms})`);
}

const VIEWPORTS = [
  { name: "1440", width: 1440, height: 900, mobile: false },
  { name: "2560", width: 2560, height: 1440, mobile: false },
  { name: "390", width: 390, height: 844, mobile: true },
  { name: "360", width: 360, height: 740, mobile: true }
];

async function load({ width, height, mobile, theme, reduced = false, dpr }) {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: dpr ?? (mobile ? 3 : 2), mobile });
  await send("Emulation.setTouchEmulationEnabled", { enabled: mobile });
  await send("Emulation.setEmulatedMedia", {
    features: [
      { name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" },
      { name: "prefers-color-scheme", value: theme === "Dark" ? "dark" : "light" }
    ]
  });
  await evalJs(`try { localStorage.setItem("themeState", ${JSON.stringify(theme)}); } catch (e) {} 1`);
  await page.goto(BASE);
  // Wait for the loader to lift and the first-screen entrance (incl. typewriter) to settle.
  await page.waitForFunction(
    () => document.documentElement.classList.contains("is-ready") && !document.querySelector(".tw-pending"),
    undefined,
    { timeout: 15000 }
  );
  await sleep(1500);
  await evalJs(FRAME_PROBE);
}
