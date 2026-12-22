/* Composition root: the only module that knows every feature. Features never import each other
   except along the edges listed in tests/architecture.test.js. */
import { setupCopyEmail } from "./features/copy-email.js?v=1.4.2";
import { setupImagePreview } from "./features/image-preview.js?v=1.4.2";
import { setupTheme } from "./features/theme.js?v=1.4.2";
import { setupSnake } from "./features/snake.js?v=1.4.2";
import { setupMobileMenu } from "./features/mobile-menu.js?v=1.4.2";
import { setupLoadingState } from "./features/loading.js?v=1.4.2";
import { setupScrollReveal } from "./features/scroll-reveal.js?v=1.4.2";
import { setupSectionNav } from "./features/section-nav.js?v=1.4.2";
import { setupTypewriter } from "./features/typewriter.js?v=1.4.2";
import { setupCardPress, setupCardSpotlight } from "./features/card-pointer.js?v=1.4.2";
import { setupParallax } from "./features/parallax.js?v=1.4.2";
import { setupLauncher } from "./features/launcher.js?v=1.4.2";

export async function initHomePage({
  windowObj = window,
  documentObj = document,
  navigatorImpl = window.navigator
} = {}) {
  const year = documentObj.getElementById("copyright-year");
  if (year) {
    year.textContent = String(new Date().getFullYear());
  }

  setupTheme(windowObj, documentObj);
  setupSnake(windowObj, documentObj);
  setupMobileMenu(windowObj, documentObj);
  const loaded = setupLoadingState(windowObj, documentObj);
  setupScrollReveal(windowObj, documentObj);
  setupSectionNav(windowObj, documentObj);
  setupTypewriter(windowObj, documentObj, loaded);
  setupImagePreview(windowObj, documentObj);
  setupCopyEmail(windowObj, documentObj, navigatorImpl);
  setupCardPress(windowObj, documentObj);
  setupCardSpotlight(windowObj, documentObj);
  setupParallax(windowObj, documentObj);
  setupLauncher(windowObj, documentObj);
}
