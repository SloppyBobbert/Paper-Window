"""Check the built add-on through the Firefox toolbar in a fresh profile."""

import functools
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from tempfile import gettempdir
from urllib.error import HTTPError
from urllib.request import Request, urlopen


ROOT = Path(__file__).resolve().parents[1]
ACTION = ("#paper-window_local-browser-action .webextension-browser-action, "
          "#paper-window_local-browser-action.webextension-browser-action")


def until(check):
    for _ in range(80):
        result = check()
        if result:
            return result
        time.sleep(0.125)
    raise AssertionError("Timed out waiting for Firefox")


class Driver:
    def __init__(self, port):
        self.url = f"http://127.0.0.1:{port}"
        self.session = ""

    def request(self, path, data=None, *, method=None):
        payload = None if data is None else json.dumps(data).encode()
        request = Request(self.url + self.session + path, payload,
                          {"Content-Type": "application/json"}, method=method)
        try:
            with urlopen(request, timeout=30) as response:
                return json.load(response)["value"]
        except HTTPError as error:
            raise AssertionError(error.read().decode()) from error

    def run(self, script):
        return self.request("/execute/sync", {"script": script, "args": []})

    def switch(self, handle):
        self.request("/window", {"handle": handle})

    def element(self, selector):
        return next(iter(self.request("/element", {"using": "css selector", "value": selector}).values()))

    def click(self, selector):
        self.request(f"/element/{self.element(selector)}/click", {})

    def press(self, selector, key):
        self.request(f"/element/{self.element(selector)}/value", {"text": key})

    def new_window(self, previous):
        handle = until(lambda: next((h for h in self.request("/window/handles") if h not in previous), None))
        self.switch(handle)

    def click_action(self):
        self.request("/moz/context", {"context": "chrome"})
        until(lambda: self.run(f"return !!document.querySelector('{ACTION}')?.getBoundingClientRect().width"))
        self.click(ACTION)
        self.request("/moz/context", {"context": "content"})

    def view(self, *, website=False):
        source = self.request("/window")
        previous = self.request("/window/handles")
        self.click_action()
        self.new_window(previous)
        until(lambda: self.run("return location.protocol === 'moz-extension:' && !!document.querySelector('#view h1')?.textContent && !document.querySelector('#view').hasAttribute('aria-busy')"))
        if not website and self.run("return document.querySelector('#view').hidden"):
            self.click('#reader-mode')
        return source

    def back_to_source(self, handle):
        self.request("/window", method="DELETE")
        self.switch(handle)


def check_website_view(driver, base):
    driver.request('/url', {'url': base + '/website.html'})
    original = driver.run('return document.body.innerHTML')
    source = driver.view(website=True)
    assert driver.run("return document.querySelector('#website-mode')?.getAttribute('aria-pressed')") == 'true'
    assert driver.run("return document.querySelector('#view').hidden")
    site = "const site = document.querySelector('#website').shadowRoot; "
    assert driver.run(site + "return getComputedStyle(site.querySelector('h1')).color") == 'rgb(23, 65, 106)'
    assert driver.run(site + "return getComputedStyle(site.querySelector('section')).display") == 'grid'
    assert driver.run(site + "return getComputedStyle(site.querySelector('section')).columnGap") == '20px'
    assert driver.run(site + "return getComputedStyle(site.querySelector('main')).backgroundColor") == 'rgb(255, 238, 221)'
    assert driver.run(site + "return site.querySelector('strong').textContent") == 'local recipes'
    assert not driver.run(site + "return !!site.querySelector('script, style, iframe, form, input, [onclick], [srcset]')")
    html = driver.run(site + 'return site.innerHTML')
    for excluded in ['secret', 'private', 'Hidden draft', 'Clipped draft', 'Covered draft', 'Private field', 'javascript:', 'sourceOnly']:
        assert excluded not in html, excluded
    assert driver.run(site + "return [...site.querySelectorAll('a')].map(a => a.href)") == [
        base + '/pin/rosemary/', base + '/article.html?page=2']
    assert until(lambda: driver.run(site + "return site.querySelector('img').naturalWidth")) == 480
    zoom = next(iter(driver.run(site + "return site.querySelector('button')").values()))
    driver.request(f'/element/{zoom}/click', {})
    assert driver.run("return !!document.querySelector('dialog:modal img')")
    driver.press('dialog:modal', '\ue00c')
    assert not driver.run("return !!document.querySelector('dialog:modal')")
    driver.click('#reader-mode')
    assert driver.run("return !document.querySelector('#view').hidden && document.querySelector('#website').hidden")
    assert 'Browse local recipes' in driver.run('return document.body.innerText')
    driver.click('#website-mode')
    assert driver.run("return !document.querySelector('#website').hidden")
    previous = driver.request('/window/handles')
    website_tab = driver.request('/window')
    link = next(iter(driver.run(site + "return site.querySelector('a')").values()))
    driver.request(f'/element/{link}/click', {})
    driver.new_window(previous)
    until(lambda: driver.run('return location.href') == base + '/pin/rosemary/')
    driver.back_to_source(website_tab)
    driver.back_to_source(source)
    assert driver.run('return document.body.innerHTML') == original
    driver.run("document.querySelector('main').style.pointerEvents='none'")
    source = driver.view(website=True)
    assert driver.run("return document.querySelector('#modes').hidden && !document.querySelector('#view').hidden")
    assert driver.run("return document.querySelector('#view h1').textContent") == 'Harbor Journal'
    driver.back_to_source(source)
    print('PASS: Website View layout, filtered HTML, zoom, public links, and Reader View switch', flush=True)


