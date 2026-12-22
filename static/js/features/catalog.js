/* The cards written in index.html are the catalog; everything else derives from them. */
function describeHref(href) {
  try {
    const url = new URL(href);
    return url.hostname === "github.com" ? url.pathname.replace(/^\/|\/$/g, "") : url.hostname;
  } catch (error) {
    return "";
  }
}

export function collectCatalog(root) {
  return Array.from(root.querySelectorAll(".projectList")).flatMap((list) => {
    const group = list.closest("section")?.querySelector(".title span")?.textContent.trim() ?? "";

    return Array.from(list.querySelectorAll("a.projectItem")).map((card) => ({
      group,
      title: card.querySelector("h3")?.textContent.trim() ?? "",
      desc: card.querySelector("p")?.textContent.trim() ?? "",
      host: describeHref(card.getAttribute("href")),
      href: card.getAttribute("href"),
      icon: card.querySelector(".projectItemRight img")?.getAttribute("src") ?? "",
      // Dark line-art logos sit on a frosted tile in the card; the launcher keeps that backing.
      iconFrost: Boolean(card.querySelector(".projectItemRight.icon-frost"))
    }));
  });
}
