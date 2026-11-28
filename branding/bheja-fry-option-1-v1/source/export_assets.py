"""Mechanical PNG size/format exports from approved image_gen masters.

Artwork is not redrawn here. sips handles resizing and transparent safe-area padding;
ICO packing preserves the exported PNG payloads. Pillow is used only for inspection.
Run on macOS: python3 source/export_assets.py
"""
from pathlib import Path
import json
import struct
import subprocess
import tempfile
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SYMBOL = ROOT / 'logo/symbol-transparent-master.png'
LOGO = ROOT / 'logo/logo-horizontal-master.png'
ICON = ROOT / 'icons/app-icon-master.png'
BANNER = ROOT / 'banners/banner-master.png'

def sips(*args):
    subprocess.run(['/usr/bin/sips', *map(str, args)], check=True, stdout=subprocess.DEVNULL)

def square(src, size, dest):
    dest.parent.mkdir(parents=True, exist_ok=True)
    sips('-z', size, size, src, '--out', dest)

def width(src, pixels, dest):
    dest.parent.mkdir(parents=True, exist_ok=True)
    sips('--resampleWidth', pixels, src, '--out', dest)

for size in [1024, 512, 256, 192, 180, 128, 96, 64]:
    square(ICON, size, ROOT / f'icons/app-icon-{size}.png')

for size in [1024, 512, 256]:
    square(SYMBOL, size, ROOT / f'logo/symbol-transparent-{size}.png')
for size in [1536, 1024, 768, 512]:
    width(LOGO, size, ROOT / f'logo/logo-horizontal-{size}w.png')

for size in [16, 32, 48, 64, 128, 256]:
    square(SYMBOL, size, ROOT / f'web/favicon-{size}.png')
square(ICON, 180, ROOT / 'web/apple-touch-icon.png')
square(ICON, 192, ROOT / 'web/pwa-icon-192.png')
square(ICON, 512, ROOT / 'web/pwa-icon-512.png')

ico_sizes = [16, 32, 48, 64, 256]
payloads = [(ROOT / f'web/favicon-{s}.png').read_bytes() for s in ico_sizes]
offset = 6 + 16 * len(payloads)
entries = []
for size, payload in zip(ico_sizes, payloads):
    n = 0 if size == 256 else size
    entries.append(struct.pack('<BBBBHHII', n, n, 0, 0, 1, 32, len(payload), offset))
    offset += len(payload)
(ROOT / 'web/favicon.ico').write_bytes(struct.pack('<HHH', 0, 1, len(entries)) + b''.join(entries) + b''.join(payloads))

# Standard Android density buckets. The foreground uses the same transparent
# mascot, mechanically padded so the entire mark fits well inside launcher masks.
densities = [('mdpi',48,108),('hdpi',72,162),('xhdpi',96,216),('xxhdpi',144,324),('xxxhdpi',192,432)]
with tempfile.TemporaryDirectory(prefix='bhejafry-icon-export-') as temp:
    for density, legacy, foreground in densities:
        dest = ROOT / f'android/res/mipmap-{density}'
        dest.mkdir(parents=True, exist_ok=True)
        square(ICON, legacy, dest / 'ic_launcher.png')
        intermediate = Path(temp) / f'{density}.png'
        square(SYMBOL, round(foreground * .68), intermediate)
        sips('-p', foreground, foreground, intermediate, '--out', dest / 'ic_launcher_foreground.png')
        im = Image.open(dest / 'ic_launcher_foreground.png')
        assert im.mode == 'RGBA' and im.getpixel((0,0))[3] == 0

for size in [1920, 1440, 1200]:
    dest = ROOT / f'banners/banner-{size}w.png'
    width(BANNER, size, dest)
    sips('-s', 'format', 'jpeg', '-s', 'formatOptions', '90', dest, '--out', ROOT / f'banners/banner-{size}w.jpg')

rows = []
for path in sorted(ROOT.rglob('*')):
    if path.suffix.lower() not in ['.png','.jpg','.ico']:
        continue
    with Image.open(path) as im:
        im.load()
        rows.append({'file':str(path.relative_to(ROOT)), 'width':im.width, 'height':im.height, 'mode':im.mode})
(ROOT / 'source/asset-manifest.json').write_text(json.dumps(rows, indent=2))
print(f'Exported and validated {len(rows)} image files')