def check_website_layout(driver, base):
    original = driver.request('/window/rect')
    measure = """
      const host = document.querySelector('#website');
      const root = host ? host.shadowRoot : document;
      const top = host?.getBoundingClientRect().top ?? 0;
      const nodes = [...root.querySelectorAll('h1, section, article, img, p, strong')];
      const afterForm = [...root.querySelectorAll('a, span')].find(el => el.textContent === 'Bad link');
      if (afterForm) nodes.push(afterForm);
      return nodes.map(node => {
        const r = node.getBoundingClientRect();
        return [r.left, r.top - top, r.width, r.height].map(Math.round);
      });
    """
    try:
        for width in (1280, 390):
            driver.request('/window/rect', {'width': width, 'height': 840})
            for page in ('website.html', 'layout.html'):
                driver.request('/url', {'url': base + '/' + page})
                expected = driver.run(measure)
                source = driver.view(website=True)
                actual = driver.run(measure)
                assert actual == expected, (page, width, expected, actual)
                driver.back_to_source(source)

        # Enlarge only the visible 360 x 300 region of the 480 x 300 image.
        driver.run("document.querySelector('img').style.cssText = 'width:120px;height:100px;object-fit:cover'")
        source = driver.view(website=True)
        site = "const site = document.querySelector('#website').shadowRoot; "
        image = "site.querySelector('article:first-child img')"
        assert until(lambda: driver.run(site + f'return {image}?.naturalWidth')) == 360
        assert driver.run(site + f'return {image}.naturalHeight') == 300
        zoom = next(iter(driver.run(site + "return site.querySelector('button')").values()))
        driver.request(f'/element/{zoom}/click', {})
        assert until(lambda: driver.run("return document.querySelector('dialog:modal img').naturalWidth")) == 360
        driver.back_to_source(source)
    finally:
        driver.request('/window/rect', original)
    print('PASS: Website View matches desktop and narrow source geometry', flush=True)


def check_guest_control_and_preview(driver, base):
    # 1. Promotional signup modal with explicit "Not now" control: dismiss in-place, no new tab.
    driver.request("/url", {"url": base + "/article.html?newsletter"})
    previous = driver.request("/window/handles")
    assert driver.run("return document.querySelector('dialog').matches(':modal')")
    driver.click_action()
    until(lambda: driver.run("return !document.querySelector('dialog').open"))
    assert driver.request("/window/handles") == previous

    # Second click on the now-unblocked article opens Guest View cleanly.
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "article"
    assert driver.run("return document.querySelector('h1').textContent") == "Harbor ferry service"
    driver.back_to_source(source)

    # 2. Explicitly labeled excerpt stays a Preview and excludes hidden/clipped text.
    driver.request("/url", {"url": base + "/preview.html"})
    source = driver.view(website=True)
    assert driver.run("return document.querySelector('#website').shadowRoot.textContent.trim()") == 'Work on the east pier starts Friday.'
    driver.click('#reader-mode')
    assert driver.run("return document.querySelector('#view').dataset.kind") == "preview"
    assert driver.run("return document.querySelector('.label').textContent") == "Preview"
    assert driver.run("return [...document.querySelectorAll('article p')].map(p => p.textContent)") == [
        "Work on the east pier starts Friday."]
    assert "Hidden draft" not in driver.run("return document.body.innerText")
    assert "Clipped draft" not in driver.run("return document.body.innerText")
    assert driver.run("return document.querySelector('footer a').href") == base + "/preview.html"
    driver.back_to_source(source)
    print("PASS: guest control dismissal, preview excerpt, hidden and clipped text excluded", flush=True)


