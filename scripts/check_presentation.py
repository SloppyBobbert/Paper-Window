"""Check local submission links, image alternatives, media, and release integrity."""

from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.targets = []
        self.ids = set()
        self.missing_alt = 0

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        self.targets.extend(attributes[key] for key in ('href', 'src', 'poster') if attributes.get(key))
        if attributes.get('id'):
            self.ids.add(attributes['id'])
        if tag == 'img' and 'alt' not in attributes:
            self.missing_alt += 1


def anchors(path):
    if path.suffix == '.md':
        headings = re.findall(r'^#{1,6}\s+(.+)$', path.read_text(), re.M)
        return {re.sub(r'[^\w\- ]', '', heading.lower()).replace(' ', '-') for heading in headings}
    parser = Links()
    parser.feed(path.read_text())
    return parser.ids


def check_links():
    files = [ROOT / 'README.md', ROOT / 'SITE-COVERAGE.md', ROOT / 'release/README.md',
             *sorted((ROOT / 'docs').glob('*.md')), ROOT / 'docs/showcase.html',
             *sorted((ROOT / 'demo').rglob('*.html'))]
    count = 0
    for path in files:
        content = path.read_text()
        parser = Links()
        parser.feed(content)
        if parser.missing_alt:
            raise AssertionError(f'{path.relative_to(ROOT)} has an image with no alt attribute')
        markdown = re.findall(r'(!?)\[([^\]]*)\]\(([^\s)]+)\)', content) if path.suffix == '.md' else []
        for image, label, _ in markdown:
            if image == '!' and not label.strip():
                raise AssertionError(f'{path.relative_to(ROOT)} has an image with no alternative text')
        for target in parser.targets + [link[2] for link in markdown]:
            parts = urlsplit(target)
            if parts.scheme or parts.netloc:
                continue
            dest = (path.parent / unquote(parts.path)).resolve() if parts.path else path
            if not dest.exists() or not dest.is_relative_to(ROOT):
                raise AssertionError(f'{path.relative_to(ROOT)}: invalid local link {target}')
            if parts.fragment and dest.is_file() and dest.suffix in {'.md', '.html'}:
                if unquote(parts.fragment) not in anchors(dest):
                    raise AssertionError(f'{path.relative_to(ROOT)}: missing heading/id {target}')
            count += 1
    print(f'PASS: {count} local links and image alternatives')


def decode_json(value, label):
    try:
        return json.loads(value)
    except (ValueError, UnicodeError) as error:
        raise AssertionError(f'Invalid JSON in {label}: {error}') from error


def check_release():
    path = ROOT / 'release/paper-window.zip'
    expected = (ROOT / 'release/SHA256SUMS').read_text().split()[0]
    assert sha256(path.read_bytes()).hexdigest() == expected
    with ZipFile(path) as archive:
        assert archive.testzip() is None
        manifest = decode_json(archive.read('manifest.json'), 'release manifest')
        assert manifest['name'] == 'Paper Window'
        assert set(manifest['permissions']) == {'activeTab', 'scripting', 'storage'}
        assert not manifest.get('host_permissions')
    print('PASS: submission ZIP, checksum and minimal permissions')


def check_media():
    media = ROOT / 'docs/media'
    for name, expected_duration in [('01-guest-view.mp4', 32), ('02-image-board.mp4', 27), ('guest-view-preview.gif', 14)]:
        path = media / name
        result = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration:stream=codec_name,width,height',
                                 '-of', 'json', str(path)], check=True, capture_output=True, text=True)
        info = decode_json(result.stdout, name)
        assert abs(float(info['format']['duration']) - expected_duration) < .1, name
        assert info['streams'][0]['width'] > 0 and info['streams'][0]['height'] > 0
        if path.suffix == '.mp4':
            assert info['streams'][0]['codec_name'] == 'h264'
        subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'null', '-'], check=True)
    print('PASS: both captioned MP4s and the GIF decode with documented durations')


if __name__ == '__main__':
    check_links()
    check_release()
    check_media()
