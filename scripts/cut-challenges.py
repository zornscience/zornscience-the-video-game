#!/usr/bin/env python3
"""Cut the December 7 challenge art into one sheet for the unlock challenges.

Run from the repository root:

    python3 -I scripts/cut-challenges.py

It needs Python 3 and Pillow. It reads Nick's sheets in sprite-packs/level-1,
level-3 and level-4 (see sprite-packs/README.md) and writes
src/assets/challenge-sheet.png and src/challengepack.ts: where each frame is on
the sheet, and the points the drawing code lines each family up by (all in
logical px from the frame's top left). Running it again gives the same files.

As in cut-shared.py, pixels with alpha below 16 are a faint haze in every
source sheet and are cleared first; every frame of a family is cut with the
same box and scaled by the same factor, so its frames swap in place. The sheet
is at art density, two sheet px to one logical px.
"""

from __future__ import annotations

import json
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PACKS = os.path.join(ROOT, 'sprite-packs')
OUT = os.path.join(ROOT, 'src', 'assets')
ART = 2

# Sizes in logical px.
HDMI_W = 26  # the switch box, cable and all (the touch box is 20 x 16)
SCREEN_W = 100  # the pull-down screen with its roller
BURNER_W = 12  # the burner's base, tube and tap
FLAME_BOX_H = 40  # tune.burnerFlameHeight, measured from the table top: burner and tall flame together fill it
BEAM_W = 140  # the bridge's width (galleria.ts)
LEVER_H = 38  # the hoist switch on its post (the touch box is 14 x 36)
SCAFFOLD_PLANK_W = 68  # the plank deck: the scaffold solid plus 2 px each side
BARRICADE_W = 26
CONE_W = 12
PALLET_W = 42
LAMP_W = 12
TOOLBOX_W = 24  # the galleria check-in: a site toolbox with a hard hat on its lid
FOOD_W = 18  # the widest of the four
POT_W = 46


def load(rel: str) -> Image.Image:
    im = Image.open(os.path.join(PACKS, rel)).convert('RGBA')
    im.putalpha(im.split()[3].point(lambda v: 0 if v < 16 else v))
    return im


def grid(im: Image.Image, cols: int, rows: int, ysplit: list[int] | None = None) -> list[Image.Image]:
    W, H = im.size
    ys = [0] + (ysplit or [round(j * H / rows) for j in range(1, rows)]) + [H]
    return [im.crop((round(i * W / cols), ys[j], round((i + 1) * W / cols), ys[j + 1])) for j in range(rows) for i in range(cols)]


def bbox(im: Image.Image) -> tuple[int, int, int, int]:
    return im.split()[3].point(lambda v: 255 if v >= 128 else 0).getbbox()


def union(boxes):
    return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))


def scaled(part: Image.Image, k: float) -> Image.Image:
    w = max(1, round(part.width * k))
    h = max(1, round(part.height * k))
    out = part.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
    px = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a >= 128 else (0, 0, 0, 0)
    return out


def first_row(im: Image.Image, test, share: float, start: int = 0) -> int:
    """The first row from `start` down where pixels passing `test` span `share` of the opaque width."""
    px = im.load()
    b = bbox(im)
    need = (b[2] - b[0]) * share
    for y in range(max(start, b[1]), b[3]):
        n = sum(1 for x in range(b[0], b[2]) if px[x, y][3] >= 128 and test(px[x, y]))
        if n >= need:
            return y
    raise SystemExit('row not found')


frames: dict[str, Image.Image] = {}
anchors: dict[str, dict[str, float]] = {}


def r2(v: float) -> float:
    return round(v, 2)


def family(name: str, cells: list[Image.Image], names: list[str], k: float, crop=None):
    crop = crop or union([bbox(c) for c in cells])
    for c, n in zip(cells, names):
        frames[f'{name}-{n}'] = scaled(c.crop(crop), k)
    return crop


# ---- Level 1 ----
cells = grid(load('level-1/sprites/hdmi-input-panel.png'), 3, 1)
crop = union([bbox(c) for c in cells])
k = HDMI_W * ART / (crop[2] - crop[0])
family('hdmi', cells, ['wait', 'press', 'on'], k, crop)
anchors['hdmi'] = {'x': r2((crop[2] - crop[0]) * k / ART / 2), 'y': 0}

