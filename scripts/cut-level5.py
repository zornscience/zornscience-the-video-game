#!/usr/bin/env python3
"""Cut the Level 5 sprite pack (sprite-packs/level-5) into the game's sheets.

Run from the repository root:

    python3 -I scripts/cut-level5.py

It needs Python 3 and Pillow. It writes two sheets to src/assets
(office-play-sheet.png and office-room-sheet.png) and src/officepack.ts, which
lists where each frame is on its sheet and the anchor points the drawing code
lines the art up by. Running it again gives the same files.

Every frame is scaled so that the part of it that stands for a collision box
in the game is exactly that box's size: a copier's cabinet is the copier's
solid, a desk's slab is its 34 px top, a cart's frame is its 32 px box. The
sheets are at art density, two sprite pixels to one logical pixel, like the
Level 4 sheets, so the drawing code stamps them with put(), not put1().
"""

from __future__ import annotations

import json
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'sprite-packs', 'level-5', 'sprites')
OUT = os.path.join(ROOT, 'src', 'assets')
ART = 2  # sprite pixels per logical pixel

# Sizes in logical px. They must match src/office.ts and src/tunables.ts (a test checks).
COPIER_H = 48
BIG_H = 110
JET_LEN = 96
CART_H = 32
DESK_H = 34
FILER_H = 62
CLOCK_H = 72
DOOR_H = 96


def load(name: str) -> Image.Image:
    return Image.open(os.path.join(SRC, name + '.png')).convert('RGBA')


def scaled(im: Image.Image, box: tuple[int, int, int, int], k: float) -> Image.Image:
    """Crop to box, scale by k (art px per source px), keep alpha hard-edged."""
    part = im.crop(box)
    w = max(1, round(part.width * k))
    h = max(1, round(part.height * k))
    out = part.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
    px = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a >= 128 else (0, 0, 0, 0)
    return out


def opaque_rows(im: Image.Image) -> tuple[int, int]:
    a = im.split()[3]
    rows = [y for y in range(im.height) if any(a.getpixel((x, y)) >= 128 for x in range(im.width))]
    return rows[0], rows[-1]


def opaque_cols_at(im: Image.Image, y: int) -> tuple[int, int]:
    a = im.split()[3]
    cols = [x for x in range(im.width) if a.getpixel((x, y)) >= 128]
    return cols[0], cols[-1]


frames: dict[str, tuple[str, Image.Image]] = {}
anchors: dict[str, object] = {}

