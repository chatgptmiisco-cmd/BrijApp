# Regenerates the app icon set (peacock feather). Usage:
#   python tools/generate-icons.py apps/mobile/assets/images
# Requires Pillow. Output is deterministic; commit the PNGs, not a build step.
"""Generates the Mera Brij icon set: a peacock feather (mor pankh). Pure Pillow, deterministic."""
import math
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(sys.argv[1])
SS = 4            # supersampling factor
U = 1000          # design units

# Brand maroon (the same gradient as the in-app hero and brand mark): icon, hero and mark now match.
NAVY_TOP = (123, 43, 55)
NAVY_BOT = (74, 31, 42)
GOLD = (211, 182, 120)
GOLD_LT = (243, 224, 172)
GOLD_DK = (157, 124, 62)
TEAL = (24, 124, 122)
TEAL_DK = (10, 72, 80)
MAROON = (141, 48, 61)
MAROON_DK = (84, 24, 40)
CREAM = (251, 247, 238)

# ---- feather geometry (design units, feather centred around x=500) ------------------------------
# The feather is shortened from the old 70-930 span to 70-760 so the flute (drawn separately, after
# the feather's rotation, so it stays level) fits below it in the same 0-1000 unit square: owner
# decision 2026-12-22, replacing the feather-alone mark with "the feather, resting on the flute".
TOP, BOT = 70, 760          # tip and leaf taper end (the stem itself still runs on past BOT)
EYE_Y = 305
STEM_FOOT = 845             # how far the stem runs down to meet the flute
FLUTE_CY = 835              # flute bar centre line (tuned so the ROTATED stem foot actually touches it)
FLUTE_W, FLUTE_H = 700, 64  # flute bar width/height
FLUTE_HOLES = 5


def xc(y):
    """Stem centre line: a gentle S-curve."""
    t = (y - TOP) / (BOT - TOP)
    return 500 + 34 * math.sin(t * math.pi * 1.15) - 12 * t


def half_width(y):
    """Leaf outline half width: fat around the eye, tapering to tip and foot."""
    if y < TOP or y > BOT:
        return 0.0
    t = (y - TOP) / (BOT - TOP)
    peak = 0.36
    if t < peak:
        u = t / peak
        w = math.sin(u * math.pi / 2) ** 0.85
    else:
        u = (t - peak) / (1 - peak)
        w = math.cos(u * math.pi / 2) ** 1.6
    return 215 * w


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def draw_feather(size, palette, with_eye=True, mono=False):
    """Returns an RGBA image (size x size) containing only the feather, centred in the unit square."""
    S = size * SS
    k = S / U
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    def P(x, y):
        return (x * k, y * k)

    def line(p, q, color, width):
        d.line([P(*p), P(*q)], fill=color, width=max(1, int(width * k)))

    # body fill: the feather's soft greenish-gold vane
    ys = [TOP + i * (BOT - TOP) / 160 for i in range(161)]
    left = [P(xc(y) - half_width(y), y) for y in ys]
    right = [P(xc(y) + half_width(y), y) for y in ys][::-1]
    body = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(body).polygon(left + right, fill=palette["body"] + (255,))
    img.alpha_composite(body)

    # barbs: parallel strands leaving the stem at a constant upward angle until they reach the edge
    n = 36
    ang = math.radians(40)
    for i in range(n):
        ys0 = TOP + 70 + i * (BOT - TOP - 110) / n
        for side in (-1, 1):
            x0, y0 = xc(ys0), ys0
            tt = 0.0
            ex, ey = x0, y0
            while tt < 700:
                tt += 3
                x = x0 + side * tt * math.cos(ang)
                y = y0 - tt * math.sin(ang)
                if y < TOP or abs(x - xc(y)) >= half_width(y):
                    break
                ex, ey = x, y
            col = lerp(palette["barb_a"], palette["barb_b"], 0.5 + 0.5 * math.sin(i * 0.9 + (0 if side < 0 else 1.3))) + (255,)
            line((x0, y0), (ex, ey), col, 7.5)

    # stem: runs on past the leaf's taper to meet the flute
    stem_pts = [P(xc(y), y) for y in [TOP + 20 + i * (STEM_FOOT - TOP - 20) / 120 for i in range(121)]]
    d.line(stem_pts, fill=palette["stem"] + (255,), width=int(13 * k), joint="curve")

    if with_eye:
        cx, cy = xc(EYE_Y), EYE_Y
        def ell(rx, ry, col, dy=0):
            d.ellipse([ (cx - rx) * k, (cy + dy - ry) * k, (cx + rx) * k, (cy + dy + ry) * k ], fill=col)
        ell(128, 164, palette["ring1"] + (255,))
        ell(108, 142, palette["ring2"] + (255,))
        ell(86, 116, palette["ring3"] + (255,))
        ell(56, 80, palette["core"] + (255,), dy=6)
        ell(20, 30, palette["spark"] + (255,), dy=-14)

    img = img.rotate(-12, resample=Image.BICUBIC, center=(S / 2, S * 0.55))
    img = img.transform(img.size, Image.AFFINE, (1, 0, int(S * 0.045), 0, 1, 0), resample=Image.BICUBIC)

    # the flute: drawn AFTER the feather's rotate/shear, so it stays perfectly level underneath it
    draw_flute(ImageDraw.Draw(img), k, palette, mono)
    return img.resize((size, size), Image.LANCZOS)


