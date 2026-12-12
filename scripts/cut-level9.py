#!/usr/bin/env python3
"""Cut the Level 9 sprite pack (sprite-packs/level-9) into the game's sheets.

Run from the repository root:

    python3 -I scripts/cut-level9.py

It needs Python 3 and Pillow. It writes two sheets to src/assets
(basement-play-sheet.png and basement-room-sheet.png) and src/basementpack.ts,
which lists where each frame is on its sheet and the anchor points the drawing
and the level's layout line up by. Running it again gives the same files.

The pack has four sheets and no single sprites, laid out on a grid. Each frame
is found by its box on its sheet (the boxes below were measured from the alpha
channel, as sprite-packs/README.md says) and scaled so the part of it that
stands for something in play is that thing's size: the Brassman standing is
its 76 px hurt box tall, a relay is its 80 px floor strip wide, a side tier is
68 px of ledge, the catwalk 184 px. Every Brassman frame is at the one scale,
so it does not grow or shrink from pose to pose. The sheets are at art
density, two sprite pixels to one logical pixel.

Left out on purpose: the hatch's rattle frame, the target mark and the floor
arrow as a charge cue. The game gives no hazard warnings (Nick, Dec 6).
"""

from __future__ import annotations

import json
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'sprite-packs', 'level-9', 'sheets')
OUT = os.path.join(ROOT, 'src', 'assets')
ART = 2  # sprite pixels per logical pixel

# Sizes in logical px. They must match src/basement.ts (a test checks).
BRASS_H = 76  # the Brassman standing: its hurt box is 40 x 76
RELAY_W = 80  # a floor relay strip
TIER_W = 68  # a side tier in the chamber
CATWALK_W = 184  # the centre catwalk
SHELF_TALL_W, SHELF_LOW_W = 108, 56  # shelf units: their top plank is 104 px or 52 px up
PIPE_W = 96  # a pipe ledge
HATCH_W = 27  # the service hatch: the locker's width
STATION_W = 44  # the 1958 box in its station on the wall
PLATE_W = 30
ARROW_W = 26
LAMP_W = 16
ARCH_W = 150
WALL = 64  # one stone wall tile
CAPSULE_W = 12
HAND_W, POINTER_W, SLIP_W, TORSO_W = 44, 40, 24, 84  # the scenes' props

# Boxes on the sheets, measured from alpha >= 128.
SHEET_BOXES = {
    'brassman': {
        'stand': (119, 62, 307, 368),
        'turn': (490, 66, 720, 368),
        'scrape': (883, 90, 1192, 368),
        'lean': (88, 531, 339, 771),
        'dash0': (458, 505, 752, 766),
        'dash1': (872, 503, 1182, 771),
        'strike': (43, 932, 349, 1222),
        'recover': (486, 882, 731, 1191),
        'frozen': (864, 889, 1159, 1188),
    },
    'basement-mechanisms': {
        'hatch-shut': (31, 48, 321, 312),
        'hatch-open': (707, 48, 998, 312),
        'station-empty': (32, 372, 318, 615),
        'station-box': (370, 372, 656, 615),
        'station-home': (709, 372, 996, 615),
        'relay-dark': (32, 772, 314, 888),
        'relay-lit': (369, 728, 650, 886),
        'arrow': (698, 729, 979, 922),
        'plate': (1321, 767, 1587, 887),
    },
    'basement-environment': {
        'stone': (80, 96, 351, 366),
        'tier': (474, 241, 786, 340),
        'shelf': (873, 85, 1188, 392),
        'pipe': (56, 534, 398, 733),
        'lamp': (568, 510, 692, 726),
        'arch-dark': (857, 462, 1205, 774),
        'arch-lit': (52, 857, 398, 1168),
        'arch-reversed': (455, 859, 802, 1169),
        'catwalk': (858, 961, 1208, 1126),
    },
    'basement-small-props': {
        'torso': (53, 162, 484, 548),
        'capsule': (623, 310, 823, 545),
        'hand': (947, 131, 1241, 577),
        'pointer': (1388, 284, 1710, 532),
        'slip': (1862, 295, 2096, 518),
    },
}

