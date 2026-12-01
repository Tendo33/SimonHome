export function ensureToast(document) {
  let toast = document.getElementById("toast-notification");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast-notification";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.setAttribute("aria-atomic", "true");
    toast.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>' +
      "<span></span>";
    document.body.appendChild(toast);
  }

  if (!toast.querySelector("span")) {
    toast.innerHTML += "<span></span>";
  }

  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  toast.setAttribute("aria-atomic", "true");

  return toast;
}

// One toast, reused. A new message replaces the current one in place instead of
// queueing behind it, so repeated clicks never stretch the wait.
const TOAST_ICONS = {
  ok: "M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z",
  error: "M11 7h2v7h-2zm0 9h2v2h-2z"
};
const TOAST_HOLD = { ok: 1800, error: 2600 };
let toastTimerId = 0;

export function showToast(document, message, state = "ok") {
  const toast = ensureToast(document);
  const label = toast.querySelector("span");
  const wasShowing = toast.classList.contains("show");
  const calm = document.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  if (label) {
    label.textContent = message;
  }

  toast.dataset.state = state;
  toast.querySelector("path")?.setAttribute("d", TOAST_ICONS[state] ?? TOAST_ICONS.ok);

  // Already on screen: a tiny pop says "again" without moving anything.
  if (wasShowing && !calm) {
    const style = getComputedStyle(document.documentElement);
    const fast = parseFloat(style.getPropertyValue("--dur-fast")) || 160;
    const easing = style.getPropertyValue("--ease-out").trim() || "ease-out";

    toast.animate?.([{ scale: 1 }, { scale: 1.03 }, { scale: 1 }], { duration: fast, easing });
  }

  toast.classList.add("show");
  window.clearTimeout(toastTimerId);
  toastTimerId = window.setTimeout(() => toast.classList.remove("show"), TOAST_HOLD[state] ?? TOAST_HOLD.ok);
}

