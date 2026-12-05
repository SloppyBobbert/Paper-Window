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

    def view(self):
        source = self.request("/window")
        previous = self.request("/window/handles")
        self.click_action()
        self.new_window(previous)
        until(lambda: self.run("return location.protocol === 'moz-extension:' && !!document.querySelector('main h1')?.textContent"))
        return source

    def back_to_source(self, handle):
        self.request("/window", method="DELETE")
        self.switch(handle)


def check_article(driver, base):
    driver.request("/url", {"url": base + "/article.html"})
    source_html = driver.run("return document.body.innerHTML")
    scroll = driver.run("window.scrollTo(0, document.body.scrollHeight); return scrollY")
    assert scroll > 0
    source = driver.view()
    assert driver.run("return document.querySelector('h1').textContent") == "Harbor ferry service"
    assert driver.run("return [...document.querySelectorAll('main article p')].map(p => p.textContent)") == [
        "The harbor ferry will start on Friday.", "Ferries will run every hour.", "Buy tickets at the dock."]
    assert driver.run("return document.querySelector('main a').href") == base + "/article.html"
    assert "By Sam Lee" in driver.run("return document.body.innerText")
    driver.request("/refresh", {})
    until(lambda: driver.run("return document.querySelector('h1')?.textContent === 'Guest View unavailable'"))
    assert "harbor ferry" not in driver.run("return document.body.innerText")
    driver.back_to_source(source)
    assert driver.run("return document.body.innerHTML") == source_html
    assert driver.run("return scrollY") == scroll
    print("PASS: toolbar permission, ordered article, source link, temporary viewer, unchanged source page", flush=True)


def check_discussion_and_reference_layouts(driver, base):
    discussion = "/item/?id=42"
    question = "/questions/42/tool-rack/"
    wiki = "/wiki/Workshop_clock/"
    cases = [
        (discussion + "&tracking=test#foot", discussion, "preview", "Plans for a shared workshop", [
            ["P", "The workshop needs a tool rack."], ["H2", "Comments"],
            ["H3", "fixture-builder"], ["P", "Start with the small tools. Leave room for the clamps."],
            *[block for number in range(2, 6) for block in (
                ["H3", "fixture-reader"], ["P", f"Workshop comment {number}."],
            )],
        ], "up to five readable comments"),
        (question + "?tracking=test#answer", question, "preview", "How do I label a shelf?", [
            ["H2", "Question"], ["P", "My tool rack needs a shelf label."],
            ["PRE", 'def label():\n    return "Tools"'],
            ["H2", "Accepted answer"], ["P", "Print the label in large type."],
        ], "question and one answer"),
        (wiki + "?tracking=test#Calibration", wiki, "article", "Workshop clock", [
            ["P", "A workshop clock marks the start of a shift."],
            ["H2", "Calibration"], ["P", "Check the clock at noon."],
            ["H2", "Maintenance"], ["H3", "Daily check"], ["P", "Compare it with the station clock."],
        ], "article text and headings"),
        ("/en-US/docs/Web/JavaScript/Guide/Grammar_and_types/", "/en-US/docs/Web/JavaScript/Guide/Grammar_and_types/",
         "article", "Grammar and types", [
            ["P", "This guide introduces JavaScript grammar and types."],
            ["P", "JavaScript is case-sensitive. Names can contain letters."],
            ["H2", "Declarations"], ["H3", "Variables"],
            ["P", "Declare a variable with let."],
            ["PRE", "let count = 1;\ncount += 2;\nconsole.log(count);"],
            ["P", "Now count is three."],
        ], "guide text and code"),
    ]
    for path, clean, kind, title, blocks, summary in cases:
        driver.request("/url", {"url": base + path})
        source = driver.view()
        assert driver.run("return document.querySelector('#view').dataset.kind") == kind
        assert driver.run("return document.querySelector('h1').textContent") == title
        assert driver.run("return [...document.querySelectorAll('article > *')].map(e => [e.tagName, e.textContent])") == blocks
        assert summary in driver.run("return document.querySelector('.notice').textContent")
        assert driver.run("return document.querySelector('main footer a').href") == base + clean
        driver.back_to_source(source)
        assert driver.run("return location.href") == base + path

    driver.request("/url", {"url": base + question + "?prompt"})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "unavailable"
    assert "A prompt blocks this page." in driver.run("return document.body.innerText")
    assert "My tool rack needs a shelf label." not in driver.run("return document.body.innerText")
    assert driver.run("return document.querySelector('main footer a').href") == base + question
    driver.back_to_source(source)
    driver.click("dialog button")
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "preview"
    driver.back_to_source(source)
    print("PASS: HN routing, Stack Overflow answer, Wikipedia populated sections, MDN ordered prose/headings/code and excluded chrome, prompt safety", flush=True)


