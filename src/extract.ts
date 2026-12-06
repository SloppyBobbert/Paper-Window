import type { Birthdate } from "./settings";
import type { BoardCard, GuestView, ViewImage } from "./view";

export type ExtractOptions = {
  allowAgeGate?: boolean;
  birth?: Birthdate | null;
};

// Firefox serializes this function into the active tab without enclosing module scope,
// so every runtime helper must stay inside the function body.
export async function extract(options?: ExtractOptions): Promise<GuestView | { kind: "continued" }> {
  const allowAgeGate = options?.allowAgeGate === true && !!options?.birth;
  const birth = options?.birth ?? null;
  const cleanSource = location.origin + location.pathname;
  const safeQuery = new URLSearchParams();
  for (const [key, value] of new URLSearchParams(location.search)) {
    if ((["id", "page", "p"].includes(key) && /^\d{1,12}$/.test(value)) ||
        (["lang", "locale"].includes(key) && /^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(value))) {
      safeQuery.set(key, value);
    }
  }
  const source = cleanSource + (safeQuery.size ? `?${safeQuery}` : "");

  const isPinterest = /(?:^|\.)pinterest\.com$/i.test(location.hostname);
  const isInstagram = /(?:^|\.)instagram\.com$/i.test(location.hostname);
  const isReddit = /(?:^|\.)reddit\.com$/i.test(location.hostname);
  const isTikTok = /(?:^|\.)tiktok\.com$/i.test(location.hostname);
  const isX = /(?:^|\.)(?:x|twitter)\.com$/i.test(location.hostname);

  const paywallSelector = '[data-paywall], [id*="paywall" i], [class*="paywall" i], [data-subscription-gate], #gateway-content';
  const dialogSelector = 'dialog[open], [role="dialog"], [aria-modal="true"], #gateway-content, auth-flow-modal, #login-modal';
  const scrollLocked = [document.documentElement, document.body]
    .some((node) => /hidden|clip/.test(getComputedStyle(node).overflowY));

  const hardRestriction = /\b(?:subscribe|sign in|log in|register|sign up)\s+to\s+(?:continue(?:\s+reading)?|read\s+(?:the|this)\s+(?:full\s+)?(?:article|story))|\b(?:paywall|subscription\s+required|members\s+only|confirm your age)\b/i;
  const promoSignal = /\b(?:newsletter|sign up|signup|create (?:an? )?account|join for free|discover more ideas|get the best experience|welcome to pinterest|log in to see more|not on pinterest yet|never miss a post|stay in the loop|see photos, videos and more|continue as guest|continue with phone|user agreement|join x today|don['’]t miss what['’]s happening|once you join x|reply to join the conversation|join the conversation|log in to tiktok)\b/i;
  const guestControlPattern = /^(?:not now|skip|continue as (?:a )?guest|no thanks|maybe later|close(?:\s+[\w\s]{0,24})?|dismiss(?:\s+[\w\s]{0,24})?)$/i;

  const host = location.hostname.replace(/^www\./, "");
  const signInRequired = (
    message = `${host} requires sign-in or a subscription to show this page. Paper Window doesn’t bypass either.`,
  ): GuestView => ({
    kind: "unavailable",
    reason: "signin",
    source,
    message,
  });

  const unavailable = (
    message = "No readable public preview was found on this page.",
  ): GuestView => ({
    kind: "unavailable",
    reason: "unavailable",
    source,
    message,
  });

  let previewOnly = false;
  let promptRegions: Element[] = [];

  function outsideDialog(element: Element): boolean {
    return !element.closest('dialog, [role="dialog"], [aria-modal="true"], [data-test-id="fullPageSignupModal"], [data-test-id="giftWrap"], auth-flow-modal, #login-modal');
  }

  function exposed(element: Element, rect: DOMRect): boolean {
    if (rect.left < 0 || rect.top < 0 || rect.right > innerWidth || rect.bottom > innerHeight) return false;
    if (promptRegions.some((prompt) => {
      const bounds = prompt.getBoundingClientRect();
      return prompt.contains(element) ||
        (rect.left < bounds.right && rect.right > bounds.left && rect.top < bounds.bottom && rect.bottom > bounds.top);
    })) return false;
    return [[0.15, 0.15], [0.85, 0.15], [0.5, 0.5], [0.15, 0.85], [0.85, 0.85]].every(([x, y]) =>
      element.contains(document.elementFromPoint(rect.left + rect.width * x, rect.top + rect.height * y)));
  }

  function visible(element: Element, rect = element.getBoundingClientRect(), ignoreOverlay = false): boolean {
    if (rect.width <= 1 || rect.height <= 1 ||
        rect.left < -1000 || rect.top < -1000 ||
        rect.bottom + scrollY <= 0 || rect.right + scrollX <= 0 ||
        (!ignoreOverlay && rect.left + scrollX >= document.documentElement.clientWidth) ||
        (!ignoreOverlay && scrollLocked && (rect.top < 0 || rect.bottom > innerHeight)) ||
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
    return ignoreOverlay || !previewOnly || exposed(element, rect);
  }

  function onScreen(node: Element | null): boolean {
    if (!node || !visible(node, node.getBoundingClientRect(), true)) return false;
    const rect = node.getBoundingClientRect();
    if (rect.top < 0 || rect.left < 0 || rect.bottom > innerHeight || rect.right > innerWidth) return false;
    const root = node.getRootNode();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const hit = root instanceof ShadowRoot ? root.elementFromPoint(x, y) : document.elementFromPoint(x, y);
    return !!hit && (node.contains(hit) || hit === node);
  }

  function renderedBlock(el: Element, root: Element): Element {
    for (let node: Element | null = el; node && node !== root; node = node.parentElement) {
      if (!/^(?:inline|contents)/i.test(getComputedStyle(node).display)) return node;
    }
    return root;
  }

  function collectText(element: Element | null, ignoreOverlay = false, multiline = false): string {
    if (!element || !visible(element, element.getBoundingClientRect(), ignoreOverlay)) return "";
    const filter = multiline ? NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT : NodeFilter.SHOW_TEXT;
    const walker = document.createTreeWalker(element, filter);
    const range = document.createRange();
    let result = "";
    let paragraph: Element | null = null;
    while (walker.nextNode()) {
      const current = walker.currentNode;
      if (current instanceof Element) {
        if (current.tagName === "BR") {
          const parent = current.parentElement;
          if (parent && visible(parent, parent.getBoundingClientRect(), ignoreOverlay) &&
              !current.closest('[hidden], [aria-hidden="true"], [inert]') &&
              getComputedStyle(current).display !== "none" && result) {
            result += "\n";
          }
        }
        continue;
      }
      const parent = current.parentElement;
      if (!parent || parent.closest("script, style, template")) continue;
      range.selectNodeContents(current);
      const rects = Array.from(range.getClientRects()).filter((rect) => rect.width > 1);
      const val = current.nodeValue ?? "";
      if (rects.length && rects.every((rect) => visible(parent, rect, ignoreOverlay))) {
        if (multiline) {
          const next = renderedBlock(parent, element);
          if (paragraph && next !== paragraph && result && !result.endsWith("\n")) {
            const pBreak = (next !== element && next.tagName === "P") || (paragraph !== element && paragraph.tagName === "P");
            result += pBreak ? "\n\n" : "\n";
          }
          paragraph = next;
          const ws = getComputedStyle(parent).whiteSpace;
          result += /^(?:pre|break-spaces)/i.test(ws) ? val.replace(/\r\n?/g, "\n") : val.replace(/\s+/g, " ");
        } else {
          const next = renderedBlock(parent, element);
          if (paragraph && next !== paragraph && result && !/\s$/.test(result)) result += " ";
          paragraph = next;
          result += val;
        }
      } else if (!rects.length && visible(parent, parent.getBoundingClientRect(), ignoreOverlay) && !val.trim()) {
        if (multiline) {
          const ws = getComputedStyle(parent).whiteSpace;
          if (/^(?:pre|break-spaces)/i.test(ws) && val.includes("\n")) {
            result += val.replace(/\r\n?/g, "\n");
          } else if (result && !/[\s\n]$/.test(result)) {
            result += " ";
          }
        } else {
          result += " ";
        }
      }
    }
    if (!multiline) return result.replace(/\s+/g, " ").trim();
    return result
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((line) => line.replace(/[ \t]+/g, " ").trim())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function text(element: Element | null, ignoreOverlay = false): string {
    return collectText(element, ignoreOverlay, false);
  }

  function multilineText(element: Element | null, ignoreOverlay = false): string {
    return collectText(element, ignoreOverlay, true);
  }

  function cleanInstagramAlt(alt: string): string {
    return alt
      .replace(/^(?:Photo|Video) by .+? on [A-Z][a-z]+ \d{1,2}, \d{4}\.\s*/i, "")
      .replace(/May be an? (?:image|illustration|art|photo|graphic|text|meme|cartoon|caricature) of [\s\S]*$/i, "")
      .trim();
  }

  function paragraphs(root: Element | null, byline: Element | null = null, ignoreOverlay = false, selector = "p"): string[] {
    return Array.from(root?.querySelectorAll(selector) ?? [])
      .filter((p) => !p.closest(`aside, nav, footer, form, figure, header, ${paywallSelector}`) &&
        !p.contains(byline) && !byline?.contains(p))
      .map((node) => text(node, ignoreOverlay))
      .filter(Boolean);
  }

  function hasReadMore(root: Element): boolean {
    return Array.from(root.querySelectorAll('button, [role="button"]'))
      .some((node) => /^(more|read more|continue reading)$/i.test(text(node)));
  }

  function link(anchor: Element | null, ignoreOverlay = false): URL | undefined {
    if (!(anchor instanceof HTMLAnchorElement) || !anchor.hasAttribute("href")) return;
    if (!visible(anchor, anchor.getBoundingClientRect(), ignoreOverlay)) return;
    const url = URL.parse(anchor.href);
    if (url && ["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return url;
  }

  function cleanOutboundUrl(url: URL): string {
    const cleaned = new URL(url.href);
    for (const key of Array.from(cleaned.searchParams.keys())) {
      if (/^(?:utm_|fbclid|gclid|epik|mc_|ref_src|source|igshid)/i.test(key)) {
        cleaned.searchParams.delete(key);
      }
    }
    return cleaned.href;
  }

  function drawImageToDataUrl(img: HTMLImageElement, alt: string): ViewImage | undefined {
    if (!img.naturalWidth || !img.naturalHeight) return;
    const maxDim = 1200;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.drawImage(img, 0, 0, width, height);
    return {
      src: canvas.toDataURL("image/webp", 0.9),
      alt,
      width,
      height,
    };
  }

  async function copyImage(
    element: Element | null,
    ignoreOverlay = false,
    allowCover = false,
  ): Promise<ViewImage | undefined> {
    if (!(element instanceof HTMLImageElement) || !element.complete || !element.naturalWidth) return;
    if (!visible(element, element.getBoundingClientRect(), ignoreOverlay)) return;
    if (!allowCover && ["cover", "none"].includes(getComputedStyle(element).objectFit)) return;
    try {
      return drawImageToDataUrl(element, element.alt);
    } catch {
      const src = element.currentSrc || element.src;
      const parsed = URL.parse(src);
      if (!parsed || !["https:", "http:"].includes(parsed.protocol)) return;
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        const response = await fetch(parsed.href, {
          mode: "cors",
          credentials: "omit",
          cache: "reload",
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (!response.ok) return;
        const blob = await response.blob();
        const bitmap = await createImageBitmap(blob);
        const maxDim = 1200;
        const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
        const width = Math.max(1, Math.round(bitmap.width * scale));
        const height = Math.max(1, Math.round(bitmap.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) {
          bitmap.close();
          return;
        }
        context.drawImage(bitmap, 0, 0, width, height);
        bitmap.close();
        return {
          src: canvas.toDataURL("image/webp", 0.9),
          alt: element.alt,
          width,
          height,
        };
      } catch {
        return;
      }
    }
  }

  function controlLabel(button: Element): string {
    return (
      button.getAttribute("aria-label") ||
      button.querySelector("[aria-label]")?.getAttribute("aria-label") ||
      button.querySelector("svg title")?.textContent ||
      text(button, true)
    ).trim();
  }

  function isPromotionalPrompt(node: Element): boolean {
    if (node.id === "gateway-content") return false;
    const shadow = node.shadowRoot?.textContent ?? "";
    const raw = (((node instanceof HTMLElement ? node.innerText : node.textContent) ?? "") + " " + shadow).trim();
    const content = (text(node, true) || raw).replace(/\s+/g, " ").trim();
    return promoSignal.test(content) && !hardRestriction.test(content);
  }

  // TikTok needs its own path: its login nag has a single "Skip" control that advances to a
  // birthday gate, so the generic dialog handling below would click straight into a wall.
  if (isTikTok) {
    const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

    const press = (element: Element) => {
      const init: MouseEventInit = { bubbles: true, cancelable: true, view: window };
      for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
        element.dispatchEvent(new MouseEvent(type, init));
      }
    };

    const loginNodes = Array.from(document.querySelectorAll(
      '#loginModalContentContainer, [data-e2e="login-modal"]',
    )).filter((node) => visible(node, node.getBoundingClientRect(), true));
    const ageGate = loginNodes.some((node) => /birthday|birthdate/i.test(node.textContent ?? ""));

    async function passAgeGate(date: Birthdate): Promise<boolean> {
      const root = loginNodes.find((node) => node.querySelector('[data-e2e="select-container"]')) ?? loginNodes[0];
      if (!root) return false;
      const combos = Array.from(root.querySelectorAll('[data-e2e="select-container"]'));
      const combo = (prefix: string) =>
        combos.find((node) => (node.getAttribute("aria-label") ?? "").toLowerCase().startsWith(prefix)) ?? null;
      const monthCombo = combo("month");
      const dayCombo = combo("day");
      const yearCombo = combo("year");
      if (!monthCombo || !dayCombo || !yearCombo) return false;

      const months = ["January", "February", "March", "April", "May", "June", "July",
        "August", "September", "October", "November", "December"];

      const choose = async (container: Element, match: (label: string) => boolean, fallback: number) => {
        press(container.firstElementChild ?? container);
        await sleep(120);
        const options = Array.from(container.querySelectorAll('[data-e2e="select-list"] [role="option"]'));
        const option = options.find((node) => match((node.textContent ?? "").trim())) ?? options[fallback];
        if (!option) return false;
        press(option);
        await sleep(90);
        return true;
      };

      if (!(await choose(monthCombo, (label) => label.toLowerCase() === months[date.month - 1].toLowerCase(), date.month - 1))) return false;
      if (!(await choose(dayCombo, (label) => label === String(date.day), date.day - 1))) return false;
      if (!(await choose(yearCombo, (label) => label === String(date.year), -1))) return false;

      const next = Array.from(root.querySelectorAll('[data-e2e="next-button"]'))
        .find((node) => visible(node, node.getBoundingClientRect(), true));
      if (!(next instanceof HTMLElement)) return false;
      press(next);
      for (let i = 0; i < 8; i++) {
        const stillGated = Array.from(document.querySelectorAll(
          '#loginModalContentContainer, [data-e2e="login-modal"]',
        )).some((node) => /birthday|birthdate/i.test(node.textContent ?? "")
          && visible(node, node.getBoundingClientRect(), true));
        if (!stillGated) return true;
        await sleep(150);
      }
      return false;
    }

    if (ageGate) {
      if (!allowAgeGate || !birth) {
        return signInRequired("tiktok.com is showing a birthday gate. Turn on “Pass TikTok age gates” in Paper Window settings, or complete the gate on the page and try again.");
      }
      if (!(await passAgeGate(birth))) {
        return signInRequired("Paper Window could not pass TikTok’s birthday gate. Complete it on the page and try again.");
      }
    }

    const videoMatch = /^\/(@[a-z0-9._-]+)\/video\/\d+\/?$/i.exec(location.pathname);
    if (videoMatch) {
      const handle = videoMatch[1];
      const captionNode = Array.from(document.querySelectorAll('[data-e2e="video-desc"], [data-e2e="browse-video-desc"]'))
        .find((node) => visible(node, node.getBoundingClientRect(), true)) ?? null;
      const caption = text(captionNode, true);
      const author = Array.from(document.querySelectorAll(`a[href="/${handle}"]`))
        .map((node) => text(node, true))
        .find(Boolean) ?? handle;

      const video = document.querySelector('[data-e2e="feed-video"] video, video');
      const videoRect = video?.getBoundingClientRect();
      const cover = (videoRect ? Array.from(document.querySelectorAll("img")).find((node) => {
        if (!(node instanceof HTMLImageElement) || node.naturalWidth < 120 || node.naturalHeight < 120) return false;
        const rect = node.getBoundingClientRect();
        return Math.abs(rect.left - videoRect.left) < 8 && Math.abs(rect.top - videoRect.top) < 8 &&
          Math.abs(rect.width - videoRect.width) < 8 && Math.abs(rect.height - videoRect.height) < 8;
      }) : undefined) ?? Array.from(document.querySelectorAll("img")).find((node) =>
        node instanceof HTMLImageElement && node.alt === caption && node.naturalWidth >= 120) ?? null;
      const image = cover instanceof HTMLImageElement ? await copyImage(cover, true, true) : undefined;

      const stats = [
        ["Likes", '[data-e2e="like-count"]'],
        ["Comments", '[data-e2e="comment-count"]'],
        ["Saves", '[data-e2e="favorite-count"]'],
        ["Shares", '[data-e2e="share-count"]'],
      ].map(([label, selector]) => {
        const value = text(document.querySelector(selector), true);
        return value ? `${label} ${value}` : "";
      }).filter(Boolean).join(" · ");

      if (!caption && !image) return unavailable("No readable public video details were found on this TikTok page.");
      return {
        kind: "pin",
        kindLabel: "Video",
        source: cleanSource,
        title: author,
        image,
        caption: [caption, stats].filter(Boolean).join("\n\n") || undefined,
      };
    }

    const profileMatch = /^\/@[a-z0-9._-]+\/?$/i.exec(location.pathname);
    if (profileMatch) {
      const handle = profileMatch[1];
      const title = text(document.querySelector('[data-e2e="user-title"]'), true);
      const sub = text(document.querySelector('[data-e2e="user-subtitle"]'), true);
      const bio = text(document.querySelector('[data-e2e="user-bio"]'), true);

      const cards: BoardCard[] = [];
      const seen = new Set<string>();
      for (const anchor of Array.from(document.querySelectorAll(`a[href^="/${handle}/video/"]`))) {
        const href = link(anchor, true);
        if (!href || !/(?:^|\.)tiktok\.com$/i.test(href.hostname)) continue;
        const img = anchor.querySelector("img");
        if (!(img instanceof HTMLImageElement) || img.naturalWidth < 120) continue;
        const key = href.origin + href.pathname;
        if (seen.has(key)) continue;
        const thumbnail = await copyImage(img, true, true);
        if (!thumbnail) continue;
        seen.add(key);
        cards.push({ image: thumbnail, pin: key, linkLabel: "Open video" });
        if (cards.length >= 18) break;
      }

      if (cards.length) {
        return {
          kind: "board",
          kindLabel: "Videos",
          layout: "uniform",
          source: cleanSource,
          title: title || handle,
          subtitle: [sub ? `@${sub.replace(/^@/, "")}` : "", bio].filter(Boolean).join(" · ") || undefined,
          cards,
        };
      }

      if (title) {
        return {
          kind: "article",
          kindLabel: "Profile",
          source: cleanSource,
          title,
          byline: sub ? `@${sub.replace(/^@/, "")}` : undefined,
          paragraphs: bio ? [bio] : [],
        };
      }
    }
  }

  // 1. Fixed non-dialog access gates (e.g. "Sign in to continue reading" / "Subscribe to continue reading").
  if (Array.from(document.querySelectorAll("body *")).some((node) => {
    if (getComputedStyle(node).position !== "fixed" || !visible(node, node.getBoundingClientRect(), true)) return false;
    if (node.matches(dialogSelector) || node.closest(dialogSelector)) return false;
    return hardRestriction.test(text(node, true)) ||
      Array.from(node.querySelectorAll("h2, h3, p, button")).some((child) => hardRestriction.test(text(child, true)));
  })) {
    return signInRequired();
  }

  // 2. Visible dialogs & modals: ignore tiny non-modal tooltips, prioritize clicking guest/dismiss controls.
  const prompts = Array.from(document.querySelectorAll(dialogSelector))
    .filter((node) => {
      if (!visible(node, node.getBoundingClientRect(), true)) return false;
      const rect = node.getBoundingClientRect();
      if (node.getAttribute("role") === "dialog" && node.getAttribute("aria-modal") !== "true" &&
          rect.width < 220 && rect.height < 100 && !hardRestriction.test(text(node, true))) {
        return false;
      }
      return true;
    });

  let pinterestModalActive = false;

  if (prompts.length) {
    if (!prompts.every(isPromotionalPrompt)) {
      return signInRequired();
    }

    const guestControl = prompts
      .flatMap((prompt) => [
        ...Array.from(prompt.querySelectorAll('button, [role="button"], [data-e2e="modal-close-inner-button"], [data-testid="app-bar-close"]')),
        ...Array.from(prompt.shadowRoot?.querySelectorAll('button, [role="button"], [data-e2e="modal-close-inner-button"], [data-testid="app-bar-close"]') ?? []),
      ])
      .find((button) => {
        if (!onScreen(button)) return false;
        if (button instanceof HTMLButtonElement && button.form && button.type === "submit" && button.form.method !== "dialog") {
          return false;
        }
        const label = controlLabel(button);
        return (guestControlPattern.test(label) && !/\b(?:sign in|log in|sign up)\b/i.test(label)) ||
          button.matches('[data-e2e="modal-close-inner-button"], [data-testid="app-bar-close"]');
      });

    if (guestControl instanceof HTMLElement) {
      // TikTok's "Skip" advances to its birthday gate instead of leaving the page, so never
      // click it. Handled TikTok pages return earlier; this guards any fallback path.
      if (!(isTikTok && /^skip$/i.test(controlLabel(guestControl)))) {
        guestControl.click();
        return { kind: "continued" };
      }
    }

    const hasModal = !!document.querySelector("dialog:modal") ||
      prompts.some((node) => node.getAttribute("aria-modal") === "true" ||
        (node.getBoundingClientRect().width >= innerWidth * 0.6 && node.getBoundingClientRect().height >= innerHeight * 0.5));

    if (hasModal) {
      if (isPinterest) {
        pinterestModalActive = true;
      } else {
        return signInRequired();
      }
    } else {
      previewOnly = true;
      promptRegions = prompts;
    }
  }

  // 3. Large fixed overlays not marked as dialogs.
  if (!pinterestModalActive) {
    for (const fraction of [0.25, 0.5, 0.75]) {
      for (let node = document.elementFromPoint(innerWidth * fraction, innerHeight * 0.5); node; node = node.parentElement) {
        const bounds = node.getBoundingClientRect();
        if (getComputedStyle(node).position === "fixed" &&
            bounds.width >= innerWidth * 0.5 && bounds.height >= innerHeight * 0.35) {
          if (isPinterest && isPromotionalPrompt(node)) {
            pinterestModalActive = true;
            break;
          }
          return signInRequired();
        }
      }
    }
  }

  // 4. Regression fixture adapter (tests/fixtures/board.html & pin).
  const fixture = document.querySelector("main[data-paper-window]");
  if (fixture) {
    const title = text(fixture.querySelector("h1"));
    if (fixture.getAttribute("data-paper-window") === "board") {
      const pinRoute = new URL("pin/", source).pathname;
      const cardEls = Array.from(fixture.querySelectorAll("article"));
      const cards: BoardCard[] = [];
      for (const card of cardEls) {
        const thumbnail = await copyImage(card.querySelector("img"));
        if (!thumbnail) continue;
        const href = link(card.querySelector("a[data-pin]"));
        const slug = href?.pathname.slice(pinRoute.length) ?? "";
        const pin = href?.origin === location.origin && href.pathname.startsWith(pinRoute) &&
          /^[a-z0-9-]+\/$/.test(slug) && !href.search && !href.hash ? href.href : undefined;
        cards.push({ image: thumbnail, pin });
      }
      if (!title || !cards.length) return unavailable();
      return { kind: "board", title, source, cards };
    }
    if (fixture.getAttribute("data-paper-window") === "pin") {
      if (!title) return unavailable();
      const publisherUrl = link(fixture.querySelector("a[data-publisher]"));
      return {
        kind: "pin",
        source,
        title,
        image: await copyImage(fixture.querySelector("img")),
        caption: multilineText(fixture.querySelector("[data-caption]")) || undefined,
        publisher: publisherUrl?.href,
        publisherLabel: text(fixture.querySelector("a[data-publisher]")) || undefined,
      };
    }
  }

  // 5. Public Pinterest pin & board extraction (strictly from already-rendered DOM).
  if (isPinterest) {
    const ignoreOverlay = pinterestModalActive;

    // 5a. Public Pinterest Pin (/pin/<id>/)
    if (/^\/pin\/\d+\/?$/i.test(location.pathname)) {
      const closeup = document.querySelector('[data-test-id="CloseupMainPin"]') ??
        document.querySelector('[data-test-id="closeup-body-landscape"]') ??
        document.querySelector('[data-test-id="pin-closeup"]') ??
        document.querySelector("main");

      const headingEl = closeup?.querySelector('[data-test-id="pinTitle"] h1, [data-test-id="pinTitle"], h1') ??
        Array.from(document.querySelectorAll("h1")).find(outsideDialog) ?? null;
      const title = headingEl && outsideDialog(headingEl) ? text(headingEl, ignoreOverlay) : "";

      const imgEl = closeup?.querySelector('[data-test-id="pin-closeup-image"] img') ??
        Array.from((closeup ?? document.body).querySelectorAll("img"))
          .find((img) => outsideDialog(img) && img.naturalWidth >= 180 &&
            !img.closest('[data-test-id="gated-pin-image"], [data-test-id="gestalt-avatar-svg"], [data-test-id="pin-metadata-drawer-original-board-section"]'));
      const availableImage = imgEl && outsideDialog(imgEl) ? await copyImage(imgEl, ignoreOverlay) : undefined;

      const descEl = closeup?.querySelector('[data-test-id="main-pin-description-text"]') ??
        closeup?.querySelector('[data-test-id="CloseupDescriptionContainer"]');
      let caption = descEl && outsideDialog(descEl) ? multilineText(descEl, ignoreOverlay) : "";
      if (!caption && closeup) {
        caption = paragraphs(closeup, null, ignoreOverlay).join("\n\n");
      }
      if (caption === title) caption = "";

      const linkCandidates = Array.from((closeup ?? document.body).querySelectorAll(
        '[data-test-id="pin-action-bar"] a[href], [data-test-id="closeup-action-items"] a[href], [data-test-id="media-attribution"] a[href], a[href]',
      )).filter((a) => outsideDialog(a) && !a.closest('[data-test-id="tos"], [data-test-id="privacy"], [data-test-id="noticeAtCollection"]'));

      let publisher: string | undefined;
      let publisherLabel: string | undefined;
      const externalLinks = linkCandidates
        .map((node) => ({ node, url: link(node, ignoreOverlay), label: text(node, ignoreOverlay) }))
        .filter((item): item is { node: Element; url: URL; label: string } =>
          !!item.url && !/(?:^|\.)pinterest\.com$/i.test(item.url.hostname));

      const preferred =
        externalLinks.find((item) => /\b(?:visit|recipe|view|read|source|original)\b/i.test(item.label)) ??
        externalLinks
          .filter((item) => item.node.closest('[data-test-id="media-attribution"]'))
          .sort((a, b) => b.url.pathname.split("/").filter(Boolean).length - a.url.pathname.split("/").filter(Boolean).length)[0] ??
        externalLinks[0];

      if (preferred) {
        publisher = cleanOutboundUrl(preferred.url);
        publisherLabel = preferred.label && preferred.label.length <= 40 ? preferred.label : preferred.url.hostname.replace(/^www\./, "");
      }

      if (!availableImage && !caption && !title) {
        return signInRequired("pinterest.com requires sign-in to show this pin. Paper Window doesn’t bypass sign-in.");
      }

      return {
        kind: "pin",
        source: cleanSource,
        title: title || "Pinterest Pin",
        image: availableImage,
        caption: caption || undefined,
        publisher,
        publisherLabel,
      };
    }

    // 5b. Public Pinterest Board (/<user>/<board>/)
    if (/^\/(?!pin\/|ideas\/|search\/|settings\/|login\/)[a-z0-9_.-]+\/[a-z0-9_.-]+\/?$/i.test(location.pathname)) {
      const root = document.querySelector('[data-layout-shift-boundary-id="BoardPageContainer"]') ??
        document.querySelector("main") ?? document.body;

      const headingEl = Array.from(root.querySelectorAll("h1")).find((h) => outsideDialog(h) && visible(h, h.getBoundingClientRect(), ignoreOverlay)) ?? null;
      const title = text(headingEl, ignoreOverlay);
      if (!title) {
        return signInRequired("pinterest.com requires sign-in to show this board. Paper Window doesn’t bypass sign-in.");
      }

      const subtitleEl = headingEl?.parentElement?.querySelector("p, div[data-test-id='board-description']") ??
        Array.from(root.querySelectorAll("p, span, div")).find((el) => {
          if (!outsideDialog(el) || el.contains(headingEl) || el.children.length > 0) return false;
          const r = el.getBoundingClientRect();
          const hr = headingEl!.getBoundingClientRect();
          const t = text(el, ignoreOverlay);
          return r.top >= hr.bottom - 4 && r.top <= hr.bottom + 140 && t.length >= 25 && t.length <= 240 && !/featured board|pins/i.test(t);
        }) ?? null;
      const subtitle = subtitleEl ? text(subtitleEl, ignoreOverlay) : undefined;

      const seenImages = new Set<string>();
      const cards: BoardCard[] = [];

      const pinAnchors = Array.from(root.querySelectorAll('a[href*="/pin/"]')).filter((a) => outsideDialog(a));
      for (const anchor of pinAnchors) {
        const pinUrl = link(anchor, ignoreOverlay);
        if (!pinUrl || !/(?:^|\.)pinterest\.com$/i.test(pinUrl.hostname) || !/^\/pin\/\d+\/?$/.test(pinUrl.pathname)) continue;
        const imgEl = anchor.querySelector("img");
        if (!imgEl || !outsideDialog(imgEl)) continue;
        const srcKey = imgEl.currentSrc || imgEl.src;
        if (!srcKey || seenImages.has(srcKey)) continue;
        const thumbnail = await copyImage(imgEl, ignoreOverlay);
        if (!thumbnail) continue;
        seenImages.add(srcKey);
        cards.push({ image: thumbnail, pin: pinUrl.origin + pinUrl.pathname.replace(/\/?$/, "/") });
        if (cards.length >= 24) break;
      }

      let linksWithheld = false;
      if (!cards.length) {
        const gatedImgs = Array.from(root.querySelectorAll('[data-test-id="gated-pin-image"] img, [data-test-id="pin"] img'))
          .filter((img): img is HTMLImageElement =>
            img instanceof HTMLImageElement && outsideDialog(img) && img.naturalWidth >= 120 && img.alt !== "Board Header Image");

        for (const imgEl of gatedImgs) {
          const srcKey = imgEl.currentSrc || imgEl.src;
          if (!srcKey || seenImages.has(srcKey)) continue;
          const thumbnail = await copyImage(imgEl, ignoreOverlay);
          if (!thumbnail) continue;
          seenImages.add(srcKey);
          cards.push({ image: thumbnail });
          if (cards.length >= 24) break;
        }
        if (cards.length) linksWithheld = true;
      }

      if (!cards.length) {
        return signInRequired("pinterest.com requires sign-in to show pins on this board. Paper Window doesn’t bypass sign-in.");
      }

      const notice = linksWithheld
        ? "Only preview images are available on this board. Open the original page and sign in to view individual pins."
        : undefined;

      return { kind: "board", layout: "masonry", source: cleanSource, title, subtitle, notice, cards };
    }
  }

  // 6. Public Instagram post & profile gallery extraction.
  if (isInstagram) {
    const igPostMatch = /^\/(?:([a-z0-9._]+)\/)?(?:p|reel)\/[a-z0-9_-]+\/?$/i.exec(location.pathname);
    if (igPostMatch) {
      const root = document.querySelector("main") ?? document.querySelector("article") ?? document.body;
      const imgEl = Array.from(root.querySelectorAll("img"))
        .filter((img) => outsideDialog(img) && img.naturalWidth >= 300 && !/profile picture/i.test(img.alt))
        .sort((a, b) => b.naturalWidth * b.naturalHeight - a.naturalWidth * a.naturalHeight)[0] ?? null;
      const availableImage = await copyImage(imgEl, false, true);

      const handle = igPostMatch[1] ||
        text(root.querySelector('header a[href^="/"]')) ||
        "Instagram post";
      const title = handle === "Instagram post"
        ? handle
        : `Post by @${handle.replace(/^@/, "")}`;

      // Instagram renders the post caption in an <h1> or the longest span inside the post column.
      const captionEl = root.querySelector("h1") ??
        Array.from(root.querySelectorAll("span"))
          .filter((el) => outsideDialog(el) && !el.querySelector("button, time, a[href*='/accounts/']") && !el.closest("header, nav, footer"))
          .map((el) => ({ el, txt: multilineText(el) }))
          .filter((item) => item.txt.length >= 20 && !/^(?:Log In|Sign Up|Follow|See more|Like|Comment|Share)/i.test(item.txt) && !/\bFollow\b/.test(item.txt))
          .sort((a, b) => b.txt.length - a.txt.length)[0]?.el ?? null;
      const rawCaption = multilineText(captionEl);
      const caption = rawCaption
        ? rawCaption
          .replace(new RegExp(`^${handle.replace(/^@/, "")}\\s+\\d+[smhdw]\\s*`, "i"), "")
          .replace(/([.!?…)])(#\w+)/g, "$1\n\n$2")
          .trim()
        : undefined;

      if (!availableImage && !caption) {
        return signInRequired("instagram.com requires sign-in to show this post. Paper Window doesn’t bypass sign-in.");
      }

      return {
        kind: "pin",
        kindLabel: "Post",
        source: cleanSource,
        title,
        image: availableImage,
        caption,
      };
    }

    const igProfileMatch = /^\/([a-z0-9._]+)\/?$/i.exec(location.pathname);
    if (igProfileMatch && !/^(?:accounts|explore|reels|direct|stories|p|reel|legal)$/i.test(igProfileMatch[1])) {
      const root = document.querySelector("main") ?? document.body;
      const handle = igProfileMatch[1];
      const heading = text(root.querySelector("header h2, header h1")) || `@${handle}`;
      const title = heading === handle ? `@${handle}` : heading;
      const subtitle = Array.from(root.querySelectorAll("header span, header div"))
        .filter((el) => outsideDialog(el) && el.children.length === 0)
        .map((el) => text(el))
        .find((t) => t.length >= 16 && t.length <= 200 && !/followers|following|posts|follow|message/i.test(t));

      const seen = new Set<string>();
      const cards: BoardCard[] = [];
      const postAnchors = Array.from(root.querySelectorAll('a[href*="/p/"], a[href*="/reel/"]')).filter(outsideDialog);
      for (const anchor of postAnchors) {
        const postUrl = link(anchor);
        if (!postUrl || !/(?:^|\.)instagram\.com$/i.test(postUrl.hostname)) continue;
        const imgEl = anchor.querySelector("img");
        if (!imgEl || !outsideDialog(imgEl) || imgEl.naturalWidth < 150) continue;
        const key = postUrl.origin + postUrl.pathname;
        if (seen.has(key)) continue;
        const thumbnail = await copyImage(imgEl, false, true);
        if (!thumbnail) continue;
        thumbnail.alt = cleanInstagramAlt(thumbnail.alt);
        seen.add(key);
        cards.push({ image: thumbnail, pin: key, linkLabel: "Open post" });
        if (cards.length >= 18) break;
      }

      if (!cards.length) {
        return signInRequired("instagram.com requires sign-in to show posts on this profile. Paper Window doesn’t bypass sign-in.");
      }

      return {
        kind: "board",
        kindLabel: "Profile",
        layout: "uniform",
        source: cleanSource,
        title,
        subtitle,
        cards,
      };
    }
  }

  // 7. Public Reddit post extraction (<shreddit-post>).
  const redditPost = document.querySelector("shreddit-post");
  if ((isReddit || redditPost) && redditPost && /\/comments\/[a-z0-9]+(?:\/|$)/i.test(location.pathname)) {
    if (scrollLocked) return signInRequired();
    const title = text(redditPost.querySelector("h1"));
    if (!title) return unavailable();
    const body = redditPost.querySelector('[id$="-post-rtjson-content"]') ?? redditPost.querySelector('div[slot="text-body"]');
    const clipped = body && body.scrollHeight > body.clientHeight + 1 && /hidden|clip/.test(getComputedStyle(body).overflowY);
    const kind = clipped || hasReadMore(redditPost) ? "preview" : "article";
    const sub = redditPost.getAttribute("subreddit-prefixed-name");
    const author = text(redditPost.querySelector('[slot="authorName"]')) || redditPost.getAttribute("author") || "";
    const byline = [sub, author].filter(Boolean).join(" · ") || undefined;
    const paras = paragraphs(body);
    const postImg = redditPost.querySelector('[slot="post-media-container"] img, img#post-image');
    const copiedImg = !paras.length && postImg ? await copyImage(postImg, false, true) : undefined;
    if (copiedImg) {
      return {
        kind: "pin",
        kindLabel: sub || "Reddit post",
        source: cleanSource,
        title,
        image: copiedImg,
        caption: byline,
      };
    }
    if (!paras.length) return unavailable();
    return {
      kind,
      kindLabel: kind === "preview" ? "Preview" : "Post",
      source: cleanSource,
      title,
      byline,
      paragraphs: paras,
    };
  }

  // 8. Public TikTok profile & video caption extraction.
  const ttVideo = /^\/(@[a-z0-9._-]+)\/video\/\d+\/?$/i.exec(location.pathname);
  if (ttVideo) {
    const captionNode = Array.from(document.querySelectorAll('[data-e2e="video-desc"], [data-e2e="browse-video-desc"]'))
      .find((node) => visible(node));
    const captionText = text(captionNode ?? null);
    if (!captionText) return unavailable();
    const creator = Array.from(document.querySelectorAll(`a[href="/${ttVideo[1]}"]`)).map((node) => text(node)).find(Boolean);
    return { kind: "article", kindLabel: "Video", source: cleanSource, title: creator || ttVideo[1], paragraphs: [captionText] };
  }
  if ((isTikTok || document.querySelector('[data-e2e="user-title"]')) && /^\/@[a-z0-9._-]+\/?$/i.test(location.pathname)) {
    const title = text(document.querySelector('[data-e2e="user-title"]'));
    if (title) {
      const sub = text(document.querySelector('[data-e2e="user-subtitle"]'));
      const bio = text(document.querySelector('[data-e2e="user-bio"]'));
      return {
        kind: "article",
        source: cleanSource,
        title,
        byline: sub ? `@${sub.replace(/^@/, "")}` : undefined,
        paragraphs: bio ? [bio] : [],
      };
    }
  }

  // 8b. Public X / Twitter post & profile extraction.
  const extractXTweetText = (tweet: Element): string => {
    const legacy = multilineText(tweet.querySelector('[data-testid="tweetText"]'));
    if (legacy) return legacy;
    return multilineText(tweet)
      .replace(/^.+\n@[a-z0-9_]+(?:\n+(?:·\s*)?(?:[A-Za-z]{3}\s+\d{1,2}(?:,\s*\d{4})?|\d+[smhdw]))?\n+/i, "")
      .replace(/(?:\s+|\n+)(?:View media|ALT\b[\s\S]*|\d{1,2}:\d{2}\s*[AP]M\s*·[\s\S]*)$/i, "")
      .trim();
  };

  if (isX || document.querySelector('article[data-testid="tweet"]')) {
    const tweets = Array.from(document.querySelectorAll('article[data-testid="tweet"], main article'))
      .filter((node) => outsideDialog(node) && visible(node));
    const statusMatch = /^\/([a-z0-9_]{1,20})\/status\/\d+/i.exec(location.pathname);
    if (statusMatch && tweets.length) {
      const tweet = tweets[0];
      const handle = statusMatch[1];
      const title = `Post by @${handle}`;
      const caption = extractXTweetText(tweet) || undefined;
      const imgEl = tweet.querySelector('[data-testid="tweetPhoto"] img') ??
        Array.from(tweet.querySelectorAll("img"))
          .find((img) => outsideDialog(img) && img.naturalWidth >= 180 && !/profile_images/i.test(img.currentSrc || img.src)) ?? null;
      const copiedImg = imgEl instanceof HTMLImageElement ? await copyImage(imgEl, false, true) : undefined;
      if (copiedImg) {
        return { kind: "pin", kindLabel: "Post", source: cleanSource, title, image: copiedImg, caption };
      }
      if (caption) {
        return { kind: "article", kindLabel: "Post", source: cleanSource, title, paragraphs: caption.split("\n\n").filter(Boolean) };
      }
    }
    const profileMatch = /^\/([a-z0-9_]{1,20})\/?$/i.exec(location.pathname);
    if (profileMatch && !/^(?:home|explore|notifications|messages|search|settings|i)$/i.test(profileMatch[1])) {
      const handle = profileMatch[1];
      const displayName = text(document.querySelector('[data-testid="UserName"] h1, [data-testid="UserName"] span, main h1'));
      const bio = text(document.querySelector('[data-testid="UserDescription"]'));
      const tweetTexts = tweets
        .slice(0, 12)
        .map((tweet) => extractXTweetText(tweet))
        .filter(Boolean);
      const paras = [bio, ...tweetTexts].filter(Boolean);
      if (paras.length) {
        return {
          kind: "article",
          kindLabel: "Profile",
          source: cleanSource,
          title: displayName && displayName !== `@${handle}` ? `${displayName} (@${handle})` : `@${handle}`,
          paragraphs: paras,
        };
      }
    }
  }

  // 9. Preview-only fallback when a non-modal promotional prompt coexists with public content.
  if (previewOnly) {
    const article = document.querySelector("main article") ?? document.querySelector("article") ?? document.querySelector("main");
    const title = text(article?.querySelector("h1") ?? null);
    const body = paragraphs(article);
    if (!title || !body.length) {
      return unavailable("No readable public content was found outside the signup prompt.");
    }
    return {
      kind: "preview",
      source,
      title,
      summary: "Showing the public content visible outside the signup prompt. The original page was left unchanged.",
      paragraphs: body,
    };
  }

  // 10. Simple fallback for ordinary public articles (including free NYT & standard news articles) and labeled excerpts.
  const mains = Array.from(document.querySelectorAll('main, [role="main"]'));
  const main = mains.find((node) => node.querySelector("h1") && node.querySelector("p")) ??
    mains.find((node) => node.querySelector("p")) ?? mains[0] ?? null;
  const article = Array.from((main ?? document).querySelectorAll("article"))
    .find((node) => node.querySelector("h1") && node.querySelector("p")) ?? main;
  const preview = article?.querySelector('[aria-label="Article preview" i]');

  if (!preview && (Array.from(document.querySelectorAll(paywallSelector)).some((node) => visible(node)) ||
      Array.from((article ?? main ?? document).querySelectorAll('aside, [role="alert"], h2, h3, button'))
        .some((node) => hardRestriction.test(text(node))))) {
    return signInRequired();
  }

  if (!preview && scrollLocked) return signInRequired();

  const ownTitle = text(article?.querySelector("h1") ?? null);
  const headings = ownTitle ? [ownTitle] : Array.from(document.querySelectorAll("h1")).map((node) => text(node)).filter(Boolean);
  const title = headings.length === 1 ? headings[0] : "";
  const root = preview ??
    article?.querySelector('section[name="articleBody"]') ??
    article?.querySelector('[itemprop="articleBody"]') ??
    article;
  const byline = article?.querySelector('[rel~="author"], .byline, [itemprop="author"], [data-testid="byline"]') ?? null;
  const body = paragraphs(root, byline);

  if (!title || !body.length) return unavailable();
  return {
    kind: preview ? "preview" : "article",
    source,
    title,
    byline: text(byline) || undefined,
    paragraphs: body,
  };
}
