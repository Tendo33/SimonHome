/*
 * Screenshot matrix for visual review (runs inside ego lite via ego.mjs; never Chrome).
 *
 *   npm run shots -- /tmp/out-dir [--full] [--only=1440-Dark]
 *
 * Captures 1440×900, 2560×1440, 390×844 and 360×740 in light and dark, after the entrance has
 * settled. With --full it scrolls through the page first (so lazy images load) and captures the
 * full height. Files: <vp>-<theme>[-full].png
 */
const OUT_DIR = path.resolve(ARGS.find((a) => !a.startsWith("--")) || "/tmp/simonhome-shots/matrix");
const FULL = ARGS.includes("--full");
const ONLY = ARGS.find((a) => a.startsWith("--only="))?.slice(7);
fs.mkdirSync(OUT_DIR, { recursive: true });

for (const vp of VIEWPORTS) {
  for (const theme of ["Light", "Dark"]) {
    if (ONLY && !`${vp.name}-${theme}`.includes(ONLY)) continue;
    await load({ ...vp, theme, dpr: vp.mobile ? 2 : 1 });
    if (FULL) {
      const h = await evalJs(`document.documentElement.scrollHeight`);
      for (let y = 0; y < h; y += vp.height / 2) {
        await evalJs(`scrollTo(0, ${y}); 1`);
        await sleep(160);
      }
      await evalJs(`scrollTo(0, 0); 1`);
      await page.waitForFunction(() => [...document.images].every((i) => i.complete), undefined, { timeout: 8000 }).catch(() => {});
      await sleep(600);
    }
    const file = path.join(OUT_DIR, `${vp.name}-${theme}${FULL ? "-full" : ""}.png`);
    await page.screenshot({ path: file, fullPage: FULL });
    console.log(file);
  }
}
await send("Emulation.clearDeviceMetricsOverride");
await send("Emulation.setEmulatedMedia", { features: [] });
