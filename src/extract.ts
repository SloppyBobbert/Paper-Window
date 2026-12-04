import type { GuestView, ViewImage } from "./view";

// Firefox copies this function into the active tab, without its enclosing scope.
export function extract(): GuestView {
  const source = location.href;
  const notice = '[data-paywall], [id*="paywall" i], [class*="paywall" i], [data-subscription-gate]';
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

  function paragraphs(root: Element | null, byline: Element | null = null, selector = "p"): string[] {
    return Array.from(root?.querySelectorAll(selector) ?? [])
      .filter((p) => !p.closest(`aside, nav, footer, form, figure, header, ${notice}`) &&
        !p.contains(byline) && !byline?.contains(p))
      .map(text)
      .filter(Boolean);
  }

  function hasReadMore(root: Element): boolean {
    return Array.from(root.querySelectorAll('button, [role="button"]'))
      .some((node) => /^(more|read more|continue reading)$/i.test(text(node)));
  }

  function unavailable(): GuestView {
    return { kind: "unavailable", source, message: "No supported, readable article or post was found on this page." };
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
      Array.from(document.querySelectorAll('dialog[open], [role="dialog"], [aria-modal="true"], #gateway-content'))
        .some((node) => visible(node))) return blocked();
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
  const article = Array.from((main ?? document).querySelectorAll("article"))
    .find((node) => node.querySelector("h1") && node.querySelector("p")) ?? main;
  const preview = article?.querySelector('[aria-label="Article preview" i]');
  const restriction = /^(subscribe|sign in|log in|register) to (continue reading|read (the|this) (full )?(article|story))/i;
  if (!preview && (Array.from(document.querySelectorAll(notice)).some((node) => visible(node)) ||
    Array.from((article ?? main ?? document).querySelectorAll('aside, [role="alert"], h2, h3, button'))
      .some((node) => restriction.test(text(node))))) return blocked();

  // Use a page's existing post or answer elements, never feed data or hidden state.
  const cleanSource = location.origin + location.pathname;
  const video = /^\/(@[a-z0-9._-]+)\/video\/\d+\/?$/i.exec(location.pathname);
  if (video) {
    const caption = Array.from(document.querySelectorAll('[data-e2e="video-desc"], [data-e2e="browse-video-desc"]'))
      .find((node) => {
        if (!visible(node)) return false;
        const rect = node.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        return !!hit && node.contains(hit);
      });
    const captionText = text(caption ?? null);
    if (!captionText) return unavailable();
    const creator = Array.from(document.querySelectorAll(`a[href="/${video[1]}"]`)).map(text).find(Boolean);
    return { kind: "article", source: cleanSource, title: creator || "Video post", paragraphs: [captionText] };
  }
  if (/^\/@[a-z0-9._-]+\/?$/i.test(location.pathname)) {
    const title = text(document.querySelector('[data-e2e="user-title"]'));
    if (title) {
      const byline = text(document.querySelector('[data-e2e="user-subtitle"]')) || undefined;
      const bio = text(document.querySelector('[data-e2e="user-bio"]'));
      return { kind: "article", source: cleanSource, title, byline, paragraphs: bio ? [bio] : [] };
    }
  }

  const post = document.querySelector("shreddit-post");
  if (post && /\/comments\/[a-z0-9]+(?:\/|$)/i.test(location.pathname)) {
    const title = text(post.querySelector("h1"));
    if (!title || scrollLocked) return unavailable();
    const body = post.querySelector('[id$="-post-rtjson-content"]') ?? post.querySelector('div[slot="text-body"]');
    const clipped = body && body.scrollHeight > body.clientHeight + 1 && /hidden|clip/.test(getComputedStyle(body).overflowY);
    const kind = clipped || hasReadMore(post) ? "preview" : "article";
    const byline = text(post.querySelector('[slot="authorName"]')) || undefined;
    return { kind, source: cleanSource, title, byline, paragraphs: paragraphs(body) };
  }

  const answer = Array.from(document.querySelectorAll(".spacing_log_answer_content")).find((node) => visible(node));
  if (answer) {
    const title = text(document.querySelector("h1"));
    const body = paragraphs(answer);
    if (!title || !body.length || scrollLocked) return unavailable();
    return { kind: hasReadMore(answer) ? "preview" : "article", source: cleanSource, title, paragraphs: body };
  }

  if (!preview && scrollLocked) return blocked();
  const ownTitle = text(article?.querySelector("h1") ?? null);
  const headings = ownTitle ? [ownTitle] : Array.from(document.querySelectorAll("h1")).map(text).filter(Boolean);
  const title = headings.length === 1 ? headings[0] : "";
  const root = preview ?? article?.querySelector('[itemprop="articleBody"]') ?? article;
  const byline = article?.querySelector('[rel~="author"], .byline, [itemprop="author"]') ?? document.querySelector(".Page-authors");
  const selector = !preview && root?.querySelector(".RichTextStoryBody") ? ".RichTextStoryBody p" : "p";
  const body = paragraphs(root, byline, selector);
  if (!title || !body.length) return unavailable();
  return { kind: preview ? "preview" : "article", source, title, byline: text(byline) || undefined, paragraphs: body };
}