def draw_flute(d, k, palette, mono=False):
    """The flute as a level horizontal bar the feather's stem rests on. Drawn straight onto the
    already-rotated feather canvas (same `d`/`k`), never rotated itself."""
    gold = (255, 255, 255) if mono else palette["stem"]
    gold_lt = (255, 255, 255) if mono else GOLD_LT
    x0, x1 = 500 - FLUTE_W / 2, 500 + FLUTE_W / 2
    y0, y1 = FLUTE_CY - FLUTE_H / 2, FLUTE_CY + FLUTE_H / 2

    def R(a, b, c, e):
        return [a * k, b * k, c * k, e * k]

    d.rounded_rectangle(R(x0, y0, x1, y1), radius=(FLUTE_H / 2) * k, fill=gold + (255,))
    # a thin highlight near the top edge, for roundness
    d.rounded_rectangle(R(x0 + 10, y0 + 8, x1 - 10, y0 + 18), radius=5 * k, fill=gold_lt + (150,))
    if not mono:
        # decorative end bands (two close lines near each tip), as on a real bansuri
        for ex in (x0 + 46, x0 + 58, x1 - 58, x1 - 46):
            d.line([(ex * k, (y0 - 3) * k), (ex * k, (y1 + 3) * k)], fill=MAROON_DK + (255,), width=max(1, int(3.4 * k)))
    # finger holes: real cut-outs (transparent), not a solid colour, so the mark reads correctly on
    # every background it is placed on (the maroon icon, the Android safe zone, the cream splash).
    span0, span1 = x0 + 118, x1 - 118
    r = 15
    for i in range(FLUTE_HOLES):
        hx = span0 + (span1 - span0) * i / (FLUTE_HOLES - 1)
        d.ellipse(R(hx - r, FLUTE_CY - r, hx + r, FLUTE_CY + r), fill=(0, 0, 0, 0))


COLOR = dict(body=(22, 92, 92), barb_a=GOLD_DK, barb_b=GOLD_LT, stem=GOLD,
             ring1=GOLD, ring2=TEAL_DK, ring3=TEAL, core=MAROON, spark=GOLD_LT)
SPLASH = dict(body=(30, 104, 102), barb_a=GOLD_DK, barb_b=GOLD_LT, stem=MAROON,
              ring1=GOLD_DK, ring2=TEAL_DK, ring3=TEAL, core=MAROON, spark=GOLD_LT)
MONO = dict(body=(255, 255, 255), barb_a=(255, 255, 255), barb_b=(255, 255, 255), stem=(255, 255, 255),
            ring1=(255, 255, 255), ring2=(0, 0, 0), ring3=(255, 255, 255), core=(0, 0, 0), spark=(255, 255, 255))


def gradient_bg(size):
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        for x in range(size):
            t = (0.65 * y + 0.35 * x) / size
            px[x, y] = lerp(NAVY_TOP, NAVY_BOT, t)
    # soft golden glow behind the feather
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    r = size * 0.42
    gd.ellipse([size / 2 - r, size * 0.38 - r, size / 2 + r, size * 0.38 + r], fill=(214, 150, 70, 58))
    glow = glow.filter(ImageFilter.GaussianBlur(size * 0.10))
    img = img.convert("RGBA")
    img.alpha_composite(glow)
    return img


def place(feather, canvas, scale, dy=0.0):
    """Pastes `feather` (full-size square) scaled by `scale`, centred, vertical offset dy (fraction)."""
    size = canvas.size[0]
    f = feather.resize((int(size * scale), int(size * scale)), Image.LANCZOS)
    x = (size - f.size[0]) // 2
    y = (size - f.size[1]) // 2 + int(size * dy)
    canvas.alpha_composite(f, (x, y))
    return canvas


def trim_bbox_center(img):
    return img


OUT.mkdir(parents=True, exist_ok=True)
BIG = 1024
feather_big = draw_feather(BIG, COLOR)

# 1) iOS / store icon: full-bleed square, no transparency, feather fills ~74% of height.
icon = gradient_bg(BIG)
place(feather_big, icon, 0.95, dy=0.0)
icon.convert("RGB").save(OUT / "icon.png")

# 2) Android adaptive icon (108dp canvas, safe zone = central ~66%): the flute is now the widest
#    part of the mark, so it (not the feather) sets how small this must be to clear a circular mask.
adaptive_bg = gradient_bg(BIG).convert("RGB")
adaptive_bg.save(OUT / "android-icon-background.png")
fg = Image.new("RGBA", (BIG, BIG), (0, 0, 0, 0))
place(feather_big, fg, 0.60, dy=0.0)
fg.save(OUT / "android-icon-foreground.png")

# 3) Android themed (monochrome) icon: single-colour silhouette; alpha is what matters.
mono = Image.new("RGBA", (BIG, BIG), (0, 0, 0, 0))
place(draw_feather(BIG, MONO), mono, 0.60, dy=0.0)
# Android tints every opaque pixel: turn the black 'holes' into real transparency.
px = mono.load()
for y in range(mono.size[1]):
    for x in range(mono.size[0]):
        r, g, b, a = px[x, y]
        if a and r + g + b < 384:
            px[x, y] = (255, 255, 255, int(a * (r + g + b) / 384))
mono.save(OUT / "android-icon-monochrome.png")

# 4) Splash: transparent, drawn for the cream splash background (#FBF7EE).
splash = Image.new("RGBA", (512, 512), (0, 0, 0, 0))
place(draw_feather(512, SPLASH), splash, 1.0)
splash.save(OUT / "splash-icon.png")

# 5) Favicon (web target is removed; kept for completeness).
fav = gradient_bg(256)
place(draw_feather(256, COLOR), fav, 0.9)
fav.convert("RGB").resize((48, 48), Image.LANCZOS).convert("RGBA").save(OUT / "favicon.png")
print("done")
