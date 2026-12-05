"""Compose captioned demo media from actual Firefox captures (macOS sips + FFmpeg)."""

import base64
import json
from pathlib import Path
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / 'docs/media'
INK, GREEN, CREAM = '#253d35', '#24523a', '#fcf4db'
PAPER, CANVAS, MUTED = '#fffcf4', '#eeeade', '#4b6051'


def svg(w, h, elements):
    return f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{elements}</svg>'


def rect(x, y, w, h, color, radius=0, stroke=None):
    outline = f' stroke="{stroke}" stroke-width="2"' if stroke else ''
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{radius}" fill="{color}"{outline}/>'


def text(x, y, value, size, color=INK, font='Arial', weight=400, spacing: float = 0):
    return f'<text x="{x}" y="{y}" font-family="{font}" font-size="{size}" font-weight="{weight}" letter-spacing="{spacing}" fill="{color}">{escape(value)}</text>'


def lines(x, y, values, size, color=INK, font='Arial', weight=400, step=None):
    return ''.join(text(x, y + i * (step or size * 1.35), value, size, color, font, weight) for i, value in enumerate(values))


def image(path, x, y, w, h):
    data = base64.b64encode(path.read_bytes()).decode('ascii')
    return f'<image x="{x}" y="{y}" width="{w}" height="{h}" xlink:href="data:image/png;base64,{data}" preserveAspectRatio="xMidYMid meet"/>'


def render(work, name, content, destination):
    source = work / f'{name}.svg'
    source.write_text(content)
    subprocess.run(['sips', '-s', 'format', 'png', str(source), '--out', str(destination)], check=True, stdout=subprocess.DEVNULL)


def ffmpeg(*args):
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', *map(str, args)], check=True)


def badge(x, y, width, label):
    return rect(x, y, width, 34, '#e1eddf', 17) + text(x + 14, y + 23, label, 15, GREEN, weight=700)


def logo(x, y):
    return rect(x, y, 52, 52, INK, 12) + f'<path d="M{x+15} {y+13}h22v26h-22z M{x+20} {y+20}h12 M{x+20} {y+26}h12 M{x+20} {y+32}h8" fill="none" stroke="{CREAM}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>'


def hero(shots, work):
    e = rect(0, 0, 1600, 840, CANVAS) + rect(32, 32, 1536, 776, PAPER, 22, '#c3cbbd')
    e += logo(72, 74) + text(143, 105, 'ARTIFICIAL  /  DESKTOP FIREFOX', 19, MUTED, weight=700, spacing=2)
    e += lines(72, 264, ['Paper', 'Window.'], 100, INK, 'Georgia', 700, 108)
    e += lines(76, 445, ['A quieter window', 'into the web.'], 42, GREEN, 'Georgia', 700, 52)
    e += lines(77, 575, ['Open a temporary reading view of', 'content already visible on your tab.'], 24, MUTED, step=34)
    e += badge(76, 678, 137, 'LOCAL VIEW') + badge(225, 678, 170, 'ACTIVE TAB ONLY') + badge(407, 678, 176, 'NO ACCOUNT')
    e += rect(688, 62, 844, 656, '#d9ded4', 12)
    e += image(shots / 'story-guest.png', 700, 74, 820, 625)
    e += text(700, 752, 'Actual Firefox Guest View · owned synthetic article', 18, MUTED, weight=600)
    e += text(76, 773, 'READ WHAT IS ALREADY IN VIEW.', 15, MUTED, weight=700, spacing=2)
    render(work, 'hero', svg(1600, 840, e), MEDIA / 'hero.png')


def comparison(shots, work):
    e = rect(0, 0, 1600, 770, CANVAS)
    e += text(34, 52, 'ONE CLICK. A SEPARATE VIEW.', 26, INK, weight=700, spacing=1.6)
    for x, name, label, caption in [
        (32, 'story-source', '01  /  ORIGINAL TAB', 'Navigation and sidebar stay on the source.'),
        (808, 'story-guest', '02  /  GUEST VIEW', 'Title, byline and readable story in a new tab.'),
    ]:
        e += text(x, 101, label, 19, GREEN, weight=700, spacing=1)
        e += rect(x, 119, 760, 580, '#c3cbbd', 10)
        e += image(shots / f'{name}.png', x + 5, 124, 750, 572)
        e += text(x, 737, caption, 20, MUTED)
    render(work, 'before-after', svg(1600, 770, e), MEDIA / 'before-after.png')


