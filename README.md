# Paper Window

A Firefox extension for logged-out visitors interrupted by signup modals on public pages. Click the toolbar icon to dismiss an optional prompt or open already-rendered content in Guest View.

[Download v0.1.1](https://github.com/SloppyBobbert/Paper-Window/releases/latest) | [Wiki](https://github.com/SloppyBobbert/Paper-Window/wiki) | [Supported Sites](https://github.com/SloppyBobbert/Paper-Window/wiki/Supported-Sites)

https://github.com/user-attachments/assets/fded5891-6214-46ca-8d01-12592b07f9a1

*Recorded in an automated Firefox 161.0 profile on Instagram, Pinterest, and Reddit.*

## How it works

When you click Paper Window on a public page:

1. If a signup modal exposes a dismiss, skip, close, or guest button (including icon-only close buttons on Instagram), Paper Window clicks it and keeps you on the page.
2. Otherwise, it reads only visibly rendered DOM content and opens a one-use extension tab (`viewer.html`) without touching the source tab.
3. If sign-in, age verification, or a subscription wall blocks the content, it stops with a Sign-in required view and a link back to the page.

## Install

Requires desktop Firefox 142 or newer.

Download `paper-window-0.1.1.xpi` or `paper-window-0.1.1.zip` from [Releases](https://github.com/SloppyBobbert/Paper-Window/releases/latest) (also mirrored as `paper-window.xpi` and `paper-window.zip` in [release/](release/)).

In standard Firefox, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…**, and select the downloaded archive. In Firefox Developer Edition or Nightly, set `xpinstall.signatures.required` to `false` in `about:config` and install `paper-window-0.1.1.xpi` persistently from `about:addons`.

To build from source instead:

```bash
npm ci
npm run release
```

## Site behavior

Verified signed-out in desktop Firefox 161.0. Full notes and caveats live in [Supported Sites](https://github.com/SloppyBobbert/Paper-Window/wiki/Supported-Sites).

| Site | Behavior |
| :--- | :--- |
| Pinterest pins | Opens copied photo, caption, and outbound source link even under `fullPageSignupModal`. |
| Pinterest boards | Renders visible thumbnails (up to 24), keyboard lightbox, and exposed `/pin/` links. Server-withheld boards show thumbnails plus a notice. |
| Instagram | First click activates the Close button; second click opens post photo and caption or a uniform 4:5 profile grid. |
| Reddit | Extracts `<shreddit-post>` title, byline, and body text (or photo on image-only posts) without tracking query params. |
| TikTok | Dismisses optional guest modals or extracts visible profile bio or caption text. |
| NYT & articles | Opens visible article paragraphs in a reading view; `#gateway-content` and paywalls stop at Sign-in required. |

Documentation: [Installation](https://github.com/SloppyBobbert/Paper-Window/wiki/Installation) | [How It Works](https://github.com/SloppyBobbert/Paper-Window/wiki/How-It-Works) | [Privacy and Security](https://github.com/SloppyBobbert/Paper-Window/wiki/Privacy-and-Security) | [Development and Testing](https://github.com/SloppyBobbert/Paper-Window/wiki/Development-and-Testing)

## Privacy

Paper Window requests `activeTab`, `scripting`, and `storage` with no host permissions or telemetry. Guest View enforces `default-src 'none'; script-src 'self'; style-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; object-src 'none'`, copies CORS images with `credentials: "omit"`, and deletes the one-use `browser.storage.session` entry immediately on load.

## Development

```bash
npm run typecheck   # TypeScript check
npm run release     # Build dist/, run web-ext lint, and package web-ext-artifacts/paper-window.zip
npm test            # Run tests/firefox_test.py in headless Firefox
```

Run `PAPER_WINDOW_HEADED=1 PAPER_WINDOW_ADDON=web-ext-artifacts/paper-window.zip npm test` to test the packaged archive in a visible window.

## License

[MIT](LICENSE). Built for the Chico State 2026 Fall IEEE Hackathon.