export function createPopupController({
  document,
  dialog,
  panel,
  image,
  closeButton
}) {
  const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";
  // One token per open, so a stale load/error from a previous preview can't touch the current one.
  let openToken = 0;
  let lastTrigger = null;
  let cleanTimerId = 0;

  // The exit lasts --dur-fast; read it rather than hard-coding 160/300 so the two stay in step.
  function fastDurationMs() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue("--dur-fast").trim();
    const value = parseFloat(raw);
    if (!Number.isFinite(value)) {
      return 160;
    }
    return raw.endsWith("ms") ? value : value * 1000;
  }

  function isActive() {
    return dialog.classList.contains("active");
  }

  function focusDialog() {
    if (typeof dialog.focus === "function") {
      dialog.focus();
    }
  }

  function showImage() {
    image.classList.add("is-loaded");
  }

  function close() {
    // Keep the picture until the fade-out is over, otherwise the panel collapses to the 1px
    // placeholder mid-exit. .tc is display:flex, so [hidden] does not remove it from layout
    // and the exit transition still runs.
    openToken += 1;
    clearTimeout(cleanTimerId);
    cleanTimerId = setTimeout(() => {
      if (!isActive()) {
        image.classList.remove("is-loaded");
        image.src = BLANK;
        image.alt = "Preview image";
      }
    }, fastDurationMs() + fastDurationMs());
    dialog.classList.remove("active");
    panel.classList.remove("active");
    dialog.hidden = true;
    dialog.removeAttribute("tabindex");

    if (lastTrigger && typeof lastTrigger.focus === "function") {
      lastTrigger.focus();
    }
  }

  function open(imageUrl, trigger) {
    lastTrigger = trigger || document.activeElement;
    clearTimeout(cleanTimerId);
    const token = ++openToken;

    image.classList.remove("is-loaded", "is-error");
    image.alt = "Preview image";

    // Reserve the real box from the button's stated size, so a portrait picture does not
    // grow the panel after it loads.
    const width = Number(trigger?.dataset?.previewWidth);
    const height = Number(trigger?.dataset?.previewHeight);
    if (width > 0 && height > 0) {
      image.width = width;
      image.height = height;
    }

    image.src = imageUrl;

    // Cached images are already complete before the load event; a same-URL reopen never fires
    // "load" again, so check here or the panel would stay blank.
    if (image.complete && image.naturalWidth > 0) {
      showImage();
    }

    dialog.hidden = false;

    // Grow out of the icon that was pressed, so the panel says where it came from.
    if (trigger?.getBoundingClientRect) {
      const rect = trigger.getBoundingClientRect();
      const originX = rect.left + rect.width / 2 - panel.offsetLeft;
      const originY = rect.top + rect.height / 2 - panel.offsetTop;
      panel.style.transformOrigin = `${originX}px ${originY}px`;
    }

    dialog.tabIndex = -1;
    dialog.classList.add("active");
    panel.classList.add("active");
    focusDialog();

    return token;
  }

  function onDialogClick(event) {
    if (event.target === dialog) {
      close();
    }
  }

  function trapFocus(event) {
    if (!isActive() || event.key !== "Tab") {
      return;
    }

    const focusTargets = [dialog, closeButton].filter(Boolean);
    const currentIndex = focusTargets.indexOf(document.activeElement);
    const lastIndex = focusTargets.length - 1;

    event.preventDefault();

    if (event.shiftKey) {
      const nextIndex = currentIndex <= 0 ? lastIndex : currentIndex - 1;
      focusTargets[nextIndex].focus();
      return;
    }

    const nextIndex = currentIndex === lastIndex ? 0 : currentIndex + 1;
    focusTargets[nextIndex].focus();
  }

  // The picture fades in once it has really loaded, instead of popping in over the placeholder.
  image.addEventListener("load", () => {
    if (image.src !== BLANK) {
      image.classList.remove("is-error");
      showImage();
    }
  });

  // A broken link still shows the panel and says why, instead of leaving an empty transparent box.
  image.addEventListener("error", () => {
    if (image.src === BLANK) {
      return;
    }
    image.alt = "图片没加载出来，点空白处关闭";
    image.classList.remove("is-loaded");
    image.classList.add("is-error");
  });

  dialog.addEventListener("click", onDialogClick);
  panel.addEventListener("click", (event) => event.stopPropagation());

  if (closeButton) {
    closeButton.addEventListener("click", close);
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isActive()) {
      close();
    } else {
      trapFocus(event);
    }
  });

  return { open, close };
}

export function bindActionButtons(root, { onCopyEmail, onPreviewImage }) {
  root.querySelectorAll("[data-copy-email]").forEach((button) => {
    if (button.dataset.boundCopy === "true") {
      return;
    }

    button.dataset.boundCopy = "true";
    button.addEventListener("click", () => {
      onCopyEmail(button.dataset.copyEmail, button);
    });
  });

  root.querySelectorAll("[data-preview-image]").forEach((button) => {
    if (button.dataset.boundPreview === "true") {
      return;
    }

    button.dataset.boundPreview = "true";
    button.addEventListener("click", () => {
      onPreviewImage(button.dataset.previewImage, button);
    });
  });
}

function fallbackCopyText(document, text) {
  const textArea = document.createElement("textarea");
  textArea.value = text;
  textArea.style.position = "fixed";
  textArea.style.top = "0";
  textArea.style.left = "0";

  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();

  let copied = false;

  try {
    copied = document.execCommand("copy");
  } catch (error) {
    copied = false;
  }

  document.body.removeChild(textArea);
  return copied;
}

// The result shows on the button the user is looking at, not only in a toast far below.
function flagCopy(button, state) {
  if (!button) {
    return;
  }

  button.dataset.copyState = state;
  window.clearTimeout(button.copyTimerId);
  button.copyTimerId = window.setTimeout(() => {
    delete button.dataset.copyState;
  }, 1400);
}