def check_github_issue(driver, base):
    path = "/paper-window/demo/issues/42/"
    driver.request("/url", {"url": base + path})
    original = driver.run("return document.body.innerHTML")
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "preview"
    assert driver.run("return document.querySelector('.label').textContent") == "Preview"
    assert driver.run("return document.querySelector('h1').textContent") == "Shelf label wraps unexpectedly"
    assert driver.run("return document.querySelector('.byline').textContent") == "Open"
    assert driver.run("return [...document.querySelectorAll('article > *')].map(e => [e.tagName, e.textContent])") == [
        ["P", "The shelf label wraps after the first word."],
        ["H2", "Steps to reproduce"], ["P", "Print a narrow label."],
        ["P", "Attach it to the shelf."], ["H3", "Example"],
        ["PRE", 'const label = "Small tools";\nconsole.log(label);'],
        ["P", "The label should stay on one line."],
    ]
    assert "Comments and activity are excluded." in driver.run("return document.querySelector('.notice').textContent")
    content = driver.run("return document.body.innerText")
    for marker in ["UNSCOPED_MARKDOWN_MARKER", "COMMENT_MARKER", "ACTIVITY_MARKER", "HIDDEN_ISSUE_MARKER",
                   "INVISIBLE_ISSUE_MARKER", "ARIA_HIDDEN_ISSUE_MARKER", "CLIPPED_ISSUE_MARKER", "Empty section marker"]:
        assert marker not in content
    assert driver.run("return document.querySelector('main footer a').href") == base + path
    driver.back_to_source(source)
    assert driver.run("return document.body.innerHTML") == original

    driver.run("document.querySelector('[data-testid=header-state]').remove()")
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "preview"
    assert not driver.run("return !!document.querySelector('.byline')")
    driver.back_to_source(source)
    for route in ["/paper-window/demo/pull/42/", "/paper-window/demo/discussions/42/"]:
        driver.run("history.replaceState(null, '', " + json.dumps(route) + ")")
        source = driver.view()
        assert driver.run("return document.querySelector('#view').dataset.kind") == "unavailable"
        driver.back_to_source(source)
    driver.run("history.replaceState(null, '', " + json.dumps(path) + "); "
               "document.querySelector('[data-testid=issue-viewer-issue-container]').removeAttribute('data-testid')")
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "unavailable"
    driver.back_to_source(source)

    driver.request("/url", {"url": base + path + "?prompt"})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "unavailable"
    assert "A prompt blocks this page." in driver.run("return document.body.innerText")
    assert "The shelf label wraps" not in driver.run("return document.body.innerText")
    driver.back_to_source(source)
    print("PASS: GitHub issue Preview, ordered description/code/list text, excluded comments/activity/hidden text, issue route and DOM signature, optional state, prompt safety", flush=True)


def check_restricted_pages(driver, base):
    driver.request("/url", {"url": base + "/article.html?newsletter"})
    previous = driver.request("/window/handles")
    assert driver.run("return document.querySelector('dialog').matches(':modal')")
    driver.click_action()
    until(lambda: driver.run("return !document.querySelector('dialog').open"))
    assert driver.request("/window/handles") == previous
    source = driver.view()
    assert driver.run("return document.querySelector('h1').textContent") == "Harbor ferry service"
    driver.back_to_source(source)

    driver.request("/url", {"url": base + "/preview.html"})
    source = driver.view()
    assert driver.run("return document.querySelector('.label').textContent") == "Preview"
    assert "excerpt" in driver.run("return document.querySelector('main > .notice').textContent")
    assert driver.run("return [...document.querySelectorAll('article p')].map(p => p.textContent)") == [
        "Work on the east pier starts Friday."]
    assert driver.run("return document.querySelector('main a').href") == base + "/preview.html"
    driver.back_to_source(source)
    print("PASS: normal modal dismissal, excerpt label, hidden and clipped text excluded", flush=True)