def check_board_and_pin_flow(driver, base):
    # Public board interrupted by a promotional signup dialog without a close control.
    driver.request("/url", {"url": base + "/board.html?promotion"})
    original = driver.run("return document.body.innerHTML")
    source = driver.view(website=True)
    site = "const site = document.querySelector('#website').shadowRoot; "
    assert driver.run(site + "return [...site.querySelectorAll('img')].map(i => i.alt)") == [
        'Rosemary crackers', 'Cranberry tartlets']
    assert driver.run(site + "return site.querySelector('a img')?.closest('a').href") == base + '/pin/rosemary/'
    assert 'Sign up' not in driver.run(site + 'return site.textContent')
    driver.click('#reader-mode')
    board_view = driver.request("/window")
    assert driver.run("return document.querySelector('#view').dataset.kind") == "board"
    assert driver.run("return document.querySelector('h1').textContent") == "Holiday appetizers"
    assert driver.run("return [...document.querySelectorAll('.cards img')].map(i => i.alt)") == [
        "Rosemary crackers", "Cranberry tartlets"]
    assert driver.run("return [...document.querySelectorAll('.cards a')].map(a => [a.textContent, a.href])") == [
        ["Open pin", base + "/pin/rosemary/"]]

    # Keyboard lightbox enlargement, navigation, Escape close, and focus restoration.
    driver.press(".cards button", "\ue007")  # Enter
    assert driver.run("return document.querySelector('dialog').matches(':modal')")
    assert until(lambda: driver.run("return document.querySelector('dialog img').naturalWidth")) == 480
    assert driver.run("return getComputedStyle(document.querySelector('.lightbox-nav')).display") == "flex"
    assert driver.run("return document.activeElement === document.querySelector('dialog')")
    driver.press("dialog", "\ue00c")  # Escape
    assert not driver.run("return document.querySelector('dialog').open")
    assert driver.run("return document.activeElement === document.querySelector('.cards button')")
    assert driver.run("return getComputedStyle(document.activeElement).outlineStyle") == "solid"

    # Follow real pin link -> click toolbar button -> inspect image, caption, and outbound source link.
    previous = driver.request("/window/handles")
    driver.click(".cards a")
    driver.new_window(previous)
    until(lambda: driver.run("return document.readyState === 'complete' && location.pathname === '/pin/rosemary/'"))
    pin = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "pin"
    assert driver.run("return document.querySelector('h1').textContent") == "Rosemary crackers"
    assert "Serve these rosemary crackers" in driver.run("return document.body.innerText")
    assert until(lambda: driver.run("return document.querySelector('.pin-image-button img').naturalWidth")) == 480
    links = driver.run("return [...document.querySelectorAll('.actions-row a')].map(a => a.href)")
    assert links == ["https://example.org/recipes/rosemary-crackers", base + "/pin/rosemary/"]
    driver.back_to_source(pin)
    # Multiline caption extraction preserves <br>, display:block, and <pre> breaks while omitting blurred/clipped children.
    driver.run("""
      document.querySelector('[data-caption]').innerHTML =
        'Line one<br>Line two' +
        '<span style="display:block">Block one</span><span style="display:block">Block two</span>' +
        '<pre style="margin:0">Pre one\\nPre two</pre>' +
        '<span style="filter:blur(4px)">Blurred secret</span>' +
        '<span style="display:inline-block;overflow:hidden;width:0;height:18px">Clipped secret</span>';
    """)
    pin_multiline = driver.view()
    pin_text = driver.run("return document.querySelector('.pin-caption').innerText")
    assert "Line one\nLine two\nBlock one\nBlock two\nPre one\nPre two" in pin_text
    assert "Blurred secret" not in pin_text
    assert "Clipped secret" not in pin_text
    driver.back_to_source(pin_multiline)
    # Whole-word kind-tag deduplication: "Pinwheel crackers" keeps "Pin", unlike "Post by ...".
    driver.run("document.querySelector('h1').textContent = 'Pinwheel crackers'")
    pin_prefix = driver.view()
    assert driver.run("return document.querySelector('.pin-details .kind-tag')?.textContent") == "Pin"
    driver.back_to_source(pin_prefix)
    driver.request("/window", method="DELETE")
    driver.switch(board_view)
    driver.back_to_source(source)

    # Original board page remains untouched.
    assert driver.run("return document.body.innerHTML") == original
    assert driver.run("return !document.querySelector('#promotion').hidden")

    # Single-enlargeable-card board hides lightbox prev/next controls cleanly.
    driver.run("document.querySelectorAll('main article')[1]?.remove()")
    single_board = driver.view()
    driver.press(".cards button", "\ue007")  # Enter
    assert driver.run("return document.querySelector('dialog').matches(':modal')")
    assert driver.run("return document.querySelector('.lightbox-nav').hidden")
    assert driver.run("return getComputedStyle(document.querySelector('.lightbox-nav')).display") == "none"
    driver.press("dialog", "\ue00c")  # Escape
    driver.back_to_source(single_board)

    # A visible pin link still works when the thumbnail cannot be copied.
    driver.request("/url", {"url": base + "/board.html?link-only"})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "board"
    assert driver.run("return document.querySelector('.cards p').textContent") == "Rosemary crackers recipe"
    assert not driver.run("return !!document.querySelector('.cards img, .cards button, dialog')")
    link_view = driver.request("/window")
    previous = driver.request("/window/handles")
    driver.click(".cards a")
    driver.new_window(previous)
    until(lambda: driver.run("return location.href") == base + "/pin/rosemary/")
    driver.back_to_source(link_view)
    driver.back_to_source(source)

    # Neither a native sign-in modal nor a site-specific full-page wall exposes the board.
    for query in ("required", "wall"):
        driver.request("/url", {"url": base + "/board.html?" + query})
        original = driver.run("return document.body.innerHTML")
        source = driver.view()
        assert driver.run("return document.querySelector('#view').dataset.kind") == "unavailable"
        assert driver.run("return document.querySelector('#view').dataset.reason") == "signin"
        assert driver.run("return document.querySelector('h1').textContent") == "Sign-in required"
        assert not driver.run("return !!document.querySelector('.cards')")
        assert driver.run("return document.querySelector('#modes').hidden && !document.querySelector('#website').shadowRoot")
        driver.back_to_source(source)
        assert driver.run("return document.body.innerHTML") == original
        selector = "#required:modal" if query == "required" else "#signup-wall:not([hidden])"
        assert driver.run(f"return !!document.querySelector('{selector}')")
    print("PASS: board-to-pin links with and without thumbnails, keyboard lightbox, and sign-in refusal", flush=True)


