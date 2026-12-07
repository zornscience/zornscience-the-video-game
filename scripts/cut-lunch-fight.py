#!/usr/bin/env python3
"""Cut the cafeteria food fight art (sprite-packs/level-4) into one sheet.

Run from the repository root:

    python3 -I scripts/cut-lunch-fight.py

It needs Python 3 and Pillow. It reads art prompts 21, 17 and 18:
cafeteria-students-v2.png, cafeteria-food-fight.png and tray-return-curtain.png,
and writes src/assets/lunch-fight-sheet.png and src/lunchfightpack.ts, which
lists where each frame is on the sheet and the sizes the drawing code lines the
art up by. Running it again gives the same files.

- Students (prompt 21, which replaced prompt 16's chibi students): a 4 x 2
  grid (peeking, then ducking), drawn at Mr. Zorn's density and enlarged
  exactly 6 times. The cutter shrinks it back to 1 source px per logical px
  (it checks the 6 x 6 blocks are solid), so the tallest peeking student is
  26 px, as drawn. Each frame is trimmed on its own, edged with his 1 px
  near-black outline, and doubled pixel for pixel so the sheet stays at art
  density; the game stands it on the floor by its bottom middle.
- Food: six pieces in a row. The meatballs are 8 px across, the jello cubes
  10 px wide, the splats 14 px wide.
- Curtain: only the first frame (strips hanging still). The strip curtain must
  not change while trays go through it: the tray rider checks in
  scripts/browser-check.cjs read the picture around the belt's end, and a
  swinging curtain would show there when no rider can be touched. The conveyor
  and legs under the arch are left out (the belt is the game's own); the arch
  is 24 px wide and its strips are stretched to make it 38 px tall, repeating
  only rows that match the row above, so the rivets keep their shape.

The sheet is at art density, two sprite pixels to one logical pixel. Pixels
with alpha below 16 are a faint haze and are cleared first; the rest of the
alpha (about 252 in these sheets) is made solid.
"""

from __future__ import annotations

import json
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'sprite-packs', 'level-4')
OUT = os.path.join(ROOT, 'src', 'assets')
ART = 2

STUDENT_BLOCK = 6  # source px per drawn pixel in cafeteria-students-v2.png
STUDENT_H = 26  # logical px, the tallest peeking student as drawn
ZORN_OUTLINE = (8, 7, 8, 255)  # the edge colour of src/assets/zorn-sheet-60.png
MEATBALL_W = 8
JELLO_W = 10
SPLAT_W = 14
CURTAIN_W = 24
CURTAIN_H = 38

STUDENT_COLS = [0, 40, 80, 120, 160]  # in drawn px
STUDENT_ROW = 38  # rows split here
FOOD_SPLITS = [0, 330, 640, 960, 1330, 1760, 2172]
FOOD_NAMES = ['meatball', 'meatball-spin', 'jello', 'jello-wobble', 'splat-meatball', 'splat-jello']
FOOD_W = {'meatball': MEATBALL_W, 'jello': JELLO_W, 'splat': SPLAT_W}
CURTAIN_CELL = (0, 0, 724, 724)  # the first frame
CURTAIN_BOTTOM = 494  # source px: below this is the conveyor and its legs
POST_SRC = 49  # source px, each side post of the arch


def load(name: str) -> Image.Image:
    im = Image.open(os.path.join(SRC, name + '.png')).convert('RGBA')
    im.putalpha(im.split()[3].point(lambda v: 0 if v < 16 else v))
    return im


def bbox(im: Image.Image) -> tuple[int, int, int, int]:
    return im.split()[3].point(lambda v: 255 if v >= 128 else 0).getbbox()


def trim(im: Image.Image) -> Image.Image:
    return im.crop(bbox(im))


def scaled(part: Image.Image, k: float, method: int = Image.LANCZOS) -> Image.Image:
    """Scale by k (sheet px per source px), keep alpha hard-edged."""
    w = max(1, round(part.width * k))
    h = max(1, round(part.height * k))
    out = part.convert('RGBa').resize((w, h), method).convert('RGBA')
    px = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a >= 128 else (0, 0, 0, 0)
    return out


