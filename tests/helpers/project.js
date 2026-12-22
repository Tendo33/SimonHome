import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export const ROOT = process.cwd();
export const read = (file) => readFileSync(path.join(ROOT, file), "utf8");
export const version = JSON.parse(read("package.json")).version;

export const parseHtml = (file = "index.html") => new DOMParser().parseFromString(read(file), "text/html");

/** Repo-relative paths of every file under `dir`. */
export function listFiles(dir) {
  return readdirSync(path.join(ROOT, dir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith("."))
    .map((entry) => path.relative(ROOT, path.join(entry.parentPath, entry.name)).split(path.sep).join("/"));
}

/** Put index.html's <body> into the test document, without running its scripts. */
export function mountIndex() {
  const body = parseHtml().body;
  body.querySelectorAll("script, noscript").forEach((node) => node.remove());
  document.body.innerHTML = body.innerHTML;
  // jsdom has no modal dialogs.
  document.querySelectorAll("dialog").forEach((dialog) => {
    dialog.showModal = () => dialog.setAttribute("open", "");
    dialog.close = () => dialog.removeAttribute("open");
  });
}
