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

Dismiss optional signup modals or open already-rendered public pages in a clean Firefox Guest View.

https://github.com/user-attachments/assets/4144ad89-050f-46cc-9904-145c704e012c

## How It Works

Paper Window is a Manifest V3 Firefox extension built with zero persistent content scripts and zero remote requests. Everything runs only when you click the toolbar button (`src/background.ts`):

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
```

1. **On-demand injection (`src/background.ts`)**: Clicking `browser.action` reads local settings, then executes `extract({ allowAgeGate, birth })` into the active tab via `browser.scripting.executeScript`. Because Firefox serializes `extract()` standalone into the page context, all helper functions reside inside `extract()` (it references no module scope) and `vite.config.ts` disables minification (`minify: false`) to preserve scope safely.
2. **Gate classification & in-place dismissal (`src/extract.ts`)**: `dialogSelector` scans open `<dialog>`, `[role="dialog"]`, `[aria-modal="true"]`, `#gateway-content`, Reddit `<auth-flow-modal>` (including open shadow roots), and TikTok `#login-modal`, while ignoring tiny non-modal tooltips such as TikTok's mute/unmute badge.
   - TikTok is handled before the generic gate logic. Its login nag has a single `Skip` control that advances to a birthday gate, so Paper Window never clicks it. A `/@user/video/<id>` page returns a pin built from the visible cover image, caption, author, and stats; a `/@user/` page returns the header/bio and, when TikTok renders it, a video grid.
   - If every active dialog matches a promotional prompt and exposes an on-screen `Close`, `Skip`, `Not now`, or guest button (`[data-e2e="modal-close-inner-button"]`, `[data-testid="app-bar-close"]`, `svg[aria-label="Close"]`), Paper Window clicks it and returns `{ kind: "continued" }` without opening a new tab.
   - If any overlay matches a paywall (`#gateway-content`, `[data-paywall]`, *"Subscribe to continue reading"*, *"Sign in to continue reading"*), age verification (such as TikTok's birthday prompt), or login wall with no dismiss control, it refuses cleanly and renders **Sign-in required**. The one exception is the opt-in TikTok age gate: when enabled and a local birthdate is present, Paper Window fills that exact date and clicks `Next`.
3. **Visible-DOM extraction & image copying (`src/extract.ts`)**: `visible()`, `exposed()`, `collectText()`, and `renderedBlock()` filter out `[hidden]`, `[aria-hidden="true"]`, `[inert]`, `clip` / `clip-path`, `mask-image`, blurred nodes, off-viewport boxes, overflow-clipped text ranges, and text occluded by active prompts, while keeping `<br>`, block breaks, and `<pre>` formatting. `copyImage()` converts rendered images to WebP (`0.9` quality, max `1200px`) on canvas and retries CORS-blocked elements once with `fetch(..., { mode: "cors", credentials: "omit", cache: "reload" })`.
4. **Isolated one-use Guest View (`viewer.html`, `src/viewer.ts`, `src/viewer.css`)**: `background.ts` stores the `GuestView` payload under `crypto.randomUUID()` in `browser.storage.session` and opens `viewer.html#<uuid>`. On load, `viewer.ts` reads the key, **immediately deletes it from `browser.storage.session`**, strips the URL hash, validates `http:` / `https:` links and `data:image/(webp|png);base64,` payloads, renders all text strictly through `.textContent`, provides an accessible keyboard `<dialog>` lightbox, and adapts automatically to `prefers-color-scheme`.

## Running Locally

> [!NOTE]
> Requires desktop Firefox 142 or newer (`strict_min_version: "142.0"` in `public/manifest.json`).

https://github.com/user-attachments/assets/733b473f-3fcb-4d2a-ac67-9cca8e915121

### Option 1: Load a prebuilt release in Standard Firefox

Download `paper-window-0.1.2.xpi` or `paper-window-0.1.2.zip` from [Releases](https://github.com/SloppyBobbert/Paper-Window/releases/latest) (also mirrored in [`release/`](release/) alongside `SHA256SUMS`):

1. Open `about:debugging#/runtime/this-firefox` in Firefox.
2. Click **Load Temporary Add-on…** and select the downloaded archive.
3. Click Firefox's Extensions puzzle button in the toolbar and pin **Paper Window** so it stays one click away.

Verify the `0.1.2` download checksum (optional):

```sh
shasum -a 256 -c release/SHA256SUMS
# Expected: 8587c032cb1de384048fc1d488b7ed2fcf2139f79cfc74b550d72a17590b1ccc
```

> Temporary add-ons remain active until Firefox closes. Restarting standard Firefox clears them cleanly.

### Option 2: Persistent install in Firefox Developer Edition or Nightly

1. Open `about:config` and set `xpinstall.signatures.required` to `false`.
2. Open `about:addons`, click the gear icon, and choose **Install Add-on From File…**.
3. Select `paper-window-0.1.2.xpi` (or `release/paper-window.xpi`).

### Option 3: Build, run, and test from source

**Prerequisites:** Node.js `^20.19.0 || >=22.12.0`, desktop Firefox 142+, plus Python 3 and `geckodriver` (`brew install geckodriver` on macOS) if running the automated browser test suite.

```sh
git clone https://github.com/SloppyBobbert/Paper-Window.git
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
| `src/background.ts` | Click handler, settings load, `executeScript` injection, one-use session handoff |
| `src/settings.ts` | Local settings shape, defaults, validation, and `browser.storage.local` read/write |
| `src/extract.ts` | Gate detection, modal dismissal, DOM visibility filtering, site adapters |
| `src/view.ts` | Shared `GuestView`, `BoardCard`, and `ViewImage` TypeScript types |
| `src/viewer.ts` | Session cleanup, DOM validation, card/reading layout, `<dialog>` lightbox |
| `src/viewer.css` | Editorial light (`#f6f4ef`) / dark (`#141311`) stylesheet and layout grid |
| `viewer.html` | Isolated extension viewer page shell |
| `options.html`, `src/options.ts`, `src/options.css` | Default-off settings page for the TikTok age-gate opt-in and local birthdate |
| `public/manifest.json` | MV3 manifest, module background, `options_ui`, minimal permissions, CSP policy |
| `vite.config.ts` | Non-minified `firefox142` production build config |
| `tests/firefox_test.py` | 7-suite Marionette/WebDriver regression runner inside real Firefox |
| `tests/fixtures/` | Offline HTML & SVG fixtures for pins, boards, Reddit, TikTok video/age gate, NYT, and gates |
| `release/` | Mirrored prebuilt `.xpi`, `.zip`, and `SHA256SUMS` |
| `.github/workflows/ci.yml` | CI workflow running `npm ci && npm run release && npm test` |

## Supported Sites

| Site | Behavior |
| :--- | :--- |
| Pinterest pins | Opens copied photo, caption, and outbound source link even under `fullPageSignupModal`. |
| Pinterest boards | Renders visible thumbnails (up to 24), keyboard lightbox, and exposed `/pin/` links (or preview thumbnails + notice if server-withheld). |
| Instagram | First click activates the Close button (`svg[aria-label="Close"]`); second click opens the post photo and caption or a uniform 4:5 profile grid. |
| Reddit | Dismisses `<auth-flow-modal>` shadow-DOM prompts or extracts `<shreddit-post>` title, byline, and body text (or photo on image-only posts). |
| TikTok | Extracts a visible video's cover, caption, author, and stats without clicking the login nag's `Skip` (which leads to a birthday gate); extracts profile header/bio and rendered video grids. If TikTok shows its birthday gate, it refuses by default; an opt-in setting enters a locally stored birthdate and clicks `Next`. |
| X | Dismisses promotional reply/signup modals (`[data-testid="app-bar-close"]` / `[aria-label="Close"]`) and extracts visible `Post by @handle` text (plus CORS-readable images). |
| News articles | Opens visible `<article>` / `<main>` paragraphs in a reading view (verified on NPR and NYT previews); `#gateway-content` and paywalls stop at Sign-in required. |

## Settings

The options page exposes one optional control (add-ons manager → Paper Window → Options):

- **Pass TikTok age gates** — off by default. When enabled with a saved birthdate, Paper Window fills that exact month/day/year on TikTok's birthday gate and clicks `Next`. With the setting off, birthday gates stop at Sign-in required. The date is stored only in `browser.storage.local`, used only on TikTok's own form, and never sent to the extension author or any third party.

## Privacy & Security

- **Minimal permissions:** Requests only `activeTab`, `scripting`, and `storage`, and declares `data_collection_permissions.required: ["none"]` — no host permissions, no background web requests, no telemetry.
- **Local-only birthdate:** The TikTok age-gate option is off by default. Any birthdate you save is kept in `browser.storage.local` on this device and is used only to fill TikTok's own birthday form when you turn the option on.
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
