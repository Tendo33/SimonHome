/*
 * Motion & UI performance matrix (runs inside ego lite via ego.mjs; never Chrome).
 *
 * Per viewport x theme: idle cost at the top and scrolled past the header, frame pacing while
 * scrolling / hovering / toggling the theme / using the launcher / opening the drawer, layout
 * work during hover and launcher keyboard navigation, CLS on a throttled cold load,
 * horizontal overflow across widths, and reduced-motion behaviour.
 *
 * ego lite composites on the real GPU, but its window must stay visible: a hidden or occluded
 * tab throttles requestAnimationFrame and the frame numbers become meaningless.
 */
const QUICK = ARGS.includes("--quick");
const OUT = ARGS.includes("--out") ? ARGS[ARGS.indexOf("--out") + 1] : null;
const THEMES = ["Light", "Dark"];
const matrix = QUICK
  ? [
      [VIEWPORTS[0], "Light"],
      [VIEWPORTS[2], "Light"]
    ]
  : VIEWPORTS.flatMap((v) => THEMES.map((t) => [v, t]));
// --only=390-Dark (substring match) narrows the matrix and skips the page-wide checks.
const ONLY = ARGS.find((a) => a.startsWith("--only="))?.slice(7);
if (ONLY) matrix.splice(0, matrix.length, ...matrix.filter(([v, t]) => `${v.name}-${t}`.includes(ONLY)));
const results = { when: new Date().toISOString(), browser: "ego lite", control: await controlFrames(), runs: [], cls: {}, overflow: {}, reduced: {} };

const runningAnimations = () =>
  evalJs(
    `document.getAnimations().filter((a) => a.playState === "running").map((a) => (a.animationName || a.transitionProperty || "anim") + "@" + (a.effect?.target?.id || String(a.effect?.target?.className || a.effect?.target?.tagName || "")).slice(0, 30)).slice(0, 12)`
  );
const key = (k, code, keyCode) =>
  send("Input.dispatchKeyEvent", { type: "keyDown", key: k, code, windowsVirtualKeyCode: keyCode }).then(() =>
    send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: keyCode })
  );