# Where the Brassman's body is centred in each frame, in sheet px: the speed
# lines, sparks, steam and the strike ring are left out of it.
BRASS_BODY_X = {
    'stand': 213, 'turn': 605, 'scrape': 1005, 'lean': 213, 'dash0': 590,
    'dash1': 1010, 'strike': 222, 'recover': 608, 'frozen': 1030,
}
# The middle of the chest window in each frame, sheet px: where the capsule sits until it drops.
BRASS_CHEST = {
    'stand': (197, 185), 'turn': (580, 184), 'scrape': (968, 212), 'lean': (196, 612),
    'dash0': (570, 616), 'dash1': (977, 616), 'strike': (184, 1004), 'recover': (568, 998), 'frozen': (997, 1008),
}
# Rows (sheet px, from the frame's top) where a standing surface's top edge is.
CATWALK_DECK = 76  # the plank under the rail
PIPE_TOP = 59  # the top of the straight pipe run (most columns), where his feet go; the clamps stand 5 rows above it


_sheets: dict[str, Image.Image] = {}


def sheet(name: str) -> Image.Image:
    if name not in _sheets:
        _sheets[name] = Image.open(os.path.join(SRC, name + '.png')).convert('RGBA')
    return _sheets[name]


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


def by_scale(name: str, box: tuple[int, int, int, int], k: float) -> Image.Image:
    """k: art px per sheet px."""
    return scaled(sheet(name), box, max(1, round((box[2] - box[0]) * k)), max(1, round((box[3] - box[1]) * k)))


def by_width(name: str, box: tuple[int, int, int, int], w: float) -> tuple[Image.Image, float]:
    k = w * ART / (box[2] - box[0])
    return by_scale(name, box, k), k


frames: dict[str, tuple[str, Image.Image]] = {}
anchors: dict[str, object] = {}

# ---- The Brassman: one scale for every frame. It faces left in the pack. ----
boxes = SHEET_BOXES['brassman']
k = BRASS_H * ART / (boxes['stand'][3] - boxes['stand'][1])
brass_anchor = {}
for name, box in boxes.items():
    frames[f'brass-{name}'] = ('bsPlay', by_scale('brassman', box, k))
    cx, cy = BRASS_CHEST[name]
    # x: from the frame's left edge to the body's centre; chest: from the body's centre and the feet; all logical px.
    brass_anchor[name] = {
        'x': round((BRASS_BODY_X[name] - box[0]) * k / ART, 1),
        'chestX': round((cx - BRASS_BODY_X[name]) * k / ART, 1),
        'chestY': round((box[3] - cy) * k / ART, 1),
    }
anchors['brass'] = brass_anchor

# ---- Mechanisms. ----
m = SHEET_BOXES['basement-mechanisms']
im, kk = by_width('basement-mechanisms', m['hatch-shut'], HATCH_W)
frames['hatch-shut'] = ('bsPlay', im)
frames['hatch-open'] = ('bsPlay', by_scale('basement-mechanisms', m['hatch-open'], kk))
for name in ('station-empty', 'station-box', 'station-home'):
    frames[name] = ('bsPlay', by_width('basement-mechanisms', m[name], STATION_W)[0])
im, kk = by_width('basement-mechanisms', m['relay-dark'], RELAY_W)
frames['relay-dark'] = ('bsPlay', im)
anchors['relay'] = {'h': im.height / ART}
# The lit strip at the same scale, its sparks over it: line up the bottoms.
frames['relay-lit'] = ('bsPlay', by_scale('basement-mechanisms', m['relay-lit'], kk))
frames['arrow'] = ('bsPlay', by_width('basement-mechanisms', m['arrow'], ARROW_W)[0])
frames['plate'] = ('bsPlay', by_width('basement-mechanisms', m['plate'], PLATE_W)[0])

