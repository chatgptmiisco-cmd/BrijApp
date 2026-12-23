"""Generate every asset the alternate app icons need, from the 22 master PNGs (1024 x 1024, opaque).

    python tools/generate-app-icons.py <Signature-Icons dir> <Festival-Icons dir>

Writes (all committed; EAS builds never run this, they only run plugins/app-icons/index.js):
  apps/mobile/plugins/app-icons/catalog.json          id + category list read by the config plugin
  apps/mobile/plugins/app-icons/source/<id>.png        iOS master (copied unchanged; 1024, no alpha)
  apps/mobile/plugins/app-icons/android-res/...        adaptive + legacy launcher resources per icon
  apps/mobile/assets/app-icons/thumbs/<id>.webp        256 px previews for the in-app gallery (+ default)

Icon id = file name without its number, lower-case, '-' -> '_' ("01-Divine-Bansuri" -> divine_bansuri).
Needs Pillow. Re-running with the same inputs is deterministic.
"""
import json
import re
import shutil
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent / 'apps' / 'mobile'
PLUGIN = ROOT / 'plugins' / 'app-icons'
RES = PLUGIN / 'android-res'
THUMBS = ROOT / 'assets' / 'app-icons' / 'thumbs'

# Adaptive icon: 108 dp canvas, the launcher mask shows the centre 72 dp. The art is inset to 77 %
# of the canvas (83 dp) so it always covers the whole visible window, and the safe zone loses <= 13 %.
FG_PX = 384  # one density-independent bitmap (83 dp at 4.6x); the inset is applied in XML
INSET_PCT = 11.5
LEGACY = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}


def icon_id(path: Path) -> str:
    return re.sub(r'^\d+-', '', path.stem).replace('-', '_').lower()


def edge_color(im: Image.Image) -> str:
    """Average of the outermost ring: the adaptive background that sits behind the art."""
    small = im.resize((64, 64), Image.LANCZOS)
    px = [small.getpixel((x, y)) for x in range(64) for y in range(64) if x in (0, 63) or y in (0, 63)]
    r, g, b = (sum(p[i] for p in px) // len(px) for i in range(3))
    return f'#{r:02X}{g:02X}{b:02X}'


def rounded(im: Image.Image, size: int) -> Image.Image:
    im = im.resize((size, size), Image.LANCZOS).convert('RGBA')
    mask = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), radius=int(size * 4 * 0.2), fill=255)
    im.putalpha(mask.resize((size, size), Image.LANCZOS))
    return im


def main(sig_dir: str, fest_dir: str) -> None:
    sets = [('signature', Path(sig_dir)), ('festival', Path(fest_dir))]
    for d in (PLUGIN / 'source', RES, THUMBS):
        if d.exists():
            shutil.rmtree(d)
        d.mkdir(parents=True)

    catalog, colors = [], []
    for category, folder in sets:
        for src in sorted(folder.glob('*.png')):
            iid = icon_id(src)
            im = Image.open(src)
            assert im.size == (1024, 1024), f'{src}: expected 1024x1024, got {im.size}'
            im = im.convert('RGB')  # opaque: the App Store rejects icons with an alpha channel
            assert all(c['id'] != iid for c in catalog), f'duplicate id {iid}'
            catalog.append({'id': iid, 'category': category, 'source': src.name})

            im.save(PLUGIN / 'source' / f'{iid}.png', optimize=True)
            im.resize((256, 256), Image.LANCZOS).save(THUMBS / f'{iid}.webp', quality=90, method=6)

            name = f'ic_appicon_{iid}'
            (RES / 'drawable-nodpi').mkdir(parents=True, exist_ok=True)
            im.resize((FG_PX, FG_PX), Image.LANCZOS).save(RES / 'drawable-nodpi' / f'{name}_fg.webp', quality=92, method=6)
            colors.append((f'{name}_bg', edge_color(im)))
            (RES / 'mipmap-anydpi-v26').mkdir(parents=True, exist_ok=True)
            (RES / 'mipmap-anydpi-v26' / f'{name}.xml').write_text(
                '<?xml version="1.0" encoding="utf-8"?>\n'
                '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
                f'  <background android:drawable="@color/{name}_bg" />\n'
                '  <foreground>\n'
                f'    <inset android:drawable="@drawable/{name}_fg" android:inset="{INSET_PCT}%" />\n'
                '  </foreground>\n'
                '</adaptive-icon>\n',
                encoding='utf-8',
            )
            for density, px in LEGACY.items():  # Android 7 / 7.1 (no adaptive icons)
                d = RES / f'mipmap-{density}'
                d.mkdir(parents=True, exist_ok=True)
                rounded(im, px).save(d / f'{name}.webp', quality=92, method=6)

    (RES / 'values').mkdir(parents=True, exist_ok=True)
    (RES / 'values' / 'ic_appicon_colors.xml').write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
        + ''.join(f'  <color name="{n}">{c}</color>\n' for n, c in colors)
        + '</resources>\n',
        encoding='utf-8',
    )
    # The default (brand) icon, only for the gallery preview; it is not bundled as an alternate.
    brand = Image.open(ROOT / 'assets' / 'images' / 'icon.png').convert('RGB')
    brand.resize((256, 256), Image.LANCZOS).save(THUMBS / 'default.webp', quality=90, method=6)

    (PLUGIN / 'catalog.json').write_text(json.dumps({'icons': catalog}, indent=2) + '\n', encoding='utf-8')
    print(f'{len(catalog)} icons ->', PLUGIN)


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
