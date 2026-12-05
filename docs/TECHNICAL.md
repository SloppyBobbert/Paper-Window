# Technical guide

## Architecture

Paper Window is a Firefox Manifest V3 extension written in TypeScript. Vite builds the background script and the viewer. The runtime has no third-party libraries or remote service.

![Architecture diagram: a toolbar click runs extraction in the active tab, stores a typed temporary Guest View in session storage, and opens the isolated extension viewer.](media/architecture.png)

1. Firefox gives the extension access to the active tab when the user selects the toolbar button.
2. [`src/background.ts`](../src/background.ts) uses `browser.scripting.executeScript` to run the self-contained [`extract()`](../src/extract.ts) function in the tab.
3. The extractor checks for visible access prompts and page layout signatures. It uses rendered DOM geometry, visibility and text ranges to select readable content. It returns a typed [`GuestView`](../src/view.ts), an unavailable result, or a continuation result after using an explicit optional guest control.
4. For a Guest View result, the background script makes a random key and writes the result to `browser.storage.session`. It opens `viewer.html` with that key in its fragment. A continuation result keeps the original tab active.
5. [`src/viewer.ts`](../src/viewer.ts) reads and removes the temporary record, removes the fragment, and renders the typed result with text nodes. The viewer has no connection to the original page DOM.

The design separates public reading from account and site interaction. A separate Guest View leaves the source unchanged. An explicit optional guest control can continue on the original page. Guest View has its own navigation, focus handling and local display state.

## Security and privacy boundaries

The [manifest](../public/manifest.json) requests only `activeTab`, `scripting`, and `storage`. It does not request host permissions or background access to every website. Its extension-page content security policy prohibits remote scripts, forms, objects, and non-local image URLs. The manifest declares no required data collection.

- The extension does not sign in, fetch another representation of a page, or open hidden account data.
- A required-access or unknown blocking prompt stops extraction. A recognized optional promotional prompt can use its explicit site-supplied guest control. If a non-modal promotion leaves independently exposed public content, the preview checks viewport geometry and hit-testing before copying. Visibility checks exclude hidden, clipped, masked or blurred nodes. This is not a universal detector for every paywall or overlay.
- Site adapters use route and DOM signatures to limit the reading region. They do not read internal feed objects or hidden application state.
- Text becomes DOM text content, never source HTML. Image copies become local data URLs through canvas when Firefox permits this.
- Source links omit fragments and unrecognized query keys. The extractor retains only narrowly validated routing values for supported layouts. Search source links use the site origin. This reduces exposure of URL data; it does not guarantee that every sensitive path or parameter is recognized.
- The session record is removed when the viewer opens. A viewer reload cannot recover the copy. Paper Window does not persist a history or transmit telemetry.

Firefox can prohibit extension scripts on restricted domains. Paper Window reports unavailable without a source link when it cannot extract the tab. See [Mozilla's restricted-domain documentation](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/Content_scripts#restricted_domains).

## Source map

- [`public/manifest.json`](../public/manifest.json) — browser permissions, extension action and CSP.
- [`src/background.ts`](../src/background.ts) — toolbar event, active-tab execution, temporary session record.
- [`src/extract.ts`](../src/extract.ts) — visible content checks, typed layout adapters, safe URL handling and image copies.
- [`src/view.ts`](../src/view.ts) — the shared discriminated union of view types.
- [`src/viewer.ts`](../src/viewer.ts) and [`src/viewer.css`](../src/viewer.css) — accessible viewer and responsive light/dark design.
- [`tests/firefox_test.py`](../tests/firefox_test.py) — real Firefox WebDriver acceptance checks.
- [`tests/live_samples.py`](../tests/live_samples.py) — repeatable public site audit.
- [`demo/`](../demo/) — owned synthetic pages for the judging demonstration.

## Build the add-on

Requirements: Node.js 22.12 or later, desktop Firefox 142 or later, and npm. For tests, use Python 3 and [geckodriver](https://github.com/mozilla/geckodriver/releases) 0.36 or later.

```sh
npm ci
npm run release
```

The release command runs TypeScript checking, Vite, `web-ext lint`, and `web-ext build`. It creates `web-ext-artifacts/paper-window.zip`. The checked [submission ZIP](../release/paper-window.zip) is a copy of the validated artifact, not a signed or published extension. The archive checksum is in [`release/SHA256SUMS`](../release/SHA256SUMS).

For iterative development, `npm run build` creates `dist/`; select `dist/manifest.json` in Firefox's temporary add-on loader.

## Verify the extension

```sh
npm test
PAPER_WINDOW_HEADED=1 PAPER_WINDOW_ADDON=release/paper-window.zip npm test
```

The first command loads `dist/` in real Firefox in headless mode. The second loads the packaged ZIP in a visible Firefox window. Both use a new profile and the real toolbar button, with synthetic fixtures on a loopback server. Put geckodriver on `PATH` or set `GECKODRIVER`. Set `FIREFOX_BINARY` if needed.

Checks include ordered text/code blocks, prompts, clipping, safe links, source-page preservation, temporary viewer expiration, image dialogs and keyboard focus, and narrow-screen/light/dark rendering.

### Live public audit

```sh
PAPER_WINDOW_HEADED=1 PAPER_WINDOW_LIVE=1 PAPER_WINDOW_ADDON=release/paper-window.zip npm test
```

The optional live audit visits the 89 classified public sample pages in the top-100 inventory. `PAPER_WINDOW_SAMPLES` accepts a comma-separated list of public sample names from `tests/live_samples.py`, including supplementary samples. The audit reports `MATCH`, `UNAVAILABLE`, `OBSERVED`, `RESTRICTED`, or `ERROR` with view counts. A `MATCH` requires the expected readable view type and correct source origin/path. An unavailable result is not a compatibility match. Results can change with gate state, network conditions, and page updates.

The [coverage record](../SITE-COVERAGE.md) preserves the exact samples, dates, verified and unavailable outcomes, including the final ranked and supplementary sweeps in Firefox 161.0. It separates live site results from fixture tests.

### Add a layout

1. Visit an ordinary signed-out public page. Do not pass a site challenge or access gate.
2. Identify the rendered heading and reading region, and record which content must be excluded.
3. Add a narrow route/DOM signature and a synthetic fixture. Do not save real source pages or account data.
4. Add real-toolbar assertions for the new layout, hidden content, and link boundaries.
5. Run both fixture suites and check a live sample before marking that sample verified.

Keep public demo screenshots and videos based on the owned `demo/` pages. Do not include live website screenshots or account data in the repository.