def check_board(driver, base):
    driver.request("/url", {"url": base + "/board.html?promotion"})
    original = driver.run("return document.body.innerHTML")
    source = driver.view()
    board_view = driver.request('/window')
    assert driver.run("return document.querySelector('h1').textContent") == "Holiday appetizers"
    assert driver.run("return [...document.querySelectorAll('.cards img')].map(i => i.alt)") == [
        "Rosemary crackers", "Cranberry tartlets"]
    assert driver.run("return [...document.querySelectorAll('.cards a')].map(a => [a.textContent, a.href])") == [
        ["Open pin", base + "/pin/rosemary/"]]
    driver.press(".cards button", "\ue007")  # Enter
    assert driver.run("return document.querySelector('dialog').matches(':modal')")
    assert until(lambda: driver.run("return document.querySelector('dialog img').naturalWidth")) == 480
    assert driver.run("return document.activeElement.matches('dialog button')")
    driver.press("dialog button", "\ue00c")  # Escape
    assert not driver.run("return document.querySelector('dialog').open")
    assert driver.run("return document.activeElement === document.querySelector('.cards button')")
    assert driver.run("return getComputedStyle(document.activeElement).outlineStyle") == "solid"

    previous = driver.request("/window/handles")
    driver.click(".cards a")
    driver.new_window(previous)
    until(lambda: driver.run("return document.readyState === 'complete' && location.pathname === '/pin/rosemary/'"))
    pin = driver.view()
    assert driver.run("return document.querySelector('h1').textContent") == "Rosemary crackers"
    assert "Serve these rosemary crackers" in driver.run("return document.body.innerText")
    assert until(lambda: driver.run("return document.querySelector('main img').naturalWidth")) == 480
    assert driver.run("return document.querySelector('main > a').href") == "https://example.org/recipes/rosemary-crackers"
    assert driver.run("return document.querySelector('footer a').href") == base + "/pin/rosemary/"
    driver.back_to_source(pin)
    driver.request("/window", method="DELETE")
    driver.switch(board_view)
    driver.back_to_source(source)
    assert driver.run("return document.body.innerHTML") == original
    assert driver.run("return !document.querySelector('#promotion').hidden")
    driver.request('/url', {'url': base + '/board.html?required'})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == 'unavailable'
    assert not driver.run("return !!document.querySelector('.cards')")
    driver.back_to_source(source)
    assert driver.run("return document.querySelector('#required').matches(':modal')")
    print("PASS: public board with promotional prompt, enlarge, direct pin, caption, publisher link and required-sign-in refusal", flush=True)


def check_public_layouts(driver, base):
    def open_view(path):
        driver.request("/url", {"url": base + path})
        return driver.view()

    def paragraphs():
        return driver.run("return [...document.querySelectorAll('main article p')].map(p => p.textContent)")

    def title():
        return driver.run("return document.querySelector('main h1').textContent")

    path = "/r/demo/comments/window/"
    source = open_view(path)
    assert title() == "A window restoration"
    assert paragraphs() == ["We took out the old glass.", "The new seal is ready."]
    assert driver.run("return document.querySelector('.label').textContent") == "Preview"
    driver.back_to_source(source)
    driver.click("shreddit-post button")
    source = driver.view()
    assert paragraphs()[-1] == "The work ends on Friday."
    assert not driver.run("return !!document.querySelector('.label')")
    driver.back_to_source(source)

    source = open_view("/questions.html")
    assert title() == "How do you make a paper lantern?"
    assert paragraphs() == ["Start with a sheet of paper."]
    assert driver.run("return document.querySelector('.label').textContent") == "Preview"
    driver.back_to_source(source)

    source = open_view("/@paper-window/")
    assert title() == "Paper Window Studio"
    assert paragraphs() == ["We make things from paper."]
    assert driver.run("return document.querySelector('.byline').textContent") == "paper-window"
    driver.back_to_source(source)

    source = open_view("/@paper-window/video/1234/")
    assert title() == "Paper Window Studio"
    assert paragraphs() == ["Here is a paper lantern."]
    driver.back_to_source(source)

    source = open_view("/newsroom.html")
    assert title() == "Library adds a reading room"
    assert paragraphs() == ["The room opens next week.", "It has eight reading desks."]
    assert driver.run("return document.querySelector('.byline').textContent") == "By Morgan Wu"
    driver.back_to_source(source)

    for path in ["/@paper-window/video/1234/?gate", "/newsroom.html?gateway"]:
        source = open_view(path)
        assert title() == "Guest View unavailable"
        assert not paragraphs()
        driver.back_to_source(source)

    print("PASS: Reddit expansion, Quora first answer, TikTok caption, news body and gates", flush=True)


