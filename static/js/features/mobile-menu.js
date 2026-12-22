import { COMPACT_MAX_WIDTH } from "../platform.js?v=1.4.1";

export function setupMobileMenu(windowObj, document) {
  const menuBtn = document.querySelector(".mobile-menu-btn");
  const sidebar = document.querySelector(".simon-left");
  const overlay = document.querySelector(".mobile-overlay");
  const main = document.getElementById("main-content");

  if (!menuBtn || !sidebar || !overlay) {
    return;
  }

  function syncAccessibility() {
    const open = sidebar.classList.contains("active");

    // While the drawer is open, Tab must not wander into the page behind the overlay.
    if (main) {
      main.inert = open && windowObj.innerWidth <= COMPACT_MAX_WIDTH;
    }

    if (windowObj.innerWidth > COMPACT_MAX_WIDTH) {
      sidebar.removeAttribute("aria-hidden");
      overlay.setAttribute("aria-hidden", "true");
      return;
    }

    sidebar.setAttribute("aria-hidden", open ? "false" : "true");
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
    sidebar.tabIndex = -1;
    sidebar.focus?.({ preventScroll: true });
  }

  function closeMenu() {
    const returnFocus = sidebar.contains(document.activeElement);
    menuBtn.classList.remove("active");
    menuBtn.setAttribute("aria-expanded", "false");
    menuBtn.setAttribute("aria-label", "Open sidebar menu");
    sidebar.classList.remove("active");
    overlay.classList.remove("active");
    document.body.style.overflow = "";
    sidebar.removeAttribute("tabindex");
    syncAccessibility();
    if (returnFocus) {
      menuBtn.focus?.();
    }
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
    if (windowObj.innerWidth > COMPACT_MAX_WIDTH && sidebar.classList.contains("active")) {
      closeMenu();
      return;
    }

    syncAccessibility();
  });

  syncAccessibility();
}
