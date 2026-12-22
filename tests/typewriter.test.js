import { describe, expect, it } from "vitest";

import { prepareTypewriter } from "../static/js/features/typewriter.js";

describe("typewriter", () => {
  it("prepares lines without changing their text or markup", () => {
    const line = document.createElement("p");
    line.innerHTML = '\n  👦 <span class="neonText">LLM</span> Engineer\n';
    const before = line.textContent;

    const chars = prepareTypewriter(document, line);

    expect(line.textContent).toBe(before);
    expect(line.querySelector(".neonText").textContent).toBe("LLM");
    expect(chars.map((c) => c.textContent).join("")).toBe("👦LLMEngineer");
    expect(chars.every((c) => c.classList.contains("tw-pending"))).toBe(true);
  });
});
