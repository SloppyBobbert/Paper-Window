import type { GuestView, ViewImage } from "./view";
import "./viewer.css";

const view = document.querySelector<HTMLElement>("#view")!;

function add<K extends keyof HTMLElementTagNameMap>(
  tag: K, content: string, parent: HTMLElement = view,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.textContent = content;
  parent.append(element);
  return element;
}

function webUrl(href: string | undefined): URL | undefined {
  const url = href && URL.parse(href);
  if (url && ["http:", "https:"].includes(url.protocol) && !url.username && !url.password) return url;
}

function outbound(label: string, url: URL, parent: HTMLElement = view) {
  const anchor = add("a", label, parent);
  anchor.className = "action";
  anchor.href = url.href;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  return anchor;
}

function picture(data: ViewImage, parent: HTMLElement) {
  if (!/^data:image\/(webp|png);base64,/.test(data.src)) return;
  const img = add("img", "", parent);
  img.src = data.src;
  img.alt = data.alt;
}

function render(data: GuestView) {
  view.replaceChildren();
  view.dataset.kind = data.kind;
  const source = webUrl(data.source);
  const kindLabels = { article: "Reading view", preview: "Preview", search: "Search results", headlines: "Headlines", board: "Image board", pin: "Image post", unavailable: "Unavailable" };
  const header = add("header", "");
  header.className = "view-header";
  const meta = add("div", "", header);
  meta.className = "view-meta";
  add("span", kindLabels[data.kind], meta).className = data.kind === "preview" ? "kind-tag label" : "kind-tag";
  if (source) add("span", source.hostname, meta).className = "source-name";
  const title = data.kind === "unavailable" ? "Guest View unavailable" : data.title;
  add("h1", title, header);
  document.title = `${title} — Paper Window`;

  if (data.kind === "unavailable") {
    add("p", data.message).className = "notice";
  } else if (data.kind === "article" || data.kind === "preview") {
    if (data.byline) add("p", data.byline, header).className = "byline";
    const summary = "summary" in data ? data.summary :
      data.kind === "preview" ? "This view shows an excerpt. Open the original page for more." : "";
    if (summary) add("p", summary).className = "notice";
    const article = add("article", "");
    if ("blocks" in data) {
      for (const block of data.blocks) add(block.tag, block.text, article);
    } else {
      for (const paragraph of data.paragraphs) add("p", paragraph, article);
    }
  } else if (data.kind === "search" || data.kind === "headlines") {
    const explanation = data.kind === "search" ? "Up to ten readable results. Only direct links without query parameters are included. Return to the original tab for the full search." :
      "Up to ten readable public headlines. Open the original page for more stories.";
    add("p", explanation).className = "notice";
    const list = add("ol", "");
    list.className = "results";
    for (const result of data.results) {
      const item = add("li", "", list);
      const heading = add("h2", "", item);
      const href = webUrl(result.href);
      if (href) outbound(result.title, href, heading);
      else heading.textContent = result.title;
      if (result.snippet) add("p", result.snippet, item);
    }
  } else if (data.kind === "board") {
    if (!data.cards.length) {
      add("p", "No images could be copied from this board.").className = "notice";
    } else {
      const list = add("ul", "");
      list.className = "cards";
      const dialog = add("dialog", "");
      const bar = add("header", "", dialog);
      const dialogTitle = add("h2", "Enlarged image", bar);
      dialogTitle.id = "image-title";
      dialog.setAttribute("aria-labelledby", dialogTitle.id);
      const close = add("button", "Close image", bar);
      close.className = "action";
      close.addEventListener("click", () => dialog.close());
      const enlarged = add("div", "", dialog);
      for (const card of data.cards) {
        const item = add("li", "", list);
        const button = add("button", "", item);
        button.className = "image-button";
        button.setAttribute("aria-label", `Enlarge ${card.image.alt || "image"}`);
        picture(card.image, button);
        add("span", "Enlarge", button).className = "image-action";
        button.addEventListener("click", () => {
          enlarged.replaceChildren();
          picture(card.image, enlarged);
          dialog.showModal();
        });
        const pin = webUrl(card.pin);
        if (card.image.alt || pin) {
          const details = add("div", "", item);
          details.className = "card-details";
          if (card.image.alt) add("p", card.image.alt, details);
          if (pin) {
            const anchor = outbound("Open pin", pin, details);
            if (card.image.alt) anchor.setAttribute("aria-label", `Open pin: ${card.image.alt}`);
          }
        }
      }
    }
  } else if (data.kind === "pin") {
    if (data.image) {
      const figure = add("figure", "");
      picture(data.image, figure);
      if (data.caption) add("figcaption", data.caption, figure);
    } else if (data.caption) {
      add("p", data.caption);
    }
    const publisher = webUrl(data.publisher);
    if (publisher) outbound("Open publisher", publisher);
  }

  if (source) outbound(data.kind === "search" ? "Open search site" : "Open original page", source, add("footer", ""));
}

async function start() {
  const empty: GuestView = { kind: "unavailable", message: "This temporary view is not available. Click the toolbar button on the source page to open a new view." };
  const key = location.hash.slice(1);
  try {
    if (!/^[a-f0-9-]{36}$/.test(key)) return render(empty);
    const record = await browser.storage.session.get(key);
    await browser.storage.session.remove(key);
    history.replaceState(null, "", location.pathname);
    render((record[key] as GuestView | undefined) ?? empty);
  } catch {
    render(empty);
  } finally {
    view.removeAttribute("aria-busy");
  }
}

void start();
