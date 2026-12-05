# Public site coverage

This is a rolling compatibility record, not a claim that all pages on a domain work. A **verified** result means a public sample produced an appropriate view. **Blocked** means an access prompt or challenge prevented normal guest reading; refusal is a safe result, not reader support. **Pending** means there is no live result yet.

Ranking source: [Similarweb worldwide top websites](https://www.similarweb.com/top-websites/), updated November 1, 2026. Sample audit: December 4, 2026. Rankings change; use the current published list for future audits. Live checks run the built extractor in an isolated browser preview. Local fixture checks run the real Firefox toolbar and packaged extension.

## Ranked domains

| Rank | Domain | Status and sample |
| --- | --- | --- |
| 1 | google.com | Blocked: [search](https://www.google.com/search?q=paper+folding+tutorial) returned a browser challenge. |
| 2 | youtube.com | Verified: [video description](https://www.youtube.com/watch?v=aqz-KE-bpKQ) and [channel](https://www.youtube.com/@NASA), metadata only. |
| 3 | facebook.com | Blocked: [NASA page](https://www.facebook.com/NASA/) showed a sign-in dialog. |
| 4 | instagram.com | Blocked: [NASA profile](https://www.instagram.com/nasa/) showed a sign-in dialog. |
| 5 | chatgpt.com | Unavailable: [signed-out landing page](https://chatgpt.com/) offered the chat input, not a public reading page. Public shared pages remain untested. |
| 6 | x.com | Blocked: [NASA profile](https://x.com/NASA) required sign-in for the full profile. |
| 7 | tiktok.com | Verified: [public NASA profile](https://www.tiktok.com/@nasa). Video sign-in and age prompts stopped the view. |
| 8 | whatsapp.com | Pending: public information only; private conversations are not covered. |
| 9 | reddit.com | Verified: [public text post](https://www.reddit.com/r/IAmA/comments/z1c9z/i_am_barack_obama_president_of_the_united_states/). |
| 10 | bing.com | Verified: [search results](https://www.bing.com/search?q=paper+folding+tutorial), visible titles and snippets; tracked redirect links are omitted. |
| 11 | wikipedia.org | Verified: [article](https://en.wikipedia.org/wiki/Sundial), prose and headings. |
| 12 | yahoo.co.jp | Pending. |
| 13 | amazon.com | Verified: [product page](https://www.amazon.com/dp/B06XW45PMR), visible title, brand and features. Prices, reviews and purchases excluded. |
| 14 | yandex.ru | Pending. |
| 15 | gemini.google.com | Pending: public information only. |
| 16 | yahoo.com | Verified: [news article](https://www.yahoo.com/news/us/articles/trump-posthumously-pardons-jazz-legend-213032342.html), generic reading view. |
| 17 | linkedin.com | Verified: [company page](https://www.linkedin.com/company/nasa/) after normal dismissal of an optional sign-in prompt. Company information only. |
| 18 | cloud.microsoft | Pending: public information only. |
| 19 | baidu.com | Pending. |
| 20 | pinterest.com | Pending: the original board URL was not supplied. Owned board and pin fixtures are available. |
| 21 | naver.com | Pending. |
| 22 | netflix.com | Pending: public information only; streaming is outside Guest View. |
| 23 | live.com | Pending: public information only; private email is not covered. |
| 24 | bilibili.com | Pending. |
| 25 | claude.ai | Pending: public information only. |
| 26–27 | Adult-category domains | Not tested. |
| 28 | twitch.tv | Pending. |
| 29 | microsoft.com | Verified: [Microsoft Learn guide](https://learn.microsoft.com/en-us/dotnet/csharp/fundamentals/types/), ordered prose, headings and code. |
| 30 | temu.com | Pending. |
| 31 | dzen.ru | Pending. |
| 32 | vk.ru | Pending. |
| 33 | canva.com | Pending. |
| 34 | globo.com | Pending. |
| 35 | Adult-category domain | Not tested. |
| 36 | weather.com | Pending. |
| 37 | news.yahoo.co.jp | Pending. |
| 38 | Adult-category domain | Not tested. |
| 39 | github.com | Verified: [public issue](https://github.com/react/react/issues/24502), original report. |
| 40 | samsung.com | Pending. |
| 41 | espn.com | Pending. |
| 42 | mail.ru | Pending: public information only; private email is not covered. |
| 43 | fandom.com | Pending. |
| 44 | brave.com | Pending. |
| 45 | Adult-category domain | Not tested. |
| 46 | nytimes.com | Blocked: sign-in prompt on the [article sample](https://www.nytimes.com/2023/02/16/technology/bing-chatbot-microsoft-chatgpt.html). |
| 47 | duckduckgo.com | Verified: [search results](https://duckduckgo.com/?q=paper+folding+tutorial) after normal scrolling to visible results. |
| 48 | zoom.us | Pending: public information only. |
| 49 | t.me | Pending: public pages only. |
| 50 | apple.com | Verified: [Apple Newsroom article](https://www.apple.com/newsroom/2026/12/apple-reveals-the-winners-of-the-2026-app-store-awards/), generic reading view. |

## Additional verified layouts

See [README](README.md#site-coverage) for Quora, Hacker News, Stack Overflow, MDN, Discourse, and newspaper samples. Each adapter has local regression fixtures. BBC byline support has a fixture but its live article prompted for terms acceptance, so live reading remains unverified.

For each new case, use an ordinary public visit first. Keep links and content boundaries in this file, not a copy of the live page. Add a synthetic fixture and rerun the Firefox tests against the directory and ZIP. Do not count an access refusal or an untested fixture as a verified live reader.
