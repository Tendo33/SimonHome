import { readDurationMs } from "../platform.js?v=1.4.1";

export function setupImagePreview(windowObj, document) {
  const dialog = document.querySelector(".tc");
  const panel = document.querySelector(".tc-main");
  const image = document.querySelector(".tc-img");
  const closeButton = document.querySelector(".tc-close");
  // The transparent placeholder index.html ships with; the panel goes back to it once closed.
  const BLANK = image.getAttribute("src");
  let lastTrigger = null;
  let cleanTimerId = 0;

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
    windowObj.clearTimeout(cleanTimerId);
    cleanTimerId = windowObj.setTimeout(() => {
      if (!isActive()) {
        image.classList.remove("is-loaded");
        image.src = BLANK;
        image.alt = "Preview image";
      }
    }, readDurationMs(document, "--dur-fast", 160) * 2);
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
    windowObj.clearTimeout(cleanTimerId);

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
    if (image.getAttribute("src") !== BLANK) {
      image.classList.remove("is-error");
      showImage();
    }
  });

  // A broken link still shows the panel and says why, instead of leaving an empty transparent box.
  image.addEventListener("error", () => {
    if (image.getAttribute("src") === BLANK) {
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

  document.querySelectorAll("[data-preview-image]").forEach((button) => {
    button.addEventListener("click", () => open(button.dataset.previewImage, button));
  });

  return { open, close };
}
