# Paper Window

<p>
  <img src="media/logo-dark.svg#gh-dark-mode-only" width="420" alt="Paper Window" />
  <img src="media/logo-light.svg#gh-light-mode-only" width="420" alt="Paper Window" />
  <br>
  <a href="https://github.com/SloppyBobbert/Paper-Window/releases/latest"><img src="https://img.shields.io/github/v/release/SloppyBobbert/Paper-Window" alt="Latest Release"></a>
  <a href="https://github.com/SloppyBobbert/Paper-Window/actions/workflows/ci.yml"><img src="https://github.com/SloppyBobbert/Paper-Window/actions/workflows/ci.yml/badge.svg" alt="CI Status"></a>
  <a href="#running-locally"><img src="https://img.shields.io/badge/firefox-142%2B-FF7139?logo=firefox&logoColor=white" alt="Firefox 142+"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/SloppyBobbert/Paper-Window" alt="MIT License"></a>
</p>

Use Firefox to browse public pages without an account. Click Paper Window to use the site’s optional guest button or open a temporary copy.

**Website View** opens by default when Paper Window can copy the visible area. It uses the positions, sizes, colors, and available fonts that Firefox reports. Follow public links or point to an image to show its zoom button. You can also use Tab to reach the button.

The copy keeps the original window size. To see a different area or layout, scroll or resize the original page and click Paper Window again. Select **Reader View** for text that adapts to the window. If the layout cannot be copied, Reader View opens instead.

The copy is static. It omits scripts, forms, video players, and remote fonts. These limits can change the appearance. Required sign-in and age checks stay in place.

https://github.com/user-attachments/assets/4144ad89-050f-46cc-9904-145c704e012c

## How It Works

Paper Window is a Manifest V3 Firefox extension. It runs on the active tab only when you click the toolbar button (`src/background.ts`):

```mermaid
flowchart TD
    A["Click Paper Window icon"] --> B["browser.scripting.executeScript(extract)"]
    B --> C{"Fixed wall or non-promo gate?"}
    C -- Yes --> D["Return Sign-in required"]
    C -- No --> E{"Promotional dialog with Close / Skip / Guest?"}
    E -- Yes --> F["Click button in place -> return continued"]
    E -- No --> G["Extract visible DOM & copy readable images"]
    G --> H["Sanitize URL & store under random UUID in session"]
    D --> H
    H --> I["Open one-use viewer.html#uuid -> delete key on read"]
    I --> J["Show Website View, Reader View, or the access notice"]
```