async function copyEmail(document, navigatorImpl, email, button) {
  if (!email) {
    return;
  }

  const finish = (copied) => {
    showToast(document, copied ? "邮箱已复制" : "复制失败，请手动选择邮箱", copied ? "ok" : "error");
    flagCopy(button, copied ? "done" : "failed");
  };

  try {
    if (navigatorImpl.clipboard?.writeText) {
      await navigatorImpl.clipboard.writeText(email);
      finish(true);
      return;
    }

    finish(fallbackCopyText(document, email));
  } catch (error) {
    finish(fallbackCopyText(document, email));
  }
}

/* One pressed card at a time. Pointer events cover mouse, pen and touch; the release is
   listened for on the document, so pressing on one card and letting go on another can't
   leave the first one stuck down. A touch only counts as a press after 60ms, and a scroll
   (pointercancel) takes it back, so scrolling past cards never makes them flinch. */
function setupProjectCardPress(windowObj, document) {
  let pressed = null;
  // A touch press waits ~60ms; `pending` is the card that timer belongs to, so leaving early cancels it.
  let pending = null;
  let timerId = 0;

  const release = () => {
    windowObj.clearTimeout(timerId);
    pending = null;
    pressed?.classList.remove("pressed");
    pressed = null;
  };

  // Touch pointers report no relatedTarget, so ask the DOM what is actually under the finger.
  const stillInside = (card, event) => {
    if (event.relatedTarget) {
      return card.contains(event.relatedTarget);
    }

    const hit = document.elementFromPoint(event.clientX, event.clientY);
    return Boolean(hit && card.contains(hit));
  };

  document.querySelectorAll(".projectList").forEach((list) => {
    list.addEventListener("pointerdown", (event) => {
      const card = event.target.closest(".projectItem");

      if (!card || event.button > 0) {
        return;
      }

      release();

      const press = () => {
        // Released or slid away while waiting: do not press a card the finger has left.
        if (pending !== card) {
          return;
        }
        pressed = card;
        card.classList.add("pressed");
      };

      pending = card;

      if (event.pointerType === "touch") {
        timerId = windowObj.setTimeout(press, 60);
      } else {
        press();
      }
    });

    // Sliding off the card while still holding the button cancels the press, including the
    // pending touch press so it never fires after the finger has moved away.
    list.addEventListener("pointerout", (event) => {
      const card = pressed || pending;
      if (card && !stillInside(card, event)) {
        release();
      }
    });
  });

  ["pointerup", "pointercancel", "dragstart"].forEach((type) => document.addEventListener(type, release));
}

function getTheme(windowObj) {
  try {
    const saved = windowObj.localStorage.getItem("themeState");
    if (saved) {
      return saved;
    }
  } catch (error) {
    // Ignore storage access errors.
  }

  if (windowObj.matchMedia?.("(prefers-color-scheme: dark)").matches) {
    return "Dark";
  }

  return "Light";
}

function saveTheme(windowObj, theme) {
  try {
    windowObj.localStorage.setItem("themeState", theme);
  } catch (error) {
    // Ignore storage access errors.
  }
}

