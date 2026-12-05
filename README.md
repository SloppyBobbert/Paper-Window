# Paper Window

A minimal Firefox extension for logged-out visitors interrupted by promotional signup prompts on public pages like Pinterest, Instagram, Reddit, TikTok, and news articles.

[![Live Firefox demonstration of Paper Window on Instagram, Pinterest, and Reddit — click to watch the 30 fps MP4](media/paper-window-demo-poster.png)](media/paper-window-demo.mp4?raw=1)

[Watch the 30 fps MP4 demonstration](media/paper-window-demo.mp4?raw=1) (real Firefox captures with cursor interactions across Instagram, Pinterest, and Reddit)

## What it does

Click the **Paper Window** toolbar button on an interrupted page:

1. **Uses an explicit guest control first** — if a promotional signup dialog offers a normal dismiss, skip, close, or guest button (including icon-only close buttons like Instagram's `X`), Paper Window clicks it and keeps you on the original page.
2. **Opens Guest View for already-rendered public content** — if there is no guest control, Paper Window reads only the public content already rendered in the DOM and opens it in an isolated, one-use extension tab with warm paper light mode and charcoal dark mode. The original page is never modified.
3. **Stops honestly at real login or subscription walls** — if a site requires sign-in, age verification, or a paid subscription, Paper Window does not bypass authentication or scrape hidden APIs. It shows a clear **Sign-in required** state with a direct link back to the page.

## Load in Firefox

Requires desktop **Firefox 142+**.

```bash
npm ci
npm run release
```

1. Open `about:debugging#/runtime/this-firefox` in Firefox.
2. Click **Load Temporary Add-on…**.
3. Select `web-ext-artifacts/paper-window.zip` (or `dist/manifest.json` during development).
4. Pin **Paper Window** to your toolbar and click it on any interrupted public page.

## Live site behavior and honest limitations

Tested signed-out in desktop Firefox 161.0:

- **Pinterest**
  - **Public pins** (e.g. `https://www.pinterest.com/pin/99360735500167749/`): opens Guest View with the full photo (`i.pinimg.com`), title, caption, and outbound source/recipe button even when `fullPageSignupModal` is displayed. Original tab stays untouched.
  - **Public boards** (e.g. `https://www.pinterest.com/food/easy-appetizers-and-snacks-for-holiday-hosting/`): Pinterest withholds direct `/pin/<id>/` URLs server-side from signed-out visitors on this board (zero real pin links appear in the rendered DOM or HTML). Paper Window opens Guest View with the already-rendered preview thumbnails and an explicit notice explaining that sign-in on the original page is required to open individual pins.
- **Instagram**
  - **Signup prompts** (e.g. `https://www.instagram.com/nasa/p/DgiICucjVx7/`): first click activates Instagram's own Close button and keeps you on Instagram. Second click opens the copied post photo and caption in Guest View.
  - **Public profiles** (e.g. `https://www.instagram.com/nasa/`): opens a clean gallery Guest View with thumbnails, keyboard lightbox, and direct `Open post` links.
- **Reddit**
  - **Public posts** (e.g. `https://www.reddit.com/r/Cooking/comments/...`): extracts `<shreddit-post>` title, subreddit/author byline, and body text while stripping tracking/challenge query params. Clipped posts open as a labeled **Preview** until expanded; age-gated or mature login walls stop cleanly.
- **TikTok**
  - **Public profiles & video captions** (e.g. `https://www.tiktok.com/@nasa`): dismisses optional guest/close modals when offered or opens visible profile/caption details in Guest View.
- **The New York Times & general articles**
  - Free/public articles open in a clean reading view. Subscription paywalls (`#gateway-content`, `"Subscribe to continue reading"`) and automated bot gates stop honestly with **Sign-in required** or **Guest View unavailable** (never bypassing paywalls).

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

MIT