def architecture(work):
    e = rect(0, 0, 1600, 600, CANVAS) + text(48, 72, 'One click. One temporary view.', 46, INK, 'Georgia', 700)
    e += text(50, 110, 'FIREFOX WEBEXTENSIONS  /  LOCAL PROCESSING', 18, MUTED, weight=700, spacing=2)
    nodes = [
        ('01', 'Active tab', ['User selects', 'Open Guest View.'], 'activeTab'),
        ('02', 'Extractor', ['Read rendered DOM.', 'Check prompts and layout.'], 'scripting'),
        ('03', 'Session record', ['Typed GuestView.', 'Random one-use key.'], 'storage.session'),
        ('04', 'Isolated viewer', ['Render text and data images.', 'Remove record on load.'], 'extension page'),
    ]
    for i, (number, title, body, code) in enumerate(nodes):
        x = 48 + i * 391
        e += rect(x, 156, 329, 320, PAPER, 15, '#c3cbbd')
        e += text(x + 24, 198, number, 20, GREEN, weight=700, spacing=1.4)
        e += text(x + 24, 256, title, 31, INK, 'Georgia', 700)
        e += lines(x + 24, 310, body, 21, MUTED, step=32)
        e += rect(x + 24, 408, 280, 42, '#e1eddf', 8) + text(x + 38, 435, code, 20, GREEN, 'Courier', 700)
        if i < len(nodes) - 1:
            e += f'<path d="M{x+340} 316h37m-10-10 10 10-10 10" fill="none" stroke="{GREEN}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'
    e += rect(48, 508, 1504, 53, INK, 10)
    e += text(74, 542, 'Source tab unchanged     ·     No host permissions     ·     No page data sent to a server', 22, CREAM, weight=700)
    render(work, 'architecture', svg(1600, 600, e), MEDIA / 'architecture.png')


# A sequence of real Firefox captures with editorial labels and readable captions.
READING = [
    ('story-source', '01 / PUBLIC ARTICLE', ['Start on the', 'original page.'], ['The source contains a title,', 'byline, three paragraphs,', 'navigation and a sidebar.'], 4, False),
    ('story-source', '02 / ONE CLICK', ['Open Guest', 'View.'], ['Select the Paper Window', 'button in the Firefox toolbar.'], 4, True),
    ('story-guest', '03 / READING VIEW', ['A quieter page.'], ['The readable article is kept.', 'The sidebar and navigation', 'stay on the original tab.'], 6, False),
    ('story-return', '04 / SOURCE UNCHANGED', ['Return to the', 'source tab.'], ['The original page is still', 'open and unchanged.'], 4, False),
    ('preview-guest', '05 / LIMITED PREVIEW', ['An excerpt stays', 'an excerpt.'], ['The Preview label explains', 'that only the visible paragraph', 'is included.'], 5, False),
    ('gate-source', '06 / ACCESS PROMPT', ['A prompt blocks', 'the article.'], ['Guest View does not close', 'or pass the source prompt.'], 4, False),
    ('gate-guest', '07 / SAFE REFUSAL', ['Unavailable', 'means stop.'], ['No article text is copied', 'behind this prompt.'], 5, False),
]
BOARD = [
    ('board-source', '01 / OWNED FIXTURE', ['Start on an', 'image board.'], ['Two local illustrations.', 'Only one has a valid pin link.'], 4, False),
    ('board-guest', '02 / DARK GUEST VIEW', ['A local image', 'board.'], ['The viewer follows Firefox’s', 'dark color setting.'], 5, False),
    ('board-dialog', '03 / ENLARGE', ['Inspect an', 'image.'], ['Select Enlarge on the', 'rosemary cracker card.'], 5, False),
    ('board-closed', '04 / KEYBOARD', ['Escape returns', 'focus.'], ['Press Esc to close the', 'dialog and return focus', 'to the image control.'], 4, False),
    ('pin-source', '05 / LOCAL LINK', ['Open the pin.'], ['Follow the card’s validated', 'link to its original pin.'], 4, False),
    ('pin-guest', '06 / IMAGE POST', ['A separate', 'image view.'], ['Click the toolbar on the pin.', 'See its image and caption.'], 5, False),
]


