import { prefersReducedMotion, readDurationMs, readToken } from "../platform.js?v=1.4.1";

// One toast, reused. A new message replaces the current one in place instead of
// queueing behind it, so repeated clicks never stretch the wait.
const TOAST_ICONS = {
  ok: "M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z",
  error: "M11 7h2v7h-2zm0 9h2v2h-2z"
};
const TOAST_HOLD = { ok: 1800, error: 2600 };
let toastTimerId = 0;

export function showToast(document, message, state = "ok") {
  const toast = document.getElementById("toast-notification");
  if (!toast) {
    return;
  }

  const label = toast.querySelector("span");
  const wasShowing = toast.classList.contains("show");
  const calm = prefersReducedMotion(document.defaultView);

  label.textContent = message;

  toast.dataset.state = state;
  toast.querySelector("path")?.setAttribute("d", TOAST_ICONS[state] ?? TOAST_ICONS.ok);

  // Already on screen: a tiny pop says "again" without moving anything.
  if (wasShowing && !calm) {
    const fast = readDurationMs(document, "--dur-fast", 160);
    const easing = readToken(document, "--ease-out", "ease-out");

    toast.animate?.([{ scale: 1 }, { scale: 1.03 }, { scale: 1 }], { duration: fast, easing });
  }

  toast.classList.add("show");
  document.defaultView.clearTimeout(toastTimerId);
  toastTimerId = document.defaultView.setTimeout(() => toast.classList.remove("show"), TOAST_HOLD[state] ?? TOAST_HOLD.ok);
}
