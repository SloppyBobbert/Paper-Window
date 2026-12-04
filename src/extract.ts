import type { GuestView, ViewImage } from "./view";

// Firefox copies this function into the active tab, without its enclosing scope.
export function extract(): GuestView {
  const source = location.href;
  const scrollLocked = [document.documentElement, document.body].some((node) => /hidden|clip/.test(getComputedStyle(node).overflowY));
  const blocked = () => ({
    kind: "unavailable" as const,
    source,
    message: "A prompt blocks this page. Use the site's own controls, then try again.",
  });

  function visible(element: Element, rect = element.getBoundingClientRect()): boolean {
    if (rect.width <= 1 || rect.height <= 1 || rect.bottom + scrollY <= 0 || rect.right + scrollX <= 0 ||
        rect.left + scrollX >= document.documentElement.clientWidth ||
        (scrollLocked && (rect.top < 0 || rect.bottom > innerHeight)) ||
        element.closest('[hidden], [aria-hidden="true"], [inert]') ||
        !element.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) {
      return false;
    }
    for (let node: Element | null = element; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.clip !== "auto" || style.clipPath !== "none" || style.maskImage !== "none" ||
          style.filter.includes("blur(")) return false;
      if (node === document.documentElement || node === document.body) continue;
      if (style.display === "inline" || style.display === "contents") continue;
      if (/hidden|clip|auto|scroll/.test(`${style.overflowX} ${style.overflowY}`)) {
        const bounds = node.getBoundingClientRect();
        if (/(hidden|clip)/.test(style.overflowX) && (rect.left < bounds.left - 1 || rect.right > bounds.right + 1)) return false;
        if (/(hidden|clip)/.test(style.overflowY) && (rect.top < bounds.top - 1 || rect.bottom > bounds.bottom + 1)) return false;
        if (/(auto|scroll)/.test(style.overflowY) && (rect.bottom <= bounds.top || rect.top >= bounds.bottom)) return false;
        if (/(auto|scroll)/.test(style.overflowX) && (rect.right <= bounds.left || rect.left >= bounds.right)) return false;
      }
    }
    return true;
  }

  function text(element: Element | null): string {
    if (!element || !visible(element)) return "";
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let result = "";
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.parentElement || node.parentElement.closest("script, style, template")) continue;
      range.selectNodeContents(node);
      const rects = Array.from(range.getClientRects()).filter((rect) => rect.width > 1);
      if (rects.length && rects.every((rect) => visible(node.parentElement!, rect))) result += node.nodeValue;
      else if (!node.nodeValue?.trim()) result += " ";
    }
    return result.replace(/\s+/g, " ").trim();
  }

  function link(anchor: Element | null): URL | undefined {
    if (!(anchor instanceof HTMLAnchorElement) || !anchor.hasAttribute("href") || !visible(anchor)) return;
    const url = URL.parse(anchor.href);
    if (url && ["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return url;
  }

  function image(element: Element | null): ViewImage | undefined {
    if (!(element instanceof HTMLImageElement) || !element.complete || !element.naturalWidth || !visible(element)) return;
    if (["cover", "none"].includes(getComputedStyle(element).objectFit)) return;
    const scale = Math.min(1, 960 / Math.max(element.naturalWidth, element.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(element.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(element.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) return;
    try {
      context.drawImage(element, 0, 0, canvas.width, canvas.height);
      return { src: canvas.toDataURL("image/webp", 0.88), alt: element.alt };
    } catch {
      // shortcut: omit images Firefox cannot copy locally; add a separate capture flow if live sites need it.
      return;
    }
  }

  // A visible modal is a stop signal, not a reason to read the DOM behind it.
  if (document.querySelector("dialog:modal") ||
      Array.from(document.querySelectorAll('dialog[open], [aria-modal="true"]')).some((node) => visible(node))) return blocked();
  for (const fraction of [0.25, 0.5, 0.75]) {
    for (let node = document.elementFromPoint(innerWidth * fraction, innerHeight * 0.5); node; node = node.parentElement) {
      const bounds = node.getBoundingClientRect();
      if (getComputedStyle(node).position === "fixed" && bounds.width >= innerWidth * 0.5 && bounds.height >= innerHeight * 0.35) {
        return blocked();
      }
    }
  }

  const fixture = document.querySelector('main[data-paper-window]');
  if (fixture) {
    const title = text(fixture.querySelector("h1"));
    if (fixture.getAttribute("data-paper-window") === "board") {
      const pinRoute = new URL("pin/", source).pathname;
      const cards = Array.from(fixture.querySelectorAll("article")).flatMap((card) => {
        const thumbnail = image(card.querySelector("img"));
        if (!thumbnail) return [];
        const href = link(card.querySelector("a[data-pin]"));
        const slug = href?.pathname.slice(pinRoute.length) ?? "";
        const pin = href?.origin === location.origin && href.pathname.startsWith(pinRoute) &&
          /^[a-z0-9-]+\/$/.test(slug) && !href.search && !href.hash ? href.href : undefined;
        return [{ image: thumbnail, pin }];
      });
      return { kind: "board", title, source, cards };
    }
    if (fixture.getAttribute("data-paper-window") === "pin") {
      return {
        kind: "pin", source, title,
        image: image(fixture.querySelector("img")),
        caption: text(fixture.querySelector("[data-caption]")) || undefined,
        publisher: link(fixture.querySelector("a[data-publisher]"))?.href,
      };
    }
  }

  const main = document.querySelector('main, [role="main"]');
  const article = main?.querySelector("article") ?? document.querySelector("article") ?? main;
  const title = text(article?.querySelector("h1") ?? main?.querySelector("h1") ?? null);
  const preview = article?.querySelector('[aria-label="Article preview" i]');
  const notice = '[data-paywall], [id*="paywall" i], [class*="paywall" i], [data-subscription-gate]';
  const restriction = /^(subscribe|sign in|log in|register) to (continue reading|read (the|this) (full )?(article|story))/i;
  if (!preview && (scrollLocked || Array.from(document.querySelectorAll(notice)).some((node) => visible(node)) ||
    Array.from(article?.querySelectorAll('aside, [role="alert"], h2, h3, button') ?? [])
      .some((node) => restriction.test(text(node))))) return blocked();

  const root = preview ?? article;
  const bylineElement = article?.querySelector('[rel~="author"], .byline, [itemprop="author"]') ?? null;
  const paragraphs = Array.from(root?.querySelectorAll("p") ?? [])
    .filter((p) => !p.closest(`aside, nav, footer, form, figure, header, ${notice}`) &&
      !p.contains(bylineElement) && !bylineElement?.contains(p))
    .map(text)
    .filter(Boolean);
  if (!title || !paragraphs.length) {
    return { kind: "unavailable", source, message: "No supported, readable article or preview was found on this page." };
  }
  return { kind: preview ? "preview" : "article", source, title, byline: text(bylineElement) || undefined, paragraphs };
}
