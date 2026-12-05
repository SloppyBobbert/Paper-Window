<div align="center">
  <img src="public/paper-window.svg" alt="Paper Window logo" width="64" height="64">
  <h1>Paper Window</h1>
  <p>Keep browsing as a guest.</p>
  <p><strong>Firefox · TypeScript · Local processing</strong></p>
  <p>
    <a href="release/paper-window.zip?raw=1">Download</a> ·
    <a href="#demo">Demo</a> ·
    <a href="docs/USER-GUIDE.md">Docs</a> ·
    <a href="docs/JUDGE-GUIDE.md">Judge guide</a> ·
    <a href="SITE-COVERAGE.md">Coverage</a>
  </p>
</div>

Paper Window is a Firefox extension for logged-out visitors interrupted by promotional signup prompts. One toolbar click uses an explicit guest or dismissal control if the site offers one. Otherwise, it can open a temporary **Guest View** of public content that remains unobstructed. It never retrieves content that requires an account.

## Demo

**Guest browsing:** a synthetic public image board with a signup interruption. Paper Window opens the unobstructed image card, enlarges its image, and follows the actual local pin link. On the pin, Guest View shows its image and caption.

https://github.com/user-attachments/assets/1c222501-c5e1-4f64-95cc-0217977da390

**Secondary reader:** ordinary articles, excerpts, and a required-access refusal.

https://github.com/user-attachments/assets/67cc3b9f-274c-4e68-9362-23e44304642c

Both videos use actual Firefox captures from owned synthetic demo pages. [Video transcripts and screenshots](docs/DEMO.md) · [Offline video player](docs/showcase.html) · Download [Guest View MP4](docs/media/01-guest-view.mp4?raw=1) or [image board MP4](docs/media/02-image-board.mp4?raw=1).

## Quick start

**Requires desktop Firefox 142 or later.** No account or build is necessary.

1. [Download `paper-window.zip`](release/paper-window.zip?raw=1).
2. In Firefox, open `about:debugging#/runtime/this-firefox`. Select **Load Temporary Add-on**, then select the ZIP.
3. Try a [public TikTok profile](https://www.tiktok.com/@nasa) or the [Pinterest board sample](https://www.pinterest.com/food/easy-appetizers-and-snacks-for-holiday-hosting/). Click **Open Guest View** in the Firefox toolbar or Extensions menu.

The ZIP is unsigned and uses Firefox's temporary installation flow. Firefox removes it on restart. See the [illustrated installation guide](docs/USER-GUIDE.md#1-install-the-add-on).

## What it does

- **Guest controls** — use a site's visible, explicit optional signup dismissal when available.
- **Image board and pin** — available image copies, real links, captions, and keyboard controls where supported.
- **Preview** — unobstructed public content, not content behind a required login.
- **Unavailable** — when the site requires sign-in or the public layout cannot be read.

Secondary views include articles, documentation, search results, headlines, and publicly readable media descriptions.

Paper Window uses Firefox's light and dark color preference. TikTok's public NASA profile is verified. The requested Pinterest board initially showed its title, description and thumbnails, then displayed a full-page login dialog with no exposed pin link or guest control at the time of testing. A live board-to-pin flow is not verified; the image demo uses owned fixtures.

## How it works

```mermaid
flowchart LR
    A[Toolbar click] --> B[Active tab extractor]
    B --> F[Explicit guest control if available]
    B --> C[Public Guest View or unavailable]
    C --> D[One-use session record]
    D --> E[Isolated viewer]
```

The extractor checks rendered visibility and supported layouts. The viewer renders text and local image copies in a separate extension page and removes the session record on load.

- **Local by design:** no backend, no telemetry, and no broad host permissions.
- **Original page:** unchanged when a separate Guest View opens; only an explicit optional guest control can be activated.
- **Access-aware:** does not sign in, subscribe, or retrieve restricted content.

Read the [technical guide](docs/TECHNICAL.md) for architecture, privacy boundaries, and verification.

## Verification

The [public coverage record](SITE-COVERAGE.md) documents the worldwide top 100 domains and exact live sample results. Firefox 161.0 completed the final 127 ranked and supplementary sample checks: **58 readable matches**, 68 unavailable outcomes, and one browser-restricted refusal. Later audits confirmed additional public pages. These are sample results, not universal compatibility.

The release also passed 32 fixture check groups across two Firefox installation modes, including the packaged ZIP in a visible browser window.

## Development

```bash
npm ci
npm run release
npm test
```

The release command creates `web-ext-artifacts/paper-window.zip`. Tests require Python 3, Firefox, and [geckodriver](https://github.com/mozilla/geckodriver/releases).

To try the owned demonstration pages offline:

```bash
python3 -m http.server 8765 --bind 127.0.0.1 --directory demo
```

Then open [the demo desk](http://127.0.0.1:8765/) in Firefox.

## Documentation

- [User guide](docs/USER-GUIDE.md) — installation, usage, and troubleshooting.
- [Demo guide](docs/DEMO.md) — walkthroughs, transcripts, and screenshots.
- [Technical guide](docs/TECHNICAL.md) — architecture, build, and tests.
- [Judge guide](docs/JUDGE-GUIDE.md) — rubric evidence and quick review.
- [Public coverage](SITE-COVERAGE.md) — tested pages and known limitations.
- [Release](release/README.md) — package and checksum.

---

Built for the Artificial hackathon.
