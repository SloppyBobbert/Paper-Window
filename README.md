# Paper Window

**A quieter window into the web.**

[**Download the Firefox ZIP**](release/paper-window.zip?raw=1) · [Watch the demos](#watch-the-demos) · [Judge guide](docs/JUDGE-GUIDE.md) · [User guide](docs/USER-GUIDE.md) · [Technical guide](docs/TECHNICAL.md) · [Coverage record](SITE-COVERAGE.md)

<div align="center">
  <img src="docs/media/hero.png" alt="Paper Window branding and an actual Firefox Guest View of a fictional harbor ferry article." width="100%">
</div>

Paper Window is a desktop Firefox add-on built for the **Artificial hackathon**. With one toolbar click, it opens a temporary, read-only **Guest View** of content you can already read. The original tab stays open and unchanged.

**Firefox 142+ · TypeScript · Local processing · No account required**

For a presentation with playable videos, download the repository and open [`docs/showcase.html`](docs/showcase.html) in a browser.

## Try it in three steps

No Node.js or build is required to try the packaged extension.

1. [Download `paper-window.zip`](release/paper-window.zip?raw=1). If the file page opens, select **Download raw file**.
2. In desktop Firefox, open `about:debugging#/runtime/this-firefox`. Select **Load Temporary Add-on**, then select the ZIP.
3. Open a [public NASA Science article](https://science.nasa.gov/blogs/webb/2024/05/30/nasas-james-webb-space-telescope-finds-most-distant-known-galaxy/) or [Wikipedia article](https://en.wikipedia.org/wiki/Sundial). Select **Open Guest View** in the Firefox toolbar. If the icon is not visible, open Firefox's Extensions menu.

The ZIP is unsigned and uses Firefox's temporary installation flow. A restart removes it. See the [illustrated installation instructions](docs/USER-GUIDE.md#1-install-the-add-on) for details.

## Watch the demos

<p align="center">
  <a href="docs/media/01-guest-view.mp4?raw=1"><img src="docs/media/video-01-poster.png" alt="Watch the Guest View video: a fictional news article in the real Firefox browser." width="48%"></a>
  <a href="docs/media/02-image-board.mp4?raw=1"><img src="docs/media/video-02-poster.png" alt="Watch the image board video: two owned illustrations on a real Firefox source page." width="48%"></a>
</p>

**[01 · Guest View — 32 seconds](docs/media/01-guest-view.mp4?raw=1)**

One click, a clean reading view, a preserved source tab, a limited excerpt, and a safe refusal when a prompt blocks reading.

**[02 · Image board — 27 seconds](docs/media/02-image-board.mp4?raw=1)**

A dark-mode image board, image enlargement, keyboard dismissal and focus restoration, and a link to a local image post.

These captioned walkthroughs use actual Firefox 161.0 screenshots from tested interactions with the included synthetic demo pages. They have no audio. Read the [video transcripts and exact testing steps](docs/DEMO.md) instead of watching, or [open the animated preview](docs/media/guest-view-preview.gif).

<details>
<summary>Show the 14-second animated preview</summary>
<br>
<img src="docs/media/guest-view-preview.gif" alt="A captioned sequence of a source article, the highlighted Firefox toolbar button, and the resulting Guest View." width="100%">
</details>

## Try the offline demo

The repository includes a small, owned demo site. It makes the demonstration repeatable even when a live website changes.

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory demo
```

Open [the local demo desk](http://127.0.0.1:8765/) in Firefox after installing the ZIP. Try the public article, visible excerpt, blocking prompt, and image board. All four are fictional fixtures; they require no external service or account.

![The demo desk offers four clearly labeled test cases: public article, visible excerpt, blocking prompt, and image board.](docs/media/demo-desk.png)

## Why Paper Window?

Reading a web page often means navigating sidebars, banners, feeds, controls, and unrelated content. A reader mode helps with articles, but public information comes in many other shapes: a discussion, a product specification, a definition, a headline list, an image board, or a short public description.

Paper Window treats those items as **different types of reading experience**, not as interchangeable articles. It preserves the source link and indicates when a view is only a preview. It never claims to unlock a page. If a recognized access prompt blocks reading, the correct result is **Unavailable**.

![Before and after: the original synthetic news page has navigation and a sidebar. The real Firefox Guest View keeps only the readable story in a separate tab.](docs/media/before-after.png)

## A deliberate reading design

- **Reading view:** a paper-like sheet for readable article text, headings, and code.
- **Preview:** an excerpt or compact public description, with an explicit limit.
- **Search and headlines:** short lists of readable results and validated links.
- **Image board and image post:** local image copies with accessible controls where supported.
- **Unavailable:** a clear explanation instead of hidden or invented content.

<p align="center">
  <img src="docs/media/preview.png" alt="Light-mode Guest View with a Preview label and only the visible article excerpt." width="48%">
  <img src="docs/media/board-dark.png" alt="Dark-mode Guest View of a synthetic image board, with Enlarge controls and a validated Open pin link." width="48%">
</p>

The viewer uses responsive typography and Firefox's light or dark color preference. It includes keyboard-accessible image dialogs, visible focus, source attribution, and large link targets. [See the additional screenshots](docs/DEMO.md#screenshot-gallery).

## How it works

![Architecture overview showing active tab, rendered DOM extraction, a one-use session record, and an isolated extension viewer.](docs/media/architecture.png)

On a toolbar click, the extension runs a self-contained TypeScript extractor in the active tab. It checks rendered visibility, page layout, and access prompts. It creates a typed `GuestView` and passes it through Firefox session storage to a separate extension page. The viewer removes the record when it opens and renders text and local image copies without reusing source HTML.

- Only `activeTab`, `scripting`, and `storage` permissions; no broad host permissions.
- No backend, no account, and no telemetry.
- No source-page modification. A reload of Guest View does not recover the temporary record.
- Recognized access prompts stop extraction. Hidden and clipped text is excluded where the visibility checks identify it.

[Read the architecture, privacy boundaries, and source map](docs/TECHNICAL.md).

## What we verified

The [coverage record](SITE-COVERAGE.md) documents the worldwide top 100 sites and the exact public samples. The final Firefox 161.0 checks ran through **89 classified ranked samples** and **38 supplementary samples** with source attribution checks. Those sweeps produced 58 expected readable views, 68 unavailable results, and one browser-restricted refusal confirmed separately. Some sites changed between visits; unavailable results are not counted as compatibility matches.

The packaged extension also passed **32 fixture check groups across two installation modes** (headless built directory and visible Firefox ZIP). These checks cover article order, code, previews, prompts, safe URLs, source-page preservation, expiry, image dialogs, keyboard focus, and responsive light/dark layout. The ZIP passed integrity and checksum checks.

Supported public layouts and results include articles, news indexes, discussions, documentation, package READMEs, definitions, visible product specifications, and selected public media descriptions. Public Pinterest Help and Guide work; **live Pinterest boards and pins remain unverified**. The image demonstration uses owned fixtures.

## Documentation

- [Judge guide](docs/JUDGE-GUIDE.md) — quick review path and evidence for the judging rubric.
- [User guide](docs/USER-GUIDE.md) — illustrated installation, offline demo, view types, supported layouts, and troubleshooting.
- [Demo guide](docs/DEMO.md) — two video transcripts, a judge-friendly walkthrough, and screenshot gallery.
- [Offline showcase](docs/showcase.html) — open the local HTML file in a browser for a responsive presentation with video controls.
- [Technical guide](docs/TECHNICAL.md) — architecture, protection boundaries, build instructions, tests, and adding a layout.
- [Public site coverage](SITE-COVERAGE.md) — sample URLs, real Firefox evidence, unavailable pages, and scope limitations.
- [Release files and checksum](release/README.md) — the packaged submission artifact and verification instructions.

## Build from source

For developers, use Node.js 22.12 or later and desktop Firefox:

```sh
npm ci
npm run release
```

To run the actual Firefox fixture suite, install Python 3 and [geckodriver](https://github.com/mozilla/geckodriver/releases), then run:

```sh
npm test
PAPER_WINDOW_HEADED=1 PAPER_WINDOW_ADDON=release/paper-window.zip npm test
```

More options, including the repeatable live site audit, are in the [technical guide](docs/TECHNICAL.md#verify-the-extension).

---

<p align="center"><strong>Paper Window · Artificial hackathon</strong><br>A temporary view of what is already in front of you.</p>