def check_article_and_session_expiry(driver, base):
    driver.request("/url", {"url": base + "/article.html"})
    source_html = driver.run("return document.body.innerHTML")
    scroll = driver.run("window.scrollTo(0, document.body.scrollHeight); return scrollY")
    assert scroll > 0
    source = driver.view()
    assert driver.run("return document.querySelector('h1').textContent") == "Harbor ferry service"
    assert driver.run("return [...document.querySelectorAll('main article p')].map(p => p.textContent)") == [
        "The harbor ferry will start on Friday.", "Ferries will run every hour.", "Buy tickets at the dock."]
    assert driver.run("return document.querySelector('footer a').href") == base + "/article.html"
    assert "By Sam Lee" in driver.run("return document.body.innerText")
    driver.request("/refresh", {})
    until(lambda: driver.run("return document.querySelector('h1')?.textContent === 'Guest View unavailable'"))
    assert "harbor ferry" not in driver.run("return document.body.innerText")
    driver.back_to_source(source)
    assert driver.run("return document.body.innerHTML") == source_html
    assert driver.run("return scrollY") == scroll
    print("PASS: public article fallback, one-use session expiry, and untouched source page", flush=True)


def check_prompt_regressions_and_privacy(driver, base):
    sensitive = "&token=TOKEN_SECRET&password=PASSWORD_SECRET&email=EMAIL_SECRET&redirect=REDIRECT_SECRET#FRAGMENT_SECRET"
    cases = [(mode, True) for mode in ["public", "signin", "subscribe", "signup", "signup_empty"]]
    cases += [("public", False), ("signin", False)]
    for mode, safe_routing in cases:
        routing = "&id=42&page=2&lang=en" if safe_routing else "&id=ID_SECRET&page=PAGE_SECRET&lang=LANG_SECRET"
        path = "/regressions.html?case=" + mode + routing + sensitive
        driver.request("/url", {"url": base + path})
        until(lambda: driver.run("return location.href === " + json.dumps(base + path) +
                                 " && document.body.dataset.fixtureReady === " + json.dumps(mode)))
        original = driver.run("return document.body.innerHTML")
        source = driver.view()
        content = driver.run("return document.body.innerText")
        expected_source = base + "/regressions.html" + ("?id=42&page=2&lang=en" if safe_routing else "")
        assert driver.run("return document.querySelector('main a[href]').href") == expected_source
        html = driver.run("return document.documentElement.outerHTML")
        for secret in ["TOKEN_SECRET", "PASSWORD_SECRET", "EMAIL_SECRET", "REDIRECT_SECRET", "FRAGMENT_SECRET",
                       "ID_SECRET", "PAGE_SECRET", "LANG_SECRET"]:
            assert secret not in html
        kind = driver.run("return document.querySelector('#view').dataset.kind")
        if mode in ["signin", "subscribe"]:
            assert kind == "unavailable"
            assert driver.run("return document.querySelector('#view').dataset.reason") == "signin"
            assert driver.run("return document.querySelector('h1').textContent") == "Sign-in required"
            assert "Readable public paragraph." not in content
        elif mode == "signup":
            # Positive regression: promotional signup prompt coexists with usable public content.
            assert kind == "preview"
            assert driver.run("return [...document.querySelectorAll('article p')].map(p => p.textContent)") == [
                "Readable public paragraph."]
            assert "Article text beneath" not in content
            snapshot = driver.run("return document.querySelector('#website').shadowRoot.textContent")
            assert 'Readable public paragraph.' in snapshot and 'Article text beneath' not in snapshot
        elif mode == "signup_empty":
            # Negative regression: signup prompt on a page with no usable guest content.
            assert kind == "unavailable"
            assert driver.run("return document.querySelector('h1').textContent") == "Guest View unavailable"
            assert not driver.run("return !!document.querySelector('article')")
        else:
            assert kind == "article"
            assert "Readable public paragraph." in content
        driver.back_to_source(source)
        assert driver.run("return document.body.innerHTML") == original
        assert driver.run("return location.href") == base + path
    print("PASS: positive/negative signup regressions, sign-in/subscribe refusals, and URL privacy", flush=True)


