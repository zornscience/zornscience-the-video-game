#!/usr/bin/env python3
"""Cut the shared sprite pack (sprite-packs/shared) into one sheet for every level.

Run from the repository root:

    python3 -I scripts/cut-shared.py

It needs Python 3 and Pillow. It writes src/assets/shared-sheet.png and
src/sharedpack.ts, which lists where each frame is on the sheet and the anchor
points the drawing code lines the art up by. Running it again gives the same files.

Every source sheet is a grid of equal cells. All frames of one family are cut
with the same box inside their cells and scaled by the same factor, so the
artist's alignment between frames (a Staticling's feet, a portal's centre)
carries over and the frames swap in place. The sheet is at art density, two
sprite pixels to one logical pixel. Pixels with alpha below 16 are a faint
haze in every source sheet and are cleared before anything is measured.
"""

from __future__ import annotations

import json
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'sprite-packs', 'shared', 'sprites')
OUT = os.path.join(ROOT, 'src', 'assets')
ART = 2  # sprite pixels per logical pixel

# Sizes in logical px.
STATICLING_WALK_H = 22  # a walking frame, spikes to feet (the hurt box is 18 x 16)
TILE_W = 36  # the ceiling grid cell, rail to rail
PORTAL_W = 36  # the portal fully open
PROTEIN_W = 20  # the bar and its plus sign (the pickup box is 16 x 10)

FAMILIES = {
    # name: (file, columns, rows, frame names in reading order)
    'staticling': ('staticling-sheet', 4, 2, ['walk-a', 'walk-b', 'fall-a', 'fall-b', 'land', 'smug', 'out', 'out-sparks']),
    'tile': ('ceiling-tile-break', 4, 1, ['intact', 'cracked', 'hinged', 'empty']),
    'portal': ('ceiling-portal', 5, 1, ['slit', 'half', 'open-a', 'open-b', 'collapse']),
    'protein': ('protein-bar', 2, 1, ['rest', 'shimmer']),
}


def load(name: str) -> Image.Image:
    im = Image.open(os.path.join(SRC, name + '.png')).convert('RGBA')
    a = im.split()[3].point(lambda v: 0 if v < 16 else v)
    im.putalpha(a)
    return im


def cells(im: Image.Image, cols: int, rows: int) -> list[Image.Image]:
    W, H = im.size
    return [im.crop((round(i * W / cols), round(j * H / rows), round((i + 1) * W / cols), round((j + 1) * H / rows)))
            for j in range(rows) for i in range(cols)]


def bbox(im: Image.Image) -> tuple[int, int, int, int]:
    return im.split()[3].point(lambda v: 255 if v >= 128 else 0).getbbox()


def union(boxes):
    return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))


def scaled(part: Image.Image, k: float) -> Image.Image:
    """Scale by k (art px per source px), keep alpha hard-edged."""
    w = max(1, round(part.width * k))
    h = max(1, round(part.height * k))
    out = part.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
    px = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a >= 128 else (0, 0, 0, 0)
    return out


frames: dict[str, Image.Image] = {}
anchors: dict[str, dict[str, float]] = {}

for fam, (file, cols, rows, names) in FAMILIES.items():
    cs = cells(load(file), cols, rows)
    boxes = [bbox(c) for c in cs]
    crop = union(boxes)
    if fam == 'staticling':
        walk = boxes[0]
        k = STATICLING_WALK_H * ART / (walk[3] - walk[1])
        # Feet: the bottom of the walking frame. Middle: the middle of the walking frame,
        # spikes and all, so its spikes stand out of the 18 px hurt box by the same
        # amount on each side, as the code-drawn one's did.
        feet = walk[3]
        mid = (walk[0] + walk[2]) / 2
        anchors[fam] = {'x': round((mid - crop[0]) * k / ART, 2), 'y': round((feet - crop[1]) * k / ART, 2)}
    elif fam == 'tile':
        k = TILE_W * ART / (boxes[0][2] - boxes[0][0])
        # The top of the rails meets the ceiling; the middle is the middle of the grid cell.
        b = boxes[0]
        anchors[fam] = {'x': round(((b[0] + b[2]) / 2 - crop[0]) * k / ART, 2), 'y': round((b[1] - crop[1]) * k / ART, 2)}
    elif fam == 'portal':
        b = boxes[3]
        k = PORTAL_W * ART / (b[2] - b[0])
        anchors[fam] = {'x': round(((b[0] + b[2]) / 2 - crop[0]) * k / ART, 2), 'y': round(((b[1] + b[3]) / 2 - crop[1]) * k / ART, 2)}
    else:
        k = PROTEIN_W * ART / (crop[2] - crop[0])
        anchors[fam] = {'x': round((crop[2] - crop[0]) * k / ART / 2, 2), 'y': round((crop[3] - crop[1]) * k / ART / 2, 2)}
    for c, name in zip(cs, names):
        frames[f'{fam}-{name}'] = scaled(c.crop(crop), k)

# ---- Pack in rows, 2 px apart, and write. ----
PAD = 2
WIDTH = 256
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
out.save(os.path.join(OUT, 'shared-sheet.png'), optimize=True)

lines = [
    '// Generated by scripts/cut-shared.py from sprite-packs/shared. Do not edit by hand: run the script again.',
    '// Frames are [sheet, x, y, width, height] in sheet px, at art density (two sheet px per logical px).',
    '',
    'export const SHARED_FRAMES = {',
]
for name, (sx, sy, w, h) in placed.items():
    lines.append(f"  '{name}': ['shared', {sx}, {sy}, {w}, {h}],")
lines.append('} as const;')
lines.append('')
lines.append('/** Where each family lines up with play, in logical px from the frame\'s top left. */')
lines.append(f'export const SHARED_ANCHORS = {json.dumps(anchors)} as const;')
with open(os.path.join(ROOT, 'src', 'sharedpack.ts'), 'w') as f:
    f.write('\n'.join(lines) + '\n')
print(f'{len(placed)} frames, sheet {WIDTH} x {y + row}')