# ---- Copiers: idle, warning, firing share a canvas. The cabinet is the solid. ----
copier = [load(n) for n in ('copier-idle', 'copier-warning', 'copier-firing')]
top = min(opaque_rows(c)[0] for c in copier)
bottom = max(opaque_rows(c)[1] for c in copier)
body_l, body_r = opaque_cols_at(copier[0], (top + bottom) * 3 // 4)
crop = (0, top, copier[0].width, bottom + 1)
for size, prefix in ((COPIER_H, 'copier'), (BIG_H, 'big-copier')):
    k = size * ART / (bottom + 1 - top)
    for im, phase in zip(copier, ('idle', 'warning', 'firing')):
        frames[f'{prefix}-{phase}'] = ('officePlay', scaled(im, crop, k))
    anchors[prefix] = {
        'left': round(body_l * k) / ART,  # logical px from the frame's left edge to the cabinet's left side
        'w': round((body_r + 1 - body_l) * k) / ART,  # the cabinet's width as drawn
    }

# ---- Paper: warning, burst each way, the spent sheets. One canvas, fitted to the band's length. ----
paper = {n: load(n) for n in ('paper-warning', 'paper-burst-left', 'paper-burst-right', 'paper-recovery')}
p_top = min(opaque_rows(p)[0] for p in paper.values())
p_bottom = max(opaque_rows(p)[1] for p in paper.values())
k = JET_LEN * ART / next(iter(paper.values())).width
for name, im in paper.items():
    frames[name] = ('officePlay', scaled(im, (0, p_top, im.width, p_bottom + 1), k))

# ---- File cart: stopped (with its padlock) and rolling each way. The frame's posts are its box. ----
carts = {n: load(n) for n in ('file-cart-stopped', 'file-cart-left', 'file-cart-right')}
c_top = min(opaque_rows(c)[0] for c in carts.values())
c_bottom = max(opaque_rows(c)[1] for c in carts.values())
cl, cr = opaque_cols_at(carts['file-cart-stopped'], (c_top + c_bottom) // 2)
k = CART_H * ART / (c_bottom + 1 - c_top)
for name, im in carts.items():
    frames[name] = ('officePlay', scaled(im, (0, c_top, im.width, c_bottom + 1), k))
anchors['cart'] = {'mid': round((cl + cr + 1) / 2 * k) / ART, 'w': round((cr + 1 - cl) * k) / ART}

# ---- Furniture that stands on the floor: scaled so its height is the game's. ----
def standing(name: str, height: int, sheet: str) -> None:
    im = load(name)
    t, b = opaque_rows(im)
    a = im.split()[3]
    cols = [x for x in range(im.width) if any(a.getpixel((x, y)) >= 128 for y in range(t, b + 1))]
    k = height * ART / (b + 1 - t)
    frames[name] = (sheet, scaled(im, (cols[0], t, cols[-1] + 1, b + 1), k))


standing('staff-desk', DESK_H, 'officePlay')  # the slab's top row is the desk top
standing('filing-cabinet', FILER_H, 'officePlay')
standing('checkpoint-time-clock', CLOCK_H, 'officeRoom')
standing('service-exit', DOOR_H, 'officeRoom')

# ---- Wall scenery and the floor: scaled to read at game size, kept subdued in the drawing code. ----
for name, scale in (('bulletin-board', 0.2), ('keys-and-pa-speaker', 0.15)):
    im = load(name)
    a = im.split()[3]
    frames[name] = ('officeRoom', scaled(im, im.getbbox(), scale * ART))
carpet = load('office-carpet')
frames['office-carpet'] = ('officeRoom', scaled(carpet, carpet.getbbox(), 46 * ART / carpet.getbbox()[3]))

# ---- Pack each sheet in rows, 2 px apart, and write it. ----
PAD = 2
WIDTH = {'officePlay': 1024, 'officeRoom': 512}
FILE = {'officePlay': 'office-play-sheet.png', 'officeRoom': 'office-room-sheet.png'}
placed: dict[str, tuple[str, int, int, int, int]] = {}
for sheet in ('officePlay', 'officeRoom'):
    items = [(n, im) for n, (s, im) in frames.items() if s == sheet]
    x = y = row = 0
    spots = []
    for name, im in items:
        if x + im.width > WIDTH[sheet]:
            x = 0
            y += row + PAD
            row = 0
        spots.append((name, im, x, y))
        x += im.width + PAD
        row = max(row, im.height)
    out = Image.new('RGBA', (WIDTH[sheet], y + row), (0, 0, 0, 0))
    for name, im, sx, sy in spots:
        out.paste(im, (sx, sy))
        placed[name] = (sheet, sx, sy, im.width, im.height)
    out.save(os.path.join(OUT, FILE[sheet]), optimize=True)

lines = [
    '// Generated by scripts/cut-level5.py from sprite-packs/level-5. Do not edit by hand: run the script again.',
    '// Frames are [sheet, x, y, width, height] in sheet px, at art density (two sheet px per logical px).',
    '',
    'export const OFFICE_FRAMES = {',
]
for name, (sheet, x, y, w, h) in placed.items():
    lines.append(f"  '{name}': ['{sheet}', {x}, {y}, {w}, {h}],")
lines.append('} as const;')
lines.append('')
lines.append('/** Where the art lines up with the collision boxes, in logical px from the frame\'s left edge. */')
lines.append(f'export const OFFICE_ANCHORS = {json.dumps(anchors)} as const;')
lines.append('')
with open(os.path.join(ROOT, 'src', 'officepack.ts'), 'w') as f:
    f.write('\n'.join(lines))
print('\n'.join(lines), file=sys.stderr)