def check_main_sites_regressions(driver, base):
    # Reddit <shreddit-post>: clipped preview -> expand -> full article.
    driver.request("/url", {"url": base + "/r/cooking/comments/galley/?js_challenge=1&token=SECRET"})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "preview"
    assert driver.run("return document.querySelector('h1').textContent") == "Galley kitchen setup"
    assert driver.run("return document.querySelector('.byline').textContent") == "r/Cooking · u/tester"
    assert driver.run("return document.querySelector('footer a').href") == base + "/r/cooking/comments/galley/"
    driver.back_to_source(source)
    driver.click("shreddit-post button")
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "article"
    assert driver.run("return document.querySelector('.kind-tag').textContent") == "Post"
    assert driver.run("return [...document.querySelectorAll('article p')].map(p => p.textContent)") == [
        "Everything is within one arm reach.", "Cleanup takes five minutes."]
    driver.back_to_source(source)

    # Instagram-style modal with SVG aria-label="Close" + TikTok profile extraction.
    driver.request("/url", {"url": base + "/@nasa/?prompt"})
    previous = driver.request("/window/handles")
    assert driver.run("return !document.querySelector('#ig-style-modal').hidden")
    driver.click_action()
    until(lambda: driver.run("return document.querySelector('#ig-style-modal').hidden"))
    assert driver.request("/window/handles") == previous
    source = driver.view()
    assert driver.run("return document.querySelector('h1').textContent") == "NASA"
    assert driver.run("return document.querySelector('.byline').textContent") == "@nasa"
    assert driver.run("return [...document.querySelectorAll('article p')].map(p => p.textContent)") == [
        "Making the seemingly impossible, possible."]
    driver.back_to_source(source)

    # An empty caption container must not hide a readable caption.
    video_url = base + "/@nasa/video/1234/"
    driver.request("/url", {"url": video_url + "?share_token=private#section"})
    original = driver.run("return document.body.innerHTML")
    source = driver.view()
    assert driver.run("return document.querySelector('.kind-tag')?.textContent") == "Video"
    assert driver.run("return document.querySelector('h1').textContent") == "NASA"
    assert driver.run("return [...document.querySelectorAll('article p')].map(p => p.textContent)") == [
        "The crew tests cameras for the next orbit."]
    assert driver.run("return document.querySelector('footer a').href") == video_url
    driver.back_to_source(source)
    assert driver.run("return document.body.innerHTML") == original

    # An optional dismissal can reveal a birthday check that must stay open.
    driver.request("/url", {"url": base + "/@nasa/?age"})
    previous = driver.request("/window/handles")
    driver.click_action()
    until(lambda: driver.run("return !document.querySelector('#login-modal').hidden"))
    assert driver.request("/window/handles") == previous
    original = driver.run("return document.body.innerHTML")
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.reason") == "signin"
    assert "Making the seemingly impossible" not in driver.run("return document.body.innerText")
    driver.back_to_source(source)
    assert driver.run("return document.body.innerHTML") == original
    assert driver.run("return !document.querySelector('#login-modal').hidden")

    # NYT-style free article vs #gateway-content subscription wall.
    driver.request("/url", {"url": base + "/news-gateway.html"})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "article"
    assert driver.run("return document.querySelector('h1').textContent") == "City opens new footbridge"
    assert driver.run("return document.querySelector('.byline').textContent") == "By Alex Lin"
    driver.back_to_source(source)
    driver.request("/url", {"url": base + "/news-gateway.html?gateway"})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "unavailable"
    assert driver.run("return document.querySelector('#view').dataset.reason") == "signin"
    assert "footbridge" not in driver.run("return document.body.innerText")
    driver.back_to_source(source)

    # Reddit <auth-flow-modal> shadow-DOM close control & X tweet [data-testid="app-bar-close"] dismissal.
    driver.request("/url", {"url": base + "/r/cooking/comments/galley/"})
    driver.run("""
      const modal = document.createElement('auth-flow-modal');
      modal.setAttribute('style', 'position:fixed;inset:12%;background:white;z-index:99;padding:24px');
      const sr = modal.attachShadow({mode: 'open'});
      sr.innerHTML = '<p>Sign Up. By continuing, you agree to our User Agreement.</p><button aria-label="close">Close</button>';
      sr.querySelector('button').onclick = () => modal.remove();
      document.body.append(modal);
    """)
    assert driver.run("return !!document.querySelector('auth-flow-modal')")
    driver.click_action()
    until(lambda: driver.run("return !document.querySelector('auth-flow-modal')"))

    driver.request("/url", {"url": base + "/preview.html"})
    driver.run("""
      document.body.innerHTML =
        '<article data-testid="tweet"><div data-testid="tweetText">Europa Clipper flyby update.</div></article>' +
        '<div role="dialog" aria-modal="true" style="position:fixed;inset:12%;background:white;padding:24px">' +
        '<h2>Join X today</h2><button data-testid="app-bar-close" aria-label="Close" onclick="this.parentElement.remove()">X</button></div>';
    """)
    driver.click_action()
    until(lambda: driver.run("return !document.querySelector('[role=dialog]')"))
    driver.run("history.replaceState(null, '', '/NASA/status/123456789')")
    x_source = driver.view()
    assert driver.run("return document.querySelector('h1').textContent") == "Post by @NASA"
    assert "Europa Clipper flyby update." in driver.run("return document.body.innerText")
    driver.back_to_source(x_source)

    # 2026 X <article> without data-testid="tweetText" + "Reply to join the conversation. Once you join X..." modal.
    driver.request("/url", {"url": base + "/preview.html"})
    driver.run("""
      document.body.innerHTML =
        '<main><article data-testid="tweet"><p>NASA<br>@NASA<br>Hubble galaxy view.</p><p>View media</p></article></main>' +
        '<div role="dialog" aria-modal="true" style="position:fixed;inset:12%;background:white;padding:24px">' +
        '<h2>Reply to join the conversation.</h2><p>Once you join X, you can respond.</p>' +
        '<button type="button" aria-label="Close" onclick="this.parentElement.remove()"></button></div>';
    """)
    driver.click_action()
    until(lambda: driver.run("return !document.querySelector('[role=dialog]')"))
    driver.run("history.replaceState(null, '', '/NASA/status/987654321')")
    x_modern = driver.view()
    assert driver.run("return document.querySelector('h1').textContent") == "Post by @NASA"
    assert "Hubble galaxy view." in driver.run("return document.body.innerText")
    driver.back_to_source(x_modern)
    print("PASS: Reddit post, TikTok profile and caption, age check, X tweet, Instagram close, and NYT gateway", flush=True)