for (const [vp, theme] of matrix) {
  const r = { vp: vp.name, theme };
  await load({ ...vp, theme });

  r.idleTop = await trace(async () => {
    await sleep(3000);
    return { running: await runningAnimations() };
  });

  await evalJs(`scrollTo(0, Math.min(1400, document.documentElement.scrollHeight - innerHeight)); 1`);
  await sleep(800);
  r.idleScrolled = await trace(async () => {
    await sleep(3000);
    return { running: await runningAnimations() };
  });

  await evalJs(`scrollTo(0, 0); 1`);
  await sleep(400);
  r.scroll = await trace(() =>
    evalJs(
      `__probe(3000, (now, t0) => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * Math.min(1, (now - t0) / 3000)))`
    )
  );

  if (!vp.mobile) {
    await evalJs(`document.getElementById("section-sites").scrollIntoView({ block: "start" }); 1`);
    await sleep(600);
    const box = await evalJs(
      `(() => { const r = document.getElementById("personal-sites-list").getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`
    );
    r.hover = await trace(async () => {
      await evalJs(`window.__hp = __probe(2200); 1`);
      for (let i = 0; i <= 120; i++) {
        const t = i / 120;
        await send("Input.dispatchMouseEvent", {
          type: "mouseMoved",
          x: box.x + box.w * t,
          y: box.y + Math.min(box.h - 4, box.h * (0.3 + 0.4 * Math.abs(Math.sin(t * 6))))
        });
        await sleep(16);
      }
      return evalJs(`window.__hp`);
    });
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 2, y: 2 });
  }

  await evalJs(`scrollTo(0, 0); 1`);
  await sleep(400);
  r.themeToggle = await trace(async () => {
    await evalJs(`document.querySelector(".onoffswitch-label").click(); 1`);
    return evalJs(`__probe(900)`);
  });
  await sleep(500);

  if (!vp.mobile) {
    // Launcher: open, walk the list with the keyboard (should be layout-free), close; then rapid toggles.
    await evalJs(`document.activeElement?.blur?.(); 1`);
    await key("/", "Slash", 191);
    await sleep(500);
    r.launcherKeys = await trace(async () => {
      for (let i = 0; i < 8; i++) {
        await key("ArrowDown", "ArrowDown", 40);
        await sleep(60);
      }
      return {};
    });
    await key("Escape", "Escape", 27);
    await sleep(400);
    r.launcherToggle = await trace(async () => {
      await evalJs(`window.__lp = __probe(1600); 1`);
      for (let i = 0; i < 5; i++) {
        await key("/", "Slash", 191);
        await sleep(90);
        await key("Escape", "Escape", 27);
        await sleep(70);
      }
      const frames = await evalJs(`window.__lp`);
      await sleep(300);
      return { ...frames, stuckOpen: await evalJs(`document.getElementById("launcher")?.open === true`) };
    });
  } else {
    r.drawer = await trace(async () => {
      await evalJs(`window.__dp = __probe(1800); 1`);
      for (let i = 0; i < 5; i++) {
        await evalJs(`document.querySelector(".mobile-menu-btn").click(); 1`);
        await sleep(120);
        await evalJs(
          `(document.querySelector(".mobile-overlay.active") || document.querySelector(".mobile-menu-btn")).click(); 1`
        );
        await sleep(120);
      }
      const frames = await evalJs(`window.__dp`);
      await sleep(500);
      return {
        ...frames,
        drawerHidden: await evalJs(`getComputedStyle(document.querySelector(".simon-left")).visibility === "hidden"`)
      };
    });
  }

  r.preview = await trace(async () => {
    await evalJs(`scrollTo(0, 0); window.__pp = __probe(1600); 1`);
    for (let i = 0; i < 5; i++) {
      await evalJs(`document.querySelector('[data-preview-image*="qq.jpg"]').click(); 1`);
      await sleep(110);
      await evalJs(`document.querySelector(".tc-close").click(); 1`);
      await sleep(90);
    }
    const frames = await evalJs(`window.__pp`);
    await sleep(500);
    return { ...frames, previewHidden: await evalJs(`getComputedStyle(document.querySelector(".tc")).visibility === "hidden"`) };
  });

  results.runs.push(r);
  console.error(`done ${vp.name} ${theme}`);
}

