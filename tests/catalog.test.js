import { describe, expect, it } from "vitest";

import { collectCatalog } from "../static/js/features/catalog.js";
import { parseHtml } from "./helpers/project.js";

const doc = parseHtml();
const items = collectCatalog(doc);
const byTitle = (title, group) => items.find((item) => item.title === title && (!group || item.group === group));

describe("card catalog in index.html", () => {
  it("keeps every card list filled directly in the markup", () => {
    for (const id of ["personal-sites-list", "tools-list", "entertainment-list"]) {
      expect(doc.querySelectorAll(`#${id} a.projectItem.site-card`), id).not.toHaveLength(0);
    }
    for (const id of ["projects-list", "plugins-list"]) {
      expect(doc.querySelectorAll(`#${id} a.projectItem.project-card`), id).not.toHaveLength(0);
    }
  });

  it("gives every card a title, description, link and icon", () => {
    expect(items).toHaveLength(doc.querySelectorAll(".projectList a.projectItem").length);
    items.forEach((item) => {
      for (const field of ["group", "title", "desc", "host", "href", "icon"]) {
        expect(item[field], `${item.title || item.href}: ${field}`).toBeTruthy();
      }
    });
  });

  it("leaves the section counts to be derived from the cards", () => {
    doc.querySelectorAll(".title-count").forEach((count) => expect(count.textContent).toBe(""));
  });

  it("uses one card structure, so a new card is a copy of any other", () => {
    const shape = (el) => [el.localName, ...[...el.children].map(shape)];
    const expected = ["a", ["div", ["h3"], ["p"]], ["div", ["img"]]];

    doc.querySelectorAll(".projectList > *").forEach((card) => {
      expect(shape(card), card.getAttribute("href")).toEqual(expected);
      expect(card.getAttribute("rel"), card.getAttribute("href")).toBe("noopener noreferrer");
    });
  });

  it("derives group, host and icon treatment from the card", () => {
    expect(byTitle("Simon's Blog")).toMatchObject({ group: "Personal Sites", host: "blog.simonsun.cc", iconFrost: true });
    expect(byTitle("Markio")).toMatchObject({ group: "Projects", host: "Tendo33/markio", iconFrost: false });
    expect(byTitle("Markio").icon).toMatch(/projects\/markio-card\.webp/);
  });
});
