"""Read-only public smoke samples. Results can change with the live sites."""

import os

from firefox_test import until

# A sample checks one layout, not every page on its domain.
SAMPLES = [
    ("Google Help", "https://support.google.com/websearch/answer/134479?hl=en", "article"),
    ("YouTube", "https://www.youtube.com/watch?v=aqz-KE-bpKQ", "preview"),
    ("Facebook", "https://www.facebook.com/NASA/", "unavailable"),
    ("Instagram", "https://www.instagram.com/nasa/", "unavailable"),
    ("ChatGPT", "https://chatgpt.com/", "unavailable"),
    ("X", "https://x.com/NASA", "unavailable"),
    ("TikTok", "https://www.tiktok.com/@nasa", "article"),
    ("WhatsApp", "https://www.whatsapp.com/security", "article"),
    ("Reddit", "https://www.reddit.com/r/IAmA/comments/z1c9z/i_am_barack_obama_president_of_the_united_states/", "article|preview"),
    ("Bing", "https://www.bing.com/search?q=paper+folding+tutorial", "search"),
    ("Wikipedia", "https://en.wikipedia.org/wiki/Sundial", "article"),
    ("Yahoo Japan", "https://www.yahoo.co.jp/", "headlines"),
    ("Amazon", "https://www.amazon.com/dp/B06XW45PMR", "preview"),
    ("Yandex", "https://yandex.ru/search/?text=paper+folding+tutorial", "unavailable"),
    ("Gemini", "https://gemini.google.com/", "unavailable"),
    ("Yahoo News", "https://www.yahoo.com/news/us/articles/trump-posthumously-pardons-jazz-legend-213032342.html", "article"),
    ("LinkedIn", "https://www.linkedin.com/company/nasa/", "preview"),
    ("Microsoft 365", "https://m365.cloud.microsoft/", "article"),
    ("Baidu Encyclopedia", "https://baike.baidu.com/item/%E6%8A%98%E7%BA%B8", "article|preview"),
    ("Pinterest", "https://www.pinterest.com/", "unavailable"),
    ("Naver", "https://search.naver.com/search.naver?query=paper+folding+tutorial", "search"),
    ("Netflix Tudum", "https://www.netflix.com/tudum/articles/la-bola-negra-awards", "article"),
    ("Outlook", "https://www.microsoft.com/en-us/microsoft-365/outlook/email-and-calendar-software-microsoft-outlook", "article"),
    ("Bilibili", "https://www.bilibili.com/en/video/BV1bV1kzeEaF/", "preview"),
    ("Claude", "https://claude.ai/login", "article"),
    ("Twitch", "https://www.twitch.tv/twitch/about", "preview"),
    ("Microsoft Learn", "https://learn.microsoft.com/en-us/dotnet/csharp/fundamentals/types/", "article"),
    ("Temu", "https://www.temu.com/", "unavailable"),
    ("Dzen", "https://dzen.ru/", "headlines"),
    ("VK", "https://vk.ru/", "unavailable"),
    ("Canva", "https://www.canva.com/learn/design-thinking/", "article"),
    ("Globo", "https://g1.globo.com/meio-ambiente/noticia/2026/12/05/chuva-forte-deve-atingir-sp-e-mg-neste-fim-de-semana-sul-tera-temporais.ghtml", "article"),
    ("Weather", "https://weather.com/2026/12/03/science/space/voyager-1-nasa-data-glitch-light-day", "article"),
    ("Yahoo Japan News", "https://news.yahoo.co.jp/pickup/6605107", "preview"),
    ("GitHub", "https://github.com/react/react/issues/24502", "preview"),
    ("Samsung Newsroom", "https://news.samsung.com/global/samsung-electronics-launches-newsrooms-in-denmark-and-finland", "article"),
    ("ESPN", "https://www.espn.com/nba/story/_/id/49577473/2026-nba-season-tournament-cup-format-highlights-updates", "article"),
    ("Mail News", "https://news.mail.ru/politics/73357836/", "article"),
    ("Fandom", "https://zelda.fandom.com/wiki/Link", "article|preview"),
    ("Brave", "https://brave.com/blog/search-api-benchmarks/", "article"),
    ("New York Times", "https://www.nytimes.com/2023/02/16/technology/bing-chatbot-microsoft-chatgpt.html", "unavailable"),
    ("DuckDuckGo", "https://duckduckgo.com/?q=paper+folding+tutorial", "search"),
    ("Zoom", "https://www.zoom.com/en/blog/zoomtopia-2026-wrap-up/", "article"),
    ("Telegram", "https://t.me/s/telegram", "preview"),
    ("Apple Newsroom", "https://www.apple.com/newsroom/2026/12/apple-reveals-the-winners-of-the-2026-app-store-awards/", "article"),
]


