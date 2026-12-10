#!/usr/bin/env python3
"""Cut the Level 8 sprite pack (sprite-packs/level-8) into the game's sheets.

Run from the repository root:

    python3 -I scripts/cut-level8.py

It needs Python 3 and Pillow. It writes two sheets to src/assets
(fieldhouse-play-sheet.png and fieldhouse-room-sheet.png) and
src/fieldhousepack.ts, which lists where each frame is on its sheet and the
anchor points the drawing and the level's layout line up by. Running it again
gives the same files.

Each frame is scaled so the part of it that stands for something in play is
that thing's size: the equipment cart (without its motion streaks) is its
32 x 24 hurt box, the hurdle island is its 80 x 28 block, a mezzanine section
is 128 px of deck, the vent grate is as wide as the vent. The sheets are at
art density, two sprite pixels to one logical pixel.

The vent grate's amber warning lamp is painted dark here: the game gives no
hazard warnings (Nick, Dec 6). The cart's streaks are cut off; the game draws
its own while it moves.
"""

from __future__ import annotations

import json
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'sprite-packs', 'level-8', 'sprites')
OUT = os.path.join(ROOT, 'src', 'assets')
ART = 2  # sprite pixels per logical pixel

# Sizes in logical px. They must match src/fieldhouse.ts and src/tunables.ts (a test checks).
CART_W, CART_H = 32, 24  # the equipment cart's hurt box: body, wheels and handle
VENT_W = 40  # a floor vent's grille: the vent's width
GRATE_H = 12
PLUME_W, PLUME_H = 40, 72  # the plume over an active vent: its hurt box is the vent's width and 72 px tall
BALL = 22  # the volleyball's diameter
ISLAND_W, ISLAND_H = 80, 28  # the hurdle island, a solid block
DECK_W = 128  # one section of mezzanine deck
FLOOR_H = 46  # the track floor strip, from its top edge down to the bottom of the view
TIMER_H = 64  # the lap-timer post: the check-in
HATCH_W = 64  # the maintenance hatch, set into the floor: the exit
WINDOW_W = 96
RACK_W = 80


def load(name: str) -> Image.Image:
    return Image.open(os.path.join(SRC, name + '.png')).convert('RGBA')


def scaled(im: Image.Image, box: tuple[int, int, int, int], w: int, h: int) -> Image.Image:
    """Crop to box and scale to w x h art px, keeping alpha hard-edged."""
    part = im.crop(box)
    out = part.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
    px = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a >= 128 else (0, 0, 0, 0)
    return out


def bbox(im: Image.Image) -> tuple[int, int, int, int]:
    # Clear the glow and faint haze (alpha under 128) before measuring, as sprite-packs/README.md says.
    a = im.split()[3].point(lambda v: 255 if v >= 128 else 0)
    return a.getbbox()


def by_width(im: Image.Image, box: tuple[int, int, int, int], w: float) -> Image.Image:
    k = w * ART / (box[2] - box[0])
    return scaled(im, box, round(w * ART), max(1, round((box[3] - box[1]) * k)))


def by_height(im: Image.Image, box: tuple[int, int, int, int], h: float) -> Image.Image:
    k = h * ART / (box[3] - box[1])
    return scaled(im, box, max(1, round((box[2] - box[0]) * k)), round(h * ART))


frames: dict[str, tuple[str, Image.Image]] = {}
anchors: dict[str, object] = {}

# ---- The equipment cart, facing each way, without its streaks. ----
for side in ('right', 'left'):
    im = load(f'equipment-cart-{side}')
    b = bbox(im)
    px = im.load()

    def purple(x: int) -> bool:
        col = [px[x, y] for y in range(b[1], b[3]) if px[x, y][3] >= 128]
        return bool(col) and all(p[2] > 150 and p[0] > 100 and p[1] < 120 for p in col)

    cols = [x for x in range(b[0], b[2]) if any(px[x, y][3] >= 128 for y in range(b[1], b[3])) and not purple(x)]
    # The body is the widest run of columns with no streak in it.
    runs: list[list[int]] = []
    for x in cols:
        if runs and x == runs[-1][-1] + 1:
            runs[-1].append(x)
        else:
            runs.append([x])
    body = max(runs, key=len)
    rows = [y for y in range(b[1], b[3]) if any(px[x, y][3] >= 128 for x in range(body[0], body[-1] + 1))]
    frames[f'cart-{side}'] = ('fhPlay', scaled(im, (body[0], rows[0], body[-1] + 1, rows[-1] + 1), CART_W * ART, CART_H * ART))