/* CLS on a throttled cold load (cache disabled, ~Fast 4G). */
for (const vp of ONLY ? [] : [VIEWPORTS[0], VIEWPORTS[2]]) {
  await send("Emulation.setDeviceMetricsOverride", { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.mobile });
  const { identifier } = await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true });`
  });
  await send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (9 * 1024 * 1024) / 8,
    uploadThroughput: (1.5 * 1024 * 1024) / 8
  });
  // Throttled, the full image set can outlast goto's 15s load wait; CLS only needs the DOM live.
  await page.goto(BASE, { timeout: 45000 }).catch((e) => {
    if (!/timed out/.test(e.message)) throw e;
  });
  await sleep(6000);
  results.cls[vp.name] = +(await evalJs(`window.__cls`)).toFixed(3);
  await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await send("Page.removeScriptToEvaluateOnNewDocument", { identifier }).catch(() => {});
}

/* Horizontal overflow across widths; at 360 the social bar must stay on one row. */
for (const w of ONLY ? [] : QUICK ? [360, 1440] : [320, 360, 390, 480, 560, 800, 1440, 2560]) {
  await load({ width: w, height: 900, mobile: w <= 800, theme: "Light", dpr: 1 });
  results.overflow[w] = await evalJs(`(() => {
    const items = [...document.querySelectorAll(".iconContainer > *")].map((el) => el.getBoundingClientRect().top);
    return { overflow: document.documentElement.scrollWidth > innerWidth, iconRows: new Set(items.map((t) => Math.round(t))).size };
  })()`);
}

/* Reduced motion: no travelling/scaling animations; overlays hide quickly. */
if (!ONLY) {
  await load({ ...VIEWPORTS[2], theme: "Light", reduced: true });
  const motion = await evalJs(`document.getAnimations().filter((a) => a.playState === "running").length`);
  const hideMs = (openJs, closeJs, sel) =>
    evalJs(`(async () => {
      ${openJs}; await new Promise((r) => setTimeout(r, 400));
      const t0 = performance.now(); ${closeJs};
      while (getComputedStyle(document.querySelector(${JSON.stringify(sel)})).visibility !== "hidden") {
        if (performance.now() - t0 > 2000) return 9999;
        await new Promise((r) => requestAnimationFrame(r));
      }
      return Math.round(performance.now() - t0);
    })()`);
  results.reduced = {
    runningAnimations: motion,
    previewHideMs: await hideMs(
      `document.querySelector('[data-preview-image*="qq.jpg"]').click()`,
      `document.querySelector(".tc-close").click()`,
      ".tc"
    ),
    drawerHideMs: await hideMs(
      `document.querySelector(".mobile-menu-btn").click()`,
      `document.querySelector(".mobile-overlay").click()`,
      ".simon-left"
    )
  };
  await send("Emulation.setEmulatedMedia", { features: [] });
}
await send("Emulation.clearDeviceMetricsOverride");

/* ---------- report ---------- */
const fmt = (t) => (t ? `${t.layout}/${t.recalc}/${t.paint}` : "-");
const fr = (t) => (t && t.frames ? `${t.p95}ms/${t.over20}/b${t.block}` : "-");
console.log(`\nframe cells are p95/over20/b<LoAF blocking ms>; blank-page control: ${fr(results.control)}`);
console.log("vp    theme  idleTop L/R/P   idleScrolled L/R/P  scroll p95/>20  hover p95/>20 (L)  theme   launcherKeys L  toggle   drawer   preview");
for (const r of results.runs) {
  console.log(
    [
      r.vp.padEnd(5),
      r.theme.padEnd(6),
      fmt(r.idleTop).padEnd(15),
      fmt(r.idleScrolled).padEnd(19),
      fr(r.scroll).padEnd(15),
      (r.hover ? `${fr(r.hover)} (${r.hover.layout})` : "-").padEnd(18),
      fr(r.themeToggle).padEnd(7),
      String(r.launcherKeys ? r.launcherKeys.layout : "-").padEnd(15),
      (r.launcherToggle ? `${fr(r.launcherToggle)}${r.launcherToggle.stuckOpen ? " STUCK" : ""}` : "-").padEnd(8),
      (r.drawer ? `${fr(r.drawer)}${r.drawer.drawerHidden ? "" : " OPEN"}` : "-").padEnd(8),
      `${fr(r.preview)}${r.preview.previewHidden ? "" : " OPEN"}`
    ].join(" ")
  );
}
console.log("\nidle ms (paint / recalc / layout):");
for (const r of results.runs)
  console.log(`  ${r.vp} ${r.theme}: top ${r.idleTop.paintMs}/${r.idleTop.recalcMs}/${r.idleTop.layoutMs}  scrolled ${r.idleScrolled.paintMs}/${r.idleScrolled.recalcMs}/${r.idleScrolled.layoutMs}`);
console.log("idle running animations (first run, top):", results.runs[0]?.idleTop.running?.join(", ") || "-");
console.log("CLS (throttled cold load):", JSON.stringify(results.cls));
console.log("overflow:", Object.entries(results.overflow).map(([w, o]) => `${w}:${o.overflow ? "OVERFLOW" : "ok"}/rows${o.iconRows}`).join("  "));
console.log("reduced motion:", JSON.stringify(results.reduced));

fs.writeFileSync(path.join(ROOT, "scripts/perf/last-run.json"), JSON.stringify(results, null, 2));
if (OUT) fs.writeFileSync(path.join(ROOT, `scripts/perf/${OUT}.json`), JSON.stringify(results, null, 2));
