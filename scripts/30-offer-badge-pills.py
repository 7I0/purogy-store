#!/usr/bin/env python3
"""Green badge pills for the thank-you page offers.

    python3 scripts/30-offer-badge-pills.py
    node scripts/upload-files.mjs art/purogy-pill-lowest-price.png art/purogy-pill-bundles.png

Rendered as images because nothing in the checkout component set takes a green
fill — badge tone stops at neutral/critical and box backgrounds stop at
`subdued`. Same reasoning as the comparison panel, same brand green as the
email templates (#16463D).

Each pill is drawn at 2x and displayed at half size in Reconvert.tsx; the
script prints the display width to put in the Box that wraps the image.
"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
FONTS = Path.home() / "Library" / "Fonts"

# Brighter success green rather than the dark brand green (#16463D): the CTA
# button already owns the dark green, and a badge in the same color read as a
# second button. This is Polaris' success green, which the checkout surface
# uses for positive accents.
GREEN = (16, 128, 67)
WHITE = (255, 255, 255)

H = 48  # 2x — displays at 24px
PAD = 24
FONT = ImageFont.truetype(str(FONTS / "Satoshi-Bold.otf"), 23)

PILLS = {
    "purogy-pill-lowest-price-v3.png": "OUR LOWEST PRICE",
    "purogy-pill-bundles-v3.png": "BUNDLES SAVE UP TO 60%",
}

for name, text in PILLS.items():
    probe = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
    text_w = probe.textlength(text, font=FONT)
    w = int(text_w) + PAD * 2

    canvas = Image.new("RGBA", (w, H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)
    draw.rounded_rectangle((0, 0, w, H), H // 2, fill=GREEN)
    draw.text((w / 2, H / 2 + 1), text, font=FONT, fill=WHITE, anchor="mm")

    out = ROOT / "art" / name
    out.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out)
    print(f"{name}: {w}x{H} -> display {w / 2}px wide, aspectRatio {w / H:.4f}")