def check_discourse_topic(driver, base):
    topic = base + "/t/workshop-plans/42/"
    driver.request("/url", {"url": topic + "?utm_source=test#comment"})
    original = driver.run("return document.body.innerHTML")
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "preview"
    assert driver.run("return document.querySelector('h1').textContent") == "Plans for the workshop"
    assert driver.run("return [...document.querySelectorAll('main article > *')].map(e => [e.localName, e.textContent])") == [
        ["p", "We are planning a shared workshop."],
        ["h2", "Opening hours"],
        ["p", "Open the workshop every Friday."],
        ["h3", "Example schedule"],
        ["pre", 'const day = "Friday";\nconsole.log(day);'],
        ["p", "Bring your own tools."],
    ]
    assert "Replies and activity are excluded" in driver.run("return document.body.innerText")
    assert driver.run("return document.querySelector('footer a').href") == topic
    driver.back_to_source(source)
    assert driver.run("return document.body.innerHTML") == original

    driver.run("history.replaceState(null, '', location.pathname + '2/')")
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "unavailable"
    assert not driver.run("return !!document.querySelector('main article')")
    driver.back_to_source(source)

    driver.request("/url", {"url": topic + "?prompt"})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "unavailable"
    assert "We are planning" not in driver.run("return document.body.innerText")
    driver.back_to_source(source)
    assert driver.run("return document.querySelector('dialog').matches(':modal')")
    print("PASS: Discourse original post, ordered blocks, excluded replies, clean link, reply route and prompt safety", flush=True)


def check_video_and_news_layouts(driver, base):
    def content():
        return driver.run("return [...document.querySelectorAll('main article p')].map(p => p.textContent)")

    watch = base + "/watch/?v=abcDE123_-4"
    driver.request("/url", {"url": watch + "&token=TEST_SECRET#player"})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "preview"
    assert driver.run("return document.querySelector('h1').textContent") == "A short paper-film"
    assert driver.run("return document.querySelector('.byline').textContent") == "Paper Studio"
    assert content() == ["A short film made from paper."]
    assert driver.run("return document.querySelector('footer a').href") == watch
    assert "TEST_SECRET" not in driver.run("return document.body.innerHTML")
    driver.back_to_source(source)
    driver.click("#expand")
    source = driver.view()
    assert content() == ["A short film made from paper. Filmed on a workbench."]
    driver.back_to_source(source)

    driver.request("/url", {"url": watch + "&gate=1"})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "unavailable"
    assert not content()
    driver.back_to_source(source)

    driver.request("/url", {"url": base + "/@paper-studio/"})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "preview"
    assert driver.run("return document.querySelector('h1').textContent") == "Paper Studio"
    assert content() == ["We make films from paper."]
    driver.back_to_source(source)
    driver.request("/url", {"url": base + "/@paper-studio/?gate=1"})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "unavailable"
    assert not content()
    driver.back_to_source(source)

    driver.request("/url", {"url": base + "/bbc-layout.html"})
    source = driver.view()
    assert driver.run("return document.querySelector('.byline').textContent") == "Alex Lin, Sam Lee"
    assert content() == ["It opens on Friday.", "Everyone can visit."]
    driver.back_to_source(source)
    print("PASS: video preview, normal description expansion, gate, channel and public news bylines", flush=True)


def check_search_results(driver, base):
    def inspect(path, heading, expected, hrefs):
        driver.request("/url", {"url": base + path})
        source = driver.view()
        assert driver.run("return document.querySelector('#view').dataset.kind") == "search"
        assert driver.run("return document.querySelector('h1').textContent") == heading
        assert driver.run("return [...document.querySelectorAll('.results h2')].map(e => e.textContent)") == expected
        assert driver.run("return [...document.querySelectorAll('.results a')].map(a => a.href)") == hrefs
        assert driver.run("return document.querySelector('footer a').href") == base + "/"
        html = driver.run("return document.body.innerHTML")
        assert all(marker not in html for marker in ['QUERY_SECRET', 'TRACKING_SECRET', 'TEST_SECRET', 'HIDDEN_', 'AD_MARKER'])
        driver.back_to_source(source)

    inspect("/search/?q=QUERY_SECRET", "Bing search results", ["Paper crafts", "A tracked result"], ["https://example.org/paper"])
    inspect("/?q=QUERY_SECRET", "DuckDuckGo search results", ["Fold a paper crane", "A link with a query"], ["https://example.org/fold"])
    driver.request("/url", {"url": base + "/search/?many=1"})
    source = driver.view()
    assert driver.run("return document.querySelectorAll('.results li').length") == 10
    driver.back_to_source(source)
    driver.request("/url", {"url": base + "/?gate=1"})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "unavailable"
    assert not driver.run("return !!document.querySelector('.results')")
    driver.back_to_source(source)
    print("PASS: search result order, clean direct links, limited list, omitted queries and blocked page", flush=True)


