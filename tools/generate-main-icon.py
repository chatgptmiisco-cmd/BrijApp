"""Builds the main launcher icon set from the Divine Bansuri artwork (owner decision 2026-12-24).
Usage: python tools/generate-main-icon.py   (run from the repo root; needs Pillow)
Writes apps/mobile/assets/images/{icon,android-icon-*,splash-icon,favicon}.png, the default
gallery thumbnail and the admin copy. Deterministic. The old feather-and-flute set is produced by
tools/generate-icons.py (kept for reference; do not run it over these files)."""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'apps/mobile/plugins/app-icons/source/divine_bansuri.png'
IMG = ROOT / 'apps/mobile/assets/images'
art = Image.open(SRC).convert('RGB').resize((1024, 1024), Image.LANCZOS)

# iOS / store icon: full-bleed square, no transparency.
art.save(IMG / 'icon.png')

# Android adaptive icon: 108dp canvas, only the middle ~66% is always visible.
# Solid colour sampled from the artwork's own border, so the foreground melts into it at any mask shape.
edge = Image.new('RGB', (1024, 1024), (0, 0, 0))
border = [art.getpixel((x, y)) for x in range(0, 1024, 8) for y in (3, 1020)] + [art.getpixel((x, y)) for y in range(0, 1024, 8) for x in (3, 1020)]
tone = tuple(sorted(c[i] for c in border)[len(border) // 2] for i in range(3))
bg = Image.new('RGB', (1024, 1024), tone)
bg.save(IMG / 'android-icon-background.png')
S = 0.64
inner = art.resize((int(1024 * S), int(1024 * S)), Image.LANCZOS)
fg = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
off = (1024 - inner.width) // 2
# Feather the edge of the artwork into the blurred background so no square shows.
mask = Image.new('L', inner.size, 0)
ImageDraw.Draw(mask).rounded_rectangle((6, 6, inner.width - 7, inner.height - 7), radius=int(inner.width * 0.18), fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(10))
fg.paste(inner, (off, off), mask)
fg.save(IMG / 'android-icon-foreground.png')

# Themed (monochrome) icon: the bright gold line-work and lotus become the shape.
lum = inner.convert('L')
alpha = lum.point(lambda v: 0 if v < 70 else min(255, (v - 70) * 3))
mono = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
shape = Image.new('RGBA', inner.size, (255, 255, 255, 255))
shape.putalpha(ImageChops.multiply(alpha, mask))
mono.paste(shape, (off, off), shape)
mono.save(IMG / 'android-icon-monochrome.png')

# Splash: the artwork as a rounded tile on the splash colour.
tile = art.resize((512, 512), Image.LANCZOS).convert('RGBA')
m = Image.new('L', (512, 512), 0)
ImageDraw.Draw(m).rounded_rectangle((0, 0, 511, 511), radius=112, fill=255)
tile.putalpha(m)
tile.save(IMG / 'splash-icon.png')

art.resize((48, 48), Image.LANCZOS).save(IMG / 'favicon.png')

# Gallery "Brij default" tile (mobile 256px, admin 512px).
art.resize((256, 256), Image.LANCZOS).save(ROOT / 'apps/mobile/assets/app-icons/thumbs/default.webp', quality=88)
art.resize((512, 512), Image.LANCZOS).save(ROOT / 'apps/admin/public/app-icons/default.webp', quality=88)
print('main icon set written')

# Google Play Console "App icon": 512x512 PNG, under 1 MB, square (Play applies its own corner mask).
store = ROOT / 'apps/mobile/assets/store'
store.mkdir(parents=True, exist_ok=True)
art.resize((512, 512), Image.LANCZOS).convert('RGBA').save(store / 'play-store-icon-512.png', optimize=True)
print('play store icon written')
