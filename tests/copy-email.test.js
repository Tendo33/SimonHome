import { beforeEach, describe, expect, it, vi } from "vitest";

import { setupCopyEmail } from "../static/js/features/copy-email.js";
import { mountIndex } from "./helpers/project.js";

describe("copy email", () => {
  beforeEach(mountIndex);

  it("copies the address and reports it on the button and in the toast", async () => {
    const writeText = vi.fn().mockResolvedValue();
    setupCopyEmail(window, document, { clipboard: { writeText } });
    const button = document.querySelector("[data-copy-email]");

    button.click();
    await vi.waitFor(() => expect(button.dataset.copyState).toBe("done"));

    expect(writeText).toHaveBeenCalledWith(button.dataset.copyEmail);
    const toast = document.getElementById("toast-notification");
    expect(toast.getAttribute("aria-live")).toBe("polite");
    expect(toast.querySelector("span").textContent).toBe("邮箱已复制");
    expect(toast.classList.contains("show")).toBe(true);
  });
});