# ---- Small props. ----
p = SHEET_BOXES['basement-small-props']
frames['capsule'] = ('bsPlay', by_width('basement-small-props', p['capsule'], CAPSULE_W)[0])
frames['hand'] = ('bsPlay', by_width('basement-small-props', p['hand'], HAND_W)[0])
frames['pointer'] = ('bsPlay', by_width('basement-small-props', p['pointer'], POINTER_W)[0])
frames['slip'] = ('bsPlay', by_width('basement-small-props', p['slip'], SLIP_W)[0])
frames['torso'] = ('bsPlay', by_width('basement-small-props', p['torso'], TORSO_W)[0])

# ---- Room pieces. ----
e = SHEET_BOXES['basement-environment']
frames['stone'] = ('bsRoom', scaled(sheet('basement-environment'), e['stone'], WALL * ART, WALL * ART))
frames['tier'] = ('bsRoom', by_width('basement-environment', e['tier'], TIER_W)[0])
im, kk = by_width('basement-environment', e['catwalk'], CATWALK_W)
frames['catwalk'] = ('bsRoom', im)
anchors['catwalk'] = {'deck': round(CATWALK_DECK * kk / ART, 1), 'h': im.height / ART}
frames['shelf-tall'] = ('bsRoom', by_width('basement-environment', e['shelf'], SHELF_TALL_W)[0])
frames['shelf-low'] = ('bsRoom', by_width('basement-environment', e['shelf'], SHELF_LOW_W)[0])
im, kk = by_width('basement-environment', e['pipe'], PIPE_W)
frames['pipe'] = ('bsRoom', im)
anchors['pipe'] = {'top': round(PIPE_TOP * kk / ART, 1), 'h': im.height / ART}
frames['lamp'] = ('bsRoom', by_width('basement-environment', e['lamp'], LAMP_W)[0])
for name in ('arch-dark', 'arch-lit', 'arch-reversed'):
    frames[name] = ('bsRoom', by_width('basement-environment', e[name], ARCH_W)[0])

# ---- Pack each sheet in rows, 2 px apart, and write it. ----
PAD = 2
WIDTH = {'bsPlay': 1024, 'bsRoom': 512}
FILE = {'bsPlay': 'basement-play-sheet.png', 'bsRoom': 'basement-room-sheet.png'}
placed: dict[str, tuple[str, int, int, int, int]] = {}
for sid in ('bsPlay', 'bsRoom'):
    items = [(n, im) for n, (s, im) in frames.items() if s == sid]
    x = y = row = 0
    spots = []
    for name, im in items:
        if x + im.width > WIDTH[sid]:
            x = 0
            y += row + PAD
            row = 0
        spots.append((name, im, x, y))
        x += im.width + PAD
        row = max(row, im.height)
    out = Image.new('RGBA', (WIDTH[sid], y + row), (0, 0, 0, 0))
    for name, im, sx, sy in spots:
        out.paste(im, (sx, sy))
        placed[name] = (sid, sx, sy, im.width, im.height)
    # 256 colours with hard alpha: a quarter of the bytes, and no visible change at game size.
    out.quantize(colors=256, method=Image.FASTOCTREE, dither=Image.NONE).save(os.path.join(OUT, FILE[sid]), optimize=True)

lines = [
    '// Generated by scripts/cut-level9.py from sprite-packs/level-9. Do not edit by hand: run the script again.',
    '// Frames are [sheet, x, y, width, height] in sheet px, at art density (two sheet px per logical px).',
    '',
    'export const BASEMENT_FRAMES = {',
]
for name, (sid, x, y, w, h) in placed.items():
    lines.append(f"  'bs-{name}': ['{sid}', {x}, {y}, {w}, {h}],")
lines.append('} as const;')
lines.append('')
lines.append('/** Where the art lines up with play, in logical px. */')
lines.append(f'export const BASEMENT_ANCHORS = {json.dumps(anchors)} as const;')
lines.append('')
with open(os.path.join(ROOT, 'src', 'basementpack.ts'), 'w') as f:
    f.write('\n'.join(lines))
print('\n'.join(lines), file=sys.stderr)
