import { beforeEach, describe, expect, it, vi } from "vitest";

import { filterLauncherItems, setupLauncher } from "../static/js/features/launcher.js";
import { mountIndex } from "./helpers/project.js";

describe("launcher filtering", () => {
  const items = [
    { title: "arxiv2md", desc: "Arxiv 转 md", host: "Tendo33/arxiv-md", group: "Plugins" },
    { title: "Markio", desc: "all to Markdown", host: "Tendo33/markio", group: "Projects" },
    { title: "moodist", desc: "白噪音", host: "moodist.simonsun.cc", group: "My Sites" }
  ];

  it("requires every term and ranks title-prefix matches first", () => {
    expect(filterLauncherItems(items, "  ")).toBe(items);
    expect(filterLauncherItems(items, "m").map((i) => i.title)).toEqual(["Markio", "moodist", "arxiv2md"]);
    expect(filterLauncherItems(items, "plugins md").map((i) => i.title)).toEqual(["arxiv2md"]);
    expect(filterLauncherItems(items, "白噪音").map((i) => i.title)).toEqual(["moodist"]);
    expect(filterLauncherItems(items, "nope")).toEqual([]);
  });
});

describe("launcher dialog", () => {
  beforeEach(() => {
    mountIndex();
    // jsdom has no modal dialogs.
    const dialog = document.getElementById("launcher");
    dialog.showModal = () => dialog.setAttribute("open", "");
    dialog.close = () => dialog.removeAttribute("open");
  });

  it("opens what is typed when Enter follows immediately", () => {
    window.open = vi.fn();
    setupLauncher(window, document);
    document.querySelector(".launcher-trigger").click();

    const input = document.querySelector(".launcher-input");
    input.value = "markio";
    input.dispatchEvent(new Event("input"));
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));

    expect(window.open).toHaveBeenCalledWith("https://github.com/Tendo33/markio", "_blank", "noopener,noreferrer");
  });
});