def stage(shots, work, name, number, item, toolbar):
    shot, label, title, body, _, highlight = item
    w, h = 1280, 720
    e = rect(0, 0, w, h, INK)
    e += rect(22, 22, 868, 676, '#14241d', 12)
    source = shots / f'{shot}.png'
    with source.open('rb') as file:
        file.read(16)
        sw, sh = struct.unpack('>II', file.read(8))
    scale = min(852 / sw, 660 / sh)
    iw, ih = sw * scale, sh * scale
    ix, iy = 30 + (852 - iw) / 2, 30 + (660 - ih) / 2
    e += image(source, ix, iy, iw, ih)
    if highlight and toolbar:
        cx = ix + (toolbar['x'] + toolbar['width'] / 2) / toolbar['outerWidth'] * iw
        cy = iy + (toolbar['y'] + toolbar['height'] / 2) / toolbar['outerHeight'] * ih
        radius = max(12, toolbar['width'] / toolbar['outerWidth'] * iw * .78)
        e += f'<circle cx="{cx}" cy="{cy}" r="{radius}" fill="none" stroke="#ffc978" stroke-width="4"/>'
    e += rect(916, 22, 342, 676, PAPER, 12)
    e += logo(944, 52) + text(1010, 85, 'PAPER WINDOW', 16, INK, weight=700, spacing=1.4)
    e += text(944, 148, label, 15, GREEN, weight=700, spacing=1)
    e += lines(944, 216, title, 34, INK, 'Georgia', 700, 42)
    e += lines(944, 370, body, 19, MUTED, step=31)
    e += rect(944, 568, 280, 1, '#c3cbbd')
    e += lines(944, 604, ['Actual Firefox captures', 'Owned synthetic demo'], 15, MUTED, step=25)
    output = work / f'{name}-{number:02}.png'
    render(work, f'{name}-{number:02}', svg(w, h, e), output)
    return output


def video(shots, work, name, sequence, toolbar):
    frames = []
    for number, item in enumerate(sequence, start=1):
        frames.append((stage(shots, work, name, number, item, toolbar), item[4]))
    manifest = work / f'{name}.txt'
    manifest.write_text(''.join(f"file '{file}'\nduration {duration}\n" for file, duration in frames) + f"file '{frames[-1][0]}'\n")
    output = MEDIA / f'{name}.mp4'
    ffmpeg('-f', 'concat', '-safe', '0', '-i', manifest, '-t', sum(duration for _, duration in frames),
           '-vf', 'fps=30', '-c:v', 'libx264', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', output)
    return output


def main():
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python3 scripts/render_demo_media.py RAW_CAPTURE_DIR')
    shots = Path(sys.argv[1]).resolve()
    MEDIA.mkdir(parents=True, exist_ok=True)
    try:
        toolbar = json.loads((shots / 'toolbar.json').read_text())
    except (OSError, ValueError) as error:
        raise SystemExit(f'Cannot read toolbar capture: {error}') from error
    with TemporaryDirectory() as temporary:
        work = Path(temporary)
        hero(shots, work)
        comparison(shots, work)
        architecture(work)
        stills = {'reading-light': 'story-guest', 'preview': 'preview-guest', 'blocked': 'gate-guest',
                  'board-dark': 'board-guest', 'image-dialog': 'board-dialog', 'pin': 'pin-guest', 'demo-desk': 'demo-desk'}
        for output, source in stills.items():
            ffmpeg('-i', shots / f'{source}.png', '-vf', 'scale=1400:-1:flags=lanczos', '-frames:v', 1, '-update', 1, MEDIA / f'{output}.png')
        # Crop above machine-local paths and transient extension IDs on the debugging page.
        ffmpeg('-i', shots / 'install.png', '-vf', 'crop=iw:800:0:0,scale=1400:-1:flags=lanczos', '-frames:v', 1, '-update', 1, MEDIA / 'install.png')
        reading = video(shots, work, '01-guest-view', READING, toolbar)
        board = video(shots, work, '02-image-board', BOARD, toolbar)
        for clip, poster in [(reading, 'video-01-poster.png'), (board, 'video-02-poster.png')]:
            ffmpeg('-i', clip, '-frames:v', 1, '-update', 1, MEDIA / poster)
        ffmpeg('-i', reading, '-t', 14, '-filter_complex',
               'fps=5,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=3',
               '-loop', 0, MEDIA / 'guest-view-preview.gif')
    print('Created media in', MEDIA)


if __name__ == '__main__':
    main()