cells = grid(load('level-1/sprites/projection-screen.png'), 3, 1)
crop = union([bbox(c) for c in cells])
k = SCREEN_W * ART / (crop[2] - crop[0])
family('screen', cells, ['blue', 'static', 'atom'], k, crop)
# The picture area: the blue of the first frame.
blue = cells[0].crop(crop)
bpx = blue.load()
xs = [x for x in range(blue.width) for y in range(0, blue.height, 4) if bpx[x, y][3] and bpx[x, y][2] > 180 and bpx[x, y][0] < 90]
ys = [y for y in range(blue.height) for x in range(0, blue.width, 4) if bpx[x, y][3] and bpx[x, y][2] > 180 and bpx[x, y][0] < 90]
anchors['screen'] = {'x': r2(min(xs) * k / ART), 'y': r2(min(ys) * k / ART), 'w': r2((max(xs) - min(xs)) * k / ART), 'h': r2((max(ys) - min(ys)) * k / ART)}

# The burner: the base and tube from the unlit frame at one scale, and the flame
# above the nozzle from the lit frames at another, so burner and tall flame
# together fill the flame box (10 x 40, from the table top) while the burner
# stays a table-top size.
cells = grid(load('level-1/sprites/bunsen-burner.png'), 4, 1)
crop = union([bbox(c) for c in cells])
unlit = bbox(cells[0])
nozzle = unlit[1]
body = (unlit[0], nozzle, unlit[2], unlit[3])
kb = BURNER_W * ART / (body[2] - body[0])
frames['burner-body'] = scaled(cells[0].crop(body), kb)
tube = cells[0].crop((unlit[0], nozzle, unlit[2], nozzle + 3))
tb = bbox(tube)
tube_mid = unlit[0] + (tb[0] + tb[2]) / 2
anchors['burner'] = {'x': r2((tube_mid - body[0]) * kb / ART), 'y': r2((body[3] - body[1]) * kb / ART)}
flames = [c.crop((crop[0], crop[1], crop[2], nozzle + 2)) for c in cells[1:]]
# Each lit frame is cut to its own tip, so the level can stretch every one of
# them from the nozzle to the top of the flame box: the flame is always as tall
# as what it hurts. The tall frame sets the scale.
body_h = (body[3] - body[1]) * kb / ART
tall = bbox(flames[2])
kf = (FLAME_BOX_H - body_h) * ART / (tall[3] - tall[1])
anchors['flame'] = {}
for f, n in zip(flames, ['left', 'right', 'tall']):
    fb = bbox(f)
    box = (fb[0], fb[1], fb[2], f.height)
    frames[f'flame-{n}'] = scaled(f.crop(box), kf)
    anchors['flame'][n] = {'x': r2((tube_mid - crop[0] - fb[0]) * kf / ART), 'y': r2((f.height - fb[1]) * kf / ART)}

# ---- Level 3 ----
cells = grid(load('level-3/sprites/construction-hoist.png'), 4, 2)
beams, levers = cells[:4], cells[4:]
crop = union([bbox(c) for c in beams])
orange = lambda p: p[0] > 170 and 80 < p[1] < 190 and p[2] < 90


def deck(im: Image.Image, share: float) -> tuple[int, int, int]:
    """The beam's walking surface in one frame: its top row, and its left and right ends (source px)."""
    top = first_row(im, orange, share)
    px = im.load()
    b = bbox(im)
    xs = [x for y in range(top, min(b[3], top + 40)) for x in range(b[0], b[2]) if px[x, y][3] >= 128 and orange(px[x, y])]
    return top, min(xs), max(xs) + 1


# Each frame gets its own anchor: the top left of its beam, and the beam's
# width, so the level can line every frame's deck up with the bridge. The
# slack frame's beam sits a little differently from the still one's.
still = deck(beams[0], 0.6)
k = BEAM_W * ART / (still[2] - still[1])
family('beam', beams, ['still', 'left', 'right', 'slack'], k, crop)
anchors['beam'] = {}
for im, n, share in zip(beams, ['still', 'left', 'right', 'slack'], [0.6, 0.3, 0.3, 0.6]):
    top, left, right = deck(im, share)
    anchors['beam'][n] = {'x': r2((left - crop[0]) * k / ART), 'y': r2((top - crop[1]) * k / ART), 'w': r2((right - left) * k / ART)}

crop = union([bbox(c) for c in levers])
k = LEVER_H * ART / (crop[3] - crop[1])
family('lever', levers, ['up', 'mid-a', 'mid-b', 'down'], k, crop)
anchors['lever'] = {'x': r2((crop[2] - crop[0]) * k / ART / 2), 'y': r2((crop[3] - crop[1]) * k / ART)}

