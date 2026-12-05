# Judge guide

**Project:** Paper Window · Artificial hackathon

## Review in 90 seconds

1. Open the [offline showcase](showcase.html) in a browser from the downloaded repository, or read the [README](../README.md).
2. Watch [Signup interruption and board (27 seconds)](media/02-image-board.mp4?raw=1), then [secondary reader (32 seconds)](media/01-guest-view.mp4?raw=1). Both videos have on-screen captions. [Transcripts](DEMO.md) are available without a video player.
3. [Download the Firefox ZIP](../release/paper-window.zip?raw=1). Follow the three [installation steps](USER-GUIDE.md#1-install-the-add-on). No Node.js build or account is necessary.
4. If you want a repeatable live demonstration, run the [offline demo](USER-GUIDE.md#3-run-the-offline-demo). The four source pages are owned synthetic fixtures.

## Evidence for the rubric

### Submission and documentation access

- A prebuilt, checked ZIP and a direct download link are in the repository.
- The README, illustrated user guide, technical guide, and video transcripts do not require a separate account or service.
- The offline showcase has native video controls. All media are local files.

### Overall creativity

Paper Window separates optional signup interruptions from required access prompts. It uses an explicit guest control when provided, or a temporary preview of unobstructed public content. The board demonstration opens a locally copied image and follows the real local pin link. Ordinary article reading and other typed public content views are secondary.

### Technical complexity

The [technical guide](TECHNICAL.md) explains the Manifest V3 extension, active-tab extraction, rendered geometry checks, URL handling, typed view union, one-use session storage record, local image copy, and isolated viewer. The source code and tests are in the same repository.

### Project polish

The actual Firefox viewer has light and dark color schemes, responsive typography, clear source labels, keyboard image dialogs, and visible focus. The [gallery](DEMO.md#screenshot-gallery) shows the real interface. The demo source pages, videos and diagrams use the same visual identity.

### Documentation quality and verification

The [coverage record](../SITE-COVERAGE.md) gives the exact public sample URLs and outcomes. The final ranked and supplementary sweeps checked 127 public samples in Firefox 161.0. They produced 58 expected readable views, 68 unavailable results, and one separately verified browser restriction. The two fixture installation suites passed all 32 check groups. The results do not imply that every page on a domain works.

For the reproducible build and tests, see [Technical guide: Verify the extension](TECHNICAL.md#verify-the-extension). For the checked package, see [Release files](../release/README.md).

## Important limits

Paper Window does not bypass access prompts, browser restrictions, or sign-in requirements. It does not verify all sites or all possible page layouts. The image-board demonstration uses owned fixtures; live Pinterest boards and pins remain unverified. The Firefox ZIP is unsigned and temporary.
