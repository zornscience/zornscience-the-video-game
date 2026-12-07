#!/usr/bin/env python3
"""Cut the gym's bleacher stands and running track (sprite-packs/level-6) into one sheet.

Run from the repository root:

    python3 -I scripts/cut-gym-extras.py

It needs Python 3 and Pillow. It reads bleacher-stand.png (art prompt 19) and
running-track.png (art prompt 20) and writes src/assets/gym-extra-sheet.png
and src/gymextrapack.ts, which lists where each frame is on the sheet and the
anchor points the drawing code lines the art up by. Running it again gives the
same files.

- Bleachers: three stands, for tiers 52, 104 and 148 px up. Each is scaled to
  64 px wide (a tier's width). The source stands are squatter than the tiers
  (about half as tall as asked for, and one plank short on the two taller), so
  each is rebuilt at its tier's height: the source's handrails, top plank and
  feet as drawn, and between them one of its own planks repeated at an even
  pitch under a stretch of its own frame. The top plank's surface is the
  tier's top.
- Track: the source order is left end, middle, right end, bracket. One scale
  for all of it, set so the deck and its fascia are 16 px deep as in the
  code-drawn track. The middle is cut from one rail post to the next but one,
  so it tiles with one post every half tile; the ends are cut to their gold
  post and a short stretch of deck. The lone bracket is not used: the middle
  tile has its own.

The sheet is at art density, two sprite pixels to one logical pixel. Pixels
with alpha below 16 are a faint haze and are cleared first; the rest of the
alpha (about 252 in these sheets) is made solid.
"""

from __future__ import annotations

import json
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'sprite-packs', 'level-6')
OUT = os.path.join(ROOT, 'src', 'assets')
ART = 2

# Must match TIER in src/gym.ts (a test checks).
TIER_W = 64
TIER_ON = {'low': 52, 'high': 104, 'upper': 148}
PLANKS = {'low': 4, 'high': 8, 'upper': 11}  # as art prompt 19 asked; the source has 4, 7 and 10
BLEACHER_SPLITS = [0, 680, 1420, 2172]

# running-track.png, in source px (measured; see the docstring).
TRACK_ROWS = (225, 560)  # every piece's rows: post tops to bracket feet
DECK_TOP = 372  # the first row of red rubber
DECK_DEPTH = (365, 480)  # the deck's top outline to the fascia's bottom
MIDDLE = (674, 1173)  # left rail post of the middle piece to its third
LEFT_CAP = (56, 200)
RIGHT_CAP = (1680, 1837)
TRACK_DEPTH = 16  # logical px, deck and fascia


def load(name: str) -> Image.Image:
    im = Image.open(os.path.join(SRC, name + '.png')).convert('RGBA')
    im.putalpha(im.split()[3].point(lambda v: 0 if v < 16 else v))
    return im


def bbox(im: Image.Image) -> tuple[int, int, int, int]:
    return im.split()[3].point(lambda v: 255 if v >= 128 else 0).getbbox()


def scaled(part: Image.Image, kx: float, ky: float | None = None) -> Image.Image:
    """Scale by kx, ky (art px per source px), keep alpha hard-edged."""
    ky = kx if ky is None else ky
    w = max(1, round(part.width * kx))
    h = max(1, round(part.height * ky))
    out = part.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
    px = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a >= 128 else (0, 0, 0, 0)
    return out


