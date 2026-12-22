import { prefersReducedMotion } from "../platform.js?v=1.4.2";

/* ===== Sections rise in as they scroll into view ===== */
export function setupScrollReveal(windowObj, document) {
  const sections = document.querySelectorAll(".scroll-rise");

  sections.forEach((section) => {
    const cards = section.querySelectorAll(".projectItem");
    const count = section.querySelector(".title-count");
    if (count) {
      count.textContent = String(cards.length);
    }

    cards.forEach((card, index) => {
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
