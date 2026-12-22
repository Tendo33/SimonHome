import { prefersReducedMotion } from "../platform.js?v=1.4.1";

/* ===== Typewriter: text stays in the DOM (and layout) the whole time; chars are revealed one by one ===== */
export function prepareTypewriter(document, element) {
  const chars = [];
  const walker = document.createTreeWalker(element, 4 /* NodeFilter.SHOW_TEXT */);
  const textNodes = [];

  while (walker.nextNode()) {
    textNodes.push(walker.currentNode);
  }

  textNodes.forEach((node) => {
    const text = node.textContent;
    if (!text.trim()) {
      return;
    }

    const fragment = document.createDocumentFragment();
    // Keep leading/trailing whitespace as plain text so it is not "typed".
    const [, lead, body, trail] = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
    fragment.append(lead);

    Array.from(body).forEach((char) => {
      const span = document.createElement("span");
      span.className = "tw-char tw-pending";
      span.textContent = char;
      fragment.append(span);
      chars.push(span);
    });

    fragment.append(trail);
    node.replaceWith(fragment);
  });

  return chars;
}

export function setupTypewriter(windowObj, document, startAfter) {
  const lines = Array.from(document.querySelectorAll("[data-typewriter]"));

  if (!lines.length || prefersReducedMotion(windowObj)) {
    return;
  }

  const queue = lines.map((line) => ({ line, chars: prepareTypewriter(document, line) }));
  const caret = document.createElement("span");
  caret.className = "tw-caret";
  caret.setAttribute("aria-hidden", "true");

  startAfter.then(() => {
    let lineIndex = 0;
    let charIndex = 0;

    const step = () => {
      const current = queue[lineIndex];

      if (!current) {
        // Typing is over: the caret rests a moment on the last letter, then fades (no blinking tail).
        windowObj.setTimeout(() => caret.classList.add("is-done"), 400);
        return;
      }

      const char = current.chars[charIndex];

      if (!char) {
        lineIndex += 1;
        charIndex = 0;
        windowObj.setTimeout(step, 120);
        return;
      }

      char.classList.remove("tw-pending");
      char.after(caret);
      charIndex += 1;
      // ~28ms a letter keeps both lines to about a second: it reads as typing, not as waiting.
      windowObj.setTimeout(step, char.textContent === " " ? 16 : 28);
    };

    windowObj.setTimeout(step, 200);
  });
}