1. **On-demand injection (`src/background.ts`)**: Clicking `browser.action` executes `extract()` into the active tab via `browser.scripting.executeScript`. Because Firefox serializes `extract()` standalone into the page context, all helper functions reside inside `extract()` and `vite.config.ts` disables minification (`minify: false`) to preserve scope safely.
2. **Gate classification & in-place dismissal (`src/extract.ts`)**: `dialogSelector` scans open `<dialog>`, `[role="dialog"]`, `[aria-modal="true"]`, `#gateway-content`, Reddit `<auth-flow-modal>` (including open shadow roots), and TikTok `#login-modal`, while ignoring tiny non-modal tooltips such as TikTok's mute/unmute badge.
   - If every active dialog matches a promotional prompt and exposes an on-screen `Close`, `Skip`, `Not now`, or guest button (`[data-e2e="modal-close-inner-button"]`, `[data-testid="app-bar-close"]`, `svg[aria-label="Close"]`), Paper Window clicks it and returns `{ kind: "continued" }` without opening a new tab.
   - If any overlay matches a paywall (`#gateway-content`, `[data-paywall]`, *"Subscribe to continue reading"*, *"Sign in to continue reading"*), age verification (such as TikTok's secondary birthday prompt), or login wall with no dismiss control, it refuses cleanly and renders **Sign-in required**.
3. **Visible-DOM extraction & image copying (`src/extract.ts`)**: `visible()`, `exposed()`, `collectText()`, and `renderedBlock()` filter out `[hidden]`, `[aria-hidden="true"]`, `[inert]`, `clip` / `clip-path`, `mask-image`, blurred nodes, off-viewport boxes, overflow-clipped text ranges, and text occluded by active prompts, while keeping `<br>`, block breaks, and `<pre>` formatting. The extension stores small graphics as PNG when possible. It uses WebP for larger images and limits the longest side to 1,200 pixels. Reader View can retry a blocked image once with a CORS request that omits credentials. For `object-fit: cover`, Website View copies only the displayed crop when it can determine the bounds.
4. **Isolated one-use Guest View (`viewer.html`, `src/viewer.ts`, `src/viewer.css`)**: `background.ts` stores the `GuestView` payload under `crypto.randomUUID()` in `browser.storage.session` and opens `viewer.html#<uuid>`. On load, `viewer.ts` reads the key, **immediately deletes it from `browser.storage.session`**, strips the URL hash, validates `http:` / `https:` links and `data:image/(webp|png);base64,` payloads, and creates text nodes instead of parsing site HTML. Website View rebuilds permitted elements in a shadow root with selected computed styles. It reuses copied images and does not request additional resources. Both views support keyboard image enlargement.

## Running Locally

> [!NOTE]
> Requires desktop Firefox 142 or newer. For Website View, build the `guest-view` branch using Option 3. The published 0.1.2 archives do not include it.

https://github.com/user-attachments/assets/acbecf51-c551-4045-9d65-6e55223f0543

### Option 1: Load a prebuilt release in Standard Firefox

Download `paper-window-0.1.2.xpi` or `paper-window-0.1.2.zip` from [Releases](https://github.com/SloppyBobbert/Paper-Window/releases/latest) (also mirrored in [`release/`](release/) alongside `SHA256SUMS`):

1. Open `about:debugging#/runtime/this-firefox` in Firefox.
2. Click **Load Temporary Add-on…** and select the downloaded archive.
3. Click Firefox's Extensions puzzle button in the toolbar and pin **Paper Window** so it stays one click away.

Verify the `0.1.2` download checksum (optional):

```sh
shasum -a 256 -c release/SHA256SUMS
# Expected: b72bf4fb2cb22733d1e60b45039a06a61eaf9b37d0202d7d98ec878c76a3fd27
```

> Temporary add-ons remain active until Firefox closes. Restarting standard Firefox clears them cleanly.

### Option 2: Persistent install in Firefox Developer Edition or Nightly

1. Open `about:config` and set `xpinstall.signatures.required` to `false`.
2. Open `about:addons`, click the gear icon, and choose **Install Add-on From File…**.
3. Select `paper-window-0.1.2.xpi` (or `release/paper-window.xpi`).

### Option 3: Build, run, and test from source

**Prerequisites:** Node.js `^20.19.0 || >=22.12.0`, desktop Firefox 142+, plus Python 3 and `geckodriver` (`brew install geckodriver` on macOS) if running the automated browser test suite.

```sh
git clone --branch guest-view https://github.com/SloppyBobbert/Paper-Window.git
cd Paper-Window
npm ci
npm run build       # builds dist/
```

Launch a temporary Firefox profile with auto-reload while developing:

```sh
# macOS default Firefox binary path (omit --firefox on Linux if firefox is on PATH)
npx web-ext run --source-dir dist --firefox /Applications/Firefox.app/Contents/MacOS/firefox
```

Or run validation and package a signed-free archive into `web-ext-artifacts/paper-window.zip`:

```sh
npm run typecheck   # tsc --noEmit
npm run lint        # web-ext lint --source-dir dist
npm run release     # typecheck + build + lint + package archive
```

Run the automated Firefox test suite (`tests/firefox_test.py`) against `dist/` or the packaged zip:

```sh
npm test                                                                          # headless Firefox
PAPER_WINDOW_HEADED=1 PAPER_WINDOW_ADDON=web-ext-artifacts/paper-window.zip npm test  # visible Firefox window
```

You can also override paths with `FIREFOX_BINARY=/path/to/firefox` and `GECKODRIVER=/path/to/geckodriver`.

## Project Layout

| Path | Purpose |
| :--- | :--- |
| `src/background.ts` | Click handler, `executeScript` injection, one-use session handoff |
| `src/extract.ts` | Gate detection, modal dismissal, DOM visibility filtering, site adapters |
| `src/view.ts` | Shared `GuestView`, `BoardCard`, and `ViewImage` TypeScript types |
| `src/viewer.ts` | Session cleanup, DOM validation, card/reading layout, `<dialog>` lightbox |
| `src/viewer.css` | Editorial light (`#f6f4ef`) / dark (`#141311`) stylesheet and layout grid |
| `viewer.html` | Isolated extension viewer page shell |
| `public/manifest.json` | MV3 manifest, minimal permissions, CSP policy |
| `vite.config.ts` | Non-minified `firefox142` production build config |
| `tests/firefox_test.py` | Firefox toolbar tests for both views, guest controls, and access limits |
| `tests/fixtures/` | Offline HTML & SVG fixtures for pins, boards, Reddit, TikTok, NYT, and gates |
| `release/` | Mirrored prebuilt `.xpi`, `.zip`, and `SHA256SUMS` |
| `.github/workflows/ci.yml` | CI workflow running `npm ci && npm run release && npm test` |

## Supported Sites

| Site | Behavior |
| :--- | :--- |
| Pinterest pins | Shows the public photo, caption, and publisher link when available. Stops at a full-page sign-in prompt with no guest control. |
| Pinterest boards | Shows up to 24 public items. Open an exposed pin link even if Paper Window cannot copy the thumbnail. Enlarge images when available. |
| Instagram | First click activates the Close button (`svg[aria-label="Close"]`); second click opens the post photo and caption or a uniform 4:5 profile grid. |
| Reddit | Dismisses `<auth-flow-modal>` shadow-DOM prompts or extracts `<shreddit-post>` title, byline, and body text (or photo on image-only posts). |
| TikTok | Uses an optional guest control when available. Shows public profile text or a visible video caption. Stops at required sign-in or an age check. |
| X | Dismisses promotional reply/signup modals (`[data-testid="app-bar-close"]` / `[aria-label="Close"]`) and extracts visible `Post by @handle` text (plus CORS-readable images). |
| News articles | Opens visible `<article>` / `<main>` paragraphs in a reading view (verified on NPR and NYT previews); `#gateway-content` and paywalls stop at Sign-in required. |

Board-to-pin navigation passed with a local test page. In a separate signed-out Firefox 161 test, the [live Pinterest board](https://www.pinterest.com/food/easy-appetizers-and-snacks-for-holiday-hosting/) showed a full-page sign-in prompt with no exposed pin links or guest control. Paper Window showed **Sign-in required**. No live pin opened.

The [NASA TikTok profile](https://www.tiktok.com/@nasa) showed its bio in Guest View in a signed-out Firefox 161 test. Caption extraction is covered by a local test page. The live profile did not show a video link during the check, so no live video caption was verified.

## Privacy & Security

- **Minimal permissions:** Requests only `activeTab`, `scripting`, and `storage`, and declares `data_collection_permissions.required: ["none"]` — no host permissions, no background web requests, no telemetry.
- **Strict Extension CSP:** `default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; object-src 'none'`.
- **URL & tracking hygiene:** Strips query strings down to allowlisted pagination/locale keys (`id`, `page`, `p`, `lang`, `locale`), removes outbound trackers (`utm_*`, `fbclid`, `gclid`, `epik`, `mc_*`, `ref_src`, `source`, `igshid`), and omits site cookies (`credentials: "omit"`) on CORS image fetches.

## Documentation

Full guides live in the [Paper Window Wiki](https://github.com/SloppyBobbert/Paper-Window/wiki):

- [Installation](https://github.com/SloppyBobbert/Paper-Window/wiki/Installation)
- [How It Works](https://github.com/SloppyBobbert/Paper-Window/wiki/How-It-Works)
- [Supported Sites](https://github.com/SloppyBobbert/Paper-Window/wiki/Supported-Sites)
- [Privacy and Security](https://github.com/SloppyBobbert/Paper-Window/wiki/Privacy-and-Security)
- [Development and Testing](https://github.com/SloppyBobbert/Paper-Window/wiki/Development-and-Testing)
- [Troubleshooting and FAQ](https://github.com/SloppyBobbert/Paper-Window/wiki/Troubleshooting-and-FAQ)

## License

[MIT](LICENSE)
