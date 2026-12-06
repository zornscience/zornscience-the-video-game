#!/usr/bin/env python3
"""Cut the Level 6 sprite pack (sprite-packs/level-6) into the game's sheets.

Run from the repository root:

    python3 -I scripts/cut-level6.py

It needs Python 3 and Pillow. It writes two sheets to src/assets
(gym-play-sheet.png and gym-room-sheet.png) and src/gympack.ts, which lists
where each frame is on its sheet and the anchor points the drawing code lines
the art up by. Running it again gives the same files.

Each frame is scaled so the part of it that stands for something in play is
that thing's size: the ball is its 16 px hurt box, the reticle is 40 px wide,
a tier's bench is its one-way top, the balcony's deck is 96 px wide. The
sheets are at art density, two sprite pixels to one logical pixel.
"""

from __future__ import annotations

import json
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'sprite-packs', 'level-6', 'sprites')
OUT = os.path.join(ROOT, 'src', 'assets')
ART = 2  # sprite pixels per logical pixel

# Sizes in logical px. They must match src/gym.ts and src/tunables.ts (a test checks).
BALL = 16
RETICLE_W = 40
LAUNCHER_H = 36
TIER_W = 64
BENCH_W = 62
BALCONY_W = 96
SCOREBOARD_W = 72
HOOP_H = 52
PADDING_H = 36
DOOR_H = 96
FLOOR_H = 46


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


def bbox(im: Image.Image) -> tuple[int, int, int, int]:
    a = im.split()[3].point(lambda v: 255 if v >= 128 else 0)
    return a.getbbox()


frames: dict[str, tuple[str, Image.Image]] = {}
anchors: dict[str, object] = {}

# ---- Launcher: idle and warning share a canvas, so one crop and one scale for both. ----
launch = [load('ball-launcher-idle'), load('ball-launcher-warning')]
boxes = [bbox(im) for im in launch]
crop = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
k = LAUNCHER_H * ART / (crop[3] - crop[1])
for im, phase in zip(launch, ('idle', 'warning')):
    frames[f'launcher-{phase}'] = ('gymPlay', scaled(im, crop, k))
# The barrel's mouth: the opaque rows of the leftmost columns, measured on the idle frame.
a = launch[0].split()[3]
col = crop[0] + 30
rows = [y for y in range(launch[0].height) if a.getpixel((col, y)) >= 128]
anchors['launcher'] = {
    'mouthY': round(((rows[0] + rows[-1]) / 2 - crop[1]) * k) / ART,  # logical px from the frame's top to the barrel's centre line
    'w': round((crop[2] - crop[0]) * k) / ART,
}

# ---- Ball and reticle. ----
ball = load('basketball')
frames['ball'] = ('gymPlay', scaled(ball, bbox(ball), BALL * ART / (bbox(ball)[2] - bbox(ball)[0])))
ret = load('bounce-reticle')
rb = bbox(ret)
frames['reticle'] = ('gymPlay', scaled(ret, rb, RETICLE_W * ART / (rb[2] - rb[0])))

# ---- Things to stand on, scaled by width: the top row of each is its surface. ----
def by_width(name: str, width: int, sheet: str, frame: str | None = None) -> None:
    im = load(name)
    b = bbox(im)
    frames[frame or name] = (sheet, scaled(im, b, width * ART / (b[2] - b[0])))


by_width('bleacher-platform', TIER_W, 'gymPlay', 'tier')
by_width('bleacher-step', BENCH_W, 'gymPlay', 'bench')
by_width('scoreboard-balcony', BALCONY_W, 'gymPlay', 'balcony')
by_width('scoreboard-checkpoint', SCOREBOARD_W, 'gymRoom', 'scoreboard')


# ---- Scenery scaled by height. ----
def by_height(name: str, height: int, sheet: str) -> None:
    im = load(name)
    b = bbox(im)
    frames[name] = (sheet, scaled(im, b, height * ART / (b[3] - b[1])))


by_height('basketball-hoop', HOOP_H, 'gymRoom')
by_height('wall-padding', PADDING_H, 'gymRoom')
by_height('auditorium-exit', DOOR_H, 'gymRoom')
by_height('hardwood-floor', FLOOR_H, 'gymRoom')

# ---- Pack each sheet in rows, 2 px apart, and write it. ----
PAD = 2
WIDTH = {'gymPlay': 512, 'gymRoom': 512}
FILE = {'gymPlay': 'gym-play-sheet.png', 'gymRoom': 'gym-room-sheet.png'}
placed: dict[str, tuple[str, int, int, int, int]] = {}
for sheet in ('gymPlay', 'gymRoom'):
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
    '// Generated by scripts/cut-level6.py from sprite-packs/level-6. Do not edit by hand: run the script again.',
    '// Frames are [sheet, x, y, width, height] in sheet px, at art density (two sheet px per logical px).',
    '',
    'export const GYM_FRAMES = {',
]
for name, (sheet, x, y, w, h) in placed.items():
    lines.append(f"  '{name}': ['{sheet}', {x}, {y}, {w}, {h}],")
lines.append('} as const;')
lines.append('')
lines.append('/** Where the art lines up with play, in logical px. */')
lines.append(f'export const GYM_ANCHORS = {json.dumps(anchors)} as const;')
lines.append('')
with open(os.path.join(ROOT, 'src', 'gympack.ts'), 'w') as f:
    f.write('\n'.join(lines))
print('\n'.join(lines), file=sys.stderr)