SUPPLEMENTARY_SAMPLES = [
    ('YouTube Channel', 'https://www.youtube.com/@NASA', 'preview'),
    ('Bing Sundial', 'https://www.bing.com/search?q=sundial', 'search'),
    ('Amazon Book', 'https://www.amazon.com/dp/0143127748', 'preview'),
    ('LinkedIn Mozilla', 'https://www.linkedin.com/company/mozilla/', 'preview'),
    ('Twitch NASA', 'https://www.twitch.tv/nasa/about', 'preview'),
    ('Pinterest Help', 'https://help.pinterest.com/en/article/boards', 'article'),
    ('Pinterest Guide', 'https://guide.pinterest.com/design/math-symbol-font/', 'article'),
    ('Fandom Minecraft', 'https://minecraft.fandom.com/wiki/Crafting', 'article|preview'),
    ('Merriam-Webster', 'https://www.merriam-webster.com/dictionary/sundial', 'article|preview'),
    ('Cambridge Dictionary', 'https://dictionary.cambridge.org/dictionary/english/sundial', 'article|preview'),
    ('Wiktionary', 'https://en.wiktionary.org/wiki/sundial', 'article|preview'),
    ('PyPI', 'https://pypi.org/project/requests/', 'article|preview'),
    ('npm', 'https://www.npmjs.com/package/react', 'article|preview'),
    ('crates.io', 'https://crates.io/crates/serde', 'article|preview'),
    ('Mozilla Support', 'https://support.mozilla.org/en-US/kb/keyboard-shortcuts-perform-firefox-tasks-quickly', 'article'),
    ('Apple Support', 'https://support.apple.com/guide/mac-help/welcome/mac', 'article|preview'),
    ('Google Developers', 'https://developers.google.com/search/docs/fundamentals/seo-starter-guide', 'article'),
    ('Cloudflare Docs', 'https://developers.cloudflare.com/fundamentals/', 'article'),
    ('OpenStreetMap', 'https://www.openstreetmap.org/about', 'article'),
    ('NASA Science', 'https://science.nasa.gov/blogs/webb/2024/05/30/nasas-james-webb-space-telescope-finds-most-distant-known-galaxy/', 'article'),
    ('Hacker News', 'https://news.ycombinator.com/item?id=8863', 'preview'),
    ('Stack Overflow', 'https://stackoverflow.com/questions/1789945/how-to-check-whether-a-string-contains-a-substring-in-javascript', 'preview'),
    ('Python Discourse', 'https://discuss.python.org/t/add-a-packaging-category/353', 'preview'),
    ('MDN', 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Grammar_and_types', 'article'),
    ('GitHub README', 'https://github.com/psf/requests', 'article'),
    ('Python Docs', 'https://docs.python.org/3/tutorial/introduction.html', 'article'),
    ('W3Schools', 'https://www.w3schools.com/js/js_intro.asp', 'article'),
    ('GeeksforGeeks', 'https://www.geeksforgeeks.org/python/python-programming-language-tutorial/', 'article'),
    ('BBC News', 'https://www.bbc.com/news', 'headlines'),
    ('Allrecipes', 'https://www.allrecipes.com/recipe/21014/good-old-fashioned-pancakes/', 'article'),
    ('wikiHow', 'https://www.wikihow.com/Make-a-Paper-Airplane', 'article'),
    ('Goodreads', 'https://www.goodreads.com/book/show/13496.A_Game_of_Thrones', 'article'),
    ('NPR Science', 'https://www.npr.org/sections/science/', 'headlines'),
    ('Al Jazeera News', 'https://www.aljazeera.com/news/', 'headlines'),
    ('CNN World', 'https://www.cnn.com/world', 'headlines'),
    ('Reuters World', 'https://www.reuters.com/world/', 'headlines'),
    ('The Verge', 'https://www.theverge.com/', 'headlines'),
    ('Ars Technica', 'https://arstechnica.com/', 'headlines'),
    ('New York Times Science', 'https://www.nytimes.com/section/science', 'headlines'),
]


def check_live_samples(driver):
    names = os.environ.get('PAPER_WINDOW_SAMPLES')
    samples = [sample for sample in SAMPLES + SUPPLEMENTARY_SAMPLES if sample[0] in names.split(',')] if names else SAMPLES
    if not samples:
        raise ValueError('No matching public sample names')
    driver.request("/timeouts", {"pageLoad": 20000})
    driver.request("/window/rect", {"width": 1280, "height": 800})
    for name, url, expected in samples:
        source = driver.request("/window")
        try:
            driver.request('/url', {'url': 'about:blank'})
            driver.request("/url", {"url": url})
            host = until(lambda: driver.run("return location.hostname && document.readyState !== 'loading' && location.hostname"))
            try:
                until(lambda: driver.run("return document.readyState === 'complete'"))
            except AssertionError:
                # Some sites continue loading optional resources after the public content appears.
                pass
            attempt = 0
            while True:
                driver.view()
                result = driver.run("""return {
                    kind: document.querySelector('#view').dataset.kind,
                    title: document.querySelector('main h1').textContent,
                    count: document.querySelectorAll('main article p,.results li').length,
                    notice: document.querySelector('main .notice')?.textContent,
                    host: document.querySelector('.source-name')?.textContent
                }""")
                if result.get('host') != host:
                    raise AssertionError('Guest View source does not match the active page')
                if name != 'DuckDuckGo' or attempt == 3 or result.get('notice') != 'No supported, readable article or post was found on this page.':
                    break
                # Search cards can be below a public video carousel. Do not act on prompts.
                driver.back_to_source(source)
                driver.run('window.scrollBy(0, Math.round(innerHeight * .8))')
                attempt += 1
            matches = result['kind'] in expected.split('|') and (
                result['kind'] == 'unavailable' or result['count'] > 0)
            status = 'MATCH' if matches else 'OBSERVED'
            if matches and result['kind'] == 'unavailable':
                status = 'UNAVAILABLE'
            print(status, name, result, flush=True)
        except Exception as error:
            print('ERROR', name, str(error)[:160], flush=True)
        finally:
            driver.request('/moz/context', {'context': 'content'})
            for handle in driver.request('/window/handles'):
                if handle != source:
                    driver.switch(handle)
                    driver.request('/window', method='DELETE')
            driver.switch(source)
