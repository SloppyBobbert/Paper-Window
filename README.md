# Paper Window

<p>
  <img src="media/logo-dark.svg#gh-dark-mode-only" width="420" alt="Paper Window" />
  <img src="media/logo-light.svg#gh-light-mode-only" width="420" alt="Paper Window" />
  <br>
  <a href="https://github.com/SloppyBobbert/Paper-Window/releases/latest"><img src="https://img.shields.io/github/v/release/SloppyBobbert/Paper-Window" alt="Latest Release"></a>
  <a href="https://github.com/SloppyBobbert/Paper-Window/actions/workflows/ci.yml"><img src="https://github.com/SloppyBobbert/Paper-Window/actions/workflows/ci.yml/badge.svg" alt="CI Status"></a>
  <a href="#installation"><img src="https://img.shields.io/badge/firefox-142%2B-FF7139?logo=firefox&logoColor=white" alt="Firefox 142+"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/SloppyBobbert/Paper-Window" alt="MIT License"></a>
</p>

Dismiss optional signup modals or open already-rendered public pages in a clean Firefox Guest View.

https://github.com/user-attachments/assets/4144ad89-050f-46cc-9904-145c704e012c

## How It Works

When you click the Paper Window toolbar icon on an interrupted page:

1. If the modal exposes a close, skip, or guest control, Paper Window clicks it and leaves you on the page.
2. Otherwise, it reads only visibly rendered DOM content and opens a one-use extension tab (`viewer.html`) without modifying the source tab.
3. If login, age verification, or a paywall blocks the content, it stops at Sign-in required with a link back to the original page.

## Installation

> [!NOTE]
> Requires desktop Firefox 142 or newer (`strict_min_version: "142.0"`).

https://github.com/user-attachments/assets/acbecf51-c551-4045-9d65-6e55223f0543

### Standard Firefox

Download `paper-window-0.1.2.xpi` or `paper-window-0.1.2.zip` from [Releases](https://github.com/SloppyBobbert/Paper-Window/releases/latest) (also mirrored in [`release/`](release/)).

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…** and select the downloaded archive.

### Firefox Developer Edition & Nightly

Set `xpinstall.signatures.required` to `false` in `about:config`, then install `paper-window-0.1.2.xpi` from `about:addons` (**Install Add-on From File…**).

### Build from source

```sh
npm ci
npm run release
```

Run `npm test` to verify in headless Firefox (`PAPER_WINDOW_HEADED=1 PAPER_WINDOW_ADDON=web-ext-artifacts/paper-window.zip npm test` for a visible window).

<details>
<summary>Supported Sites &amp; Privacy</summary>

| Site | Behavior |
| :--- | :--- |
| Pinterest | Extracts rendered pin photo, caption, and outbound link under `fullPageSignupModal`; renders public board grids with keyboard lightbox. |
| Instagram | Dismisses the icon-only Close button on first click; second click opens the post photo and caption or 4:5 profile grid. |
| Reddit | Dismisses `<auth-flow-modal>` or extracts `<shreddit-post>` title, byline, and body text (or photo) without tracking params. |
| TikTok | Dismisses optional guest modals or stops at Sign-in required when a video triggers an age/birthday gate; extracts visible profile/video captions when public. |
| X | Dismisses promotional reply/signup modals or extracts visible post text and images when CORS allows. |
| News articles | Opens visible `<article>` / `<main>` paragraphs in a reading view; `#gateway-content` and paywalls stop at Sign-in required. |

Paper Window requests only `activeTab`, `scripting`, and `storage`, enforces `default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; object-src 'none'`, copies CORS images with `credentials: "omit"`, and deletes its one-use `browser.storage.session` record on load. See the [Wiki](https://github.com/SloppyBobbert/Paper-Window/wiki) for full notes.

</details>

## License

[MIT](LICENSE)
