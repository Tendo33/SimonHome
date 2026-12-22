import { hasFinePointer, prefersReducedMotion } from "../platform.js?v=1.4.2";

/* ===== Background parallax: frame-rate-independent damped lerp (0% idle CPU) ===== */
export function setupParallax(windowObj, document) {
  const backdrop = document.querySelector(".simon-filter");
  if (!backdrop) {
    return;
  }

  if (!hasFinePointer(windowObj) || prefersReducedMotion(windowObj)) {
    // An inline translate from an earlier session would beat the stylesheet's `translate: none`.
    backdrop.style.translate = "";
    return;
  }

  let frame = 0;
  let lastTime = 0;
  let curX = 0;
  let curY = 0;
  let targetX = 0;
  let targetY = 0;

  const tick = (now) => {
    const dt = lastTime ? Math.min((now - lastTime) / 16.667, 3) : 1;
    lastTime = now;
    // Exponential smoothing calibrated for 60Hz/120Hz ProMotion consistency
    const factor = 1 - Math.pow(1 - 0.085, dt);
    curX += (targetX - curX) * factor;
    curY += (targetY - curY) * factor;

    const remaining = Math.hypot(targetX - curX, targetY - curY);
    if (remaining < 0.04) {
      curX = targetX;
      curY = targetY;
      backdrop.style.translate = `${curX.toFixed(2)}px ${curY.toFixed(2)}px`;
      frame = 0;
      lastTime = 0;
      return;
    }

    backdrop.style.translate = `${curX.toFixed(2)}px ${curY.toFixed(2)}px`;
    frame = windowObj.requestAnimationFrame(tick);
  };

  const wake = () => {
    if (!frame) {
      lastTime = 0;
      frame = windowObj.requestAnimationFrame(tick);
    }
  };

  windowObj.addEventListener(
    "pointermove",
    (event) => {
      // A gentle 12 x 8px drift: enough depth for glass over a photo, not enough to pull focus.
      targetX = (event.clientX / windowObj.innerWidth - 0.5) * -12;
      targetY = (event.clientY / windowObj.innerHeight - 0.5) * -8;
      wake();
    },
    { passive: true }
  );

  // Leaving the window lets the backdrop glide home smoothly instead of freezing off-centre.
  const recentre = () => {
    targetX = 0;
    targetY = 0;
    wake();
  };

  document.documentElement.addEventListener("pointerleave", recentre);
  windowObj.addEventListener("blur", recentre);
}