def check_view_layout(driver, base):
    original = driver.request("/window/rect")
    driver.request("/window/rect", {"width": 390, "height": 740})
    driver.request("/url", {"url": base + "/preview.html"})
    source = driver.view()
    assert driver.run("return document.querySelector('#masthead-source').textContent") == "127.0.0.1"
    assert not driver.run("return !!document.querySelector('.source-name')")
    assert driver.run("return innerWidth === document.documentElement.scrollWidth")
    assert driver.run("return document.querySelector('footer a').getBoundingClientRect().height") >= 44
    background = "return getComputedStyle(document.body).backgroundColor"
    driver.run("document.documentElement.style.colorScheme = 'light'")
    light = driver.run(background)
    driver.run("document.documentElement.style.colorScheme = 'dark'")
    assert driver.run(background) != light
    assert driver.run("return innerWidth === document.documentElement.scrollWidth")
    driver.back_to_source(source)
    driver.request("/window/rect", original)
    print("PASS: narrow viewport, light/dark themes, and accessible touch targets", flush=True)


def main():
    executable = os.environ.get("GECKODRIVER") or shutil.which("geckodriver")
    if not executable:
        raise SystemExit("Set GECKODRIVER or put geckodriver on PATH.")
    addon = (ROOT / os.environ.get("PAPER_WINDOW_ADDON", "dist")).resolve()
    if not (addon / "manifest.json").is_file() and not (addon.is_file() and addon.suffix in {".zip", ".xpi"}):
        raise SystemExit("Build with npm run build, or set PAPER_WINDOW_ADDON to a built directory or extension archive.")
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    fixture_handler = functools.partial(SimpleHTTPRequestHandler, directory=ROOT / "tests/fixtures")
    with ThreadingHTTPServer(("127.0.0.1", 0), fixture_handler) as server, subprocess.Popen(
        [executable, "--host", "127.0.0.1", "--port", str(port), "--allow-system-access",
         "--profile-root", gettempdir()], stdout=subprocess.DEVNULL
    ) as process:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        driver = Driver(port)

        def ready():
            try:
                return driver.request("/status")["ready"]
            except OSError:
                return False

        try:
            until(ready)
            args = [] if os.environ.get("PAPER_WINDOW_HEADED") == "1" else ["-headless"]
            options: dict[str, str | list[str]] = {"args": args}
            if binary := os.environ.get("FIREFOX_BINARY"):
                options["binary"] = binary
            session = driver.request("/session", {"capabilities": {"alwaysMatch": {
                "browserName": "firefox", "moz:firefoxOptions": options,
                "pageLoadStrategy": "normal",
            }}})
            driver.session = "/session/" + session["sessionId"]
            mode = "headless" if args else "headed"
            print(f'Firefox {session["capabilities"]["browserVersion"]} ({mode}) — add-on: {addon.name}', flush=True)
            driver.request("/moz/addon/install", {"path": str(addon), "temporary": True})
            base = f"http://127.0.0.1:{server.server_port}"
            check_website_view(driver, base)
            check_website_layout(driver, base)
            check_guest_control_and_preview(driver, base)
            check_board_and_pin_flow(driver, base)
            check_article_and_session_expiry(driver, base)
            check_prompt_regressions_and_privacy(driver, base)
            check_main_sites_regressions(driver, base)
            check_view_layout(driver, base)
        finally:
            if driver.session:
                driver.request("", method="DELETE")
            process.terminate()
            server.shutdown()


if __name__ == "__main__":
    main()