def check_product_company_and_learn(driver, base):
    def blocks():
        return driver.run("return [...document.querySelectorAll('main article > *')].map(e => [e.localName,e.textContent])")

    path = "/origami/dp/B012345678/ref=public/"
    driver.request("/url", {"url": base + path + "?token=TEST_SECRET"})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "preview"
    assert driver.run("return document.querySelector('h1').textContent") == "A set of paper sheets"
    assert driver.run("return document.querySelector('footer a').href") == base + "/dp/B012345678"
    assert blocks() == [["p", "Six square sheets."], ["p", "Two colors."]]
    assert "TEST_SECRET" not in driver.run("return document.body.innerHTML")
    driver.back_to_source(source)
    driver.request("/url", {"url": base + path + "?overview=1"})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "preview"
    assert blocks() == [["p", "Color: Blue"], ["p", "Material: Paper"]]
    driver.back_to_source(source)
    driver.request("/url", {"url": base + path + "?gate=1"})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "unavailable"
    assert not blocks()
    driver.back_to_source(source)

    driver.request("/url", {"url": base + "/company/paper-studio/"})
    source = driver.view()
    assert driver.run("return document.querySelector('h1').textContent") == "Paper Studio"
    assert blocks() == [["p", "We make reusable stationery."], ["h3", "Industry"], ["p", "Design"], ["h3", "Headquarters"], ["p", "Chico"]]
    driver.back_to_source(source)

    driver.request("/url", {"url": base + "/learn-layout.html"})
    source = driver.view()
    assert driver.run("return document.querySelector('h1').textContent") == "Guide to paper models"
    assert blocks() == [["p", "Start with a square."], ["h2", "Example"], ["pre", "const sides = 4;\nconsole.log(sides);"]]
    driver.back_to_source(source)
    print("PASS: public product and company details, canonical product link, gate and documentation blocks", flush=True)


def check_public_media(driver, base):
    def content():
        return driver.run("return [...document.querySelectorAll('main article p')].map(e => e.textContent)")

    for path, title, expected in [
        ("/s/paper_channel/", "Paper News", [f"Public post {number}." for number in ['one','two','three','four','five']]),
        ("/paper-stream/about/", "About Paper Stream", ["We show public craft demonstrations."]),
        ("/en/video/BVpaper123/", "Public paper video", ["A short craft demonstration."]),
    ]:
        driver.request("/url", {"url": base + path})
        source = driver.view()
        assert driver.run("return document.querySelector('#view').dataset.kind") == "preview"
        assert driver.run("return document.querySelector('h1').textContent") == title
        assert content() == expected
        driver.back_to_source(source)

    for mode in ["clip=1", "parentclip=1"]:
        driver.request("/url", {"url": base + "/en/video/BVpaper123/?" + mode})
        source = driver.view()
        title = driver.run("return document.querySelector('h1').textContent")
        assert title.startswith("Public title") and title.endswith("…")
        assert "HIDDEN_TITLE_MARKER" not in driver.run("return document.body.innerHTML")
        assert content() == ["A short craft demonstration."]
        driver.back_to_source(source)

    for path in ["/paper-stream/about/?gate=1", "/en/video/BVpaper123/?gate=1", "/en/video/BVpaper123/?parentclip=1&gate=1"]:
        driver.request("/url", {"url": base + path})
        source = driver.view()
        assert driver.run("return document.querySelector('#view').dataset.kind") == "unavailable"
        assert not content()
        driver.back_to_source(source)
    print("PASS: public media previews, message limit, clipped title and non-modal overlay exclusions", flush=True)


