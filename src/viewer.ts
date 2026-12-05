import type { BoardCard, GuestView, ViewImage } from "./view";
import "./viewer.css";

const view = document.querySelector<HTMLElement>("#view")!;
const mastheadSource = document.querySelector<HTMLElement>("#masthead-source");

function add<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  content: string,
  parent: HTMLElement = view,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.textContent = content;
  parent.append(element);
  return element;
}

function webUrl(href: string | undefined): URL | undefined {
  const url = href ? URL.parse(href) : null;
  if (url && ["http:", "https:"].includes(url.protocol) && !url.username && !url.password) {
    return url;
  }
}

function outbound(
  label: string,
  url: URL,
  parent: HTMLElement = view,
  variant: "primary" | "secondary" | "inline" = "secondary",
): HTMLAnchorElement {
  const anchor = add("a", label, parent);
  anchor.className = variant === "primary"
    ? "action action-primary"
    : variant === "inline"
      ? "action action-inline"
      : "action";
  anchor.href = url.href;
  anchor.target = "_blank";
  anchor.rel = "noopener noreferrer";
  return anchor;
}

function picture(data: ViewImage, parent: HTMLElement): HTMLImageElement | undefined {
  if (!/^data:image\/(webp|png);base64,/.test(data.src)) return;
  const img = add("img", "", parent);
  img.src = data.src;
  img.alt = data.alt;
  if (data.width && data.height) {
    img.width = data.width;
    img.height = data.height;
  }
  return img;
}

function meaningfulAlt(alt: string): string {
  const trimmed = alt.trim();
  if (!trimmed || /^(?:pin|image|photo|picture)$/i.test(trimmed)) return "";
  return trimmed;
}

function formatPublisherLabel(raw: string | undefined, fallbackHost: string): string {
  const trimmed = raw?.trim();
  if (!trimmed || /^original publisher$/i.test(trimmed)) {
    return `Open source (${fallbackHost})`;
  }
  const normalized = trimmed.includes(".")
    ? trimmed
    : trimmed.replace(/^\p{Ll}/u, (ch) => ch.toUpperCase());
  return `Open ${normalized}`;
}

function canEnlarge(image: ViewImage): boolean {
  return Math.max(image.width ?? 0, image.height ?? 0) >= 400;
}

function statusIcon(kind: "signin" | "unavailable", parent: HTMLElement) {
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "status-icon");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(svgNS, "path");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "1.6");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  path.setAttribute(
    "d",
    kind === "signin"
      ? "M7 11V7a5 5 0 0 1 10 0v4M6 11h12a1 1 0 0 1 1 1v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7a1 1 0 0 1 1-1Z"
      : "M12 9v4m0 4h.01M4.93 19h14.14a2 2 0 0 0 1.73-3L13.73 4a2 2 0 0 0-3.46 0L3.2 16a2 2 0 0 0 1.73 3Z",
  );
  svg.append(path);
  parent.append(svg);
}

