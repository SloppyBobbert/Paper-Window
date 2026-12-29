import type { BoardCard, GuestView, ViewImage, WebsiteElement } from "./view";
import "./viewer.css";

const view = document.querySelector<HTMLElement>("#view")!;
const mastheadSource = document.querySelector<HTMLAnchorElement>("#masthead-source")!;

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
  const w = image.width ?? 0;
  const h = image.height ?? 0;
  return w >= 360 || Math.max(w, h) >= 600;
}

function openImage(image: ViewImage, title: string, trigger: HTMLButtonElement) {
  const dialog = add("dialog", "", document.body);
  dialog.className = "lightbox";
  dialog.tabIndex = -1;
  const bar = add("header", "", dialog);
  const dialogTitle = add("h2", title, bar);
  dialogTitle.id = "zoom-title";
  dialog.setAttribute("aria-labelledby", dialogTitle.id);
  const controls = add("div", "", bar);
  controls.className = "lightbox-controls";
  const close = add("button", "×", controls);
  close.type = "button";
  close.className = "action action-compact action-icon";
  close.setAttribute("aria-label", "Close");
  close.addEventListener("click", () => dialog.close());
  const frame = add("div", "", dialog);
  frame.className = "lightbox-stage";
  picture(image, frame);
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    dialog.remove();
    trigger.focus();
  });
  dialog.showModal();
  dialog.focus();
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
  mastheadSource.textContent = host;
  if (source) mastheadSource.href = source.href;

  if (data.kind === "unavailable") {
    const reason = data.reason ?? "unavailable";
    view.dataset.reason = reason;
    const heading = reason === "signin" ? "Sign-in required" : "Guest View unavailable";
    document.title = `${heading} — Paper Window`;

    const card = add("section", "");
    card.className = "status-card";
    statusIcon(reason, card);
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

    const image = data.image;
    if (image && /^data:image\/(webp|png);base64,/.test(image.src)) {
      const media = add("figure", "", layout);
      media.className = "pin-media";
      const zoomButton = add("button", "", media);
      zoomButton.type = "button";
      zoomButton.className = "pin-image-button";
      zoomButton.setAttribute("aria-label", `Enlarge ${image.alt || data.title}`);
      picture(image, zoomButton);
      zoomButton.addEventListener("click", () => openImage(image, data.title, zoomButton));
    }

    const details = add("div", "", layout);
    details.className = "pin-details";
    const kindText = data.kindLabel || "Pin";
    const kindPrefix = new RegExp(`^${kindText.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (!kindPrefix.test(data.title)) {
      const meta = add("div", "", details);
      meta.className = "view-meta";
      add("span", kindText, meta).className = "kind-tag";
    }

    add("h1", data.title, details);
    if (data.caption) {
      const captionEl = add("p", data.caption, details);
      captionEl.className = data.caption.length <= 240 ? "pin-caption pin-caption-short" : "pin-caption";
    }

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
    add("h1", data.title, header);
    if (data.subtitle) add("p", data.subtitle, header).className = "subtitle";
    if (data.notice) add("p", data.notice, header).className = "notice";

    if (!data.cards.length) {
      add("p", "No images could be copied from this page.").className = "notice";
    } else {
      const list = add("ul", "");
      list.className = "cards";
      if (data.layout) list.dataset.layout = data.layout;

      const enlargeableIndices = data.cards
        .map((card, i) => (card.image && canEnlarge(card.image) ? i : -1))
        .filter((i) => i >= 0);

      let dialog: HTMLDialogElement | null = null;
      let showCard: ((lightboxIdx: number) => void) | null = null;
      const cardButtons: HTMLButtonElement[] = [];

      if (enlargeableIndices.length) {
        dialog = add("dialog", "");
        dialog.className = "lightbox";
        dialog.tabIndex = -1;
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
        const navGroup = add("div", "", controls);
        navGroup.className = "lightbox-nav";
        const prevBtn = add("button", "‹", navGroup);
        prevBtn.type = "button";
        prevBtn.className = "action action-compact action-icon";
        prevBtn.setAttribute("aria-label", "Previous image");
        const nextBtn = add("button", "›", navGroup);
        nextBtn.type = "button";
        nextBtn.className = "action action-compact action-icon";
        nextBtn.setAttribute("aria-label", "Next image");
        const close = add("button", "×", controls);
        close.type = "button";
        close.className = "action action-compact action-icon";
        close.setAttribute("aria-label", "Close");
        close.addEventListener("click", () => dialog?.close());

        const stage = add("div", "", dialog);
        stage.className = "lightbox-stage";

        let activeLightboxIdx = 0;

        showCard = (lightboxIdx: number) => {
          const total = enlargeableIndices.length;
          activeLightboxIdx = (lightboxIdx + total) % total;
          const card: BoardCard = data.cards[enlargeableIndices[activeLightboxIdx]];
          if (!card.image) return;
          const label = meaningfulAlt(card.image.alt) || `${activeLightboxIdx + 1} / ${total}`;
          dialogTitle.textContent = label;
          liveStatus.textContent = `Showing ${label}`;
          stage.replaceChildren();
          picture(card.image, stage);
          dialogLinkSlot.replaceChildren();
          const pinUrl = webUrl(card.pin);
          if (pinUrl) outbound(card.linkLabel || "Open pin", pinUrl, dialogLinkSlot, "primary");
          navGroup.hidden = total <= 1;
        };

        prevBtn.addEventListener("click", () => showCard?.(activeLightboxIdx - 1));
        nextBtn.addEventListener("click", () => showCard?.(activeLightboxIdx + 1));

        dialog.addEventListener("keydown", (event) => {
          if (enlargeableIndices.length > 1 && event.key === "ArrowLeft") {
            event.preventDefault();
            showCard?.(activeLightboxIdx - 1);
          } else if (enlargeableIndices.length > 1 && event.key === "ArrowRight") {
            event.preventDefault();
            showCard?.(activeLightboxIdx + 1);
          }
        });

        dialog.addEventListener("click", (event) => {
          if (event.target === dialog) dialog?.close();
        });

        dialog.addEventListener("close", () => {
          cardButtons[activeLightboxIdx]?.focus();
        });
      }

      data.cards.forEach((card, index) => {
        const item = add("li", "", list);
        item.className = "card";
        const { image } = card;
        const label = meaningfulAlt(image?.alt ?? "") || card.caption;
        const lightboxIdx = enlargeableIndices.indexOf(index);

        if (image && lightboxIdx >= 0 && dialog && showCard) {
          const button = add("button", "", item);
          button.type = "button";
          button.className = "image-button image-button-zoom";
          button.setAttribute("aria-label", `Enlarge ${label || `image ${index + 1}`}`);
          picture(image, button);
          button.addEventListener("click", () => {
            showCard!(lightboxIdx);
            dialog!.showModal();
            dialog!.focus();
          });
          cardButtons[lightboxIdx] = button;
        } else if (image) {
          const frame = add("div", "", item);
          frame.className = "image-frame";
          picture(image, frame);
        }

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
  const kindLabel = data.kindLabel ?? (data.kind === "preview" ? "Preview" : "Article");
  add("span", kindLabel, meta).className =
    data.kind === "preview" ? "kind-tag label" : "kind-tag";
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

function renderWebsite(data: GuestView) {
  if (data.kind === "unavailable" || !data.website) return;
  const website = document.querySelector<HTMLElement>("#website")!;
  const modes = document.querySelector<HTMLElement>("#modes")!;
  const copyLabel = document.querySelector<HTMLElement>("#copy-label")!;
  if (data.kind === "preview") copyLabel.textContent = " · Public preview";
  const siteButton = document.querySelector<HTMLButtonElement>("#website-mode")!;
  const readerButton = document.querySelector<HTMLButtonElement>("#reader-mode")!;
  const images = data.kind === "board" ? data.cards.map(card => card.image) :
    data.kind === "pin" ? [data.image] : [];
  const shadow = website.attachShadow({ mode: "open" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    .page { display: flow-root; position: relative; overflow: clip; }
    button {
      position: absolute; z-index: 1; width: 36px; height: 36px;
      border-radius: 50%; border: 1px solid #aaa; background: white; color: #171717;
      cursor: zoom-in; font: 21px/1 system-ui;
    }
    @media (hover: hover) {
      button:not(:hover, :focus-visible, .over-image) { opacity: 0; }
    }
    :focus-visible { outline: 3px solid #176bc1; outline-offset: 2px; }
  `);
  shadow.adoptedStyleSheets = [sheet];

  // Never parse page markup, CSS rules, or attributes in the extension document.
  const safeTags = /^(main|article|section|div|span|header|footer|nav|h[1-6]|p|b|strong|em|i|small|ul|ol|li|br|pre|code|blockquote|figure|figcaption|time|table|thead|tbody|tr|th|td)$/;
  const safeStyle = /^(display|box-sizing|color|background-color|font-(family|size|weight|style|stretch|kerning|variant)|line-height|letter-spacing|text-(align|decoration-line|transform|wrap-style|shadow|indent)|white-space|direction|margin|padding|border-(top|right|bottom|left|radius)|box-shadow|gap|grid-template-columns|flex-direction|flex-wrap|align-items|justify-content|object-(fit|position)|vertical-align|word-spacing|overflow-wrap|word-break|opacity)$/;
  const page = document.createElement("div");
  page.className = "page";
  page.style.width = `${data.website.width}px`;
  page.style.height = `${data.website.height}px`;

  const boxes = new Map<HTMLElement, NonNullable<WebsiteElement["box"]>>();
  function build(node: WebsiteElement, parent: HTMLElement) {
    const href = node.tag === "a" ? webUrl(node.href) : undefined;
    const image = typeof node.image === "number" ? images[node.image] : node.image;
    let element: HTMLElement;
    if (node.tag === "img" && image) {
      const img = picture(image, parent);
      if (!img) return;
      if (node.box) {
        const zoom = add("button", "⤢", page);
        zoom.type = "button";
        zoom.style.left = `${node.box.left + Math.max(0, node.box.width - 42)}px`;
        zoom.style.top = `${node.box.top + 6}px`;
        zoom.setAttribute("aria-label", `Enlarge ${image.alt || "image"}`);
        zoom.addEventListener("click", () => openImage(image, image.alt || "Image", zoom));
        img.addEventListener("mouseenter", () => zoom.classList.add("over-image"));
        img.addEventListener("mouseleave", () => zoom.classList.remove("over-image"));
      }
      element = img;
    } else if (href) {
      element = outbound("", href, parent);
    } else {
      element = document.createElement(safeTags.test(node.tag) ? node.tag : "span");
      parent.append(element);
    }
    for (const [key, value] of Object.entries(node.style)) {
      if (safeStyle.test(key)) element.style.setProperty(key, value);
    }
    const box = node.box;
    if (box) {
      const style = element.style;
      style.boxSizing = "border-box";
      style.width = `${box.width}px`;
      style.height = `${box.height}px`;
      style.flexShrink = "0";
      boxes.set(element, box);
    }
    for (const child of node.children) {
      if (typeof child === "string") element.append(child);
      else build(child, element);
    }
  }

  build(data.website.root, page);
  shadow.append(page);
  website.style.backgroundColor = data.website.background;

  function selectWebsite(active: boolean) {
    view.hidden = active;
    website.hidden = !active;
    copyLabel.hidden = !active;
    siteButton.setAttribute("aria-pressed", String(active));
    readerButton.setAttribute("aria-pressed", String(!active));
    window.scrollTo(0, 0);
  }
  siteButton.addEventListener("click", () => selectWebsite(true));
  readerButton.addEventListener("click", () => selectWebsite(false));
  modes.hidden = false;
  selectWebsite(true);

  // Measure once before writing offsets. Keep text in flow, even after removing a form or prompt.
  const origin = page.getBoundingClientRect();
  const shifts = new Map<HTMLElement, { x: number; y: number }>();
  for (const [element, box] of boxes) {
    const rect = element.getBoundingClientRect();
    shifts.set(element, { x: box.left - rect.left + origin.left, y: box.top - rect.top + origin.top });
  }
  for (const [element, shift] of shifts) {
    let parent = element.parentElement;
    while (parent && !shifts.has(parent)) parent = parent.parentElement;
    const inherited = parent && shifts.get(parent);
    const x = shift.x - (inherited?.x ?? 0);
    const y = shift.y - (inherited?.y ?? 0);
    if (Math.abs(x) < 0.01 && Math.abs(y) < 0.01) continue;
    element.style.position = "relative";
    element.style.left = `${x}px`;
    element.style.top = `${y}px`;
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
    const data = (record[key] as GuestView | undefined) ?? empty;
    render(data);
    try {
      renderWebsite(data);
    } catch {
      // Keep the working Reader View if the static layout cannot be displayed.
      view.hidden = false;
    }
  } catch {
    render(empty);
  } finally {
    view.removeAttribute("aria-busy");
  }
}

void start();
