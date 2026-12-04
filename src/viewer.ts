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

function outbound(label: string, href: string | undefined, parent: HTMLElement = view) {
  const url = href && URL.parse(href);
  if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password) return;
  const anchor = add("a", label, parent);
  anchor.href = url.href;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
}

function picture(data: ViewImage, parent: HTMLElement) {
  if (!/^data:image\/(webp|png);base64,/.test(data.src)) return;
  const img = add("img", "", parent);
  img.src = data.src;
  img.alt = data.alt;
}

function render(data: GuestView) {
  if (data.kind === "unavailable") {
    add("h1", "Guest View unavailable");
    add("p", data.message);
    outbound("Open original page", data.source);
    return;
  }

  if (data.kind === "preview") add("p", "Preview").className = "label";
  add("h1", data.title);
  document.title = `${data.title} — Guest View`;

  if (data.kind === "article" || data.kind === "preview") {
    if (data.byline) add("p", data.byline).className = "byline";
    const article = add("article", "");
    for (const paragraph of data.paragraphs) add("p", paragraph, article);
  } else if (data.kind === "board") {
    if (!data.cards.length) add("p", "No images could be copied from this board.");
    const list = add("ul", "");
    list.className = "cards";
    if (data.cards.length) {
      const dialog = add("dialog", "");
      dialog.setAttribute("aria-label", "Enlarged image");
      const close = add("button", "Close image", dialog);
      close.addEventListener("click", () => dialog.close());
      const enlarged = add("div", "", dialog);
      for (const card of data.cards) {
        const item = add("li", "", list);
        const button = add("button", "", item);
        button.setAttribute("aria-label", `Enlarge ${card.image.alt || "image"}`);
        picture(card.image, button);
        button.addEventListener("click", () => {
          enlarged.replaceChildren();
          picture(card.image, enlarged);
          dialog.showModal();
        });
        outbound("Open pin", card.pin, item);
      }
    }
  } else if (data.kind === "pin") {
    if (data.image) picture(data.image, view);
    if (data.caption) add("p", data.caption);
    outbound("Open publisher", data.publisher);
  }

  outbound("Open original page", data.source, add("footer", ""));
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
    view.replaceChildren();
    render(empty);
  } finally {
    view.removeAttribute("aria-busy");
  }
}

void start();
