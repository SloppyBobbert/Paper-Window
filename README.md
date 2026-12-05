# Paper Window

A minimal Firefox extension for logged-out visitors interrupted by promotional signup prompts on public pages like Pinterest.

## What it does

Click the **Paper Window** toolbar button on an interrupted page:

1. **Uses an explicit guest control first** — if a promotional signup dialog offers a normal dismiss, skip, close, or guest button, Paper Window clicks it and keeps you on the original page.
2. **Opens Guest View for already-rendered public content** — if there is no guest control, Paper Window reads only the public content already rendered in the DOM (a public Pinterest pin's image, title, caption, and outbound source/recipe link; a public board's visible title, thumbnails, and exposed pin links; or an unobstructed public article/preview) and opens it in an isolated, one-use extension tab. The original page is never modified.
3. **Stops honestly at real login or subscription walls** — if a site requires sign-in or withholds content server-side, Paper Window does not bypass authentication or scrape hidden APIs. It shows a clear **Sign-in required** state with a direct link back to the page.

## Load in Firefox

Requires desktop **Firefox 142+**.

```bash
npm ci
npm run release
```

1. Open `about:debugging#/runtime/this-firefox` in Firefox.
2. Click **Load Temporary Add-on…**.
3. Select `web-ext-artifacts/paper-window.zip` (or `dist/manifest.json` during development).
4. Pin **Paper Window** to your toolbar and click it on a public Pinterest pin, board, or article.

## Live Pinterest behavior and limitations

Tested signed-out in desktop Firefox 161.0:

- **Public pin pages** (for example `https://www.pinterest.com/pin/99360735500167749/`): Pinterest renders the pin title, photo (`i.pinimg.com`), description, and outbound attribution/source link behind its `fullPageSignupModal` overlay. Paper Window opens Guest View with the image, caption, and outbound source link while leaving the Pinterest tab untouched.
- **Public board pages** (for example `https://www.pinterest.com/food/easy-appetizers-and-snacks-for-holiday-hosting/`): Pinterest renders the board title, description, and preview thumbnails (`data-test-id="gated-pin-image"`), then shows `fullPageSignupModal` with no close/guest button. Pinterest withholds real `/pin/<id>/` URLs server-side from signed-out visitors on this board (zero real pin links appear in the rendered DOM or HTML). Paper Window opens Guest View with the available board thumbnails and an explicit notice explaining that Pinterest did not expose direct pin links—it does not fabricate links or query private endpoints.
- **Image copying**: cross-origin images are copied locally via canvas only when the CDN explicitly allows anonymous CORS (`crossOrigin = "anonymous"`, sending no cookies). Images that disallow CORS are omitted.

## Privacy and security

- **Minimal permissions**: `activeTab`, `scripting`, and `storage` only. No host permissions, no background access to tabs, no telemetry, no remote server.
- **Strict extension CSP**: `default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; object-src 'none'`.
- **Ephemeral session storage**: extracted data is written under a random UUID in `browser.storage.session` and deleted immediately when the viewer opens (reloading the tab expires the view).
- **URL sanitization**: fragments and unrecognized query parameters are stripped from source links.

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
