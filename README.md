# Paper Window

Paper Window is a desktop Firefox add-on for the **Artificial** hackathon. Its toolbar button makes a temporary, read-only copy of information you can already see. **Guest View** opens in a new tab. It does not change the source page or sign you in.

## Load the add-on

Use Node.js 22.12 or later and desktop Firefox 142 or later.

```sh
npm ci
npm run release
```

The release command checks, builds, and creates `web-ext-artifacts/paper-window.zip`. This archive is for temporary installation. It is not signed or published.

1. Open `about:debugging#/runtime/this-firefox` in Firefox.
2. Select **Load Temporary Add-on**.
3. Select `web-ext-artifacts/paper-window.zip`. If you use `npm run build` instead, select `dist/manifest.json`.
4. Open a web page and click **Open Guest View** in the toolbar. If the button is not in the toolbar, find it in the Extensions menu.

Guest View uses the light or dark color setting from Firefox. The view does not keep a saved copy. To open it again after a reload, click the button on the source page.

## Run the demo

From the project directory, start the fixture server:

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory tests/fixtures
```

1. Open the [NASA Science article](https://science.nasa.gov/blogs/webb/2024/05/30/nasas-james-webb-space-telescope-finds-most-distant-known-galaxy/) and click the toolbar button. If the live page changes or is not available, use the [article fixture](http://127.0.0.1:8765/article.html).
2. Open the [excerpt fixture](http://127.0.0.1:8765/preview.html). Click the button. The view shows one paragraph and the **Preview** label.
3. Open the [board fixture](http://127.0.0.1:8765/board.html). Click the button. Select **Enlarge** on the cracker image. Press **Esc** or select **Close image**, then select **Open pin**. Click the toolbar button on the pin to see its caption and image. The example publisher link does not lead to a real recipe.
4. To show the prompt check, open the [newsletter fixture](http://127.0.0.1:8765/article.html?newsletter). The add-on does not copy the article while the prompt is open. Select **Not now** on the source page and try again.

## Site coverage

See the [ranked public site coverage record](SITE-COVERAGE.md) for verified samples, blocked pages, and sites not yet tested.

- **Bing, DuckDuckGo, and Naver:** Search results show up to ten readable titles and available snippets as a local list. Direct external links without query parameters are included; tracking links are omitted. On DuckDuckGo, scroll to the regular results before opening Guest View. Search terms are not kept in the source link.
- **Yahoo! JAPAN, Dzen, BBC News, NPR, and Ars Technica:** Public index pages can show up to ten readable headline links. The Yahoo! JAPAN pickup pages show their available excerpt as a **Preview**.
- **Amazon:** A public [product page](https://www.amazon.com/dp/B06XW45PMR) can show its name, brand, visible features, or recognized public product specifications. Prices, purchases, and reviews are excluded.
- **LinkedIn:** A public [company page](https://www.linkedin.com/company/nasa/) can show its about section and public company details. People, jobs, and activity are excluded.
- **TikTok:** A public profile can show its name, handle, and bio. A video page can show its caption if the visitor can already see it. Guest View does not play video or get past age and sign-in prompts.
- **YouTube:** A public [video page](https://www.youtube.com/watch?v=aqz-KE-bpKQ) or [channel](https://www.youtube.com/@NASA) can show its visible description as a **Preview**. Guest View does not expand descriptions, download video, retrieve transcripts, or pass access prompts.
- **Bilibili:** A public [video page](https://www.bilibili.com/en/video/BV1bV1kzeEaF/) can show the visible title and description. An ellipsis in the title means the title was clipped on the source page.
- **Twitch:** A public [About page](https://www.twitch.tv/twitch/about) can show its channel description. Scroll the About panel into view first. Chat and video are not included.
- **Telegram:** A [public channel page](https://t.me/s/telegram) can show up to five readable text posts that the page already loaded. The public [FAQ](https://telegram.org/faq) can show readable questions and answers. Private chat and media are not included.
- **Reddit:** An individual text post can show its title, author, and readable paragraphs. Guest View labels collapsed posts **Preview**. Use **Read more** on Reddit to expand the post, then open a new view. Comments are not included.
- **Quora:** A question can show the readable text of its first answer. Guest View labels a collapsed answer **Preview**. It does not open other answers or expand the answer for you.
- **Hacker News:** An [item discussion](https://news.ycombinator.com/item?id=8863) can show the submission text and up to five readable comments. Open the original page to see the full thread.
- **Stack Overflow:** A [question page](https://stackoverflow.com/questions/1789945/how-to-check-whether-a-string-contains-a-substring-in-javascript) can show the question, code blocks, and one readable answer. Guest View shows the accepted answer first if it is readable. It does not copy comments or open other answer pages.
- **GitHub:** A public [issue page](https://github.com/react/react/issues/24502) can show its original description, headings, and code as a **Preview**. A public [repository README](https://github.com/psf/requests) can show readable paragraphs, headings, and code. Comments, repository activity, and navigation are excluded; pull requests and Discussions are not supported by these adapters.
- **Discourse:** A public [topic page](https://discuss.python.org/t/add-a-packaging-category/353) can show the original post, headings, and code as a **Preview**. Replies and activity are excluded. A link to a specific reply does not open a preview of the original post.
- **Wikipedia:** An [article page](https://en.wikipedia.org/wiki/Tabulating_machine) can show text and section headings. Open the original page for images, lists, and references.
- **Merriam-Webster and Wiktionary:** Public word entries can show up to five readable definitions as a **Preview**. Wiktionary's English definition view includes readable examples. Pronunciation and other languages remain on the original page.
- **PyPI and npm:** Public package README pages can show their readable paragraphs, headings, and code. Package metadata, installation, and downloads are excluded.
- **MDN, Microsoft Learn, Python documentation, and Google Developers:** Public guides can show prose, section headings, and code in reading order. The table of contents and related feedback are omitted. **W3Schools and GeeksforGeeks** can show readable lesson prose and headings; interactive examples are excluded.
- **News:** The reading view works with article layouts such as those on NASA Science, AP News, and ProPublica. The BBC byline layout has a local test; the live BBC sample displayed a terms-of-use prompt, so Guest View stopped. A recognized sign-in prompt blocks the view. If a site shows a partial article with a clear preview label, the view can show that excerpt. Not all publishers use these layouts.

Guest View uses the active tab. It does not fetch hidden text, dismiss prompts, or request access to all websites. Known visible sign-in/subscription prompts fail closed, including fixed edge prompts; this is not universal paywall detection. Original-page links omit fragments and unrecognized query keys; only validated numeric `id`, `page`, `p`, language `lang`/`locale`, and recognized YouTube video `v` routing values are retained where supported. This is privacy hardening, not an assurance that every possible sensitive URL is recognized. The Pinterest board and pin views use the included fixtures; live boards and pins are not verified. Public Pinterest Help and Guide articles have separate reading views. If Firefox cannot copy an image without a new network request, Guest View omits it.

## Run the checks

```sh
npm run release
npm test
PAPER_WINDOW_ADDON=web-ext-artifacts/paper-window.zip npm test
```

For future layouts, first inspect a public page in the browser without signing in or dismissing access gates. Record the public URL, visible reading boundaries, and exclusions, then add a synthetic local fixture and real-toolbar assertions for reading order, visibility, and access prompts. Public browser observations establish what a live layout exposes; fixture verification establishes real toolbar/extension behavior on that synthetic layout, not continued live-site compatibility. Do not infer live support from a passing fixture alone.

Set `PAPER_WINDOW_HEADED=1` before either test command to open a visible Firefox window instead of headless mode. It still uses a new test profile.

To check the classified public samples from the top-100 ranking in a visible Firefox window, run:

```sh
PAPER_WINDOW_HEADED=1 PAPER_WINDOW_LIVE=1 PAPER_WINDOW_ADDON=web-ext-artifacts/paper-window.zip npm test
```

This separate live audit needs internet access. It reports expected view types, unavailable pages, unexpected results, and browser errors. It does not close access prompts. To retest only specific sites, set `PAPER_WINDOW_SAMPLES` to a comma-separated list of sample names from `tests/live_samples.py`. Review the results; a completed command is not a guarantee of live site support.

Both test commands need Python 3, Firefox, and [geckodriver](https://github.com/mozilla/geckodriver/releases) 0.36 or later. Put `geckodriver` on `PATH` or set `GECKODRIVER` to its path. Set `FIREFOX_BINARY` if geckodriver cannot find Firefox. The tests create a fresh Firefox profile and use the real toolbar button against local fixtures. The first test installs `dist/`; the second installs the ZIP.

Before a demo or release, open the public samples above in a signed-out browser. Check the title, content order, and the **Preview** label where applicable. If a prompt blocks the page, record that result and do not pass the prompt. Record the date, browser version, public URL, and result. Do not save page copies, account data, or screenshots in Git.
