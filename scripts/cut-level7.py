#!/usr/bin/env python3
"""Cut the Level 7 sprite pack (sprite-packs/level-7) into the game's sheets.

Run from the repository root:

    python3 -I scripts/cut-level7.py

It needs Python 3 and Pillow. It writes two sheets to src/assets
(auditorium-play-sheet.png and auditorium-room-sheet.png) and
src/auditoriumpack.ts, which lists where each frame is on its sheet and the
anchor points the drawing and the level's layout line up by. Running it again
gives the same files.

Each frame is scaled so the part of it that stands for something in play is
that thing's size: a flat's painted panel is its 80 px hurt box, the lighting
boom is its 32 px tall hurt box, the riser's lit top is 52 px above the
stage, the wing steps' top tread is 52 px up and each lower tread is where the
art draws it (the level builds its treads from these anchors). The sheets are
at art density, two sprite pixels to one logical pixel.

The drop-zone outline is not cut: the game has no floor markings. The
spotlight's dark frame is made here from the lit one, by dimming its lens.
"""

from __future__ import annotations

import json
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'sprite-packs', 'level-7', 'sprites')
OUT = os.path.join(ROOT, 'src', 'assets')
ART = 2  # sprite pixels per logical pixel

# Sizes in logical px. They must match src/auditorium.ts and src/tunables.ts (a test checks).
FLAT_W = 80  # the painted panel's width: the flat's hurt box
BOOM_H = 32  # the whole lighting boom, wheels to lamp: its hurt box is this tall
CATWALK_W = 128  # one truss section; a catwalk is drawn as a row of them
RISER_UP = 52  # the riser's lit top above the stage
STEPS_UP = 52  # the wing steps' top tread above the stage
SPOT_H = 40  # a hanging spotlight, pipe clamp to lens
BOOTH_W = 132  # the stage manager's booth: the check-in. Its desk is about hip high on Zorn (58 px), so he fits inside
DOOR_H = 96  # the loading dock door
FLOOR_H = 46  # the stage floor strip, from its lit front edge down to the bottom of the view
CURTAIN_W = 208  # one bay of the grand curtain, hung full height: the game stretches its plain drape to reach the stage


def load(name: str) -> Image.Image:
    return Image.open(os.path.join(SRC, name + '.png')).convert('RGBA')


def scaled(im: Image.Image, box: tuple[int, int, int, int], k: float, ky: float | None = None) -> Image.Image:
    """Crop to box, scale by k (art px per source px), keep alpha hard-edged."""
    part = im.crop(box)
    w = max(1, round(part.width * k))
    h = max(1, round(part.height * (ky if ky is not None else k)))
    out = part.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
    px = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a >= 128 else (0, 0, 0, 0)
    return out


def bbox(im: Image.Image) -> tuple[int, int, int, int]:
    # Clear the faint haze (alpha under 16) before measuring, as sprite-packs/README.md says.
    a = im.split()[3].point(lambda v: 255 if v >= 128 else 0)
    return a.getbbox()


def gold(p: tuple[int, int, int, int]) -> bool:
    r, g, b, a = p
    return a >= 128 and r > 200 and g > 150 and b < 120


frames: dict[str, tuple[str, Image.Image]] = {}
anchors: dict[str, object] = {}

