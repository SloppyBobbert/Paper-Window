"""Capture owned demo pages and the actual Firefox add-on in a fresh profile."""

import base64
import functools
import json
import os
from pathlib import Path
import runpy
import shutil
import socket
import subprocess
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from tempfile import gettempdir

ROOT = Path(__file__).resolve().parents[1]
test_harness = runpy.run_path(str(ROOT / 'tests/firefox_test.py'))
ACTION, Driver, until = (test_harness[name] for name in ('ACTION', 'Driver', 'until'))


def capture(driver, folder, name):
    driver.request('/moz/context', {'context': 'chrome'})
    try:
        data = driver.request('/screenshot')
        (folder / f'{name}.png').write_bytes(base64.b64decode(data))
    finally:
        driver.request('/moz/context', {'context': 'content'})
    print('Captured', name, flush=True)


def theme(driver, dark):
    driver.request('/moz/context', {'context': 'chrome'})
    try:
        driver.run(f"Services.prefs.setIntPref('layout.css.prefers-color-scheme.content-override', {0 if dark else 1})")
    finally:
        driver.request('/moz/context', {'context': 'content'})
    assert until(lambda: driver.run(f"return matchMedia('(prefers-color-scheme: {'dark' if dark else 'light'})').matches"))


def run_demo(driver, base, folder):
    def navigate(path):
        driver.request('/url', {'url': base + path})
        until(lambda: driver.run('return document.readyState === "complete"'))

    def shot(name):
        capture(driver, folder, name)

    def kind(expected, title=None):
        assert driver.run("return document.querySelector('#view').dataset.kind") == expected
        if title:
            assert driver.run("return document.querySelector('main h1').textContent") == title

    theme(driver, False)
    navigate('/')
    shot('demo-desk')
    navigate('/story.html')
    source_html = driver.run('return document.body.innerHTML')
    shot('story-source')
    driver.request('/moz/context', {'context': 'chrome'})
    try:
        box = driver.run(f"const r=document.querySelector('{ACTION}').getBoundingClientRect();return {{x:r.x,y:r.y,width:r.width,height:r.height,outerWidth,outerHeight}}")
        (folder / 'toolbar.json').write_text(json.dumps(box))
    finally:
        driver.request('/moz/context', {'context': 'content'})
    source = driver.view()
    kind('article', 'A new ferry route opens Friday')
    assert driver.run("return document.querySelectorAll('main article p').length") == 3
    assert 'Hidden editorial draft' not in driver.run('return document.body.innerText')
    shot('story-guest')
    driver.back_to_source(source)
    assert driver.run('return document.body.innerHTML') == source_html
    shot('story-return')

    navigate('/preview.html')
    shot('preview-source')
    source = driver.view()
    kind('preview', 'The east pier project')
    assert driver.run("return document.querySelectorAll('main article p').length") == 1
    assert 'Hidden continuation' not in driver.run('return document.body.innerText')
    shot('preview-guest')
    driver.back_to_source(source)

    navigate('/story.html?gate=1')
    assert driver.run("return document.querySelector('dialog').matches(':modal')")
    shot('gate-source')
    source = driver.view()
    kind('unavailable')
    assert 'The harbor ferry will start' not in driver.run('return document.body.innerText')
    shot('gate-guest')
    driver.back_to_source(source)
    assert driver.run("return document.querySelector('dialog').matches(':modal')")
    shot('gate-return')

    navigate('/board.html?signup')
    assert driver.run("return !document.querySelector('.signup-promotion').hidden")
    shot('board-source')
    theme(driver, True)
    source = driver.view()
    board_view = driver.request('/window')
    kind('board', 'Holiday appetizers')
    until(lambda: driver.run("return [...document.querySelectorAll('.cards img')].every(img=>img.naturalWidth>0)"))
    shot('board-guest')
    driver.click('.cards button')
    until(lambda: driver.run("return document.querySelector('dialog img').naturalWidth"))
    shot('board-dialog')
    driver.press('dialog button', '\ue00c')
    assert driver.run("return !document.querySelector('dialog').open && document.activeElement.matches('.cards button')")
    shot('board-closed')
    previous = driver.request('/window/handles')
    driver.click('.cards a')
    driver.new_window(previous)
    until(lambda: driver.run("return location.pathname === '/pin/rosemary/' && document.readyState === 'complete'"))
    shot('pin-source')
    pin = driver.view()
    kind('pin', 'Rosemary crackers')
    until(lambda: driver.run("return document.querySelector('figure img').naturalWidth"))
    shot('pin-guest')
    driver.back_to_source(pin)
    driver.request('/window', method='DELETE')
    driver.switch(board_view)
    driver.back_to_source(source)
    assert driver.run("return !document.querySelector('.signup-promotion').hidden")
    theme(driver, False)
    driver.request('/url', {'url': 'about:debugging#/runtime/this-firefox'})
    until(lambda: driver.run("return document.body.innerText.includes('Load Temporary Add-on')"))
    shot('install')
    print('PASS: actual toolbar, article/excerpt, access prompt, board, keyboard and pin', flush=True)


def main():
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python3 scripts/capture_demo.py OUTPUT_DIR')
    folder = Path(sys.argv[1]).resolve()
    folder.mkdir(parents=True, exist_ok=True)
    executable = os.environ.get('GECKODRIVER') or shutil.which('geckodriver')
    if not executable:
        raise SystemExit('Set GECKODRIVER or put it on PATH.')
    addon = (ROOT / os.environ.get('PAPER_WINDOW_ADDON', 'web-ext-artifacts/paper-window.zip')).resolve()
    if not addon.is_file():
        raise SystemExit('Run npm run release first.')
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    handler = functools.partial(SimpleHTTPRequestHandler, directory=ROOT / 'demo')
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, subprocess.Popen(
        [executable, '--host', '127.0.0.1', '--port', str(port), '--allow-system-access', '--profile-root', gettempdir()], stdout=subprocess.DEVNULL
    ) as process:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        driver = Driver(port)
        def ready():
            try:
                return driver.request('/status')['ready']
            except OSError:
                return False
        try:
            until(ready)
            options: dict[str, str | list[str]] = {'args': []}
            if binary := os.environ.get('FIREFOX_BINARY'):
                options['binary'] = binary
            session = driver.request('/session', {'capabilities': {'alwaysMatch': {'browserName': 'firefox', 'moz:firefoxOptions': options}}})
            driver.session = '/session/' + session['sessionId']
            print('Firefox', session['capabilities']['browserVersion'], flush=True)
            driver.request('/window/rect', {'width': 1280, 'height': 720})
            driver.request('/moz/addon/install', {'path': str(addon), 'temporary': True})
            run_demo(driver, f'http://127.0.0.1:{server.server_port}', folder)
        finally:
            if driver.session:
                driver.request('', method='DELETE')
            process.terminate()
            server.shutdown()


if __name__ == '__main__':
    main()
