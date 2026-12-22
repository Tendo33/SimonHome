/* Hide the loading dot once the page and its fonts are ready, instead of
   waiting for window "load" (which also waits on GitHub/skillicons images). */
export function setupLoadingState(windowObj, document) {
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

    // Warm cache: the fonts are already usable, so the loader is never shown at all.
    if (document.fonts?.status === "loaded" && document.fonts.check?.('1em "Pacifico"')) {
      pageLoading.classList.add("hidden");
      hide();
      return;
    }

    const fontsReady = document.fonts?.ready ?? Promise.resolve();
    Promise.race([fontsReady, new Promise((r) => windowObj.setTimeout(r, 1200))]).then(() =>
      windowObj.setTimeout(hide, 80)
    );
  });
}
