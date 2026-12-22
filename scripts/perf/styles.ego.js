/*
 * Computed-style snapshot for refactors that must not change the look (runs inside ego lite via
 * ego.mjs; never Chrome). Take one before and one after, then compare:
 *
 *   npm run styles -- /tmp/before.json
 *   npm run styles -- /tmp/after.json
 *   node scripts/perf/styles-diff.mjs /tmp/before.json /tmp/after.json
 *
 * Every element and pseudo-element is dumped per viewport / theme / UI state, with animations and
 * transitions settled to their resting values.
 */
const OUT = path.resolve(ARGS[0] || "/tmp/simonhome-styles.json");

const click = (selector) => `document.querySelector(${JSON.stringify(selector)}).click()`;
const desktop = { width: 1440, height: 900, mobile: false };
const phone = { width: 390, height: 844, mobile: true };
const CASES = {
  "1440-light": { ...desktop, theme: "Light" },
  "1440-dark": { ...desktop, theme: "Dark" },
  "1440-short": { width: 1440, height: 700, mobile: false, theme: "Light" },
  "1700-light": { width: 1700, height: 1000, mobile: false, theme: "Light" },
  "1024-light": { width: 1024, height: 800, mobile: false, theme: "Light" },
  "800-light": { width: 800, height: 900, mobile: false, theme: "Light" },
  "390-light": { ...phone, theme: "Light" },
  "390-dark": { ...phone, theme: "Dark" },
  "360-light": { width: 360, height: 740, mobile: true, theme: "Light" },
  "1440-reduced": { ...desktop, theme: "Light", reduced: true },
  "1440-print": { ...desktop, theme: "Light", media: "print" },
  "1440-launcher": { ...desktop, theme: "Light", act: click(".launcher-trigger") },
  "1440-preview": { ...desktop, theme: "Light", act: click('[data-preview-image*="qq.jpg"]') },
  "1440-preview-dark": { ...desktop, theme: "Dark", act: click('[data-preview-image*="qq.jpg"]') },
  "1440-preview-closed": {
    ...desktop,
    theme: "Light",
    act: `${click('[data-preview-image*="qq.jpg"]')}; setTimeout(() => ${click(".tc-close")}, 100)`
  },
  "1440-toast": { ...desktop, theme: "Light", act: click("[data-copy-email]") },
  "390-drawer": { ...phone, theme: "Light", act: click(".mobile-menu-btn") },
  "390-preview": { ...phone, theme: "Light", act: click('[data-preview-image*="qq.jpg"]') }
};

const DUMP = () => {
  document.getAnimations().forEach((animation) => animation.cancel());
  const out = {};
  const read = (el, pseudo) => {
    const style = getComputedStyle(el, pseudo);
    if (pseudo && (style.content === "none" || style.content === "normal") && pseudo !== "::backdrop") return null;
    const props = {};
    for (const name of style) {
      if (!name.startsWith("--")) props[name] = style.getPropertyValue(name);
    }
    return props;
  };
  const walk = (el, key) => {
    out[key] = read(el);
    for (const pseudo of ["::before", "::after", ...(el.localName === "dialog" ? ["::backdrop"] : [])]) {
      const props = read(el, pseudo);
      if (props) out[key + pseudo] = props;
    }
    if (el.localName === "svg") return;
    const seen = {};
    for (const child of el.children) {
      if (["script", "style", "noscript"].includes(child.localName)) continue;
      const name = child.id ? `#${child.id}` : child.classList[0] ? `.${child.classList[0]}` : child.localName;
      seen[name] = (seen[name] || 0) + 1;
      walk(child, `${key} ${name}${seen[name] > 1 ? `:${seen[name]}` : ""}`);
    }
  };
  walk(document.body, "body");
  return out;
};

const snapshot = {};
for (const [name, config] of Object.entries(CASES)) {
  await send("Emulation.setEmulatedMedia", { media: "" });
  await load({ ...config, dpr: 1 });
  if (config.media) await send("Emulation.setEmulatedMedia", { media: config.media });
  await evalJs(`document.querySelectorAll(".scroll-rise").forEach((s) => s.classList.add("is-visible"));
    document.querySelectorAll("img").forEach((img) => (img.loading = "eager")); 1`);
  await page
    .waitForFunction(() => [...document.images].every((i) => i.complete), undefined, { timeout: 8000 })
    .catch(() => {});
  if (config.act) await evalJs(`${config.act}; 1`);
  await sleep(900);
  snapshot[name] = await page.evaluate(DUMP);
  console.error(`captured ${name}: ${Object.keys(snapshot[name]).length} boxes`);
}
fs.writeFileSync(OUT, JSON.stringify(snapshot));
console.log(OUT);
await send("Emulation.clearDeviceMetricsOverride");
await send("Emulation.setEmulatedMedia", { media: "", features: [] });
