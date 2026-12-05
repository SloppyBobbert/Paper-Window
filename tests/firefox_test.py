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

    def view(self):
        source = self.request("/window")
        previous = self.request("/window/handles")
        self.request("/moz/context", {"context": "chrome"})
        until(lambda: self.run(f"return !!document.querySelector('{ACTION}')?.getBoundingClientRect().width"))
        self.click(ACTION)
        self.request("/moz/context", {"context": "content"})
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
            ["H3", "Daily check"], ["P", "Compare it with the station clock."],
        ], "article text and headings"),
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
    print("PASS: Hacker News discussion, Stack Overflow question and accepted answer, Wikipedia article, prompt safety", flush=True)


def check_restricted_pages(driver, base):
    driver.request("/url", {"url": base + "/article.html?newsletter"})
    source = driver.view()
    assert driver.run("return document.querySelector('h1').textContent") == "Guest View unavailable"
    assert "harbor ferry" not in driver.run("return document.body.innerText")
    driver.back_to_source(source)
    assert driver.run("return document.querySelector('dialog').matches(':modal')")
    driver.click("dialog button")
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
    driver.request("/url", {"url": base + "/board.html"})
    source = driver.view()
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
    driver.switch(source)
    print("PASS: board image enlargement, missing link, direct pin, caption and publisher link", flush=True)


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
    if not (ROOT / "dist/manifest.json").exists():
        raise SystemExit("Build the extension first with npm run build.")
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
            options: dict[str, str | list[str]] = {"args": ["-headless"]}
            if binary := os.environ.get("FIREFOX_BINARY"):
                options["binary"] = binary
            session = driver.request("/session", {"capabilities": {"alwaysMatch": {
                "browserName": "firefox", "moz:firefoxOptions": options,
            }}})
            driver.session = "/session/" + session["sessionId"]
            print("Firefox", session["capabilities"]["browserVersion"], flush=True)
            driver.request("/moz/addon/install", {"path": str(ROOT / "dist"), "temporary": True})
            base = f"http://127.0.0.1:{server.server_port}"
            check_article(driver, base)
            check_restricted_pages(driver, base)
            check_board(driver, base)
            check_public_layouts(driver, base)
            check_discussion_and_reference_layouts(driver, base)
            check_view_layout(driver, base)
        finally:
            if driver.session:
                driver.request("", method="DELETE")
            process.terminate()
            server.shutdown()


if __name__ == "__main__":
    main()