function render(data: GuestView) {
  view.replaceChildren();
  view.dataset.kind = data.kind;
  const source = webUrl(data.source);
  const host = source ? source.hostname.replace(/^www\./, "") : "";
  if (mastheadSource) mastheadSource.textContent = host;

  if (data.kind === "unavailable") {
    const reason = data.reason ?? "unavailable";
    view.dataset.reason = reason;
    const heading = reason === "signin" ? "Sign-in required" : "Guest View unavailable";
    document.title = `${heading} — Paper Window`;

    const card = add("section", "");
    card.className = "status-card";
    statusIcon(reason, card);
    if (host) {
      const meta = add("div", "", card);
      meta.className = "view-meta";
      add("span", reason === "signin" ? "Access required" : "Unavailable", meta).className = "kind-tag label";
      add("span", host, meta).className = "source-name";
    }
    add("h1", heading, card);
    add("p", data.message, card).className = "notice";
    if (source) {
      const actions = add("div", "", card);
      actions.className = "actions-row";
      outbound("Open original page", source, actions, "primary");
    }
    return;
  }

  delete view.dataset.reason;
  document.title = `${data.title} — Paper Window`;

  if (data.kind === "pin") {
    const layout = add("article", "");
    layout.className = "pin-layout";

    if (data.image && /^data:image\/(webp|png);base64,/.test(data.image.src)) {
      const media = add("figure", "", layout);
      media.className = "pin-media";
      const zoomButton = add("button", "", media);
      zoomButton.type = "button";
      zoomButton.className = "pin-image-button";
      zoomButton.setAttribute("aria-label", `Enlarge ${data.image.alt || data.title}`);
      picture(data.image, zoomButton);

      const dialog = add("dialog", "", layout);
      dialog.className = "lightbox";
      const bar = add("header", "", dialog);
      const dialogTitle = add("h2", data.title, bar);
      dialogTitle.id = "pin-lightbox-title";
      dialog.setAttribute("aria-labelledby", dialogTitle.id);
      const controls = add("div", "", bar);
      controls.className = "lightbox-controls";
      const close = add("button", "Close", controls);
      close.type = "button";
      close.className = "action action-compact";
      close.addEventListener("click", () => dialog.close());
      const frame = add("div", "", dialog);
      frame.className = "lightbox-stage";
      picture(data.image, frame);
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
      });
      dialog.addEventListener("close", () => zoomButton.focus());
      zoomButton.addEventListener("click", () => {
        dialog.showModal();
        close.focus();
      });
    }

    const details = add("div", "", layout);
    details.className = "pin-details";
    const meta = add("div", "", details);
    meta.className = "view-meta";
    add("span", data.kindLabel || "Pin", meta).className = "kind-tag";
    if (host) add("span", host, meta).className = "source-name";

    add("h1", data.title, details);
    if (data.caption) add("p", data.caption, details).className = "pin-caption";

    const publisher = webUrl(data.publisher);
    const actions = add("div", "", details);
    actions.className = "actions-row";
    if (publisher) {
      const pubHost = publisher.hostname.replace(/^www\./, "");
      outbound(formatPublisherLabel(data.publisherLabel, pubHost), publisher, actions, "primary");
    }
    if (source) {
      const sourceLabel = publisher && host && host !== "127.0.0.1" && host !== "localhost"
        ? `Open on ${host}`
        : "Open original page";
      outbound(sourceLabel, source, actions, publisher ? "secondary" : "primary");
    }
    return;
  }

  if (data.kind === "board") {
    const header = add("header", "");
    header.className = "view-header";
    const meta = add("div", "", header);
    meta.className = "view-meta";
    const count = data.cards.length;
    const boardLabel = data.kindLabel || "Board";
    add("span", `${boardLabel} · ${count} ${count === 1 ? "item" : "items"}`, meta).className = "kind-tag";
    if (host) add("span", host, meta).className = "source-name";
    add("h1", data.title, header);
    if (data.subtitle) add("p", data.subtitle, header).className = "subtitle";
    if (data.notice) add("p", data.notice, header).className = "notice";

    if (!data.cards.length) {
      add("p", "No images could be copied from this page.").className = "notice";
    } else {
      const list = add("ul", "");
      list.className = "cards";

      const dialog = add("dialog", "");
      dialog.className = "lightbox";
      const bar = add("header", "", dialog);
      const dialogTitle = add("h2", "Image preview", bar);
      dialogTitle.id = "image-title";
      dialog.setAttribute("aria-labelledby", dialogTitle.id);

      const liveStatus = add("span", "", dialog);
      liveStatus.className = "sr-only";
      liveStatus.setAttribute("aria-live", "polite");

      const controls = add("div", "", bar);
      controls.className = "lightbox-controls";
      const dialogLinkSlot = add("span", "", controls);
      dialogLinkSlot.className = "lightbox-link-slot";
      const prevBtn = add("button", "Prev", controls);
      prevBtn.type = "button";
      prevBtn.className = "action action-compact";
      prevBtn.setAttribute("aria-label", "Previous image");
      const nextBtn = add("button", "Next", controls);
      nextBtn.type = "button";
      nextBtn.className = "action action-compact";
      nextBtn.setAttribute("aria-label", "Next image");
      const close = add("button", "Close", controls);
      close.type = "button";
      close.className = "action action-compact";
      close.addEventListener("click", () => dialog.close());

      const stage = add("div", "", dialog);
      stage.className = "lightbox-stage";

      const cards = data.cards;
      let activeIndex = 0;
      const cardButtons: HTMLButtonElement[] = [];

      function showCard(index: number) {
        activeIndex = (index + cards.length) % cards.length;
        const card: BoardCard = cards[activeIndex];
        const label = meaningfulAlt(card.image.alt) || `Image ${activeIndex + 1} of ${cards.length}`;
        dialogTitle.textContent = label;
        liveStatus.textContent = `Showing ${label}`;
        stage.replaceChildren();
        picture(card.image, stage);
        dialogLinkSlot.replaceChildren();
        const pinUrl = webUrl(card.pin);
        if (pinUrl) outbound(card.linkLabel || "Open pin", pinUrl, dialogLinkSlot, "primary");
        prevBtn.hidden = cards.length <= 1;
        nextBtn.hidden = cards.length <= 1;
      }

      prevBtn.addEventListener("click", () => showCard(activeIndex - 1));
      nextBtn.addEventListener("click", () => showCard(activeIndex + 1));

      dialog.addEventListener("keydown", (event) => {
        if (cards.length > 1 && event.key === "ArrowLeft") {
          event.preventDefault();
          showCard(activeIndex - 1);
        } else if (cards.length > 1 && event.key === "ArrowRight") {
          event.preventDefault();
          showCard(activeIndex + 1);
        }
      });

      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
      });

      dialog.addEventListener("close", () => {
        cardButtons[activeIndex]?.focus();
      });

      cards.forEach((card, index) => {
        const item = add("li", "", list);
        item.className = "card";
        const button = add("button", "", item);
        button.type = "button";
        const enlarges = canEnlarge(card.image);
        button.className = enlarges ? "image-button image-button-zoom" : "image-button";
        const label = meaningfulAlt(card.image.alt);
        const verb = enlarges ? "Enlarge" : "Preview";
        button.setAttribute("aria-label", `${verb} ${label || `image ${index + 1}`}`);
        picture(card.image, button);
        button.addEventListener("click", () => {
          showCard(index);
          dialog.showModal();
          close.focus();
        });
        cardButtons.push(button);

        const pin = webUrl(card.pin);
        if (label || pin) {
          const details = add("div", "", item);
          details.className = "card-details";
          if (label) add("p", label, details);
          if (pin) {
            const linkText = card.linkLabel || "Open pin";
            const anchor = outbound(linkText, pin, details, "inline");
            if (label) anchor.setAttribute("aria-label", `${linkText}: ${label}`);
          }
        }
      });
    }

    if (source) {
      outbound("Open original page", source, add("footer", ""), "inline");
    }
    return;
  }

  // Article or Preview
  const reading = add("div", "");
  reading.className = "reading-sheet";

  const header = add("header", "", reading);
  header.className = "view-header";
  const meta = add("div", "", header);
  meta.className = "view-meta";
  add("span", data.kind === "preview" ? "Preview" : "Article", meta).className =
    data.kind === "preview" ? "kind-tag label" : "kind-tag";
  if (host) add("span", host, meta).className = "source-name";
  add("h1", data.title, header);
  if (data.byline) add("p", data.byline, header).className = "byline";

  const summary = data.summary ??
    (data.kind === "preview" ? "This view shows a public excerpt. Open the original page for more." : "");
  if (summary) add("p", summary, header).className = "notice";

  const article = add("article", "", reading);
  for (const paragraph of data.paragraphs) {
    add("p", paragraph, article);
  }

  if (source) {
    outbound("Open original page", source, add("footer", "", reading), "inline");
  }
}

async function start() {
  const empty: GuestView = {
    kind: "unavailable",
    reason: "unavailable",
    message: "This temporary view has expired. Click the Paper Window button on the source page to open a fresh view.",
  };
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