# ---- Drop flat: idle and warning share a canvas, so one crop and one scale for both. ----
flat = [load('drop-flat-idle'), load('drop-flat-warning')]
boxes = [bbox(im) for im in flat]
crop = (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
alpha = flat[0].split()[3]
# The panel: the rows that are opaque across nearly the whole width. Above them are the hooks and chains.
wide = [y for y in range(crop[1], crop[3]) if sum(1 for x in range(crop[0], crop[2], 2) if alpha.getpixel((x, y)) >= 128) > (crop[2] - crop[0]) * 0.4]
panel_top = wide[0]
k = FLAT_W * ART / (crop[2] - crop[0])
for im, phase in zip(flat, ('idle', 'warning')):
    frames[f'flat-{phase}'] = ('audPlay', scaled(im, crop, k))
anchors['flat'] = {
    'hooks': round((panel_top - crop[1]) * k) / ART,  # logical px from the frame's top to the panel's top edge
    'panel': round((crop[3] - panel_top) * k) / ART,  # the panel's height: the hurt box
}

# ---- Lighting boom: scaled so the whole rig is the hurt box's height. ----
boom = load('lighting-boom')
bb = bbox(boom)
k = BOOM_H * ART / (bb[3] - bb[1])
frames['boom'] = ('audPlay', scaled(boom, bb, k))
anchors['boom'] = {'w': round((bb[2] - bb[0]) * k) / ART}

# ---- Things to stand on. The top of each lit gold edge is the surface. ----
cw = load('catwalk')
cb = bbox(cw)
k = CATWALK_W * ART / (cb[2] - cb[0])
frames['catwalk'] = ('audPlay', scaled(cw, cb, k))
px = cw.load()
lit = next(y for y in range(cb[1], cb[3]) if sum(1 for x in range(cb[0], cb[2]) if gold(px[x, y])) > (cb[2] - cb[0]) // 3)
anchors['catwalk'] = {'surface': round((lit - cb[1]) * k) / ART, 'w': CATWALK_W}

rs = load('catwalk-riser')
rb = bbox(rs)
px = rs.load()
lit = next(y for y in range(rb[1], rb[3]) if sum(1 for x in range(rb[0], rb[2]) if gold(px[x, y])) > (rb[2] - rb[0]) // 3)
k = RISER_UP * ART / (rb[3] - lit)
frames['riser'] = ('audPlay', scaled(rs, rb, k))
anchors['riser'] = {'surface': round((lit - rb[1]) * k) / ART, 'w': round((rb[2] - rb[0]) * k) / ART}

ws = load('wing-steps')
wb = bbox(ws)
px = ws.load()
# Each tread's lit top: for each column, the first gold row. A tread starts where that row steps up.
tops: list[tuple[int, int]] = []  # (first column, top row)
for x in range(wb[0], wb[2]):
    rows = [y for y in range(wb[1], wb[3]) if gold(px[x, y])]
    if not rows:
        continue
    y = rows[0]
    if not tops or y < tops[-1][1] - 6:
        tops.append((x, y))
top_row = tops[-1][1]
k = STEPS_UP * ART / (wb[3] - top_row)
frames['steps'] = ('audPlay', scaled(ws, wb, k))
anchors['steps'] = {
    'w': round((wb[2] - wb[0]) * k) / ART,
    'h': round((wb[3] - wb[1]) * k) / ART,
    # Each tread: x from the frame's left edge, and its top above the stage, logical px.
    'treads': [{'x': round((x - wb[0]) * k) / ART, 'up': round((wb[3] - y) * k) / ART} for x, y in tops],
}

# ---- The spotlights: the pack's lamp, lit, and the same lamp dark. ----
sp = load('hanging-spotlight')
sb = bbox(sp)
k = SPOT_H * ART / (sb[3] - sb[1])
on = scaled(sp, sb, k)
off = on.copy()
opx = off.load()
for y in range(off.height):
    for x in range(off.width):
        r, g, b, a = opx[x, y]
        if a and r > 150 and g > 110 and b < 170 and r > b + 30:
            # The lens and its glow go a cold, dull grey-blue.
            v = (r + g + b) // 3
            opx[x, y] = (v // 4 + 30, v // 4 + 34, v // 4 + 48, a)
frames['spot-on'] = ('audPlay', on)
frames['spot-off'] = ('audPlay', off)
apx = sp.load()
lens = [(x, y) for y in range(sb[1], sb[3]) for x in range(sb[0], sb[2]) if apx[x, y][3] >= 128 and apx[x, y][0] > 220 and apx[x, y][1] > 180]
anchors['spot'] = {
    'w': round((sb[2] - sb[0]) * k) / ART,
    'h': round((sb[3] - sb[1]) * k) / ART,
    # The middle of the lens, from the frame's top left: the beam starts here.
    'lensX': round((sum(p[0] for p in lens) / len(lens) - sb[0]) * k) / ART,
    'lensY': round((sum(p[1] for p in lens) / len(lens) - sb[1]) * k) / ART,
}


# ---- Room pieces. ----
def by_width(name: str, width: int, sheet: str, frame: str) -> None:
    im = load(name)
    b = bbox(im)
    frames[frame] = (sheet, scaled(im, b, width * ART / (b[2] - b[0])))


def by_height(name: str, height: int, sheet: str, frame: str) -> None:
    im = load(name)
    b = bbox(im)
    frames[frame] = (sheet, scaled(im, b, height * ART / (b[3] - b[1])))


by_width('stage-manager-checkpoint', BOOTH_W, 'audRoom', 'booth')
by_height('loading-dock-exit', DOOR_H, 'audRoom', 'dock')
# The stage floor is tiled: one bay of its fascia, from one post to the next, so it repeats without a seam.
st = load('stage-floor')
sb2 = bbox(st)
POSTS = (84, 168)  # source columns where two neighbouring posts begin
frames['stage'] = ('audRoom', scaled(st, (POSTS[0], sb2[1], POSTS[1], sb2[3]), FLOOR_H * ART / (sb2[3] - sb2[1])))
# The grand curtain in three bands, so it can hang the full height of the wall at Zorn's scale: the rod,
# swags and tails; a stretch of plain drape (vertical folds only) that the game repeats down the wall;
# and the gold-fringed hem that rests on the stage.
gc = load('grand-curtain')
gb = bbox(gc)
k = CURTAIN_W * ART / (gb[2] - gb[0])
whole = scaled(gc, gb, k)
DRAPE = (165, 209)  # source rows of plain drape: below the tails, above the fringe
cut = [round((r - gb[1]) * k) for r in DRAPE]
frames['curtain-top'] = ('audRoom', whole.crop((0, 0, whole.width, cut[0])))
frames['curtain-drape'] = ('audRoom', whole.crop((0, cut[0], whole.width, cut[1])))
frames['curtain-hem'] = ('audRoom', whole.crop((0, cut[1], whole.width, whole.height)))
anchors['curtain'] = {'w': whole.width / ART, 'top': cut[0] / ART, 'drape': (cut[1] - cut[0]) / ART, 'hem': (whole.height - cut[1]) / ART}

# ---- Pack each sheet in rows, 2 px apart, and write it. ----
PAD = 2
WIDTH = {'audPlay': 512, 'audRoom': 512}
FILE = {'audPlay': 'auditorium-play-sheet.png', 'audRoom': 'auditorium-room-sheet.png'}
placed: dict[str, tuple[str, int, int, int, int]] = {}
for sheet in ('audPlay', 'audRoom'):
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
    '// Generated by scripts/cut-level7.py from sprite-packs/level-7. Do not edit by hand: run the script again.',
    '// Frames are [sheet, x, y, width, height] in sheet px, at art density (two sheet px per logical px).',
    '',
    'export const AUDITORIUM_FRAMES = {',
]
for name, (sheet, x, y, w, h) in placed.items():
    lines.append(f"  '{name}': ['{sheet}', {x}, {y}, {w}, {h}],")
lines.append('} as const;')
lines.append('')
lines.append('/** Where the art lines up with play, in logical px. */')
lines.append(f'export const AUDITORIUM_ANCHORS = {json.dumps(anchors)} as const;')
lines.append('')
with open(os.path.join(ROOT, 'src', 'auditoriumpack.ts'), 'w') as f:
    f.write('\n'.join(lines))
print('\n'.join(lines), file=sys.stderr)