def outlined(im: Image.Image, colour: tuple[int, int, int, int]) -> Image.Image:
    """Paint every solid pixel on the edge of im's silhouette `colour`, as Mr. Zorn's frames are edged."""
    w, h = im.width + 2, im.height + 2
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    out.paste(im, (1, 1))
    src = out.copy().load()
    px = out.load()
    solid = lambda x, y: 0 <= x < w and 0 <= y < h and src[x, y][3] > 0
    for y in range(h):
        for x in range(w):
            if solid(x, y) and not all(solid(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px[x, y] = colour
    return trim(out)


def row_diff(im: Image.Image, y: int) -> int:
    px = im.load()
    return sum(sum(abs(a - b) for a, b in zip(px[x, y], px[x, y - 1])) for x in range(im.width))


def stretch(im: Image.Image, height: int, top: int) -> Image.Image:
    """Make im `height` tall by repeating rows below `top` that match the row above them."""
    extra = height - im.height
    if extra <= 0:
        return im
    rows = list(range(top, im.height - 2))
    rows.sort(key=lambda y: row_diff(im, y))
    safe = sorted(rows[: max(1, len(rows) // 2)])
    reps = {y: extra // len(safe) + (1 if i < extra % len(safe) else 0) for i, y in enumerate(safe)}
    out = Image.new('RGBA', (im.width, height), (0, 0, 0, 0))
    oy = 0
    for y in range(im.height):
        line = im.crop((0, y, im.width, y + 1))
        for _ in range(1 + reps.get(y, 0)):
            out.paste(line, (0, oy))
            oy += 1
    return out


frames: dict[str, Image.Image] = {}
sizes: dict[str, object] = {}

# ---- Students ----
big = load('cafeteria-students-v2')
kids = big.resize((big.width // STUDENT_BLOCK, big.height // STUDENT_BLOCK), Image.NEAREST)
assert kids.resize(big.size, Image.NEAREST).tobytes() == big.tobytes(), 'students are not a clean 6 x 6 pixel grid'
cells = {}
for row, pose in ((0, 'peek'), (1, 'cover')):
    for i in range(4):
        y0, y1 = (0, STUDENT_ROW) if row == 0 else (STUDENT_ROW, kids.height)
        cells[(i, pose)] = trim(kids.crop((STUDENT_COLS[i], y0, STUDENT_COLS[i + 1], y1)))
assert max(c.height for (i, pose), c in cells.items() if pose == 'peek') == STUDENT_H
for (i, pose), c in sorted(cells.items(), key=lambda kv: (kv[0][1] != 'peek', kv[0][0])):
    small = outlined(c, ZORN_OUTLINE)
    frames[f'student-{i}-{pose}'] = small.resize((small.width * ART, small.height * ART), Image.NEAREST)
sizes['student'] = {
    'w': max(f.width for n, f in frames.items() if n.startswith('student')) / ART,
    'h': max(f.height for n, f in frames.items() if n.startswith('student')) / ART,
}

# ---- Food ----
food = load('cafeteria-food-fight')
for name, x0, x1 in zip(FOOD_NAMES, FOOD_SPLITS, FOOD_SPLITS[1:]):
    piece = trim(food.crop((x0, 0, x1, food.height)))
    w = FOOD_W[name.split('-')[0]]
    if name == 'meatball-spin':
        # The spinning frame is drawn a little larger in the source; match the plain meatball's scale.
        w = MEATBALL_W * piece.width / trim(food.crop((FOOD_SPLITS[0], 0, FOOD_SPLITS[1], food.height))).width
    if name == 'jello-wobble':
        w = JELLO_W * piece.width / trim(food.crop((FOOD_SPLITS[2], 0, FOOD_SPLITS[3], food.height))).width
    frames[f'thrown-{name}'] = scaled(piece, w * ART / piece.width)

# ---- Curtain ----
cur = load('tray-return-curtain').crop(CURTAIN_CELL)
arch = cur.crop((0, 0, cur.width, CURTAIN_BOTTOM))
arch = trim(arch)
k = CURTAIN_W * ART / arch.width
small = scaled(arch, k)
lintel = round(110 * k)  # source px from the arch's top to below its lintel: rows above are never repeated
tall = stretch(small, CURTAIN_H * ART, lintel)
post = max(2, round(POST_SRC * k / ART) * ART)
frames['curtain-back'] = tall.crop((0, 0, tall.width - post, tall.height))
frames['curtain-post'] = tall.crop((tall.width - post, 0, tall.width, tall.height))
sizes['curtain'] = {'w': (tall.width - post) / ART, 'h': tall.height / ART, 'post': post / ART}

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
out.save(os.path.join(OUT, 'lunch-fight-sheet.png'), optimize=True)

lines = [
    '// Generated by scripts/cut-lunch-fight.py from sprite-packs/level-4. Do not edit by hand: run the script again.',
    '// Frames are [sheet, x, y, width, height] in sheet px, at art density (two sheet px per logical px).',
    '',
    'export const LUNCH_FIGHT_FRAMES = {',
]
for name, (sx, sy, w, h) in placed.items():
    lines.append(f"  '{name}': ['lunchFight', {sx}, {sy}, {w}, {h}],")
lines.append('} as const;')
lines.append('')
lines.append('/** Sizes in logical px: the largest student frame, and the curtain arch (back part and outer post). */')
lines.append(f'export const LUNCH_FIGHT_SIZES = {json.dumps(sizes)} as const;')
with open(os.path.join(ROOT, 'src', 'lunchfightpack.ts'), 'w') as f:
    f.write('\n'.join(lines) + '\n')
print(f'{len(placed)} frames, sheet {WIDTH} x {y + row}')
