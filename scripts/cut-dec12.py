#!/usr/bin/env python3
"""Cut the Dec 12 ChatGPT art (prompts #27 to #37) into the game's sheets.

Run from the repository root:

    python3 -I scripts/cut-dec12.py

It needs Python 3 and Pillow. It reads the delivered sheets listed in
sprite-packs/dec12-atlas.json (the artist's manifest) and writes one small
sheet per place the art is drawn, so each level still loads only its own art:

    src/assets/kit-sheet.png          every level: check-in post, classroom exit, spills, thrown props
    src/assets/lab-kit-sheet.png      Level 1: joke props, the doorway between its rooms
    src/assets/hall-kit-sheet.png     Level 2: the hallway's wall pieces
    src/assets/opening-kit-sheet.png  opening and ending: the Brassman's walk, whiteboard, clock, desk, outlet
    src/assets/galleria-kit-sheet.png Level 3: gym entrance, pedestal, planter, hanging sign
    src/assets/office-kit-sheet.png   Level 5: happy copier, corridor window, mail slots, shelf
    src/assets/fieldhouse-kit-sheet.png Level 8: stairs, ball machines, keys, padlocks, hatch lid
    src/assets/basement-kit-sheet.png Level 9: the Brassman knocked out, lift, chain, fuse box

and src/kitpack.ts, the frame table. Each delivered PNG is an exact
nearest-neighbour enlargement (checked here: the script stops if it is not),
so it is reduced by its exportScale back to source pixels. Source pixels are
the game's art density (two sheet px per logical px; stamp with put), except
the hallway runners, which scripts/cut-hall-students.py cuts at 1x.

Every frame is the manifest's sourceRect, padding and all, so frames of one
thing (the three check-in states, the six walk frames) swap in place.
Alpha is already hard (0 or 255) in these sheets; it is snapped anyway.
Running it again gives the same files.
"""

from __future__ import annotations

import json
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PACKS = os.path.join(ROOT, 'sprite-packs')
OUT = os.path.join(ROOT, 'src', 'assets')

# Prompt number -> (sheet id in pack.ts, output file, frame-name prefix)
GROUPS = {
    27: ('kit', 'kit-sheet.png', 'kit-'),
    29: ('kit', 'kit-sheet.png', 'kit-'),
    30: ('labKit', 'lab-kit-sheet.png', 'lab-kit-'),
    31: ('labKit', 'lab-kit-sheet.png', 'lab-kit-door-'),
    28: ('hallKit', 'hall-kit-sheet.png', 'hall-kit-'),
    32: ('openingKit', 'opening-kit-sheet.png', 'opening-brass-'),
    33: ('openingKit', 'opening-kit-sheet.png', 'opening-kit-'),
    34: ('galKit', 'galleria-kit-sheet.png', 'gal-kit-'),
    35: ('officeKit', 'office-kit-sheet.png', 'office-kit-'),
    36: ('fhKit', 'fieldhouse-kit-sheet.png', 'fh-kit-'),
    37: ('bsKit', 'basement-kit-sheet.png', 'bs-kit-'),
}
WIDTH = 512
PAD = 2


def source(atlas: dict) -> Image.Image:
    im = Image.open(os.path.join(ROOT, atlas['path'])).convert('RGBA')
    s = atlas['exportScale']
    ox, oy = atlas['sourceOriginInPng']
    w, h = atlas['sourceSize']
    big = im.crop((ox, oy, ox + w * s, oy + h * s))
    small = big.resize((w, h), Image.NEAREST)
    if small.resize((w * s, h * s), Image.NEAREST).tobytes() != big.tobytes():
        raise SystemExit(f"{atlas['path']} is not an exact {s}x nearest-neighbour enlargement")
    small.putalpha(small.split()[3].point(lambda v: 255 if v >= 128 else 0))
    # Clear the colour under transparent pixels so the PNG compresses well and nothing bleeds when scaled.
    px = small.load()
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0:
                px[x, y] = (0, 0, 0, 0)
    return small


manifest = json.load(open(os.path.join(PACKS, 'dec12-atlas.json')))
sheets: dict[str, tuple[str, list[tuple[str, Image.Image]]]] = {}
for atlas in manifest['atlases']:
    n = atlas['briefNumber']
    if n not in GROUPS:
        continue  # #22, the runners: scripts/cut-hall-students.py
    sheet, file, prefix = GROUPS[n]
    src = source(atlas)
    for f in atlas['frames']:
        x, y, w, h = f['sourceRect']
        sheets.setdefault(sheet, (file, []))[1].append((prefix + f['name'], src.crop((x, y, x + w, y + h))))

table: list[str] = []
for sheet, (file, frames) in sheets.items():
    # Shelf-pack, tallest first, so the sheets stay small.
    order = sorted(frames, key=lambda f: (-f[1].height, f[0]))
    x = y = row = 0
    spots = []
    for name, im in order:
        if x + im.width > WIDTH:
            x = 0
            y += row + PAD
            row = 0
        spots.append((name, im, x, y))
        x += im.width + PAD
        row = max(row, im.height)
    out = Image.new('RGBA', (WIDTH, y + row), (0, 0, 0, 0))
    placed = {}
    for name, im, sx, sy in spots:
        out.paste(im, (sx, sy))
        placed[name] = (sx, sy, im.width, im.height)
    out.save(os.path.join(OUT, file), optimize=True)
    table.append(f'  // {file}')
    for name, _ in frames:  # in the manifest's order
        sx, sy, w, h = placed[name]
        table.append(f"  '{name}': ['{sheet}', {sx}, {sy}, {w}, {h}],")
    print(f'{file}: {len(frames)} frames, {WIDTH} x {y + row}')

lines = [
    '// Generated by scripts/cut-dec12.py from the Dec 12 art (sprite-packs/dec12-atlas.json). Do not edit by hand: run the script again.',
    '// Frames are [sheet, x, y, width, height] in sheet px, at art density (two sheet px per logical px): stamp them with put.',
    '',
    'export const KIT_FRAMES = {',
    *table,
    '} as const;',
    '',
]
with open(os.path.join(ROOT, 'src', 'kitpack.ts'), 'w') as f:
    f.write('\n'.join(lines))
