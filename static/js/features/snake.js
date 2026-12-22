import { REDUCED_MOTION_QUERY, prefersReducedMotion } from "../platform.js?v=1.4.1";

/* ===== Contribution snake =====
   The SVG from platane/snk is a 76s CSS animation over ~390 cells. Inlining it into a shadow root
   keeps its :root variables and class names scoped while letting JS pause it when off-screen,
   when the tab is hidden, under prefers-reduced-motion, or when the user clicks Pause. */
const SNAKE_LOCAL = "./static/img/snake/github-snake";
const SNAKE_REMOTE = "https://raw.githubusercontent.com/Tendo33/Tendo33/output/github-snake";
const SNAKE_TAGS = new Set(["svg", "desc", "title", "style", "g", "rect", "path", "circle"]);

export function prepareSnakeSvg(text) {
  if (typeof text !== "string" || !/^\s*(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(text)) {
    return null;
  }

  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  const svg = doc.documentElement;
  if (!svg || svg.localName !== "svg" || doc.getElementsByTagName("parsererror").length) {
    return null;
  }

  const stripAttributes = (el) => {
    Array.from(el.attributes).forEach((attr) => {
      if (/^on|href$/i.test(attr.name)) {
        el.removeAttribute(attr.name);
      }
    });
  };

  // The progress bar is a row of rects well below the grid: drop it by position, not by the
  // generator's one-letter class names, and crop the view box to just above it.
  let cropBottom = Infinity;
  Array.from(svg.querySelectorAll("*")).forEach((el) => {
    if (!SNAKE_TAGS.has(el.localName)) {
      el.remove();
      return;
    }
    const y = Number(el.getAttribute("y"));
    if (el.localName === "rect" && y >= 140) {
      cropBottom = Math.min(cropBottom, y - 8);
      el.remove();
      return;
    }
    stripAttributes(el);
  });
  stripAttributes(svg);

  // The light and dark builds differ only in their :root palette, so the palette is dropped and
  // style.css supplies it on the host per theme: a theme switch never touches the SVG.
  svg.querySelectorAll("style").forEach((style) => {
    style.textContent = style.textContent.replace(/:root\s*\{[^}]*\}/g, "").replace(/:root\b/g, ":host");
  });

  const box = (svg.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
  if (box.length === 4 && box.every(Number.isFinite) && Number.isFinite(cropBottom)) {
    box[3] = Math.min(box[3], cropBottom - box[1]);
    svg.setAttribute("viewBox", box.join(" "));
  }

  svg.removeAttribute("width");
  svg.removeAttribute("height");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  return new XMLSerializer().serializeToString(svg);
}

export function setupSnake(windowObj, document) {
  const figure = document.querySelector(".tanChiShe");
  const canvas = document.getElementById("tanChiShe");

  if (!figure || !canvas || typeof canvas.attachShadow !== "function" || typeof windowObj.fetch !== "function") {
    if (figure) {
      figure.hidden = true;
    }
    return;
  }

  const shadow = canvas.attachShadow({ mode: "open" });
  const button = figure.querySelector(".tanChiShe-play");
  const idle = windowObj.requestIdleCallback ?? ((run) => windowObj.setTimeout(run, 1200));
  const frame =
    "<style>:host{display:block}svg{display:block;width:100%;height:100%}" +
    ":host(:not(.is-playing)) *{animation-play-state:paused!important}</style>";
  let current = null;
  let pending = null;
  // null = auto (play unless reduced motion); "play" / "pause" = explicit user choice via button.
  let userIntent = null;
  let inView = true;
  let playing = false;

  function sync() {
    // Auto-plays while visible (and not reduced motion); explicit user intent survives scrolling away.
    const wantsPlay = userIntent === "play" || (userIntent !== "pause" && !prefersReducedMotion(windowObj));
    playing = wantsPlay && inView && !document.hidden;
    canvas.classList.toggle("is-playing", playing);
    figure.classList.toggle("is-playing", playing);
    button?.setAttribute("aria-label", playing ? "暂停贪吃蛇" : "播放贪吃蛇");
    // A fresher grid that arrived mid-run waits for the next pause/off-screen pause instead of restarting.
    if (!playing && pending) {
      const next = pending;
      pending = null;
      render(next);
    }
  }

  const fetchSvg = (url) =>
    windowObj
      .fetch(url)
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error(String(res.status)))))
      .then(prepareSnakeSvg);

  function render(svg) {
    if (!svg || svg === current) {
      return;
    }
    if (playing && current) {
      pending = svg;
      return;
    }
    current = svg;
    shadow.innerHTML = frame + svg;
    figure.hidden = false;
  }

  // The same-origin snapshot paints at once; GitHub's daily build replaces it in idle time, and
  // only when it actually changed (re-parsing ~700 animated nodes is the expensive part).
  fetchSvg(`${SNAKE_LOCAL}.svg`)
    .catch(() => null)
    .then(render)
    .then(() =>
      idle(() =>
        fetchSvg(`${SNAKE_REMOTE}.svg`)
          .then((svg) => idle(() => render(svg)))
          .catch(() => {
            if (!current) {
              figure.hidden = true;
            }
          })
      )
    );

  if (button) {
    button.hidden = false;
    button.addEventListener("click", () => {
      userIntent = playing ? "pause" : "play";
      sync();
    });
  }

  if ("IntersectionObserver" in windowObj) {
    new windowObj.IntersectionObserver((entries) => {
      inView = entries[entries.length - 1].isIntersecting;
      sync();
    }).observe(figure);
  }

  document.addEventListener("visibilitychange", sync);
  windowObj.matchMedia?.(REDUCED_MOTION_QUERY).addEventListener?.("change", sync);
  sync();
}
