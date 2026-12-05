import { extract } from "./extract";
import type { GuestView } from "./view";

browser.action.onClicked.addListener(async (tab) => {
  let view: GuestView;
  try {
    if (tab.id === undefined) throw new Error("No active tab");
    const [injection] = await browser.scripting.executeScript({
      target: { tabId: tab.id },
      func: extract,
    });
    if (!injection?.result) throw new Error("No extraction result");
    if (injection.result.kind === "continued") return;
    view = injection.result as GuestView;
  } catch {
    view = {
      kind: "unavailable",
      // Extraction did not produce a sanitized source URL; never fall back to tab.url.
      message: "Guest View could not read this tab. Open a web page and try again.",
    };
  }

  const key = crypto.randomUUID();
  const viewer = new URL(browser.runtime.getURL("viewer.html"));
  try {
    await browser.storage.session.set({ [key]: view });
    viewer.hash = key;
    await browser.tabs.create({ url: viewer.href });
  } catch {
    await browser.storage.session.remove(key);
    await browser.tabs.create({ url: browser.runtime.getURL("viewer.html") });
  }
});