function setupTheme(windowObj, document) {
  const html = document.documentElement;
  const tanChiShe = document.getElementById("tanChiShe");
  const checkbox = document.getElementById("myonoffswitch");
  const metaTheme = document.querySelector('meta[name="theme-color"]');

  // Both snake variants are preloaded, keyed by URL, so a theme switch can set src inside the
  // same view-transition callback and the contribution grid cross-fades with the rest of the page.
  const snakeCache = new Map();

  function snakeSrcFor(theme) {
    return (
      "https://raw.githubusercontent.com/Tendo33/Tendo33/output/github-snake" +
      (theme === "Dark" ? "-dark" : "") +
      ".svg"
    );
  }

  function primeSnake(theme) {
    const src = snakeSrcFor(theme);

    if (!tanChiShe || snakeCache.has(src)) {
      return;
    }

    const probe = new Image();
    // Match the <img crossorigin="anonymous">, or the browser will fetch it again instead of reusing the cache.
    probe.crossOrigin = "anonymous";
    probe.onload = () => snakeCache.set(src, probe);
    probe.onerror = () => snakeCache.set(src, null);
    probe.src = src;
  }

  function applyTheme(theme) {
    html.dataset.theme = theme;
    saveTheme(windowObj, theme);

    if (tanChiShe) {
      const snakeSrc = snakeSrcFor(theme);
      const cached = snakeCache.get(snakeSrc);

      if (cached) {
        tanChiShe.src = snakeSrc;
      } else {
        // Not primed yet: load it, and only hide the grid if it is the current theme's grid that fails.
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
          snakeCache.set(snakeSrc, img);
          if (html.dataset.theme === theme) {
            tanChiShe.src = snakeSrc;
          }
        };
        img.onerror = () => {
          snakeCache.set(snakeSrc, null);
          const container = tanChiShe.closest(".tanChiShe");
          if (container && html.dataset.theme === theme) {
            container.style.display = "none";
          }
          console.warn("GitHub snake animation failed to load");
        };
        img.src = snakeSrc;
      }
    }

    if (metaTheme) {
      metaTheme.setAttribute("content", theme === "Dark" ? "#0a0a0f" : "#4a7dbd");
    }

    if (checkbox) {
      checkbox.checked = theme !== "Dark";
    }
  }

  const initialTheme = getTheme(windowObj);
  applyTheme(initialTheme);

  // Warm both variants in the background so the first switch is instant.
  const prime = () => {
    primeSnake("Light");
    primeSnake("Dark");
  };
  (windowObj.requestIdleCallback ?? ((run) => windowObj.setTimeout(run, 1200)))(prime);

  checkbox?.addEventListener("change", () => {
    const next = checkbox.checked ? "Light" : "Dark";
    primeSnake(next);

    // Cross-fade the whole page in one pass so the photo, glass cards and text
    // never change at different moments. Reduced motion gets the plain swap.
    if (typeof document.startViewTransition === "function" && !prefersReducedMotion(windowObj)) {
      const transition = document.startViewTransition(() => applyTheme(next));
      // A fast second toggle skips the first transition; all three promises reject then,
      // which is expected and must not surface as an unhandled rejection.
      transition.updateCallbackDone.catch(() => {});
      transition.ready.catch(() => {});
      transition.finished.catch(() => {});
      return;
    }

    applyTheme(next);
  });
}

function setupMobileMenu(windowObj, document) {
  const menuBtn = document.querySelector(".mobile-menu-btn");
  const sidebar = document.querySelector(".simon-left");
  const overlay = document.querySelector(".mobile-overlay");

  if (!menuBtn || !sidebar || !overlay) {
    return;
  }

  function syncAccessibility() {
    if (windowObj.innerWidth > 800) {
      sidebar.removeAttribute("aria-hidden");
      overlay.setAttribute("aria-hidden", "true");
      return;
    }

    sidebar.setAttribute("aria-hidden", sidebar.classList.contains("active") ? "false" : "true");
    overlay.setAttribute("aria-hidden", overlay.classList.contains("active") ? "false" : "true");
  }

  function openMenu() {
    menuBtn.classList.add("active");
    menuBtn.setAttribute("aria-expanded", "true");
    menuBtn.setAttribute("aria-label", "Close sidebar");
    sidebar.classList.add("active");
    overlay.classList.add("active");
    document.body.style.overflow = "hidden";
    syncAccessibility();
  }

  function closeMenu() {
    menuBtn.classList.remove("active");
    menuBtn.setAttribute("aria-expanded", "false");
    menuBtn.setAttribute("aria-label", "Open sidebar menu");
    sidebar.classList.remove("active");
    overlay.classList.remove("active");
    document.body.style.overflow = "";
    syncAccessibility();
  }

  menuBtn.addEventListener("click", () => {
    if (sidebar.classList.contains("active")) {
      closeMenu();
      return;
    }

    openMenu();
  });

  overlay.addEventListener("click", closeMenu);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && sidebar.classList.contains("active")) {
      closeMenu();
    }
  });

  windowObj.addEventListener("resize", () => {
    if (windowObj.innerWidth > 800 && sidebar.classList.contains("active")) {
      closeMenu();
      return;
    }

    syncAccessibility();
  });

  syncAccessibility();
}