props = grid(load('level-3/sprites/construction-props.png'), 3, 3)
scaffold = props[0]
sb = bbox(scaffold)
wood = lambda p: p[0] > 120 and p[0] > p[1] > p[2] and p[0] - p[2] > 40
plank = first_row(scaffold, wood, 0.8)
# The plank is the widest wooden row: measure its own width, not the tubes'.
spx = scaffold.load()
row = [x for x in range(sb[0], sb[2]) if spx[x, plank + 2][3] >= 128 and wood(spx[x, plank + 2])]
k = SCAFFOLD_PLANK_W * ART / (max(row) - min(row) + 1)
frames['scaffold'] = scaled(scaffold.crop(sb), k)
anchors['scaffold'] = {'x': r2((min(row) - sb[0]) * k / ART), 'y': r2((plank - sb[1]) * k / ART)}

for name, idx, width in [('barricade', 2, BARRICADE_W), ('cone', 3, CONE_W), ('pallet', 6, PALLET_W), ('lamp', 8, LAMP_W), ('toolbox', 7, TOOLBOX_W)]:
    c = props[idx]
    b = bbox(c)
    k = width * ART / (b[2] - b[0])
    frames[name] = scaled(c.crop(b), k)
    anchors[name] = {'x': r2((b[2] - b[0]) * k / ART / 2), 'y': r2((b[3] - b[1]) * k / ART)}

# ---- Level 4 ----
food = load('level-4/food-challenge.png')
cells = grid(food, 4, 2, [385])
items, pots = cells[:4], cells[4:7]
boxes = [bbox(c) for c in items]
k = FOOD_W * ART / max(b[2] - b[0] for b in boxes)
for c, b, n in zip(items, boxes, ['carrot', 'cheese', 'meatball', 'tomato']):
    frames[f'food-{n}'] = scaled(c.crop(b), k)
    anchors[f'food-{n}'] = {'x': r2((b[2] - b[0]) * k / ART / 2), 'y': r2((b[3] - b[1]) * k / ART / 2)}
crop = union([bbox(c) for c in pots])
# Scale by the pot itself (the empty one), not its steam.
pe = bbox(pots[0])
k = POT_W * ART / (pe[2] - pe[0])
family('pot', pots, ['empty', 'half', 'full'], k, crop)
anchors['pot'] = {'x': r2(((pe[0] + pe[2]) / 2 - crop[0]) * k / ART), 'y': r2((crop[3] - crop[1]) * k / ART)}

# ---- Pack in rows, 2 px apart, and write. ----
PAD = 2
WIDTH = 512
placed: dict[str, tuple[int, int, int, int]] = {}
x = y = row_h = 0
spots = []
for name, im in sorted(frames.items(), key=lambda kv: -kv[1].height):
    if x + im.width > WIDTH:
        x = 0
        y += row_h + PAD
        row_h = 0
    spots.append((name, im, x, y))
    x += im.width + PAD
    row_h = max(row_h, im.height)
out = Image.new('RGBA', (WIDTH, y + row_h), (0, 0, 0, 0))
for name, im, sx, sy in spots:
    out.paste(im, (sx, sy))
    placed[name] = (sx, sy, im.width, im.height)
out.save(os.path.join(OUT, 'challenge-sheet.png'), optimize=True)

lines = [
    '// Generated by scripts/cut-challenges.py from the December 7 sheets in sprite-packs. Do not edit by hand: run the script again.',
    '// Frames are [sheet, x, y, width, height] in sheet px, at art density (two sheet px per logical px).',
    '',
    'export const CHALLENGE_FRAMES = {',
]
for name in sorted(placed):
    sx, sy, w, h = placed[name]
    lines.append(f"  '{name}': ['challenge', {sx}, {sy}, {w}, {h}],")
lines.append('} as const;')
lines.append('')
lines.append('/** Where each family lines up with play, in logical px from the frame\'s top left (see the script). */')
lines.append(f'export const CHALLENGE_ANCHORS = {json.dumps(anchors, sort_keys=True)} as const;')
with open(os.path.join(ROOT, 'src', 'challengepack.ts'), 'w') as f:
    f.write('\n'.join(lines) + '\n')
print(f'{len(placed)} frames, sheet {WIDTH} x {y + row_h}')