def check_international_layouts(driver, base):
    def content():
        return driver.run("return [...document.querySelectorAll('main article > *')].map(e => [e.localName,e.textContent])")

    for portal, links, titles in [
        ("yahoo", ["https://news.yahoo.co.jp/pickup/42", "https://news.yahoo.co.jp/pickup/43"], ["Public headline A", "Public headline B"]),
        ("dzen", ["https://dzen.ru/news/story/abcd", "https://dzen.ru/news/story/1234"], ["Public story A", "Public story B"]),
    ]:
        driver.request("/url", {"url": base + "/?portal=" + portal})
        source = driver.view()
        assert driver.run("return document.querySelector('#view').dataset.kind") == "headlines"
        assert driver.run("return [...document.querySelectorAll('.results h2')].map(e => e.textContent)") == titles
        assert driver.run("return [...document.querySelectorAll('.results a')].map(a => a.href)") == links
        assert "QUERY_SECRET" not in driver.run("return document.body.innerHTML")
        driver.back_to_source(source)

    driver.request("/url", {"url": base + "/pickup/42/"})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "preview"
    assert content() == [["p", "ここに表示された抜粋です。"]]
    driver.back_to_source(source)

    driver.request("/url", {"url": base + "/search.naver/?query=QUERY_SECRET"})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == "search"
    title = driver.run("return document.querySelector('.results h2').textContent")
    assert title.startswith("Visible guide") and title.endswith("…")
    assert "HIDDEN_TITLE" not in driver.run("return document.body.innerHTML")
    driver.back_to_source(source)

    driver.request("/url", {"url": base + "/learn/design-thinking/"})
    source = driver.view()
    assert content() == [["p", "Fold the paper."], ["h2", "Next steps"], ["p", "Make a crease."], ["p", "Open the fold."]]
    driver.back_to_source(source)

    driver.request("/url", {"url": base + "/zoom-layout.html"})
    source = driver.view()
    assert driver.run("return document.querySelector('h1').textContent") == "Public newsroom update"
    assert content() == [["p", "Our event ended Friday."], ["p", "Read the public report."]]
    driver.back_to_source(source)
    print("PASS: international headlines, excerpt, clipped search title, learning article and multiple main regions", flush=True)


def check_supplementary_layouts(driver, base):
    for path, titles, links in [
        ('/news/', ['Public headline A', 'Public headline B'], ['/news/articles/c1234', '/news/articles/c5678']),
        ('/news/?layout=uk', ['Public UK headline'], ['/news/articles/c5678']),
        ('/sections/science/', ['Public science story'], ['/2026/12/04/nx-s1-123/public-story']),
        ('/?portal=ars', ['Public magazine story'], ['/science/2026/12/public-story/']),
    ]:
        driver.request('/url', {'url': base + path})
        source = driver.view()
        assert driver.run("return document.querySelector('#view').dataset.kind") == 'headlines'
        assert driver.run("return [...document.querySelectorAll('.results h2')].map(e => e.textContent)") == titles
        assert driver.run("return [...document.querySelectorAll('.results a')].map(e => e.href)") == [base + link for link in links]
        assert 'SNIPPET_MARKER' not in driver.run('return document.body.innerHTML')
        driver.back_to_source(source)

    driver.request('/url', {'url': base + '/news/?gate=1'})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == 'unavailable'
    driver.back_to_source(source)

    for path, title, blocks in [
        ('/public/project/', 'Workshop package', [['p', 'Install the package.'], ['h2', 'Example'], ['pre', 'print("ready")']]),
        ('/3/tutorial/guide.html/', 'Python workshop', [['p', 'Use a variable.'], ['h2', 'Example'], ['pre', '>>> 2 + 2\n4']]),
        ('/js/js_intro.asp/', 'JavaScript workshop', [['p', 'Use JavaScript to show text.'], ['h2', 'Example'], ['p', 'Use a short program.']]),
        ('/python/public-guide/', 'Public Python guide', [['p', 'Use a function.'], ['h2', 'Example'], ['pre', 'print("hello")']]),
    ]:
        driver.request('/url', {'url': base + path})
        source = driver.view()
        assert driver.run("return document.querySelector('#view').dataset.kind") == 'article'
        assert driver.run("return document.querySelector('h1').textContent") == title
        assert driver.run("return [...document.querySelectorAll('main article > *')].map(e => [e.localName,e.textContent])") == blocks
        driver.back_to_source(source)
    print('PASS: BBC, NPR, Ars headlines and documentation prose/code boundaries', flush=True)


