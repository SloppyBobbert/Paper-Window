"""Read-only public smoke samples. Results can change with the live sites."""

import os
import re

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


EXPANDED_RANK_SAMPLES = [
    ('Discord Safety', 'https://discord.com/safety', 'article'),
    ('eBay', 'https://www.ebay.com/sch/i.html?_nkw=origami+paper', 'search'),
    ('Amazon India', 'https://www.amazon.in/dp/B06XW45PMR', 'preview'),
    ('Threads', 'https://www.threads.com/@nasa', 'article|preview'),
    ('Spotify', 'https://www.spotify.com/us/safetyandprivacy/', 'article'),
    ('IMDb', 'https://www.imdb.com/title/tt0111161/', 'preview'),
    ('Ozon', 'https://www.ozon.ru/search/?text=origami', 'search'),
    ('Walmart', 'https://www.walmart.com/search?q=origami+paper', 'search'),
    ('Instructure', 'https://www.instructure.com/canvas', 'article'),
    ('Roblox', 'https://about.roblox.com/', 'article'),
    ('AliExpress', 'https://www.aliexpress.com/w/wholesale-origami-paper.html', 'search'),
    ('Booking', 'https://www.booking.com/', 'article'),
    ('Amazon Japan', 'https://www.amazon.co.jp/dp/B06XW45PMR', 'preview'),
    ('Etsy', 'https://www.etsy.com/search?q=origami+paper', 'search'),
    ('BBC UK', 'https://www.bbc.co.uk/news', 'headlines'),
    ('Office', 'https://www.office.com/', 'article'),
    ('BBC News', 'https://www.bbc.com/news', 'headlines'),
    ('Docomo', 'https://www.docomo.ne.jp/english/', 'article'),
    ('Disney Plus', 'https://www.disneyplus.com/', 'article'),
    ('PayPal Security', 'https://www.paypal.com/us/security', 'article'),
    ('Yandex Portal', 'https://ya.ru/', 'unavailable'),
    ('YouTube Music', 'https://music.youtube.com/', 'unavailable'),
    ('Amazon Germany', 'https://www.amazon.de/dp/B06XW45PMR', 'preview'),
    ('Indeed', 'https://www.indeed.com/jobs?q=library', 'search'),
    ('Adobe Help', 'https://helpx.adobe.com/photoshop/get-started.html', 'article'),
    ('Rakuten', 'https://search.rakuten.co.jp/search/mall/origami/', 'search'),
    ('Telegram FAQ', 'https://telegram.org/faq', 'article'),
    ('VK Video', 'https://vkvideo.ru/', 'unavailable'),
    ('MSN News', 'https://www.msn.com/en-us/news', 'headlines'),
    ('USPS', 'https://www.usps.com/ship/letters.htm', 'article'),
    ('DeepSeek', 'https://www.deepseek.com/', 'article'),
    ('Cricbuzz', 'https://www.cricbuzz.com/cricket-news', 'headlines'),
    ('DCInside', 'https://www.dcinside.com/', 'headlines'),
    ('OK', 'https://ok.ru/', 'unavailable'),
    ('Amazon UK', 'https://www.amazon.co.uk/dp/B06XW45PMR', 'preview'),
    ('Flipkart', 'https://www.flipkart.com/search?q=origami+paper', 'search'),
    ('DeepSeek Chat', 'https://chat.deepseek.com/', 'unavailable'),
    ('Douyin', 'https://www.douyin.com/', 'unavailable'),
    ('Prime Video', 'https://www.primevideo.com/', 'unavailable'),
    ('Rutube', 'https://rutube.ru/', 'unavailable'),
    ('Zillow Research', 'https://www.zillow.com/research/', 'headlines'),
    ('Messenger', 'https://www.messenger.com/', 'article'),
    ('Cricinfo', 'https://www.cricinfo.com/', 'headlines'),
    ('Namu Wiki', 'https://namu.wiki/w/%ED%95%B4%EC%8B%9C%EA%B3%84', 'article'),
]


