import type { GuestView, ViewBlock, ViewImage } from "./view";

// Firefox copies this function into the active tab, without its enclosing scope.
export function extract(): GuestView | { kind: "continued" } {
  const cleanSource = location.origin + location.pathname;
  const product = /(?:^|\/)dp\/([a-z0-9]{10})(?:\/|$)/i.exec(location.pathname);
  const productTitle = product ? document.querySelector("#productTitle") : null;
  const discourse = document.body.classList.contains("archetype-regular");
  const watch = /^\/watch\/?$/.test(location.pathname) ? document.querySelector('ytd-watch-metadata') : null;
  const videoId = new URLSearchParams(location.search).get("v");
  const channelTitle = /^\/@[a-z0-9._-]+\/?$/i.test(location.pathname) ? document.querySelector("ytd-browse h1.dynamicTextViewModelH1") : null;
  const channelBio = channelTitle ? document.querySelector("ytd-browse yt-description-preview-view-model truncated-text-content:not(.ytTruncatedTextHiddenTextContent)") : null;
  const item = /^\/item\/?$/.test(location.pathname) ? new URLSearchParams(location.search).get("id") : null;
  const thread = item && /^\d+$/.test(item) ? document.querySelector(".fatitem") : null;
  const question = /^\/questions\/\d+(?:\/[^/]+)?\/?$/.test(location.pathname) ? document.querySelector("#question") : null;
  const wiki = /^\/wiki\/[^/]+\/?$/.test(location.pathname) && document.body.classList.contains("ns-0")
    ? document.querySelector("#mw-content-text > .mw-parser-output") : null;
  // Only retain narrowly validated routing values, never arbitrary queries or fragments.
  const safeQuery = new URLSearchParams();
  if (!question && !wiki && !discourse) {
    for (const [key, value] of new URLSearchParams(location.search)) {
      if ((["id", "page", "p"].includes(key) && /^\d{1,12}$/.test(value)) ||
          (["lang", "locale"].includes(key) && /^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(value))) safeQuery.set(key, value);
    }
  }
  if (watch && videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    safeQuery.set("v", videoId);
  }
  const source = productTitle && product ? `${location.origin}/dp/${product[1].toUpperCase()}` :
    cleanSource + (safeQuery.size ? `?${safeQuery}` : "");
  const notice = '[data-paywall], [id*="paywall" i], [class*="paywall" i], [data-subscription-gate]';
  const scrollLocked = [document.documentElement, document.body].some((node) => /hidden|clip/.test(getComputedStyle(node).overflowY));
  const blocked = () => ({
    kind: "unavailable" as const,
    source,
    message: "A prompt blocks this page. Use the site's own controls, then try again.",
  });

  let previewOnly = false;
  let promptRegions: Element[] = [];

  function exposed(element: Element, rect: DOMRect): boolean {
    if (rect.left < 0 || rect.top < 0 || rect.right > innerWidth || rect.bottom > innerHeight) return false;
    if (promptRegions.some((prompt) => {
      const bounds = prompt.getBoundingClientRect();
      return prompt.contains(element) || (rect.left < bounds.right && rect.right > bounds.left && rect.top < bounds.bottom && rect.bottom > bounds.top);
    })) return false;
    return [[0.15, 0.15], [0.85, 0.15], [0.5, 0.5], [0.15, 0.85], [0.85, 0.85]].every(([x, y]) =>
      element.contains(document.elementFromPoint(rect.left + rect.width * x, rect.top + rect.height * y)));
  }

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
    return !previewOnly || exposed(element, rect);
  }

  function onScreen(node: Element | null): boolean {
    if (!node || !visible(node)) return false;
    const rect = node.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + Math.min(20, rect.width / 2), rect.top + Math.min(8, rect.height / 2));
    return !!hit && node.contains(hit);
  }

  function text(element: Element | null, code = false): string {
    if (!element || !visible(element)) return "";
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    let result = "";
    let paragraph: Element | null = null;
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const parent = node.parentElement;
      if (!parent || parent.closest("script, style, template")) continue;
      range.selectNodeContents(node);
      const rects = Array.from(range.getClientRects()).filter((rect) => rect.width > 1);
      if (rects.length && rects.every((rect) => visible(parent, rect))) {
        const next = code ? null : parent.closest("p");
        if (next !== paragraph) result += " ";
        paragraph = next;
        result += node.nodeValue;
      } else if (!rects.length && visible(parent) && !node.nodeValue?.trim()) {
        result += code ? node.nodeValue : " ";
      }
    }
    return code ? result.replace(/\n$/, "") : result.replace(/\s+/g, " ").trim();
  }

  function ellipsizedTitle(element: Element): string {
    const whole = onScreen(element) ? text(element) : "";
    if (whole) return whole;
    const style = getComputedStyle(element);
    const node = element.firstChild;
    // The title box can extend beyond a clipping ancestor; check each visible grapheme instead.
    if (style.textOverflow !== "ellipsis" || style.direction !== "ltr" ||
        node?.nodeType !== Node.TEXT_NODE || element.childNodes.length !== 1) return "";
    const value = node.nodeValue ?? "";
    const range = document.createRange();
    const limit = element.getBoundingClientRect().right - Number.parseFloat(style.fontSize);
    let end = 0;
    for (const { index, segment } of new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value)) {
      range.setStart(node, index);
      range.setEnd(node, index + segment.length);
      const rect = range.getBoundingClientRect();
      if (!visible(element, rect) || rect.right > limit ||
          !element.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2))) break;
      end = index + segment.length;
    }
    return end ? value.slice(0, end).trimEnd() + (end < value.length ? "…" : "") : "";
  }

  function readingBlocks(root: Element, selector: string, lowerHeadings = false): ViewBlock[] {
    return Array.from(root.querySelectorAll(selector)).flatMap((node) => {
      if (node.closest(`aside, nav, footer, form, figure, header, .article-footer, ${notice}`)) return [];
      const tag = node.tagName === "PRE" ? "pre" : node.matches("h2, h3, h4")
        ? lowerHeadings || node.tagName !== "H2" ? "h3" : "h2" : "p";
      const content = text(node, tag === "pre");
      return content.trim() ? [{ tag, text: content }] : [];
    });
  }

  // A parent heading is useful only when its section contains readable prose/code.
  function populatedSections(blocks: ViewBlock[]): ViewBlock[] {
    return blocks.filter((block, index) => {
      if (block.tag === "p" || block.tag === "pre") return true;
      for (const next of blocks.slice(index + 1)) {
        if (next.tag === "h2" || (block.tag === "h3" && next.tag === "h3")) break;
        if (next.tag === "p" || next.tag === "pre") return true;
      }
      return false;
    });
  }

  function hasClippedContent(root: Element): boolean {
    return [root, ...root.querySelectorAll("*")].some((node) => {
      const style = getComputedStyle(node);
      return ((/hidden|clip/.test(style.overflowY) || Number.parseInt(style.webkitLineClamp) > 0) &&
        node.scrollHeight > node.clientHeight + 1) ||
        (/hidden|clip/.test(style.overflowX) && node.scrollWidth > node.clientWidth + 1);
    });
  }

  function paragraphs(root: Element | null, byline: Element | null = null, selector = "p"): string[] {
    return Array.from(root?.querySelectorAll(selector) ?? [])
      .filter((p) => !p.closest(`aside, nav, footer, form, figure, header, ${notice}`) &&
        !p.contains(byline) && !byline?.contains(p))
      .map((node) => text(node))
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

  const restriction = /^(subscribe|sign in|log in|register|sign up) to (continue(?: reading)?|read (the|this) (full )?(article|story))/i;
  // Known access prompts can cover text at an edge without modal semantics.
  if (Array.from(document.querySelectorAll("body *")).some((node) =>
    getComputedStyle(node).position === "fixed" && visible(node) &&
    (restriction.test(text(node)) || Array.from(node.querySelectorAll("h2, h3, p, button"))
      .some((child) => restriction.test(text(child)))))) return blocked();

  const prompts = Array.from(document.querySelectorAll('dialog[open], [role="dialog"], [aria-modal="true"], #gateway-content'))
    .filter((node) => visible(node));
  const promotional = (node: Element) => /\b(newsletter|sign up|signup|create (?:an? )?account|join for free)\b/i.test(text(node)) &&
    !restriction.test(text(node)) && !/\b(?:paywall|subscription required|sign in to continue|log in to continue|sign up to continue|subscribe to read|members only)\b/i.test(text(node));
  if (prompts.length) {
    if (!prompts.every(promotional)) return blocked();
    // Use only the public control supplied by a promotional prompt. Never hide or remove it.
    const guestControl = prompts.flatMap((prompt) => Array.from(prompt.querySelectorAll('button, [role="button"]')))
      .find((button) => onScreen(button) && exposed(button, button.getBoundingClientRect()) &&
        !(button instanceof HTMLButtonElement && button.form && button.type === 'submit' && button.form.method !== 'dialog') &&
        /^(not now|skip|continue as (?:a )?guest|no thanks|close|dismiss)$/i.test(button.getAttribute('aria-label') || text(button)));
    if (guestControl instanceof HTMLElement) {
      guestControl.click();
      return { kind: "continued" };
    }
    // A modal or full-page obstruction has no independently accessible guest region.
    if (document.querySelector('dialog:modal') || prompts.some((node) => node.getAttribute('aria-modal') === 'true')) return blocked();
    previewOnly = true;
    promptRegions = prompts;
  }
  for (const fraction of [0.25, 0.5, 0.75]) {
    for (let node = document.elementFromPoint(innerWidth * fraction, innerHeight * 0.5); node; node = node.parentElement) {
      const bounds = node.getBoundingClientRect();
      // The YouTube channel's fixed header is the content itself, not an overlay above it.
      if (channelTitle && channelBio && node.matches("tp-yt-app-header") && node.contains(channelTitle) && node.contains(channelBio)) continue;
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
      if (!title || !cards.length) return blocked();
      return { kind: "board", title, source, cards };
    }
    if (fixture.getAttribute("data-paper-window") === "pin") {
      if (!title) return blocked();
      return {
        kind: "pin", source, title,
        image: image(fixture.querySelector("img")),
        caption: text(fixture.querySelector("[data-caption]")) || undefined,
        publisher: link(fixture.querySelector("a[data-publisher]"))?.href,
      };
    }
  }

  // Pinterest guest browsing uses only exposed DOM links and images, never a feed or a hidden payload.
  if (location.hostname === 'www.pinterest.com' && /^\/[a-z0-9_-]+\/[a-z0-9_-]+\/?$/i.test(location.pathname)) {
    previewOnly = true;
    const main = document.querySelector('main');
    const title = text(main?.querySelector('h1') ?? null);
    if (!title || scrollLocked) return blocked();
    if (/^\/pin\/\d+\/?$/.test(location.pathname)) {
      const heading = main?.querySelector('h1');
      const primary = heading?.closest('article');
      if (!primary) return unavailable();
      const pictures = Array.from(primary.querySelectorAll('img')).filter((node) => visible(node));
      const availableImage = pictures.length === 1 ? image(pictures[0]) : undefined;
      const caption = paragraphs(primary).join(' ') || undefined;
      const publisher = Array.from(primary.querySelectorAll('a[href]')).filter((node) => /^(visit|visit site|view recipe)$/i.test(text(node)))
        .map((node) => link(node)).find((url) => url && url.origin !== location.origin);
      if (!availableImage && !caption) return unavailable();
      return { kind: 'pin', source: cleanSource, title, image: availableImage, caption, publisher: publisher ? publisher.origin + publisher.pathname : undefined };
    }
    const cards = Array.from(main?.querySelectorAll('a[href]') ?? []).flatMap((anchor) => {
      const pin = link(anchor);
      if (!pin || pin.origin !== location.origin || !/^\/pin\/\d+\/?$/.test(pin.pathname)) return [];
      const thumbnail = image(anchor.querySelector('img'));
      return thumbnail ? [{ image: thumbnail, pin: pin.origin + pin.pathname }] : [];
    });
    if (!cards.length) return unavailable();
    return { kind: 'board', source: cleanSource, title, cards };
  }

  if (previewOnly) {
    const article = document.querySelector('main article');
    const title = text(article?.querySelector('h1') ?? null);
    const body = paragraphs(article);
    if (!title || !body.length) return blocked();
    return { kind: 'preview', source, title, paragraphs: body };
  }

  const mains = Array.from(document.querySelectorAll('main, [role="main"]'));
  const main = mains.find((node) => node.querySelector("h1") && node.querySelector("p")) ??
    mains.find((node) => node.querySelector("p")) ?? mains[0] ?? null;
  const article = Array.from((main ?? document).querySelectorAll("article"))
    .find((node) => node.querySelector("h1") && node.querySelector("p")) ?? main;
  const preview = article?.querySelector('[aria-label="Article preview" i]');
  if (!preview && (Array.from(document.querySelectorAll(notice)).some((node) => visible(node)) ||
    Array.from((article ?? main ?? document).querySelectorAll('aside, [role="alert"], h2, h3, button'))
      .some((node) => restriction.test(text(node))))) return blocked();

  // Use a page's existing post or answer elements, never feed data or hidden state.
  if (thread) {
    if (scrollLocked) return blocked();
    const title = text(thread.querySelector(".titleline > a"));
    const body = text(thread.querySelector(".toptext"));
    const blocks: ViewBlock[] = body ? [{ tag: "p", text: body }] : [];
    let count = 0;
    for (const row of document.querySelectorAll(".comment-tree tr.comtr")) {
      const comment = text(row.querySelector(".commtext"));
      if (!comment) continue;
      if (!count) blocks.push({ tag: "h2", text: "Comments" });
      const author = text(row.querySelector('.comhead > a[href^="user?id="]'));
      blocks.push({ tag: "h3", text: author || "Comment" }, { tag: "p", text: comment });
      if (++count === 5) break;
    }
    if (!title || !blocks.length) return unavailable();
    const summary = count ? "This view shows up to five readable comments. Open the original page for the discussion." :
      "This view shows the submission text. Open the original page for the discussion.";
    return { kind: "preview", source, title, summary, blocks };
  }

  if (question) {
    if (scrollLocked) return blocked();
    const title = text(document.querySelector("#question-header h1"));
    const selector = ".s-prose > :is(p, pre, h2, h3)";
    const body = readingBlocks(question, selector, true);
    if (!title || !body.length) return unavailable();
    const blocks: ViewBlock[] = [{ tag: "h2", text: "Question" }, ...body];
    const answers = document.querySelectorAll("#answers .answer");
    const ordered = Array.from(answers).sort((a, b) => Number(b.matches(".accepted-answer")) - Number(a.matches(".accepted-answer")));
    let summary = "This view shows the question. Open the original page for answers and comments.";
    for (const answer of ordered) {
      const body = readingBlocks(answer, selector, true);
      if (!body.length) continue;
      blocks.push({ tag: "h2", text: answer.matches(".accepted-answer") ? "Accepted answer" : "First readable answer" }, ...body);
      summary = "This view shows the question and one answer. Open the original page for the full discussion.";
      break;
    }
    return { kind: "preview", source, title, summary, blocks };
  }

  // Discourse is host-independent; never turn a reply URL into the original post.
  if (discourse) {
    if (!/^\/t\/[^/]+\/\d+(?:\/1)?\/?$/.test(location.pathname)) return unavailable();
    if (scrollLocked) return blocked();
    const original = document.querySelector('[data-post-number="1"] .cooked');
    const title = text(document.querySelector('#topic-title h1 .fancy-title'));
    if (!original || !title) return unavailable();
    const blocks = populatedSections(readingBlocks(original, "p, h2, h3, pre"));
    if (!blocks.length) return unavailable();
    return { kind: "preview", source, title, blocks,
      summary: "This view shows the original topic post. Replies and activity are excluded. Open the original page for the discussion." };
  }

  const issue = /^\/[^/]+\/[^/]+\/issues\/\d+\/?$/.test(location.pathname)
    ? document.querySelector('[data-testid="issue-viewer-issue-container"] [data-testid="markdown-body"]') : null;
  if (issue) {
    if (scrollLocked) return blocked();
    const title = text(document.querySelector('[data-testid="issue-title"]'));
    const blocks = populatedSections(readingBlocks(issue, "p, h2, h3, pre, li:not(:has(p, pre, ul, ol))"));
    if (!title || !blocks.length) return unavailable();
    return { kind: "preview", source, title, blocks,
      byline: text(document.querySelector('[data-testid="header-state"]')) || undefined,
      summary: "This view shows the original issue description. Comments and activity are excluded. Open the original page for the discussion." };
  }

  const dictionary = /^\/dictionary\/[^/]+\/?$/.test(location.pathname) ? document.querySelector('.entry-word-section-container') : null;
  if (dictionary) {
    if (scrollLocked) return blocked();
    const title = text(dictionary.querySelector('h1.hword'));
    const definitions = Array.from(dictionary.querySelectorAll('.vg .dtText')).map((node) => text(node)).filter(Boolean).slice(0, 5);
    if (!title || !definitions.length) return unavailable();
    return { kind: 'preview', source: cleanSource, title, byline: text(dictionary.querySelector('h2')) || undefined,
      blocks: definitions.map((definition) => ({ tag: 'p', text: definition })),
      summary: 'This view shows up to five readable definitions. Open the original page for pronunciation and other entries.' };
  }

  if (wiki) {
    if (scrollLocked) return blocked();
    const title = text(document.querySelector("#firstHeading"));
    const english = wiki.querySelector('.mw-heading2 > h2#English')?.parentElement;
    if (english && wiki.querySelector('.mw-heading3 > h3:is([id^="Noun"], [id^="Verb"], [id^="Adjective"], [id^="Adverb"])')) {
      const definitions: ViewBlock[] = [];
      let part = '';
      let count = 0;
      for (let node = english.nextElementSibling; node && !node.matches('.mw-heading2') && count < 5; node = node.nextElementSibling) {
        if (node.matches('.mw-heading')) {
          part = text(node.querySelector('h3'));
          if (!/^(noun|verb|adjective|adverb|pronoun|preposition|conjunction|interjection|determiner|proper noun)$/i.test(part)) part = '';
        } else if (part && node.matches('ol')) {
          const entries = Array.from(node.querySelectorAll(':scope > li')).map((entry) => text(entry)).filter(Boolean).slice(0, 5 - count);
          if (entries.length) {
            definitions.push({ tag: 'h2', text: part }, ...entries.map((entry) => ({ tag: 'p' as const, text: entry })));
            count += entries.length;
            part = '';
          }
        }
      }
      if (title && count) return { kind: 'preview', source: cleanSource, title, blocks: definitions,
        summary: 'This view shows up to five readable English definitions and examples. Open the original entry for other languages and details.' };
    }
    const blocks = populatedSections(readingBlocks(wiki, ":scope > p, section > p, .mw-heading > :is(h2, h3)"));
    if (!title || !blocks.some((block) => block.tag === "p")) return unavailable();
    const summary = "This view shows article text and headings. Open the original page for images and references.";
    return { kind: "article", source, title, summary, blocks };
  }

  const mdn = /^\/[a-z]{2}(?:-[A-Z]{2})?\/docs\/[^/]+\/.+/.test(location.pathname)
    ? document.querySelector("main#content .reference-layout__body") : null;
  if (mdn) {
    if (scrollLocked) return blocked();
    const title = text(document.querySelector("main#content h1"));
    const intro = document.querySelector("main#content > .layout__header .content-section");
    const selector = "p, h2, h3, pre";
    const blocks = populatedSections([
      ...(intro ? readingBlocks(intro, selector) : []),
      ...readingBlocks(mdn, selector),
    ]);
    if (!title || !blocks.some((block) => block.tag === "p")) return unavailable();
    return { kind: "article", source, title, blocks,
      summary: "This view shows guide text and code. Open the original page for the full reference." };
  }

  if (productTitle) {
    if (scrollLocked) return blocked();
    const title = text(productTitle);
    const features = Array.from(document.querySelectorAll("#feature-bullets li .a-list-item"))
      .map((node) => text(node)).filter(Boolean);
    if (!features.length) {
      const fields = ["color", "brand", "material", "paper_size", "recommended_uses_for_product"];
      for (const field of fields) {
        const row = document.querySelector(`#productOverview_feature_div tr.po-${field}`);
        const label = text(row?.querySelector('td:first-child') ?? null);
        const value = text(row?.querySelector('td:nth-child(2)') ?? null);
        if (label && value) features.push(`${label}: ${value}`);
      }
    }
    if (!title) return unavailable();
    return { kind: "preview", source, title, byline: text(document.querySelector("#bylineInfo")) || undefined,
      blocks: features.map((feature) => ({ tag: "p", text: feature })),
      summary: "This view shows the visible product details. Open the original page for prices, reviews, and availability." };
  }

  const company = /^\/company\/[^/]+\/?$/.test(location.pathname) ?
    document.querySelector('[data-test-id="about-us"]') : null;
  if (company) {
    if (scrollLocked) return blocked();
    const title = text(document.querySelector("main h1"));
    const description = text(company.querySelector('[data-test-id="about-us__description"]'));
    if (!title || !description) return unavailable();
    const fields = ["industry", "headquarters", "organizationType", "foundedOn"];
    const details: ViewBlock[] = [];
    for (const field of fields) {
      const item = company.querySelector(`[data-test-id="about-us__${field}"]`);
      const key = text(item?.querySelector("dt") ?? null);
      const value = text(item?.querySelector("dd") ?? null);
      if (key && value) details.push({ tag: "h3", text: key }, { tag: "p", text: value });
    }
    return { kind: "preview", source: cleanSource, title, blocks: [{ tag: "p", text: description }, ...details],
      summary: "This view shows public company information. People, jobs, and activity are excluded." };
  }

  if (document.documentElement.getAttribute("data-target") === "docs") {
    const learn = Array.from(document.querySelectorAll('main#main[data-bi-name="content"] [data-main-column] .content'))
      .find((node) => node.querySelector("p") && node.querySelector("h2, pre"));
    if (learn) {
      if (scrollLocked) return blocked();
      const title = text(document.querySelector("main#main h1"));
      const blocks = populatedSections(readingBlocks(learn, "p, h2, h3, pre"));
      if (!title || !blocks.length) return unavailable();
      return { kind: "article", source, title, blocks,
        summary: "This view shows the visible guide text and code. Open the original page for the full reference." };
    }
  }

  const telegram = /^\/s\/[a-z0-9_]+\/?$/i.test(location.pathname) ? document.querySelector(".tgme_channel_history") : null;
  if (telegram) {
    if (scrollLocked) return blocked();
    const title = text(document.querySelector(".tgme_channel_info_header_title"));
    const paragraphs = Array.from(telegram.querySelectorAll(".tgme_widget_message_text"))
      .map((node) => text(node)).filter(Boolean).slice(-5);
    if (!title || !paragraphs.length) return unavailable();
    return { kind: "preview", source: cleanSource, title, blocks: paragraphs.map((paragraph) => ({ tag: "p", text: paragraph })),
      summary: "This view shows up to five loaded public text posts. Open the original channel for more." };
  }

  const twitch = /^\/[^/]+\/about\/?$/.test(location.pathname) ? document.querySelector('[data-a-target="about-panel"]') : null;
  if (twitch) {
    const heading = twitch.querySelector("h3");
    if (!onScreen(heading)) return unavailable();
    const title = text(heading);
    const body = Array.from(twitch.querySelectorAll("p")).filter((node) => !node.closest("a") && onScreen(node))
      .map((node) => text(node)).filter(Boolean);
    if (!title || !body.length) return unavailable();
    return { kind: "preview", source: cleanSource, title, blocks: body.map((paragraph) => ({ tag: "p", text: paragraph })),
      summary: "This view shows the visible channel description. Videos, chat, and account information are excluded." };
  }

  const bilibiliTitle = /^\/(?:en\/)?video\/BV[a-z0-9]+\/?$/i.test(location.pathname) ? document.querySelector("h1.video-title") : null;
  if (bilibiliTitle) {
    const desc = document.querySelector("#v_desc .desc-info-text");
    if (scrollLocked || !onScreen(desc)) return unavailable();
    const title = ellipsizedTitle(bilibiliTitle);
    const description = text(desc);
    if (!title || !description) return unavailable();
    return { kind: "preview", source: cleanSource, title, byline: text(document.querySelector(".up-name")) || undefined,
      blocks: [{ tag: "p", text: description }], summary: "This view shows visible video information. Open the original page to watch or read more." };
  }

  if (/^\/pickup\/\d+\/?$/.test(location.pathname)) {
    const news = document.querySelector("article .highLightSearchTarget");
    if (news) {
      if (scrollLocked) return blocked();
      const title = text(document.querySelector("article h1"));
      const excerpt = text(news);
      if (!title || !excerpt) return unavailable();
      return { kind: "preview", source: cleanSource, title, blocks: [{ tag: "p", text: excerpt }],
        summary: "This page displays an excerpt. Open the original page to read the full article if it is available." };
    }
  }

  const headlineLayouts = [
    { page: /^\/news\/?$/, selector: '#bbc-main a[data-testid="internal-link"]', heading: 'h2[data-testid="card-headline"]',
      origin: location.origin, route: /^\/news\/articles\/[a-z0-9]+\/?$/i, title: 'BBC News headlines' },
    { page: /^\/news\/?$/, selector: '#main-content a[class*="PromoLink"][href*="/news/articles/"]', heading: 'span',
      origin: location.origin, route: /^\/news\/articles\/[a-z0-9]+\/?$/i, title: 'BBC News headlines' },
    { page: /^\/$/, selector: 'main a[href^="https://news.yahoo.co.jp/pickup/"]', origin: 'https://news.yahoo.co.jp',
      route: /^\/pickup\/\d+\/?$/, title: 'Yahoo! JAPAN headlines' },
    { page: /^\/$/, selector: 'a[href*="dzen.ru/news/story/"]', origin: 'https://dzen.ru',
      route: /^\/news\/story\/[a-z0-9-]+\/?$/i, title: 'Dzen headlines' },
    { page: /^\/sections\/[a-z0-9_-]+\/?$/i, selector: 'main article.item h2.title a', origin: location.origin,
      route: /^\/\d{4}\/\d{2}\/\d{2}\/[a-z0-9-]+\/[a-z0-9-]+\/?$/i, title: 'NPR headlines' },
    { page: /^\/$/, selector: 'main#main article[id^="card-"].type-post h2 a', origin: location.origin,
      route: /^\/[a-z0-9-]+\/\d{4}\/\d{2}\/[a-z0-9-]+\/?$/i, title: 'Ars Technica headlines' },
  ];
  const headlineLayout = headlineLayouts.find((layout) => layout.page.test(location.pathname) && document.querySelector(layout.selector));
  if (headlineLayout) {
    if (scrollLocked) return blocked();
    const seen = new Set<string>();
    const results = Array.from(document.querySelectorAll(headlineLayout.selector)).flatMap((anchor) => {
      const target = link(anchor);
      if (!target || target.origin !== headlineLayout.origin || !headlineLayout.route.test(target.pathname)) return [];
      const href = target.origin + target.pathname;
      const title = text(headlineLayout.heading ? anchor.querySelector(headlineLayout.heading) : anchor);
      if (!title || seen.has(href)) return [];
      seen.add(href);
      return [{ title, href }];
    }).slice(0, 10);
    if (!results.length) return unavailable();
    return { kind: 'headlines', source: cleanSource, title: headlineLayout.title, results };
  }

  const pinHelp = /^\/[a-z]{2}(?:-[a-z]{2})?\/article\/[a-z0-9-]+\/?$/i.test(location.pathname) ? document.querySelector('pin-grid main#main-content article') : null;
  if (pinHelp) {
    if (scrollLocked) return blocked();
    // This layout has no page-level light DOM heading. The public tab title identifies the article.
    const title = /^(.*?)\s*\| Pinterest help$/i.exec(document.title)?.[1].trim();
    const blocks = populatedSections(Array.from(pinHelp.querySelectorAll('pin-paragraph p, pin-paragraph pin-heading[level="2"]')).flatMap((node): ViewBlock[] => {
      const content = text(node);
      return content ? [{ tag: node.matches('pin-heading') ? 'h2' : 'p', text: content }] : [];
    }));
    if (!title || !blocks.some((block) => block.tag === 'p')) return unavailable();
    return { kind: 'article', source: cleanSource, title, blocks, summary: 'This view shows the readable help article. Open the original page for controls and more details.' };
  }

  const pinGuide = /^\/[a-z0-9-]+\/[a-z0-9-]+\/?$/i.test(location.pathname) ? document.querySelector('main:has(> .guideSectionRoot)') : null;
  if (pinGuide) {
    if (scrollLocked) return blocked();
    const title = text(document.querySelector('.guideHeaderStack h1'));
    const blocks = populatedSections(readingBlocks(pinGuide, '.guideSectionRoot h2, .guideSectionRoot div[class*="TextBody_"]'));
    if (!title || !blocks.some((block) => block.tag === 'p')) return unavailable();
    return { kind: 'article', source: cleanSource, title, blocks, summary: 'This view shows readable guide text. Open the original page for images and examples.' };
  }

  const readme = /^\/[a-z0-9_.-]+\/[a-z0-9_.-]+\/?$/i.test(location.pathname) ? document.querySelector('article.markdown-body.entry-content') : null;
  const pythonDoc = /^\/\d+(?:\.\d+)?\/[a-z0-9_-]+\/[a-z0-9_-]+\.html\/?$/i.test(location.pathname) ? document.querySelector('div.body > section') : null;
  const w3Doc = /^\/[a-z0-9_-]+\/[a-z0-9_-]+\.asp\/?$/i.test(location.pathname) ? document.querySelector('#main.w3-col') : null;
  const gfgDoc = /^\/[a-z0-9_-]+\/[a-z0-9_-]+\/?$/i.test(location.pathname) ? document.querySelector('.article--viewer .article--viewer_content') : null;
  const pypiDoc = /^\/project\/[a-z0-9_.-]+\/?$/i.test(location.pathname) ? document.querySelector('#description .project-description__main') : null;
  const npmDoc = /^\/package\/(?:@[a-z0-9_.-]+\/)?[a-z0-9_.-]+\/?$/i.test(location.pathname) ? document.querySelector('article #readme') : null;
  const googleDoc = /^\/[^/]+\/docs\/.+/.test(location.pathname) ? document.querySelector('article.devsite-article .devsite-article-body') : null;
  const osmAbout = /^\/about\/?$/.test(location.pathname) ? document.querySelector('#content .content-body .content-inner') : null;
  const telegramFaq = /^\/faq\/?$/.test(location.pathname) ? document.querySelector('#dev_page_content') : null;
  const uspsGuide = /^\/ship\/letters\.htm\/?$/.test(location.pathname) ? document.querySelector('.iw_component .hero-text h1')?.closest('.iw_component') : null;
  const reference = readme ?? pythonDoc ?? w3Doc ?? gfgDoc ?? pypiDoc ?? npmDoc ?? googleDoc ?? osmAbout ?? telegramFaq ?? uspsGuide;
  if (reference) {
    if (scrollLocked) return blocked();
    const titleNode = gfgDoc ? gfgDoc.closest('.article--viewer')?.querySelector('h1') : telegramFaq ? document.querySelector('#dev_page_title') : reference.querySelector('h1');
    const title = text(titleNode ?? null);
    const selector = w3Doc ? ':scope > p, :scope > h2, :scope > h3' : uspsGuide ? 'p, h2, h3, li:not(:has(p, ul, ol))' : telegramFaq ? 'p, h2, h3, h4, pre' : 'p, h2, h3, pre';
    const blocks = populatedSections(readingBlocks(reference, selector));
    if (!title || !blocks.length) return unavailable();
    return { kind: "article", source: cleanSource, title, blocks,
      summary: "This view shows readable documentation. Open the original page for the full reference and examples." };
  }

  if (/^\/learn\/[^/]+\/?$/.test(location.pathname)) {
    const headings = Array.from(document.querySelectorAll("h1")).filter(onScreen);
    if (headings.length === 1 && !scrollLocked) {
      let root: Element | null = headings[0].parentElement;
      while (root && root !== document.body && (root.querySelectorAll("p").length < 3 || !root.querySelector("h2"))) root = root.parentElement;
      if (root && root !== document.body) {
        // Narrow the heading's container to the main prose when it has a distinct body subtree.
        for (;;) {
          const count: number = root.querySelectorAll("p").length;
          const child: Element | undefined = Array.from(root.children).find((node) => node.querySelectorAll("p").length >= count * 0.8 && node.querySelector("h2"));
          if (!child) break;
          root = child;
        }
        const title = text(headings[0]);
        const blocks = populatedSections(readingBlocks(root, "p, h2, h3, pre"));
        if (title && blocks.some((block) => block.tag === "p")) return { kind: "article", source, title, blocks,
          summary: "This view shows the readable article body. Open the original page for illustrations and more." };
      }
    }
  }

  const bingResults = /^\/search\/?$/.test(location.pathname) ? document.querySelector("#b_results") : null;
  const duckResults = location.pathname === "/" ? document.querySelector('article[data-testid="result"][data-nrn="result"]') : null;
  const naverResults = /^\/search\.naver\/?$/.test(location.pathname) ? document.querySelector(".main-info a.title-link") : null;
  if (bingResults || duckResults || naverResults) {
    if (scrollLocked && !duckResults) return blocked();
    // DuckDuckGo locks body scrolling. In that layout, copy only results on the actual screen.
    const exposed = (node: Element | null) => {
      return scrollLocked ? onScreen(node) : !!node && visible(node);
    };
    const rows = bingResults ? bingResults.querySelectorAll("li.b_algo") : naverResults ? document.querySelectorAll(".main-info a.title-link") :
      document.querySelectorAll('article[data-testid="result"][data-nrn="result"]');
    const results = Array.from(rows).flatMap((row) => {
      const anchor = naverResults ? row : row.querySelector(bingResults ? "h2 a" : 'a[data-testid="result-title-a"]');
      if (!exposed(anchor)) return [];
      const clipped = naverResults ? anchor?.querySelector(".title-text") : null;
      const title = text(anchor) || (clipped ? ellipsizedTitle(clipped) : "");
      if (!title) return [];
      const snippetNode = row.querySelector(bingResults ? ".b_caption p" : '[data-result="snippet"]');
      const snippet = exposed(snippetNode) ? text(snippetNode) || undefined : undefined;
      const target = link(anchor);
      const href = target && target.origin !== location.origin && !target.search && !target.hash ? target.href : undefined;
      return [{ title, snippet, href }];
    }).slice(0, 10);
    if (!results.length) return unavailable();
    return { kind: "search", source: location.origin + "/", title: bingResults ? "Bing search results" : naverResults ? "Naver search results" : "DuckDuckGo search results", results };
  }

  if (watch) {
    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId) || scrollLocked ||
        Array.from(document.querySelectorAll('ytd-playability-error-supported-renderers')).some((node) => visible(node))) return unavailable();
    const title = text(watch.querySelector("h1"));
    if (!title) return unavailable();
    const expander = watch.querySelector("#description-inline-expander");
    const description = text(expander?.querySelector("#snippet-text") ?? null) ||
      text(expander?.querySelector("#expanded > yt-attributed-string") ?? null);
    const byline = text(watch.querySelector("#owner #channel-name")) || undefined;
    return { kind: "preview", source, title, byline, paragraphs: description ? [description] : [],
      summary: "This view shows the visible video details. Open the original page to watch or read more." };
  }
  if (channelTitle && channelBio) {
    const exposed = (node: Element) => {
      if (!visible(node)) return false;
      const rect = node.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + Math.min(rect.width / 2, 20), rect.top + rect.height / 2);
      return !!hit && node.contains(hit);
    };
    if (scrollLocked || !exposed(channelTitle) || !exposed(channelBio)) return unavailable();
    const title = text(channelTitle);
    if (!title) return unavailable();
    const description = text(channelBio);
    return { kind: "preview", source: cleanSource, title, paragraphs: description ? [description] : [],
      summary: "This view shows the visible channel details. Open the original page for its videos and full description." };
  }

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
    const creator = Array.from(document.querySelectorAll(`a[href="/${video[1]}"]`)).map((node) => text(node)).find(Boolean);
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
    return { kind: hasReadMore(answer) || hasClippedContent(answer) ? "preview" : "article", source, title, paragraphs: body };
  }

  if (!preview && scrollLocked) return blocked();
  const ownTitle = text(article?.querySelector("h1") ?? null);
  const headings = ownTitle ? [ownTitle] : Array.from(document.querySelectorAll("h1")).map((node) => text(node)).filter(Boolean);
  const title = headings.length === 1 ? headings[0] : "";
  const root = preview ?? article?.querySelector('[itemprop="articleBody"]') ?? article;
  const byline = article?.querySelector('[rel~="author"], .byline, [itemprop="author"]') ?? document.querySelector(".Page-authors");
  const selector = !preview && root?.querySelector(".RichTextStoryBody") ? ".RichTextStoryBody p" : "p";
  const body = paragraphs(root, byline, selector);
  const contributors = article?.querySelectorAll('[data-testid="byline-contributors"] [data-testid^="byline-contributors-contributor-"] span:not([data-testid])');
  const authors = Array.from(contributors ?? []).map((node) => text(node)).filter(Boolean).join(", ");
  if (!title || !body.length) return unavailable();
  return { kind: preview ? "preview" : "article", source, title, byline: text(byline) || authors || undefined, paragraphs: body };
}
