import { matchesMedia, prefersReducedMotion, readDurationMs, readToken } from "../platform.js?v=1.4.2";

/* Theme state: the stored choice wins, otherwise the system preference. index.html and 404.html
   repeat this rule in an inline script to paint the right theme first; tests/theme.test.js keeps
   the three in step. */
export const THEME_STORAGE_KEY = "themeState";
export const THEME_COLORS = { Light: "#4a7dbd", Dark: "#0a0a0f" };
export function resolveTheme(windowObj) {
  try {
    const saved = windowObj.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved) {
      return saved;
    }
  } catch (error) {
    // Ignore storage access errors.
  }

  if (matchesMedia(windowObj, "(prefers-color-scheme: dark)")) {
    return "Dark";
  }

  return "Light";
}

function saveTheme(windowObj, theme) {
  try {
    windowObj.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (error) {
    // Ignore storage access errors.
  }
}

export function setupTheme(windowObj, document) {
  const html = document.documentElement;
  const checkbox = document.getElementById("myonoffswitch");
  const metaTheme = document.querySelector('meta[name="theme-color"]');

  function applyTheme(theme) {
    html.dataset.theme = theme;
    saveTheme(windowObj, theme);

    if (metaTheme) {
      metaTheme.setAttribute("content", THEME_COLORS[theme] ?? THEME_COLORS.Light);
    }

    if (checkbox) {
      checkbox.checked = theme !== "Dark";
    }
  }

  const initialTheme = resolveTheme(windowObj);
  applyTheme(initialTheme);

  let irisToken = 0;
  let activeTransition = null;
  let activeIrisAnim = null;

  checkbox?.addEventListener("change", () => {
    const next = checkbox.checked ? "Light" : "Dark";

    // Radial iris reveal from the knob that was just flipped. Reduced motion gets an instant swap.
    if (typeof document.startViewTransition === "function" && !prefersReducedMotion(windowObj)) {
      const origin = checkbox.closest(".onoffswitch")?.querySelector(".onoffswitch-switch") || checkbox;
      const rect = origin.getBoundingClientRect?.();
      const canIris = Boolean(rect && typeof html.animate === "function");
      const token = ++irisToken;

      // Cancel any in-flight iris animation & skip prior transition cleanly before starting a new one.
      activeIrisAnim?.cancel();
      activeIrisAnim = null;
      if (activeTransition) {
        activeTransition.skipTransition?.();
        activeTransition = null;
      }

      if (canIris) {
        html.classList.add("theme-iris");
      }

      const transition = document.startViewTransition(() => applyTheme(next));
      activeTransition = transition;

      if (canIris) {
        transition.ready
          .then(() => {
            if (token !== irisToken) {
              return;
            }
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            const endRadius = Math.hypot(
              Math.max(cx, windowObj.innerWidth - cx),
              Math.max(cy, windowObj.innerHeight - cy)
            );
            activeIrisAnim = html.animate(
              {
                clipPath: [
                  `circle(0px at ${cx}px ${cy}px)`,
                  `circle(${Math.ceil(endRadius)}px at ${cx}px ${cy}px)`
                ]
              },
              {
                duration: readDurationMs(document, "--dur-slow", 420),
                easing: readToken(document, "--ease-in-out", "cubic-bezier(0.32, 0.72, 0, 1)"),
                pseudoElement: "::view-transition-new(root)"
              }
            );
          })
          .catch(() => {});
      }

      transition.updateCallbackDone.catch(() => {});
      transition.ready.catch(() => {});
      transition.finished
        .catch(() => {})
        .finally(() => {
          if (token === irisToken) {
            activeIrisAnim = null;
            activeTransition = null;
            html.classList.remove("theme-iris");
          }
        });
      return;
    }

    applyTheme(next);
  });
}