# ---- The vent grate with its lamp dark, and the plume. ----
im = load('vent-grate-warning')
px = im.load()
for y in range(im.height):
    for x in range(im.width):
        r, g, b2, a = px[x, y]
        if a and r > 170 and g > 80 and b2 < 120 and r > b2 + 60:
            v = (r + g + b2) // 3
            px[x, y] = (v // 5 + 34, v // 5 + 36, v // 5 + 44, a)
b = bbox(im)
frames['grate'] = ('fhPlay', scaled(im, b, VENT_W * ART, GRATE_H * ART))
im = load('vent-plume')
frames['plume'] = ('fhPlay', scaled(im, bbox(im), PLUME_W * ART, PLUME_H * ART))
im = load('volleyball')
frames['ball'] = ('fhPlay', scaled(im, bbox(im), BALL * ART, BALL * ART))

# ---- Things to stand on. ----
im = load('hurdle-island')
frames['island'] = ('fhPlay', scaled(im, bbox(im), ISLAND_W * ART, ISLAND_H * ART))
im = load('mezzanine-deck')
db = bbox(im)
k = DECK_W * ART / (db[2] - db[0])
frames['deck'] = ('fhPlay', by_width(im, db, DECK_W))
anchors['deck'] = {'w': DECK_W, 'h': round((db[3] - db[1]) * k) / ART}
for side in ('left', 'right'):
    im = load(f'mezzanine-edge-{side}')
    eb = bbox(im)
    # The same scale as the deck, so the caps' top edges line up with it.
    w = max(1, round((eb[2] - eb[0]) * k))
    h = max(1, round((eb[3] - eb[1]) * k))
    frames[f'edge-{side}'] = ('fhPlay', scaled(im, eb, w, h))
    anchors[f'edge-{side}'] = {'w': w / ART, 'h': h / ART}

# ---- Room pieces. ----
im = load('track-floor')
fb = bbox(im)
frames['floor'] = ('fhRoom', by_height(im, fb, FLOOR_H))
im = load('track-overpass-checkpoint')
frames['timer'] = ('fhRoom', by_height(im, bbox(im), TIMER_H))
im = load('maintenance-hatch')
frames['hatch'] = ('fhRoom', by_width(im, bbox(im), HATCH_W))
im = load('atrium-window-panel')
frames['window'] = ('fhRoom', by_width(im, bbox(im), WINDOW_W))
im = load('equipment-rack')
frames['rack'] = ('fhRoom', by_width(im, bbox(im), RACK_W))

# ---- Pack each sheet in rows, 2 px apart, and write it. ----
PAD = 2
WIDTH = {'fhPlay': 512, 'fhRoom': 512}
FILE = {'fhPlay': 'fieldhouse-play-sheet.png', 'fhRoom': 'fieldhouse-room-sheet.png'}
placed: dict[str, tuple[str, int, int, int, int]] = {}
for sheet in ('fhPlay', 'fhRoom'):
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
    '// Generated by scripts/cut-level8.py from sprite-packs/level-8. Do not edit by hand: run the script again.',
    '// Frames are [sheet, x, y, width, height] in sheet px, at art density (two sheet px per logical px).',
    '',
    'export const FIELDHOUSE_FRAMES = {',
]
for name, (sheet, x, y, w, h) in placed.items():
    lines.append(f"  'fh-{name}': ['{sheet}', {x}, {y}, {w}, {h}],")
lines.append('} as const;')
lines.append('')
lines.append('/** Where the art lines up with play, in logical px. */')
lines.append(f'export const FIELDHOUSE_ANCHORS = {json.dumps(anchors)} as const;')
lines.append('')
with open(os.path.join(ROOT, 'src', 'fieldhousepack.ts'), 'w') as f:
    f.write('\n'.join(lines))
print('\n'.join(lines), file=sys.stderr)
