import { hasFinePointer, prefersReducedMotion } from "../platform.js?v=1.4.2";

/* One pressed card at a time. Pointer events cover mouse, pen and touch; the release is
   listened for on the document, so pressing on one card and letting go on another can't
   leave the first one stuck down. A touch only counts as a press after 60ms, and a scroll
   (pointercancel) takes it back, so scrolling past cards never makes them flinch. */
export function setupCardPress(windowObj, document) {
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
/* ===== Card spotlight: feed pointer position to every card in the hovered list ===== */
export function setupCardSpotlight(windowObj, document) {
  // The glow follows the pointer: same gate as the parallax, so reduced motion gets a still page.
  if (!hasFinePointer(windowObj) || prefersReducedMotion(windowObj)) {
    return;
  }

  // Only the card under the pointer is updated, so each frame restyles one element. Its box is
  // measured once when the pointer enters (and again after a scroll), never per frame: reading
  // layout right after writing --mx/--my forced a synchronous layout on every pointer frame.
  let scrolled = 0;
  windowObj.addEventListener("scroll", () => (scrolled += 1), { passive: true });

  document.querySelectorAll(".projectItem").forEach((card) => {
    let frame = 0;
    let lastEvent = null;
    let rect = null;
    let measuredAt = -1;

    const paint = () => {
      frame = 0;
      if (!rect || measuredAt !== scrolled) {
        rect = card.getBoundingClientRect();
        measuredAt = scrolled;
      }
      card.style.setProperty("--mx", `${lastEvent.clientX - rect.left}px`);
      card.style.setProperty("--my", `${lastEvent.clientY - rect.top}px`);
    };

    card.addEventListener("pointerenter", () => {
      rect = null;
    });

    card.addEventListener("pointermove", (event) => {
      lastEvent = event;
      if (!frame) {
        frame = windowObj.requestAnimationFrame(paint);
      }
    });
  });
}
