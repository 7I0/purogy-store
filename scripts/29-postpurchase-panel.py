#!/usr/bin/env python3
"""Comparison panel for the post-purchase offer on the thank-you page.

    python3 scripts/29-postpurchase-panel.py
    node scripts/upload-files.mjs art/purogy-pp-panel-d3k2.png

Rendered as an image rather than built out of checkout components on purpose.
The thank-you block can only use Shopify's design tokens, so a table built from
s-grid comes out in checkout greys — it cannot carry the brand green and gold.
An image can, and it is also how the reference flow does it.

A designer will redo this. Keep the copy in one place here so the panel and
ThankYou.tsx can never disagree about the price.
"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "art" / "purogy-pp-panel-d3k2.png"

GREEN = (22, 70, 61)
GREEN_ROW = (28, 84, 72)
GREEN_COL = (39, 105, 88)
GOLD = (255, 179, 39)
WHITE = (255, 255, 255)
MUTED = (168, 196, 186)

W = H = 1080
PAD = 56
RADIUS = 28

FONTS = Path.home() / "Library" / "Fonts"


def font(name, size):
    return ImageFont.truetype(str(FONTS / name), size)


BLACK_F = "Satoshi-Black.otf"
BOLD_F = "Satoshi-Bold.otf"
MED_F = "Satoshi-Medium.otf"


def wrap(draw, text, f, max_w):
    words, lines, line = text.split(), [], ""
    for word in words:
        trial = f"{line} {word}".strip()
        if draw.textlength(trial, font=f) <= max_w or not line:
            line = trial
        else:
            lines.append(line)
            line = word
    if line:
        lines.append(line)
    return lines


def centered(draw, text, f, y, fill, width=W):
    draw.text((width / 2, y), text, font=f, fill=fill, anchor="ma")


def check(draw, cx, cy, r=19):
    draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=GOLD)
    draw.line(
        [(cx - r * 0.45, cy + r * 0.05), (cx - r * 0.1, cy + r * 0.4), (cx + r * 0.5, cy - r * 0.4)],
        fill=GREEN,
        width=6,
        joint="curve",
    )


def cross(draw, cx, cy, r=15):
    for a, b in (((-1, -1), (1, 1)), ((-1, 1), (1, -1))):
        draw.line(
            [(cx + a[0] * r, cy + a[1] * r), (cx + b[0] * r, cy + b[1] * r)],
            fill=MUTED,
            width=6,
        )


ROWS = [
    ("Clears the full parasite cycle", True, True),
    ("Rebuilds the gut lining", True, True),
    ("Keeps working once the cleanse ends", False, True),
    ("Restores the vitamin D most adults lack", False, True),
    ("Our lowest price — $17.49 a bottle", False, True),
]

canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
draw = ImageDraw.Draw(canvas)
draw.rounded_rectangle((0, 0, W, H), RADIUS, fill=GREEN)

title_f = font(BLACK_F, 74)
sub_f = font(BOLD_F, 38)
head_f = font(BOLD_F, 30)
row_f = font(MED_F, 31)

y = PAD + 8
for line in ["Finish what the", "cleanse started"]:
    centered(draw, line, title_f, y, WHITE)
    y += 84

y += 14
centered(draw, "Save 30% — $17.49 instead of $24.99", sub_f, y, GOLD)

# ---- table -----------------------------------------------------------------
# The right column sits on its own lighter panel so the eye lands on the column
# where every row is a yes, which is the whole argument the panel is making.
TABLE_TOP = 320
LABEL_X = PAD + 26
COL_A = W - PAD - 300
COL_B = W - PAD - 110
HEAD_H = 80
ROW_H = 116
table_bottom = TABLE_TOP + HEAD_H + ROW_H * len(ROWS)

draw.rounded_rectangle(
    (COL_B - 96, TABLE_TOP - 12, COL_B + 96, table_bottom + 14), 20, fill=GREEN_COL
)

draw.text((LABEL_X, TABLE_TOP + HEAD_H / 2), "Benefit", font=head_f, fill=MUTED, anchor="lm")
draw.text((COL_A, TABLE_TOP + HEAD_H / 2), "Cleanse", font=head_f, fill=MUTED, anchor="mm")
draw.text((COL_B, TABLE_TOP + HEAD_H / 2), "+ D3 & K2", font=head_f, fill=WHITE, anchor="mm")

row_y = TABLE_TOP + HEAD_H
for i, (label, has_a, has_b) in enumerate(ROWS):
    if i % 2 == 0:
        draw.rounded_rectangle((PAD, row_y, COL_B + 96, row_y + ROW_H - 8), 16, fill=GREEN_ROW)
        draw.rounded_rectangle(
            (COL_B - 96, row_y, COL_B + 96, row_y + ROW_H - 8), 16, fill=GREEN_COL
        )

    mid = row_y + (ROW_H - 8) / 2
    lines = wrap(draw, label, row_f, COL_A - LABEL_X - 130)
    start = mid - (len(lines) - 1) * 21
    for j, line in enumerate(lines):
        draw.text((LABEL_X, start + j * 42), line, font=row_f, fill=WHITE, anchor="lm")

    (check if has_a else cross)(draw, COL_A, mid)
    (check if has_b else cross)(draw, COL_B, mid)
    row_y += ROW_H

foot_f = font(BOLD_F, 27)
centered(draw, "Third-party tested  ·  90-day guarantee  ·  Ships free", foot_f, H - PAD - 26, MUTED)

OUT.parent.mkdir(parents=True, exist_ok=True)
canvas.save(OUT)
print("wrote", OUT)