function updateCopyrightYear(document) {
  const yearEl = document.getElementById("copyright-year");
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }
}

/* Hide the loading dot once the page and its fonts are ready, instead of
   waiting for window "load" (which also waits on GitHub/skillicons images). */
function setupLoadingState(windowObj, document) {
  const pageLoading = document.querySelector("#simon-loading");

  return new Promise((resolve) => {
    if (!pageLoading) {
      document.documentElement.classList.add("is-ready");
      resolve();
      return;
    }

    let done = false;
    const hide = () => {
      if (done) {
        return;
      }

      done = true;
      // Entrances (hero, sidebar, tags) start now, as the loader fades, not behind it.
      document.documentElement.classList.add("is-ready");
      pageLoading.style.opacity = "0";
      pageLoading.addEventListener("transitionend", () => pageLoading.classList.add("hidden"), { once: true });
      // Fallback in case transitionend never fires (e.g. reduced motion).
      windowObj.setTimeout(() => pageLoading.classList.add("hidden"), 700);
      resolve();
    };

    const fontsReady = document.fonts?.ready ?? Promise.resolve();
    Promise.race([fontsReady, new Promise((r) => windowObj.setTimeout(r, 1200))]).then(() =>
      windowObj.setTimeout(hide, 80)
    );
  });
}