def lit(im: Image.Image, y: int) -> bool:
    """True for a row of a wooden plank: lit wood across most of its middle half."""
    px = im.load()
    xs = range(im.width // 4, im.width * 3 // 4)
    return sum(1 for x in xs if px[x, y][3] and sum(px[x, y][:3]) > 300) > len(xs) // 2


def rebuild(im: Image.Image, height: int, planks: int) -> Image.Image:
    """
    Rebuild a stand `height` art px tall with `planks` planks at an even pitch: the source's top
    (handrails and top plank) and its feet as drawn, and between them copies of one plank from the
    middle of the source, each under a gap of the source's own frame scaled to fit.
    """
    bands = []  # [start, end) of each plank, top down
    y = 0
    while y < im.height:
        if lit(im, y):
            s0 = y
            while y < im.height and lit(im, y):
                y += 1
            bands.append((s0, y))
        y += 1
    top_end = bands[0][1]
    last_end = bands[-1][1]
    mid = bands[len(bands) // 2]
    above = bands[len(bands) // 2 - 1]
    gap = im.crop((0, above[1], im.width, mid[0]))
    plank = im.crop((0, mid[0], im.width, mid[1] + 2))  # and its two rows of shadow
    foot = im.crop((0, last_end + 2, im.width, im.height))
    body = height - top_end - foot.height
    pitch = body / (planks - 1)
    out = Image.new('RGBA', (im.width, height), (0, 0, 0, 0))
    out.paste(im.crop((0, 0, im.width, top_end)), (0, 0))
    y = top_end
    for n in range(planks - 1):
        end = top_end + round(pitch * (n + 1))
        g = end - y - plank.height
        out.paste(gap.resize((im.width, g), Image.NEAREST), (0, y))
        out.paste(plank, (0, y + g))
        y = end
    out.paste(foot, (0, y))
    return out


frames: dict[str, Image.Image] = {}
anchors: dict[str, object] = {}

# ---- Bleachers ----
bl = load('bleacher-stand')
for name, x0, x1 in zip(TIER_ON, BLEACHER_SPLITS, BLEACHER_SPLITS[1:]):
    col = bl.crop((x0, 0, x1, bl.height))
    piece = col.crop(bbox(col))
    small = scaled(piece, TIER_W * ART / piece.width)
    # The top plank: the first row down the middle that is lit wood, not outline.
    px = small.load()
    mid = small.width // 2
    deck = next(y for y in range(small.height) if px[mid, y][3] and sum(px[mid, y][:3]) > 300)
    tall = rebuild(small, deck + TIER_ON[name] * ART, PLANKS[name])
    frames[f'gym-stand-{name}'] = tall
    anchors[f'gym-stand-{name}'] = round(deck / ART, 2)

# ---- Track ----
tr = load('running-track')
k = TRACK_DEPTH * ART / (DECK_DEPTH[1] - DECK_DEPTH[0])
y0, y1 = TRACK_ROWS
for name, (a, b) in (('gym-track-left', LEFT_CAP), ('gym-track-middle', MIDDLE), ('gym-track-right', RIGHT_CAP)):
    frames[name] = scaled(tr.crop((a, y0, b, y1)), k)
anchors['track'] = {
    'deck': round((DECK_TOP - y0) * k / ART, 2),  # logical px from the frame's top to the running surface
    'leftIn': round((64 - LEFT_CAP[0]) * k / ART, 2),  # from the left cap's edge to the deck's left end
    'rightIn': round((RIGHT_CAP[1] - 1828) * k / ART, 2),  # from the deck's right end to the right cap's edge
}

# ---- Pack in rows, 2 px apart, and write. ----
PAD = 2
WIDTH = 512
placed: dict[str, tuple[int, int, int, int]] = {}
x = y = row = 0
spots = []
for name, im in frames.items():
    if x + im.width > WIDTH:
        x = 0
        y += row + PAD
        row = 0
    spots.append((name, im, x, y))
    x += im.width + PAD
    row = max(row, im.height)
out = Image.new('RGBA', (WIDTH, y + row), (0, 0, 0, 0))
for name, im, sx, sy in spots:
    out.paste(im, (sx, sy))
    placed[name] = (sx, sy, im.width, im.height)
out.save(os.path.join(OUT, 'gym-extra-sheet.png'), optimize=True)

lines = [
    '// Generated by scripts/cut-gym-extras.py from sprite-packs/level-6. Do not edit by hand: run the script again.',
    '// Frames are [sheet, x, y, width, height] in sheet px, at art density (two sheet px per logical px).',
    '',
    'export const GYM_EXTRA_FRAMES = {',
]
for name, (sx, sy, w, h) in placed.items():
    lines.append(f"  '{name}': ['gymExtra', {sx}, {sy}, {w}, {h}],")
lines.append('} as const;')
lines.append('')
lines.append('/** Logical px: each bleacher stand\'s top plank below its frame\'s top, and where the track\'s deck is in its frames. */')
lines.append(f'export const GYM_EXTRA_ANCHORS = {json.dumps(anchors)} as const;')
with open(os.path.join(ROOT, 'src', 'gymextrapack.ts'), 'w') as f:
    f.write('\n'.join(lines) + '\n')
print(f'{len(placed)} frames, sheet {WIDTH} x {y + row}')
