# Paper Window

Paper Window is a desktop Firefox add-on for the **Artificial** hackathon. Its toolbar button makes a temporary, read-only copy of information you can already see. **Guest View** opens in a new tab. It does not change the source page or sign you in.

## Load the add-on

Use Node.js 22.12 or later and desktop Firefox 142 or later.

```sh
npm ci
npm run build
```

1. Open `about:debugging#/runtime/this-firefox` in Firefox.
2. Select **Load Temporary Add-on**.
3. Select `dist/manifest.json`.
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

- **TikTok:** A public profile can show its name, handle, and bio. A video page can show its caption if the visitor can already see it. Guest View does not play video or get past age and sign-in prompts.
- **Reddit:** An individual text post can show its title, author, and readable paragraphs. Guest View labels collapsed posts **Preview**. Use **Read more** on Reddit to expand the post, then open a new view. Comments are not included.
- **Quora:** A question can show the readable text of its first answer. Guest View labels a collapsed answer **Preview**. It does not open other answers or expand the answer for you.
- **Hacker News:** An [item discussion](https://news.ycombinator.com/item?id=8863) can show the submission text and up to five readable comments. Open the original page to see the full thread.
- **Stack Overflow:** A [question page](https://stackoverflow.com/questions/231767/what-does-the-yield-keyword-do-in-python) can show the question, code blocks, and one readable answer. Guest View shows the accepted answer first if it is readable. It does not copy comments or open other answer pages.
- **GitHub issues:** A public [issue page](https://github.com/react/react/issues/24502) can show its original description, headings, and code as a **Preview**. Comments and activity are excluded; pull requests and Discussions are not supported by this adapter.
- **Wikipedia:** An [article page](https://en.wikipedia.org/wiki/Tabulating_machine) can show text and section headings. Open the original page for images, lists, and references.
- **MDN:** Public [JavaScript guides](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Grammar_and_types) can show the introduction, prose, section headings, and code in reading order. The table of contents and article footer are omitted.
- **News:** The reading view works with article layouts such as those on NASA Science, AP News, and ProPublica. A recognized sign-in prompt blocks the view. If a site shows a partial article with a clear preview label, the view can show that excerpt. Not all publishers use these layouts.

Guest View uses the active tab. It does not fetch hidden text, dismiss prompts, or request access to all websites. Known visible sign-in/subscription prompts fail closed, including fixed edge prompts; this is not universal paywall detection. Original-page links omit fragments and unrecognized query keys; only validated numeric `id`, `page`, `p` and language `lang`/`locale` routing values are retained where supported. This is privacy hardening, not an assurance that every possible sensitive URL is recognized. The board and pin views use the included fixtures. Live Pinterest is not supported. If Firefox cannot copy an image without a new network request, Guest View omits it.

## Run the checks

```sh
npm run typecheck
npm run build
npm run lint
npm test
```

For future layouts, first inspect a public page in the browser without signing in or dismissing access gates. Record the public URL, visible reading boundaries, and exclusions, then add a synthetic local fixture and real-toolbar assertions for reading order, visibility, and access prompts. Public browser observations establish what a live layout exposes; fixture verification establishes real toolbar/extension behavior on that synthetic layout, not continued live-site compatibility. Do not infer live support from a passing fixture alone.

The last command needs Python 3, Firefox, and [geckodriver](https://github.com/mozilla/geckodriver/releases) 0.36 or later. Put `geckodriver` on `PATH` or set `GECKODRIVER` to its path. Set `FIREFOX_BINARY` if geckodriver cannot find Firefox. The test creates a fresh Firefox profile and uses the real toolbar button against local fixtures.