function prefersReducedMotion(windowObj) {
  return Boolean(windowObj.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

function hasFinePointer(windowObj) {
  return Boolean(windowObj.matchMedia?.("(hover: hover) and (pointer: fine)").matches);
}

/* ===== Card spotlight: feed pointer position to every card in the hovered list ===== */
function setupCardSpotlight(windowObj, document) {
  // The glow follows the pointer: same gate as the parallax, so reduced motion gets a still page.
  if (!hasFinePointer(windowObj) || prefersReducedMotion(windowObj)) {
    return;
  }

  // Only the card under the pointer is updated, so each frame restyles one element.
  document.querySelectorAll(".projectItem").forEach((card) => {
    let frame = 0;
    let lastEvent = null;

    const paint = () => {
      frame = 0;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${lastEvent.clientX - rect.left}px`);
      card.style.setProperty("--my", `${lastEvent.clientY - rect.top}px`);
    };

    card.addEventListener("pointermove", (event) => {
      lastEvent = event;
      if (!frame) {
        frame = windowObj.requestAnimationFrame(paint);
      }
    });
  });
}

/* ===== Background parallax: the blurred backdrop drifts with the pointer ===== */
function setupParallax(windowObj, document) {
  if (!hasFinePointer(windowObj) || prefersReducedMotion(windowObj)) {
    // An inline translate from an earlier session would beat the stylesheet's `translate: none`.
    const still = document.querySelector(".simon-filter");
    if (still) {
      still.style.translate = "";
    }
    return;
  }

  // Write `translate` straight onto the layer: a custom property on <html>
  // would restyle the whole document on every pointer move.
  const backdrop = document.querySelector(".simon-filter");
  let frame = 0;
  let x = 0;
  let y = 0;

  windowObj.addEventListener(
    "pointermove",
    (event) => {
      x = (event.clientX / windowObj.innerWidth - 0.5) * -24;
      y = (event.clientY / windowObj.innerHeight - 0.5) * -16;

      if (!frame) {
        frame = windowObj.requestAnimationFrame(() => {
          frame = 0;
          if (backdrop) {
            backdrop.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
          }
        });
      }
    },
    { passive: true }
  );

  // Leaving the window lets the backdrop drift home instead of freezing off-centre.
  // The pending frame is cancelled too, or it would write the edge position back after the reset.
  const recentre = () => {
    x = 0;
    y = 0;
    if (frame) {
      windowObj.cancelAnimationFrame(frame);
      frame = 0;
    }
    if (backdrop) {
      backdrop.style.translate = "0px 0px";
    }
  };

  document.documentElement.addEventListener("pointerleave", recentre);
  windowObj.addEventListener("blur", recentre);
}

/* ===== Sidebar tags pop in one after another (index drives the CSS delay) ===== */
function setupSidebarStagger(document) {
  document.querySelectorAll(".left-tag-item").forEach((tag, index) => {
    tag.style.setProperty("--i", String(index));
  });
}

/* ===== Sections rise in as they scroll into view ===== */
function setupScrollReveal(windowObj, document) {
  const sections = document.querySelectorAll(".scroll-rise");

  sections.forEach((section) => {
    section.querySelectorAll(".projectItem").forEach((card, index) => {
      card.style.setProperty("--i", String(index));
    });
  });

  if (!("IntersectionObserver" in windowObj) || prefersReducedMotion(windowObj)) {
    sections.forEach((section) => section.classList.add("is-visible"));
    return;
  }

  // Sections are hidden only from here on, so a stale or failed app.js never leaves them invisible.
  document.documentElement.classList.add("reveal-ready");

  const observer = new windowObj.IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { rootMargin: "0px 0px -8% 0px" }
  );

  sections.forEach((section) => observer.observe(section));
}

/* ===== Typewriter: text stays in the DOM (and layout) the whole time; chars are revealed one by one ===== */
export function prepareTypewriter(document, element) {
  const chars = [];
  const walker = document.createTreeWalker(element, 4 /* NodeFilter.SHOW_TEXT */);
  const textNodes = [];

  while (walker.nextNode()) {
    textNodes.push(walker.currentNode);
  }

  textNodes.forEach((node) => {
    const text = node.textContent;
    if (!text.trim()) {
      return;
    }

    const fragment = document.createDocumentFragment();
    // Keep leading/trailing whitespace as plain text so it is not "typed".
    const [, lead, body, trail] = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
    fragment.append(lead);

    Array.from(body).forEach((char) => {
      const span = document.createElement("span");
      span.className = "tw-char tw-pending";
      span.textContent = char;
      fragment.append(span);
      chars.push(span);
    });

    fragment.append(trail);
    node.replaceWith(fragment);
  });

  return chars;
}

function setupTypewriter(windowObj, document, startAfter) {
  const lines = Array.from(document.querySelectorAll("[data-typewriter]"));

  if (!lines.length || prefersReducedMotion(windowObj)) {
    return;
  }

  const queue = lines.map((line) => ({ line, chars: prepareTypewriter(document, line) }));
  const caret = document.createElement("span");
  caret.className = "tw-caret";
  caret.setAttribute("aria-hidden", "true");

  let timerId = null;
  let stopped = false;

  startAfter.then(() => {
    let lineIndex = 0;
    let charIndex = 0;

    const step = () => {
      if (stopped) return;

      const current = queue[lineIndex];

      if (!current) {
        // Typing is over: blink four times, then let the caret fade out instead of blinking forever.
        caret.classList.add("is-idle");
        timerId = windowObj.setTimeout(() => caret.classList.add("is-done"), 4000);
        return;
      }

      const char = current.chars[charIndex];

      if (!char) {
        lineIndex += 1;
        charIndex = 0;
        timerId = windowObj.setTimeout(step, 260);
        return;
      }

      char.classList.remove("tw-pending");
      char.after(caret);
      charIndex += 1;
      timerId = windowObj.setTimeout(step, char.textContent === " " ? 30 : 55);
    };

    timerId = windowObj.setTimeout(step, 350);
  });

  return () => {
    stopped = true;
    if (timerId) {
      windowObj.clearTimeout(timerId);
    }
  };
}

/* ===== Launcher (⌘K / "/") ===== */

function describeHref(href) {
  try {
    const url = new URL(href);
    return url.hostname === "github.com" ? url.pathname.replace(/^\/|\/$/g, "") : url.hostname;
  } catch (error) {
    return "";
  }
}

export function collectLauncherItems(root) {
  return Array.from(root.querySelectorAll(".projectList")).flatMap((list) => {
    const group = list.closest("section")?.querySelector(".title span")?.textContent.trim() ?? "";

    return Array.from(list.querySelectorAll("a.projectItem")).map((card) => ({
      group,
      title: card.querySelector("h3")?.textContent.trim() ?? "",
      desc: card.querySelector("p")?.textContent.trim() ?? "",
      host: describeHref(card.getAttribute("href")),
      href: card.getAttribute("href"),
      icon: card.querySelector("img")?.getAttribute("src") ?? ""
    }));
  });
}

export function filterLauncherItems(items, query) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);

  if (!terms.length) {
    return items;
  }

  const rank = (item) => {
    const title = item.title.toLowerCase();
    if (title.startsWith(terms[0])) return 0;
    if (title.includes(terms[0])) return 1;
    return 2;
  };

  return items
    .filter((item) => {
      const haystack = `${item.title} ${item.desc} ${item.host} ${item.group}`.toLowerCase();
      return terms.every((term) => haystack.includes(term));
    })
    .map((item, index) => ({ item, index, score: rank(item) }))
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map(({ item }) => item);
}

function isEditableTarget(target) {
  return Boolean(target?.closest?.("input, textarea, select, [contenteditable='true']"));
}

function setupLauncher(windowObj, document) {
  const dialog = document.getElementById("launcher");
  const triggers = document.querySelectorAll(".launcher-trigger");

  if (!dialog || typeof dialog.showModal !== "function") {
    triggers.forEach((trigger) => (trigger.hidden = true));
    document.querySelector(".footer-hint")?.setAttribute("hidden", "");
    return;
  }

  const input = dialog.querySelector(".launcher-input");
  const list = dialog.querySelector(".launcher-results");
  const items = collectLauncherItems(document);
  let results = items;
  let activeIndex = 0;

  function setActive(index) {
    const options = list.querySelectorAll(".launcher-option");
    if (!options.length) {
      input.removeAttribute("aria-activedescendant");
      return;
    }

    activeIndex = (index + options.length) % options.length;
    options.forEach((option, i) => option.setAttribute("aria-selected", String(i === activeIndex)));

    const active = options[activeIndex];
    input.setAttribute("aria-activedescendant", active.id);
    active.scrollIntoView?.({ block: "nearest" });
  }

  function render() {
    results = filterLauncherItems(items, input.value);
    list.replaceChildren();

    if (!results.length) {
      const empty = document.createElement("li");
      empty.className = "launcher-empty";
      empty.setAttribute("role", "presentation");
      empty.textContent = `没找到「${input.value.trim()}」，可能还在脑子里没做出来 🤔`;
      list.append(empty);
      setActive(0);
      return;
    }

    let currentGroup = null;
    results.forEach((item, index) => {
      if (item.group !== currentGroup) {
        currentGroup = item.group;
        const heading = document.createElement("li");
        heading.className = "launcher-group";
        heading.setAttribute("role", "presentation");
        heading.textContent = item.group;
        list.append(heading);
      }

      const option = document.createElement("li");
      option.className = "launcher-option";
      option.id = `launcher-option-${index}`;
      option.setAttribute("role", "option");
      option.dataset.index = String(index);

      const icon = document.createElement("img");
      icon.src = item.icon;
      icon.alt = "";

      const text = document.createElement("span");
      text.className = "launcher-option-text";
      const title = document.createElement("span");
      title.className = "launcher-option-title";
      title.textContent = item.title;
      const desc = document.createElement("span");
      desc.className = "launcher-option-desc";
      desc.textContent = item.desc;
      text.append(title, desc);

      const host = document.createElement("span");
      host.className = "launcher-option-host";
      host.textContent = item.host;

      option.append(icon, text, host);
      list.append(option);
    });

    setActive(0);
  }

  function openItem(item) {
    if (!item) {
      return;
    }

    windowObj.open(item.href, "_blank", "noopener,noreferrer");
    closeLauncher();
  }

  // Leaving is animated too: data-closing plays the exit, then the dialog really closes.
  let closing = false;
  let closeTimerId = 0;

  // The exit length comes from the same token the stylesheet uses.
  function fastMs() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue("--dur-fast").trim();
    const value = parseFloat(raw);
    if (!Number.isFinite(value)) {
      return 160;
    }
    return raw.endsWith("ms") ? value : value * 1000;
  }

  function finishClose() {
    windowObj.clearTimeout(closeTimerId);
    dialog.removeAttribute("data-closing");
    dialog.classList.remove("is-entering");
    closing = false;

    if (dialog.open) {
      dialog.close();
    }
  }

  function closeLauncher() {
    if (!dialog.open) {
      return;
    }

    // A second close request (Esc again, ⌘K, backdrop) closes at once instead of being ignored,
    // so the panel can never sit invisible but modal while the timer runs.
    if (closing || prefersReducedMotion(windowObj)) {
      finishClose();
      return;
    }

    closing = true;
    dialog.setAttribute("data-closing", "");
    closeTimerId = windowObj.setTimeout(finishClose, fastMs());
  }

  // Esc goes through the same exit instead of vanishing.
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeLauncher();
  });

  function open() {
    if (dialog.open) {
      // Already on its way out: take it back at full visibility instead of replaying the entrance.
      if (closing) {
        windowObj.clearTimeout(closeTimerId);
        dialog.removeAttribute("data-closing");
        closing = false;
        input.focus();
      }
      return;
    }

    input.value = "";
    render();
    dialog.showModal();
    // Entrance runs only now, and is dropped once it ends, so a cancelled exit never restarts it.
    dialog.classList.add("is-entering");
    input.focus();
  }

  dialog.addEventListener("animationend", (event) => {
    if (event.animationName === "launcherIn") {
      dialog.classList.remove("is-entering");
    }
  });

  // Debounce function to improve search performance
  function debounce(fn, delay) {
    let timer = null;
    return function(...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  input.addEventListener("input", debounce(render, 150));

  input.addEventListener("keydown", (event) => {
    if (event.isComposing) {
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive(activeIndex + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive(activeIndex - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      openItem(results[activeIndex]);
    }
  });

  list.addEventListener("click", (event) => {
    const option = event.target.closest(".launcher-option");
    if (option) {
      openItem(results[Number(option.dataset.index)]);
    }
  });

  list.addEventListener("mousemove", (event) => {
    const option = event.target.closest(".launcher-option");
    if (option && Number(option.dataset.index) !== activeIndex) {
      setActive(Number(option.dataset.index));
    }
  });

  // Clicking the backdrop lands on the <dialog> element itself.
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      closeLauncher();
    }
  });

  triggers.forEach((trigger) => trigger.addEventListener("click", open));

  document.addEventListener("keydown", (event) => {
    if (document.querySelector(".tc.active")) {
      return;
    }

    const isShortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
    const isSlash = event.key === "/" && !event.metaKey && !event.ctrlKey && !isEditableTarget(event.target);

    if (isShortcut) {
      event.preventDefault();
      dialog.open && !closing ? closeLauncher() : open();
    } else if (isSlash && !dialog.open) {
      event.preventDefault();
      open();
    }
  });
}

export async function initHomePage({
  windowObj = window,
  documentObj = document,
  navigatorImpl = window.navigator
} = {}) {
  updateCopyrightYear(documentObj);
  setupTheme(windowObj, documentObj);
  setupMobileMenu(windowObj, documentObj);
  const loaded = setupLoadingState(windowObj, documentObj);
  setupSidebarStagger(documentObj);
  setupScrollReveal(windowObj, documentObj);
  setupTypewriter(windowObj, documentObj, loaded);

  const popup = createPopupController({
    document: documentObj,
    dialog: documentObj.querySelector(".tc"),
    panel: documentObj.querySelector(".tc-main"),
    image: documentObj.querySelector(".tc-img"),
    closeButton: documentObj.querySelector(".tc-close")
  });

  bindActionButtons(documentObj, {
    onCopyEmail: (email, button) => copyEmail(documentObj, navigatorImpl, email, button),
    onPreviewImage: (imageUrl, trigger) => popup.open(imageUrl, trigger)
  });

  setupProjectCardPress(windowObj, documentObj);
  setupCardSpotlight(windowObj, documentObj);
  setupParallax(windowObj, documentObj);
  setupLauncher(windowObj, documentObj);
}
