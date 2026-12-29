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
    const result = injection?.result as Awaited<ReturnType<typeof extract>> | undefined;
    if (!result) throw new Error("No extraction result");
    if (result.kind === "continued") return;
    view = result;
  } catch {
    view = {
      kind: "unavailable",
      reason: "unavailable",
      // Extraction did not produce a sanitized source URL; never fall back to tab.url.
      message: "Paper Window cannot read this tab. Open a public web page and try again.",
    };
  }

  const key = crypto.randomUUID();
  const viewer = new URL(browser.runtime.getURL("viewer.html"));
  try {
    try {
      await browser.storage.session.set({ [key]: view });
    } catch (error) {
      if (!view.website) throw error;
      // A large snapshot must not prevent Reader View from opening.
      delete view.website;
      await browser.storage.session.set({ [key]: view });
    }
    viewer.hash = key;
    await browser.tabs.create({ url: viewer.href });
  } catch {
    await browser.storage.session.remove(key);
    await browser.tabs.create({ url: browser.runtime.getURL("viewer.html") });
  }
});
