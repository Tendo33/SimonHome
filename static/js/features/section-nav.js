import { prefersReducedMotion } from "../platform.js?v=1.4.1";

/* ===== Section quick-jump nav: Apple segmented gliding pill + smooth stuck bar ===== */
export function setupSectionNav(windowObj, document) {
  const nav = document.querySelector(".section-nav");
  const navLinks = Array.from(document.querySelectorAll(".section-nav-link[href^='#']"));
  if (!nav || !navLinks.length) {
    return;
  }

  const pill = nav.querySelector(".section-nav-pill");
  const topButton = nav.querySelector(".section-nav-top");
  const header = document.querySelector("#main-content > header");

  const pairs = navLinks
    .map((link) => ({
      link,
      section: document.querySelector(link.getAttribute("href"))
    }))
    .filter((pair) => pair.section);

  if (!pairs.length) {
    return;
  }

  let currentId = pairs[0].section.id;
  // After a click the page glides to the target; the sections it passes must not each grab the pill.
  let lockedTo = null;
  let releaseLock = null;
  const hasScrollEnd = "onscrollend" in windowObj;

  const lockUntilScrollEnds = (id) => {
    // A new click supersedes the old lock without resyncing, so the pill does not flash back.
    releaseLock?.(false);
    lockedTo = id;
    let timer = 0;
    const unlock = (resync = true) => {
      windowObj.clearTimeout(timer);
      windowObj.removeEventListener("scrollend", unlock);
      if (releaseLock === unlock) {
        releaseLock = null;
        lockedTo = null;
        // The glide may have been interrupted by a manual scroll: follow where the page really is.
        if (resync !== false) {
          sync();
        }
      }
    };
    releaseLock = unlock;
    windowObj.addEventListener("scrollend", unlock);
    // Without scrollend, release after a typical glide; with it, this only covers a click that
    // never scrolls (already at the target), so long glides are not cut short.
    timer = windowObj.setTimeout(unlock, hasScrollEnd ? 3000 : 1000);
  };

  // On phones the strip scrolls sideways; fade its right edge only while more tabs hide there.
  const syncOverflow = () => {
    nav.classList.toggle("can-scroll-left", nav.scrollLeft > 2);
    nav.classList.toggle("can-scroll-right", nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 2);
  };
  nav.addEventListener("scroll", syncOverflow, { passive: true });
  windowObj.addEventListener("resize", syncOverflow, { passive: true });
  // The stuck "top" button grows into the strip and web fonts change tab widths; neither scrolls.
  if (topButton && "ResizeObserver" in windowObj) {
    new windowObj.ResizeObserver(syncOverflow).observe(topButton);
  }
  document.fonts?.ready?.then(syncOverflow);
  syncOverflow();

  const positionPill = (link, animate = true) => {
    if (!pill || !link) {
      return;
    }

    if (!animate) {
      nav.classList.remove("has-pill-motion");
    }

    nav.style.setProperty("--pill-x", `${link.offsetLeft}px`);
    nav.style.setProperty("--pill-w", `${link.offsetWidth}px`);
    nav.classList.add("has-pill");

    if (!animate) {
      windowObj.requestAnimationFrame(() => nav.classList.add("has-pill-motion"));
    }
  };

  const setActive = (targetId, { animate = true, scrollNav = false } = {}) => {
    currentId = targetId;
    let activeLink = null;

    pairs.forEach(({ link, section }) => {
      const active = section.id === targetId;
      link.classList.toggle("is-active", active);
      if (active) {
        link.setAttribute("aria-current", "location");
        activeLink = link;
      } else {
        link.removeAttribute("aria-current");
      }
    });

    if (activeLink) {
      positionPill(activeLink, animate);
      if (scrollNav && nav.scrollWidth > nav.clientWidth) {
        // Scroll only the nav strip sideways; scrollIntoView would also nudge the page vertically
        // (sticky nav), which at the page end fought the footer check and pulled the page back up.
        const navBox = nav.getBoundingClientRect();
        const linkBox = activeLink.getBoundingClientRect();
        const edge = 28; // clear the edge fade
        const delta =
          linkBox.left < navBox.left + edge
            ? linkBox.left - navBox.left - edge
            : linkBox.right > navBox.right - edge
              ? linkBox.right - navBox.right + edge
              : 0;
        if (delta) {
          nav.scrollBy?.({ left: delta, behavior: prefersReducedMotion(windowObj) ? "auto" : "smooth" });
        }
      }
    }
  };

  // Initial placement snaps immediately without growing from 0px, then re-snaps after fonts settle.
  setActive(currentId, { animate: false });
  document.fonts?.ready?.then(() => setActive(currentId, { animate: false }));
  windowObj.addEventListener("resize", () => setActive(currentId, { animate: false }), { passive: true });

  pairs.forEach(({ link, section }) => {
    link.addEventListener("click", () => {
      lockUntilScrollEnds(section.id);
      setActive(section.id, { animate: true, scrollNav: true });
    });
  });

  if (topButton) {
    topButton.addEventListener("click", () => {
      windowObj.scrollTo({
        top: 0,
        behavior: prefersReducedMotion(windowObj) ? "auto" : "smooth"
      });
      lockUntilScrollEnds(pairs[0].section.id);
      setActive(pairs[0].section.id, { animate: true, scrollNav: true });
    });
  }

  if (!("IntersectionObserver" in windowObj)) {
    return;
  }

  if (header) {
    const stuckObserver = new windowObj.IntersectionObserver(
      (entries) => {
        const stuck = !entries[0].isIntersecting;
        nav.classList.toggle("is-stuck", stuck);
        // The header (and the SimonSun gradient in it) is out of sight: let its loop rest.
        document.documentElement.classList.toggle("is-header-off", stuck);
        if (topButton) {
          topButton.setAttribute("aria-hidden", stuck ? "false" : "true");
          topButton.tabIndex = stuck ? 0 : -1;
        }
      },
      { threshold: 0 }
    );
    stuckObserver.observe(header);
  }

  // The last section is short, so at the page end its top never reaches the 15–35% band; once the
  // footer comes into view the last section owns the pill, and the band takes over again on the way up.
  let bandId = currentId;
  let atEnd = false;
  const sync = () => {
    const id = atEnd ? pairs[pairs.length - 1].section.id : bandId;
    if (!lockedTo && id !== currentId) {
      setActive(id, { animate: true, scrollNav: true });
    }
  };

  const observer = new windowObj.IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible.length) {
        bandId = visible[0].target.id;
      }
      sync();
    },
    { rootMargin: "-15% 0px -65% 0px", threshold: 0 }
  );

  pairs.forEach(({ section }) => observer.observe(section));

  const footer = document.querySelector("footer");
  if (footer) {
    new windowObj.IntersectionObserver(
      (entries) => {
        atEnd = entries[0].isIntersecting;
        sync();
      },
      { threshold: 0 }
    ).observe(footer);
  }
}
