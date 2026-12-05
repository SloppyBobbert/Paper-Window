# User guide

Paper Window is a desktop Firefox add-on. It opens a temporary **Guest View** of information you can already read on the active tab.

## 1. Install the add-on

**Requirements:** Desktop Firefox 142 or later. You do not need Node.js, an account, or the internet to install the packaged ZIP after you download it.

1. Download [`paper-window.zip`](../release/paper-window.zip?raw=1). If you are browsing the repository locally, use `release/paper-window.zip`.
2. Open Firefox. Enter `about:debugging#/runtime/this-firefox` in the address bar.
3. Select **Load Temporary Add-on**. Select the downloaded ZIP file.
4. Check that **Paper Window** appears in the temporary extensions list.
5. Open a public web page. Select **Open Guest View** in the Firefox toolbar. If the button is not visible, open the Firefox Extensions menu and select Paper Window.

![Firefox about:debugging with the Load Temporary Add-on control and Paper Window in the temporary extensions list.](media/install.png)

The ZIP is unsigned and is intended for temporary installation. Firefox removes the add-on when you restart it. To use Paper Window again, repeat steps 2–3. No browser-wide access permission is needed.

## 2. Try it on a live page

Start with a public page that has no access prompt, for example:

- [NASA Science article](https://science.nasa.gov/blogs/webb/2024/05/30/nasas-james-webb-space-telescope-finds-most-distant-known-galaxy/)
- [Wikipedia sundial article](https://en.wikipedia.org/wiki/Sundial)
- [BBC News index](https://www.bbc.com/news)
- [Python documentation](https://docs.python.org/3/tutorial/introduction.html)

Select the toolbar button. If a recognized optional promotion offers an explicit guest control, Paper Window activates it and stays on the original page. Otherwise, Guest View opens in a new tab if public content remains unobstructed. The source stays unchanged in this case. The viewer uses Firefox's light or dark color setting.

## 3. Run the offline demo

The repository includes [owned synthetic pages](../demo/index.html). These make the demo repeatable if a live website changes.

From the repository directory, use Python 3:

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory demo
```

Open [http://127.0.0.1:8765/](http://127.0.0.1:8765/) in Firefox. Select one of the four cases. Each case contains fictional text or owned illustrations, not copied website content.

- **Signup interruption:** Open the local illustrated board with its signup prompt. Select **Enlarge**, press **Esc**, and select **Open pin**. Open a Guest View on the pin to see its image and caption.
- **Visible excerpt:** Open the east pier excerpt. Guest View shows the public paragraph and the **Preview** label. It does not retrieve the rest of an article.
- **Blocking prompt:** Open the blocked article. Guest View reports **Unavailable**. Return to the source; the prompt is still open.
- **Public article:** Open the Harbor Journal article and select the toolbar button. Guest View includes the article title, byline, and three paragraphs. It omits the sidebar.

Read the [demo guide and video transcripts](DEMO.md) for the same demonstration without a video player.

## 4. View types

- **Reading view** — readable text and selected headings or code, depending on the public layout.
- **Preview** — an excerpt, public metadata, word definition, original post, or another intentionally limited view.
- **Search results** — up to ten readable results; direct links without query parameters when available.
- **Headlines** — up to ten readable public headlines with direct article links.
- **Image board / Image post** — local copies of supported readable images. The included board and pin pages are synthetic; live Pinterest boards and pins are not verified.
- **Unavailable** — an access prompt, a browser restriction, or a page shape that Paper Window cannot read safely.

Use **Open original page** to return to the original information. Use the source tab for any site control, account action, or full article. Refreshing a Guest View does not restore the temporary copy; select the toolbar button on the source tab again.

## 5. What is supported?

See the [public site coverage record](../SITE-COVERAGE.md) for the exact tested public pages, browser results, and limitations. Coverage can change as websites change. These are examples of the implemented layouts, not a claim that every page on each domain works:

- **News and reference:** Article text, Wikipedia pages, public BBC, NPR, Ars Technica, Yahoo! JAPAN and Dzen headlines.
- **Search:** Bing, DuckDuckGo and Naver public results.
- **Discussions:** Reddit original text posts, Quora readable first answers, Hacker News items, Stack Overflow questions and one readable answer, GitHub issues, and Discourse original topics.
- **Documentation:** GitHub README pages, MDN, Python Docs, Microsoft Learn, Google Developers, W3Schools, GeeksforGeeks, PyPI, npm, and selected public help pages.
- **Public metadata:** YouTube, TikTok, Bilibili, Twitch and Telegram public information; selected Amazon product details and LinkedIn company information. Streaming, comments, account content, purchases, and private chats are excluded.
- **Definitions:** Merriam-Webster and English Wiktionary entries, up to five readable definitions.
- **Images:** Owned synthetic board and pin fixtures; public Pinterest Help and Guide have a separate text reading view.

If a view is not useful, return to the source. A safe unavailable result is an intentional outcome, not a promise to support the site later.

## Troubleshooting

**The button is missing.** Check `about:debugging#/runtime/this-firefox`. Reinstall the ZIP if Firefox has restarted. Look for Paper Window in the Extensions menu.

**Guest View says a prompt blocks the page.** Use the site's own controls if you choose to continue. Paper Window does not close required access prompts, sign in, or bypass access restrictions.

**The page cannot be read.** Some pages have no supported public layout. Firefox also restricts extension scripts on certain browser and Mozilla pages. Paper Window returns unavailable without copying data from those pages.

**An image is missing.** Firefox may prevent a local canvas copy of an image. Paper Window does not make a new network request to retrieve it.

**A search or video title is missing or clipped.** Scroll to the public result or description first. Guest View excludes hidden text and cannot guarantee support for every clipping or layout pattern.

**I want to build or test the code.** See the [technical guide](TECHNICAL.md).
