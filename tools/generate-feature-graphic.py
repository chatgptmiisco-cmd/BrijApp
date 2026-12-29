"""Google Play feature graphic (1024x500 PNG) from the Divine Bansuri artwork. Run from the repo root; needs Pillow
and a Windows system font (Georgia). Output: apps/mobile/assets/store/play-feature-graphic-1024x500.png"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
art = Image.open(ROOT / 'apps/mobile/plugins/app-icons/source/divine_bansuri.png').convert('RGB')
W, H = 1024, 500
# Background: the artwork enlarged and blurred, darkened, so the graphic shares its colours.
bg = art.resize((W, W), Image.LANCZOS).crop((0, 262, W, 262 + H)).filter(ImageFilter.GaussianBlur(40))
bg = Image.eval(bg, lambda v: int(v * 0.55))
g = bg.convert('RGBA')
# Artwork tile on the right, with a soft gold glow.
S = 400
tile = art.resize((S, S), Image.LANCZOS).convert('RGBA')
m = Image.new('L', (S, S), 0)
ImageDraw.Draw(m).rounded_rectangle((0, 0, S - 1, S - 1), radius=84, fill=255)
tile.putalpha(m)
x, y = 560, 50
glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
ImageDraw.Draw(glow).rounded_rectangle((x - 6, y - 6, x + S + 6, y + S + 6), radius=90, fill=(255, 170, 60, 150))
g.alpha_composite(glow.filter(ImageFilter.GaussianBlur(28)))
g.alpha_composite(tile, (x, y))
# Text on the left.
d = ImageDraw.Draw(g)
title = ImageFont.truetype('C:/Windows/Fonts/georgiab.ttf', 78)
sub = ImageFont.truetype('C:/Windows/Fonts/georgia.ttf', 32)
d.text((60, 175), 'Mera Brij', font=title, fill=(250, 232, 190))
d.line((64, 280, 224, 280), fill=(212, 175, 95), width=3)
d.text((62, 300), 'Your Braj companion', font=sub, fill=(232, 205, 150))
out = ROOT / 'apps/mobile/assets/store'
out.mkdir(parents=True, exist_ok=True)
g.convert('RGB').save(out / 'play-feature-graphic-1024x500.png', optimize=True)
print('feature graphic written')
