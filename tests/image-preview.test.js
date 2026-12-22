import { beforeEach, describe, expect, it } from "vitest";

import { setupImagePreview } from "../static/js/features/image-preview.js";
import { mountIndex } from "./helpers/project.js";

describe("image preview", () => {
  beforeEach(mountIndex);

  it("opens from its button and closes while restoring focus", () => {
    setupImagePreview(window, document);
    const trigger = document.querySelector("[data-preview-image]");
    const dialog = document.querySelector(".tc");

    trigger.focus();
    trigger.click();

    expect(dialog.classList.contains("active")).toBe(true);
    expect(dialog.hidden).toBe(false);
    expect(document.activeElement).toBe(dialog);
    expect(document.querySelector(".tc-img").getAttribute("src")).toBe(trigger.dataset.previewImage);

    document.querySelector(".tc-close").click();

    expect(dialog.classList.contains("active")).toBe(false);
    expect(dialog.hidden).toBe(true);
    expect(document.activeElement).toBe(trigger);
  });
});
