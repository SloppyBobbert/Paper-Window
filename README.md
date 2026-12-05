<div align="center">
  <img src="public/paper-window.svg" alt="Paper Window logo" width="64" height="64">
  <h1>Paper Window</h1>
  <p>A quieter window into the web.</p>
  <p><strong>Firefox · TypeScript · Local processing</strong></p>
  <p>
    <a href="release/paper-window.zip?raw=1">Download</a> ·
    <a href="#demo">Demo</a> ·
    <a href="docs/USER-GUIDE.md">Docs</a> ·
    <a href="docs/JUDGE-GUIDE.md">Judge guide</a> ·
    <a href="SITE-COVERAGE.md">Coverage</a>
  </p>
</div>

Paper Window is a Firefox extension that turns readable web content into a temporary, distraction-free **Guest View**. One click opens a new tab with the original content and a source link. The original page stays unchanged.

## Demo

From a busy article to a clean reading view. See how Paper Window handles an excerpt and a blocking prompt.

https://github.com/user-attachments/assets/b2a1101e-6b34-44d6-997c-c85d14166210

The image board supports dark mode, image enlargement, keyboard controls, and a direct link to the original image post.

https://github.com/user-attachments/assets/af0d5c08-4e87-42a8-bcfc-a3b187ca5b4d

Both videos use actual Firefox captures from owned synthetic demo pages. [Video transcripts and screenshots](docs/DEMO.md) · [Offline video player](docs/showcase.html) · Download [Guest View MP4](docs/media/01-guest-view.mp4?raw=1) or [image board MP4](docs/media/02-image-board.mp4?raw=1).

## Quick start

**Requires desktop Firefox 142 or later.** No account or build is necessary.

1. [Download `paper-window.zip`](release/paper-window.zip?raw=1).
2. In Firefox, open `about:debugging#/runtime/this-firefox`. Select **Load Temporary Add-on**, then select the ZIP.
3. Open a [public article](https://en.wikipedia.org/wiki/Sundial) and click **Open Guest View** in the Firefox toolbar or Extensions menu.

The ZIP is unsigned and uses Firefox's temporary installation flow. Firefox removes it on restart. See the [illustrated installation guide](docs/USER-GUIDE.md#1-install-the-add-on).

## What it does

- **Reading view** — articles, documentation, headings, and code.
- **Preview** — publicly readable excerpts, definitions, and media or product descriptions.
- **Search and headlines** — up to ten readable results with direct links where available.
- **Image views** — local images, captions, enlargement, and accessible keyboard controls on supported layouts.
- **Unavailable** — stops when a recognized access prompt blocks reading or the layout is unsupported.

Paper Window uses Firefox's light and dark color preference and adapts to narrow windows. Live Pinterest boards and pins remain unverified; the image demo uses owned fixtures.

## How it works

```mermaid
flowchart LR
    A[Toolbar click] --> B[Active tab extractor]
    B --> C[Typed Guest View]
    C --> D[One-use session record]
    D --> E[Isolated viewer]
```

The extractor checks rendered visibility and supported layouts. The viewer renders text and local image copies in a separate extension page and removes the session record on load.

- **Local by design:** no backend, no telemetry, and no broad host permissions.
- **Read-only:** no changes to the original tab.
- **Access-aware:** does not sign in, dismiss prompts, or retrieve restricted content.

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
