# Paper Window

A minimal Firefox extension for logged-out visitors interrupted by promotional signup prompts on public pages like Pinterest, Instagram, Reddit, TikTok, and news articles.

**[Download latest release](https://github.com/SloppyBobbert/Paper-Window/releases/latest)** · **[Wiki](https://github.com/SloppyBobbert/Paper-Window/wiki)** · **[Supported Sites](https://github.com/SloppyBobbert/Paper-Window/wiki/Supported-Sites)**

https://github.com/user-attachments/assets/fded5891-6214-46ca-8d01-12592b07f9a1

*Recorded in an automated desktop Firefox 161.0 profile across Instagram, Pinterest, and Reddit.*

## What it does

Click the **Paper Window** toolbar button on an interrupted page:

1. **Uses an explicit guest control first** — if a promotional signup dialog offers a normal dismiss, skip, close, or guest button (including icon-only close buttons like Instagram's `X`), Paper Window clicks it and keeps you on the original page.
2. **Opens Guest View for already-rendered public content** — if there is no guest control, Paper Window reads only the public content already rendered in the DOM and opens it in an isolated, one-use extension tab. The original page is never modified.
3. **Stops at login and paywalls** — if a site requires sign-in, age verification, or a paid subscription, Paper Window does not bypass authentication or scrape hidden APIs. It shows a **Sign-in required** view with a link back to the page.

## Download and install

Requires desktop **Firefox 142+**.

### Quick install (prebuilt)

Download `paper-window-0.1.0.xpi` (or `paper-window-0.1.0.zip`) from **[Releases](https://github.com/SloppyBobbert/Paper-Window/releases/latest)** (mirrored as `paper-window.xpi` and `paper-window.zip` in [release/](release/)).

- **Standard Firefox (Temporary Add-on):**
  1. Open `about:debugging#/runtime/this-firefox`.
  2. Click **Load Temporary Add-on…**.
  3. Select the downloaded `paper-window-0.1.0.xpi` or `paper-window-0.1.0.zip`.
- **Firefox Developer Edition / Nightly (persistent install):** Set `xpinstall.signatures.required` to `false` in `about:config`, then install `paper-window-0.1.0.xpi` via `about:addons` → gear icon → **Install Add-on From File…**

### Build from source

```bash
npm ci
npm run release
```

Load `web-ext-artifacts/paper-window.zip` (or `dist/manifest.json` during development) via `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…**, then click the **Paper Window** icon in the toolbar on an interrupted public page.

## Documentation

Full guides live in the **[Paper Window Wiki](https://github.com/SloppyBobbert/Paper-Window/wiki)**:

- **[Installation](https://github.com/SloppyBobbert/Paper-Window/wiki/Installation)** — Release download, SHA-256 verification, and Developer Edition setup
- **[Supported Sites](https://github.com/SloppyBobbert/Paper-Window/wiki/Supported-Sites)** — Verified live behavior on Pinterest, Instagram, Reddit, TikTok, and news articles
- **[How It Works](https://github.com/SloppyBobbert/Paper-Window/wiki/How-It-Works)** — DOM prompt dismissal, visibility filtering, and Guest View isolation
- **[Privacy and Security](https://github.com/SloppyBobbert/Paper-Window/wiki/Privacy-and-Security)** — Permissions, extension CSP, and URL sanitization
- **[Development and Testing](https://github.com/SloppyBobbert/Paper-Window/wiki/Development-and-Testing)** — Build scripts and Firefox regression suite

## Live site behavior and limitations

Tested signed-out in desktop Firefox 161.0:

- **Pinterest**
  - **Public pins** (e.g. `https://www.pinterest.com/pin/99360735500167749/`): opens Guest View with the copied image, title, caption, and outbound source/recipe button even when `fullPageSignupModal` is displayed. Original tab stays untouched.
  - **Public boards** (e.g. `https://www.pinterest.com/food/easy-appetizers-and-snacks-for-holiday-hosting/`): Pinterest withholds direct `/pin/<id>/` URLs server-side from signed-out visitors on this board (zero real pin links appear in the rendered DOM or HTML). Paper Window opens Guest View with the already-rendered preview thumbnails and a notice explaining that sign-in on the original page is required to open individual pins.
- **Instagram**
  - **Signup prompts** (e.g. `https://www.instagram.com/nasa/p/DgiICucjVx7/`): first click activates Instagram's own Close button and keeps you on Instagram. Second click opens the copied post photo and caption in Guest View.
  - **Public profiles** (e.g. `https://www.instagram.com/nasa/`): opens a uniform gallery Guest View with thumbnails, keyboard lightbox, and direct `Open post` links.
- **Reddit**
  - **Public posts** (e.g. `https://www.reddit.com/r/Cooking/comments/...`): extracts `<shreddit-post>` title, subreddit/author byline, and body text while stripping tracking/challenge query params. Clipped posts open as a preview; expand the post on Reddit and click again for the full text. Age-gated or mature login walls stop with **Sign-in required**.
- **TikTok**
  - **Public profiles & video captions** (e.g. `https://www.tiktok.com/@nasa`): tested live in Firefox 161.0 (not included in the video above); dismisses optional guest/close modals when offered or opens visible profile/caption details in Guest View.
- **The New York Times & general articles**
  - Free/public articles open in a clean reading view. Subscription paywalls (`#gateway-content`, `"Subscribe to continue reading"`) and automated bot gates stop with **Sign-in required** or **Guest View unavailable** (never bypassing paywalls).

## Privacy and security

- **Minimal permissions**: `activeTab`, `scripting`, and `storage` only. No host permissions, no background access to tabs, no telemetry, no remote server.
- **Strict extension CSP**: `default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; object-src 'none'`.
- **Anonymous image copying**: cross-origin images are copied locally via canvas only when the CDN allows anonymous CORS (`credentials: "omit"`).
- **Ephemeral session storage**: extracted data is stored under a random UUID in `browser.storage.session` and deleted immediately on load.

## Development and tests

```bash
npm run typecheck   # TypeScript check
npm run release     # Typecheck, Vite build, web-ext lint, and ZIP build
npm test            # Real Firefox regression suite (requires geckodriver)
```

To test the packaged ZIP in a visible Firefox window:

```bash
PAPER_WINDOW_HEADED=1 PAPER_WINDOW_ADDON=web-ext-artifacts/paper-window.zip npm test
```

## License

[MIT](LICENSE) — Made for the Chico State 2026 Fall IEEE Hackathon.