SUPPLEMENTARY_SAMPLES = [
    ('Spotify Help', 'https://support.spotify.com/us/article/what-is-spotify/', 'article'),
    ('Disney Plus Help', 'https://help.disneyplus.com/', 'article'),
    ('eBay Seller Center', 'https://www.ebay.com/sellercenter/', 'article'),
    ('Roblox Privacy', 'https://www.roblox.com/info/privacy', 'article'),
    ('Walmart Corporate', 'https://corporate.walmart.com/about', 'article'),
    ('Etsy Help', 'https://help.etsy.com/hc/en-us/articles/115015672808-How-to-Open-an-Etsy-Shop', 'article'),
    ('IMDb Conditions', 'https://www.imdb.com/conditions', 'article'),
    ('YouTube About', 'https://www.youtube.com/intl/en/about/', 'article'),
    ('LinkedIn Help', 'https://www.linkedin.com/help/linkedin', 'article'),
    ('Prime Video Help', 'https://www.primevideo.com/help', 'article'),
    ('Spotify Company', 'https://newsroom.spotify.com/company-info/', 'article'),
    ('DeepSeek Docs', 'https://api-docs.deepseek.com/', 'article'),
    ('Docomo Support', 'https://www.docomo.ne.jp/english/support/', 'article'),
    ('Booking About', 'https://www.booking.com/content/about.html', 'article'),
    ('Instructure Resources', 'https://www.instructure.com/resources', 'article|headlines'),
    ('Roblox About', 'https://www.roblox.com/info/about-us', 'article'),
    ('Amazon UK Help', 'https://www.amazon.co.uk/gp/help/customer/display.html', 'article'),
    ('Amazon Germany Help', 'https://www.amazon.de/gp/help/customer/display.html', 'article'),
    ('Indeed Career Advice', 'https://www.indeed.com/career-advice/career-development', 'headlines'),
    ('Walmart Help', 'https://www.walmart.com/help', 'article'),
    ('eBay Help', 'https://www.ebay.com/help/home', 'article'),
    ('Etsy Terms', 'https://www.etsy.com/legal/terms-of-use', 'article'),
    ('IMDb Press Room', 'https://www.imdb.com/pressroom/', 'article'),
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
    ('Mozilla Support', 'https://support.mozilla.org/en-US/kb/keyboard-shortcuts-perform-firefox-tasks-quickly', 'restricted'),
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
    ranked = SAMPLES + EXPANDED_RANK_SAMPLES
    samples = [sample for sample in ranked + SUPPLEMENTARY_SAMPLES if sample[0] in names.split(',')] if names else ranked
    if not samples:
        raise ValueError('No matching public sample names')
    driver.request("/timeouts", {"pageLoad": 20000})
    driver.request("/window/rect", {"width": 1280, "height": 800})
    for name, url, expected in samples:
        source = driver.request("/window")
        try:
            driver.request('/url', {'url': 'about:blank'})
            driver.request("/url", {"url": url})
            until(lambda: driver.run("return location.hostname && document.readyState !== 'loading'"))
            try:
                until(lambda: driver.run("return document.readyState === 'complete'"))
            except AssertionError:
                # Some sites continue loading optional resources after the public content appears.
                pass
            attempt = 0
            restricted = False
            while True:
                active = driver.run('return {origin:location.origin,host:location.hostname,path:location.pathname}')
                driver.view()
                result = driver.run("""const source=document.querySelector('main footer a');
                return {
                    kind: document.querySelector('#view').dataset.kind,
                    title: document.querySelector('main h1').textContent,
                    count: document.querySelectorAll('main article p,.results li').length,
                    code: document.querySelectorAll('main article pre').length,
                    headings: document.querySelectorAll('main article h2,main article h3').length,
                    notice: document.querySelector('main .notice')?.textContent,
                    host: document.querySelector('.source-name')?.textContent,
                    sourceOrigin: source?.origin,
                    sourcePath: source?.pathname
                }""")
                source_origin = result.pop('sourceOrigin', None)
                source_path = result.pop('sourcePath', None)
                # Firefox does not permit extension scripts on this Mozilla domain.
                restricted = (expected == 'restricted' and active['host'] == 'support.mozilla.org' and
                    result['kind'] == 'unavailable' and not result.get('host') and not source_origin and not source_path and
                    result.get('notice') == 'Guest View could not read this tab. Open a web page and try again.')
                if restricted:
                    break
                expected_paths = {'/'} if result['kind'] == 'search' else {active['path']}
                if product := re.search(r'(?:^|/)dp/([a-z0-9]{10})(?:/|$)', active['path'], re.I):
                    expected_paths.add('/dp/' + product[1].upper())
                if result.get('host') != active['host'] or source_origin != active['origin'] or source_path not in expected_paths:
                    raise AssertionError('Guest View source does not match the active page')
                if name != 'DuckDuckGo' or attempt == 3 or result.get('notice') != 'No supported, readable article or post was found on this page.':
                    break
                # Search cards can be below a public video carousel. Do not act on prompts.
                driver.back_to_source(source)
                driver.run('window.scrollBy(0, Math.round(innerHeight * .8))')
                attempt += 1
            matches = result['kind'] in expected.split('|') and (
                result['kind'] == 'unavailable' or result['count'] + result['code'] > 0)
            status = 'RESTRICTED' if restricted else 'MATCH' if matches else 'OBSERVED'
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