def check_reference_layouts(driver, base):
    package = [['p', 'Use the public package.'], ['h2', 'Example'], ['pre', 'print("paper")']]
    for path, kind, title, blocks in [
        ('/dictionary/sundial/', 'preview', 'sundial', [['p', 'An instrument that shows time.']]),
        ('/wiki/Sundial_definition/', 'preview', 'sundial', [['h2', 'Noun'], ['p', 'An instrument for telling time.'], ['p', 'A clock based on sunlight.']]),
        ('/project/paper-package/', 'article', 'Paper package', package),
        ('/package/paper-package/', 'article', 'Paper package', package),
        ('/search/docs/fundamentals/guide/', 'article', 'Developer guide', [['p', 'Read the public guide.'], ['h2', 'Example'], ['pre', 'print("guide")']]),
        ('/about/', 'article', 'Public map guide', [['p', 'Read about the map.'], ['h2', 'Local knowledge'], ['p', 'Use public roads.']]),
        ('/en/article/boards/', 'article', 'Public board help', [['p', 'Use the public help guide.'], ['h2', 'Next steps'], ['p', 'Open the original control.']]),
        ('/design/math-symbol-font/', 'article', 'Public design guide', [['h2', 'Design rule'], ['p', 'Choose a readable font.']]),
        ('/faq/', 'article', 'Public FAQ', [['p', 'Read the public information.'], ['h2', 'Get started'], ['h3', 'How do I use the guide?'], ['p', 'Open the original guide.']]),
        ('/ship/letters.htm/', 'article', 'Public mailing guide', [['p', 'Use an envelope.'], ['h2', 'Instructions'], ['p', 'Write the address.'], ['p', 'Attach a stamp.']]),
    ]:
        driver.request('/url', {'url': base + path})
        source = driver.view()
        assert driver.run("return document.querySelector('#view').dataset.kind") == kind
        assert driver.run("return document.querySelector('h1').textContent") == title
        assert driver.run("return [...document.querySelectorAll('main article > *')].map(e => [e.localName,e.textContent])") == blocks
        driver.back_to_source(source)
    driver.request('/url', {'url': base + '/en/article/boards/?gate=1'})
    source = driver.view()
    assert driver.run("return document.querySelector('#view').dataset.kind") == 'unavailable'
    driver.back_to_source(source)
    print('PASS: public dictionary definitions, package readmes, reference and Pinterest help boundaries', flush=True)


def check_access_clipping_and_privacy(driver, base):
    sensitive = "&token=TOKEN_SECRET&password=PASSWORD_SECRET&email=EMAIL_SECRET&redirect=REDIRECT_SECRET#FRAGMENT_SECRET"
    cases = [(mode, True) for mode in ["public", "signin", "subscribe", "clipped", "signup"]]
    cases += [("public", False), ("signin", False)]
    for mode, safe_routing in cases:
        routing = "&id=42&page=2&lang=en" if safe_routing else "&id=ID_SECRET&page=PAGE_SECRET&lang=LANG_SECRET"
        path = "/regressions.html?case=" + mode + routing + sensitive
        driver.request("/url", {"url": base + path})
        until(lambda: driver.run("return location.href === " + json.dumps(base + path) +
                                 " && document.body.dataset.fixtureReady === " + json.dumps(mode)))
        original = driver.run("return document.body.innerHTML")
        if mode in ["signin", "subscribe"]:
            assert driver.run("return !document.querySelector('[role=dialog], [aria-modal], dialog')"), driver.run("return document.documentElement.outerHTML")
            assert driver.run("return getComputedStyle(document.querySelector('.edge')).position") == "fixed"
            assert driver.run("""const prompt = document.querySelector('.edge').getBoundingClientRect();
                const article = document.querySelector('#edge-text').getBoundingClientRect();
                return prompt.left < article.right && prompt.right > article.left &&
                    prompt.top < article.bottom && prompt.bottom > article.top;""")
        source = driver.view()
        content = driver.run("return document.body.innerText")
        expected_source = base + "/regressions.html" + ("?id=42&page=2&lang=en" if safe_routing else "")
        assert driver.run("return document.querySelector('main footer a').href") == expected_source
        html = driver.run("return document.documentElement.outerHTML")
        for secret in ["TOKEN_SECRET", "PASSWORD_SECRET", "EMAIL_SECRET", "REDIRECT_SECRET", "FRAGMENT_SECRET",
                       "ID_SECRET", "PAGE_SECRET", "LANG_SECRET"]:
            assert secret not in html
        kind = driver.run("return document.querySelector('#view').dataset.kind")
        if mode in ["signin", "subscribe"]:
            assert kind == "unavailable"
            assert "A prompt blocks this page." in content
            assert "Readable public paragraph." not in content
        elif mode == "signup":
            assert kind == "preview"
            assert driver.run("return [...document.querySelectorAll('article p')].map(p => p.textContent)") == ["Readable public paragraph."]
            assert "Article text beneath" not in content
        elif mode == "clipped":
            assert kind == "preview"
            assert driver.run("return document.querySelector('.label').textContent") == "Preview"
            assert driver.run("return [...document.querySelectorAll('article p')].map(p => p.textContent)") == ["Readable answer paragraph."]
            assert all(marker not in content for marker in ["CLIPPED_ANSWER_MARKER", "HIDDEN_ANSWER_MARKER", "SECOND_ANSWER_MARKER"])
        else:
            assert kind == "article"
            assert "Readable public paragraph." in content
        driver.back_to_source(source)
        assert driver.run("return document.body.innerHTML") == original
        assert driver.run("return location.href") == base + path
        if mode in ["signin", "subscribe"]:
            assert driver.run("return document.querySelector('.edge').checkVisibility()")
    print("PASS: non-modal edge access prompts fail closed, CSS-clipped Quora preview, readable/blocked URL privacy, source unchanged", flush=True)


