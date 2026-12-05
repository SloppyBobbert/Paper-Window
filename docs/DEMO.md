# Demo and presentation guide

All screenshots and video frames on this page come from the real Paper Window add-on in a fresh Firefox 161.0 profile. The source pages and illustrations are owned synthetic fixtures. The videos are captioned screen-capture walkthroughs, not continuous recordings or simulations of a live publisher.

## Demo 01 — Guest View

[Watch the 32-second MP4](media/01-guest-view.mp4?raw=1) · [Animated preview](media/guest-view-preview.gif)

![The original article and the resulting Guest View, side by side.](media/before-after.png)

### Transcript

- **00:00–00:04 — Public article.** The fictional Harbor Journal shows the story, byline, navigation, and sidebar.
- **00:04–00:08 — One click.** The highlighted Paper Window toolbar button is the action used to open Guest View.
- **00:08–00:14 — Reading view.** A separate tab contains the title, byline, and three public paragraphs. The sidebar and navigation remain on the source.
- **00:14–00:18 — Source unchanged.** Return to the source tab. Its content is unchanged.
- **00:18–00:23 — Limited preview.** The east pier article contains only one public paragraph in the Guest View. The label identifies it as a Preview.
- **00:23–00:27 — Access prompt.** The source displays a blocking modal.
- **00:27–00:32 — Safe refusal.** Guest View reports unavailable. It does not copy the article behind the modal.

## Demo 02 — Image board

[Watch the 27-second MP4](media/02-image-board.mp4?raw=1)

![Dark-mode Guest View with two owned food illustrations and one validated pin link.](media/board-dark.png)

### Transcript

- **00:00–00:04 — Owned fixture.** The source is a board with two original illustrations and one valid local pin link.
- **00:04–00:09 — Dark Guest View.** The separate image board follows Firefox's dark color setting.
- **00:09–00:14 — Enlarge.** Select the rosemary cracker image. The enlargement opens in an accessible dialog.
- **00:14–00:18 — Keyboard.** Press Esc. The dialog closes and focus returns to the image control.
- **00:18–00:22 — Local link.** Select Open pin and navigate to the original synthetic pin.
- **00:22–00:27 — Image post.** Select the toolbar button again. The Guest View shows the local image and its caption.

## Judge walkthrough

This sequence takes about two minutes with the packaged add-on installed. It does not depend on a live website.

1. Download [the packaged extension](../release/paper-window.zip?raw=1). In Firefox, open `about:debugging#/runtime/this-firefox`, select **Load Temporary Add-on**, and select the ZIP.
2. In the repository directory, run `python3 -m http.server 8765 --bind 127.0.0.1 --directory demo`.
3. Open [the demo desk](http://127.0.0.1:8765/). Select **Open article**, then select the Paper Window toolbar button. Show the source and Guest View tabs.
4. Select **Open excerpt** from the demo desk. Show the Preview label and the single readable paragraph.
5. Select **Open blocked page**. Click the toolbar. Show the Unavailable state, then return to the source to confirm its modal remains open.
6. Select **Open board** from the demo desk. Open Guest View, enlarge the rosemary cracker illustration, press Esc, and select Open pin. Open Guest View on the pin.
7. If internet access is available, also try the [NASA Science article](https://science.nasa.gov/blogs/webb/2024/05/30/nasas-james-webb-space-telescope-finds-most-distant-known-galaxy/) or the [BBC News index](https://www.bbc.com/news). The [coverage record](../SITE-COVERAGE.md) documents the exact live checks and mixed results.

## Screenshot gallery

### Reading view

![Light-mode Guest View keeps title, byline, three paragraphs, and the original-page link.](media/reading-light.png)

### Preview and unavailable

<p align="center">
  <img src="media/preview.png" alt="An excerpt labeled Preview; only the single public paragraph is shown." width="48%">
  <img src="media/blocked.png" alt="Unavailable page with a message that a prompt blocks the page and an original-page link." width="48%">
</p>

### Image board and dialog

<p align="center">
  <img src="media/board-dark.png" alt="Dark-mode image board with two illustrations and accessible Enlarge controls." width="48%">
  <img src="media/image-dialog.png" alt="Dark-mode modal dialog showing the enlarged rosemary cracker illustration and a Close image button." width="48%">
</p>

### Image post

![An image post Guest View showing the owned rosemary cracker illustration and caption.](media/pin.png)

## How the media was made

[`scripts/capture_demo.py`](../scripts/capture_demo.py) launches a new visible Firefox profile, installs the release ZIP, visits the owned demo pages, and uses real toolbar clicks. It verifies article and excerpt text, source-page preservation, prompt refusal, dark-mode image rendering, and keyboard focus. It captures the browser window after each interaction.

[`scripts/render_demo_media.py`](../scripts/render_demo_media.py) composes those captures with readable captions and exports compressed MP4, GIF, and PNG assets. The installation screenshot is cropped to show the loader and extension name without machine-local paths. No source UI is fabricated or replaced.

To regenerate the media on macOS, use Firefox, Python 3, geckodriver, macOS `sips`, and FFmpeg:

```sh
npm run release
python3 scripts/capture_demo.py /path/to/raw-captures
python3 scripts/render_demo_media.py /path/to/raw-captures
```

Use `GECKODRIVER` and `FIREFOX_BINARY` to select local executables if needed. The capture uses its own Firefox profile and a loopback demo server. Do not capture real account pages or private content.

Run `python3 scripts/check_presentation.py` after rendering. It checks relative documentation links, image alternatives, archive integrity, video decoding, and exact video/GIF durations.
