import { collectCatalog } from "./catalog.js?v=1.4.2";
import { prefersReducedMotion, readDurationMs } from "../platform.js?v=1.4.2";

export function filterLauncherItems(items, query) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);

  if (!terms.length) {
    return items;
  }

  const rank = (item) => {
    const title = item.title.toLowerCase();
    if (title.startsWith(terms[0])) return 0;
    if (title.includes(terms[0])) return 1;
    return 2;
  };

  return items
    .filter((item) => {
      const haystack = `${item.title} ${item.desc} ${item.host} ${item.group}`.toLowerCase();
      return terms.every((term) => haystack.includes(term));
    })
    .map((item, index) => ({ item, index, score: rank(item) }))
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map(({ item }) => item);
}

function isEditableTarget(target) {
  return Boolean(target?.closest?.("input, textarea, select, [contenteditable='true']"));
}
export function setupLauncher(windowObj, document) {
  const dialog = document.getElementById("launcher");
  const triggers = document.querySelectorAll(".launcher-trigger");

  if (!dialog || typeof dialog.showModal !== "function") {
    triggers.forEach((trigger) => (trigger.hidden = true));
    document.querySelector(".footer-hint")?.setAttribute("hidden", "");
    return;
  }

  const input = dialog.querySelector(".launcher-input");
  const list = dialog.querySelector(".launcher-results");
  const items = collectCatalog(document);
  let results = items;
  let activeIndex = 0;

  const highlight = document.createElement("li");
  highlight.className = "launcher-highlight";
  highlight.setAttribute("role", "presentation");
  highlight.setAttribute("aria-hidden", "true");

  function syncHighlight(active, animate = true) {
    if (!active) {
      list.classList.remove("has-highlight", "has-highlight-motion");
      return;
    }

    if (!animate) {
      list.classList.remove("has-highlight-motion");
    }

    list.style.setProperty("--hl-y", `${active.offsetTop}px`);
    list.style.setProperty("--hl-h", `${active.offsetHeight}px`);
    list.classList.add("has-highlight");

    if (!animate) {
      windowObj.requestAnimationFrame(() => list.classList.add("has-highlight-motion"));
    }
  }

  function setActive(index, animate = true) {
    const options = list.querySelectorAll(".launcher-option");
    if (!options.length) {
      input.removeAttribute("aria-activedescendant");
      syncHighlight(null, false);
      return;
    }

    activeIndex = (index + options.length) % options.length;
    options.forEach((option, i) => option.setAttribute("aria-selected", String(i === activeIndex)));

    const active = options[activeIndex];
    input.setAttribute("aria-activedescendant", active.id);
    syncHighlight(active, animate);
    active.scrollIntoView?.({ block: "nearest" });
  }

  function render() {
    results = filterLauncherItems(items, input.value);
    list.replaceChildren(highlight);

    if (!results.length) {
      const empty = document.createElement("li");
      empty.className = "launcher-empty";
      empty.setAttribute("role", "presentation");
      empty.textContent = `没找到「${input.value.trim()}」，可能还在脑子里没做出来 🤔`;
      list.append(empty);
      setActive(0, false);
      return;
    }

    let currentGroup = null;
    results.forEach((item, index) => {
      if (item.group !== currentGroup) {
        currentGroup = item.group;
        const heading = document.createElement("li");
        heading.className = "launcher-group";
        heading.setAttribute("role", "presentation");
        heading.textContent = item.group;
        list.append(heading);
      }

      const option = document.createElement("li");
      option.className = "launcher-option";
      option.id = `launcher-option-${index}`;
      option.setAttribute("role", "option");
      option.dataset.index = String(index);

      const icon = document.createElement("img");
      icon.src = item.icon;
      icon.alt = "";
      icon.classList.toggle("is-frost", Boolean(item.iconFrost));

      const text = document.createElement("span");
      text.className = "launcher-option-text";
      const title = document.createElement("span");
      title.className = "launcher-option-title";
      title.textContent = item.title;
      const desc = document.createElement("span");
      desc.className = "launcher-option-desc";
      desc.textContent = item.desc;
      text.append(title, desc);

      const host = document.createElement("span");
      host.className = "launcher-option-host";
      host.textContent = item.host;

      option.append(icon, text, host);
      list.append(option);
    });

    setActive(0, false);
  }

  function openItem(item) {
    if (!item) {
      return;
    }

    windowObj.open(item.href, "_blank", "noopener,noreferrer");
    closeLauncher();
  }

  // Leaving is animated too: data-closing plays the exit, then the dialog really closes.
  let closing = false;
  let closeTimerId = 0;

  function finishClose() {
    windowObj.clearTimeout(closeTimerId);
    dialog.removeAttribute("data-closing");
    dialog.classList.remove("is-entering");
    closing = false;

    if (dialog.open) {
      dialog.close();
    }
  }

  function closeLauncher() {
    if (!dialog.open) {
      return;
    }

    // A second close request (Esc again, ⌘K, backdrop) closes at once instead of being ignored,
    // so the panel can never sit invisible but modal while the timer runs.
    if (closing || prefersReducedMotion(windowObj)) {
      finishClose();
      return;
    }

    closing = true;
    dialog.setAttribute("data-closing", "");
    closeTimerId = windowObj.setTimeout(finishClose, readDurationMs(document, "--dur-fast", 160));
  }

  // Esc goes through the same exit instead of vanishing.
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeLauncher();
  });

  function open() {
    if (dialog.open) {
      // Already on its way out: take it back at full visibility instead of replaying the entrance.
      if (closing) {
        windowObj.clearTimeout(closeTimerId);
        dialog.removeAttribute("data-closing");
        closing = false;
        input.focus();
      }
      return;
    }

    input.value = "";
    dialog.showModal();
    render();
    // Entrance runs only now, and is dropped once it ends, so a cancelled exit never restarts it.
    dialog.classList.add("is-entering");
    input.focus();
  }

  dialog.addEventListener("animationend", (event) => {
    if (event.animationName === "launcherIn") {
      dialog.classList.remove("is-entering");
    }
  });

  input.addEventListener("input", render);

  input.addEventListener("keydown", (event) => {
    if (event.isComposing) {
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive(activeIndex + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive(activeIndex - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      openItem(results[activeIndex]);
    }
  });

  list.addEventListener("click", (event) => {
    const option = event.target.closest(".launcher-option");
    if (option) {
      openItem(results[Number(option.dataset.index)]);
    }
  });

  list.addEventListener("mousemove", (event) => {
    const option = event.target.closest(".launcher-option");
    if (option && Number(option.dataset.index) !== activeIndex) {
      setActive(Number(option.dataset.index));
    }
  });

  // Clicking the backdrop lands on the <dialog> element itself.
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      closeLauncher();
    }
  });

  triggers.forEach((trigger) => trigger.addEventListener("click", open));

  document.addEventListener("keydown", (event) => {
    // Never stack on top of another modal.
    if (!dialog.open && document.querySelector("dialog[open]")) {
      return;
    }

    const isShortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
    const isSlash = event.key === "/" && !event.metaKey && !event.ctrlKey && !isEditableTarget(event.target);

    if (isShortcut) {
      event.preventDefault();
      dialog.open && !closing ? closeLauncher() : open();
    } else if (isSlash && !dialog.open) {
      event.preventDefault();
      open();
    }
  });
}