def check_view_layout(driver, base):
    original = driver.request("/window/rect")
    driver.request("/window/rect", {"width": 390, "height": 740})
    driver.request("/url", {"url": base + "/preview.html"})
    source = driver.view()
    assert driver.run("return document.querySelector('.source-name').textContent") == "127.0.0.1"
    assert driver.run("return innerWidth === document.documentElement.scrollWidth")
    assert driver.run("return document.querySelector('footer a').getBoundingClientRect().height") >= 44
    background = "return getComputedStyle(document.querySelector('main')).backgroundColor"
    driver.run("document.documentElement.style.colorScheme = 'light'")
    light = driver.run(background)
    driver.run("document.documentElement.style.colorScheme = 'dark'")
    assert driver.run(background) != light
    assert driver.run("return innerWidth === document.documentElement.scrollWidth")
    driver.back_to_source(source)
    driver.request("/window/rect", original)
    print("PASS: narrow view, theme palettes, source label, and large link target", flush=True)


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
            live = os.environ.get("PAPER_WINDOW_LIVE") == "1"
            args = [] if os.environ.get("PAPER_WINDOW_HEADED") == "1" else ["-headless"]
            options: dict[str, str | list[str]] = {"args": args}
            if binary := os.environ.get("FIREFOX_BINARY"):
                options["binary"] = binary
            session = driver.request("/session", {"capabilities": {"alwaysMatch": {
                "browserName": "firefox", "moz:firefoxOptions": options,
                "pageLoadStrategy": "eager" if live else "normal",
            }}})
            driver.session = "/session/" + session["sessionId"]
            mode = "headless" if args else "headed"
            print(f'Firefox {session["capabilities"]["browserVersion"]} ({mode}) — add-on: {addon.name}', flush=True)
            driver.request("/moz/addon/install", {"path": str(addon), "temporary": True})
            if live:
                from live_samples import check_live_samples
                check_live_samples(driver)
                return
            base = f"http://127.0.0.1:{server.server_port}"
            check_article(driver, base)
            check_restricted_pages(driver, base)
            check_board(driver, base)
            check_public_layouts(driver, base)
            check_discussion_and_reference_layouts(driver, base)
            check_github_issue(driver, base)
            check_discourse_topic(driver, base)
            check_video_and_news_layouts(driver, base)
            check_search_results(driver, base)
            check_product_company_and_learn(driver, base)
            check_public_media(driver, base)
            check_international_layouts(driver, base)
            check_supplementary_layouts(driver, base)
            check_reference_layouts(driver, base)
            check_access_clipping_and_privacy(driver, base)
            check_view_layout(driver, base)
        finally:
            if driver.session:
                driver.request("", method="DELETE")
            process.terminate()
            server.shutdown()


if __name__ == "__main__":
    main()
