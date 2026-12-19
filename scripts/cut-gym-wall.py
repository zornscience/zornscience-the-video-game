#!/usr/bin/env python3
"""Cut the gym's back wall (Nick's Dec 18 panorama, sprite-packs/level-6/gym-background.png).

Run from the repository root:

    python3 -I scripts/cut-gym-wall.py

It needs Python 3 and Pillow. It writes src/assets/gym-wall.png. Running it
again gives the same file.

- The source is 2172 x 724 and already at art density: two of its pixels to
  one logical pixel, so its doors stand about 71 px and its wall reaches 314 px
  above the floor, close to the gym's 324 px ceiling. It is used at that size,
  never resampled.
- The rear wall meets the court at source y 628. Everything below is cut off:
  the game's own hardwood is the court, so nothing of the painted floor slides
  under his feet.
- The panorama's own hoops are painted out (Nick, Dec 19: hoops that are not
  the three to score confuse players). The hoop on the left wall loses its
  backboard, pole, rim and net, and the vent behind it is filled in with its
  own slats; the two hoops folded up to the ceiling lose their backboards,
  rims and nets, leaving the steel frames and the posts they hang from. Each
  painted-out pixel takes the commonest colour in its row nearby: the ceiling,
  pipe and wall all run in horizontal bands. This step needs numpy.
- 256 colours, no dithering: a quarter of the size, and no visible change at
  play scale.

How gymart.ts stretches it across the 345-tile room (see PANO there): the
stretch between the two white columns (x 300 to 1851) repeats, each repeat
starting at a column, so every join is hidden behind a column and the pipe's
joint over it. Above the pipe (y < 133) a repeat that runs on into another
shows the ceiling left of the first column (x 227 to 300) for its last 73 px,
in place of the folded hoop that the next column would otherwise cut in half.
"""

from __future__ import annotations

import os

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'sprite-packs', 'level-6', 'gym-background.png')
OUT = os.path.join(ROOT, 'src', 'assets', 'gym-wall.png')
FLOOR_LINE = 628

# Where the painted hoops are, in source px (x0, y0, x1, y1). 'light': only the pixels lighter than the dark steel,
# or reddish (the rim); 'box': all of it; 'keep': never painted out (a ceiling post the folded rim passed in front of).
HOOPS = [
    ('light', 708, 30, 806, 97),  # first folded hoop: backboard
    ('light', 745, 52, 842, 98),  # its rim and net, under the light fitting
    ('box', 733, 66, 760, 91),  # its backboard hinge
    ('white', 785, 94, 820, 106),  # the bottom of its net, against the frame
    ('light', 2000, 52, 2085, 98),  # second folded hoop: rim and net
    ('white', 2025, 94, 2058, 106),
    ('box', 78, 0, 163, 186),  # the hoop on the left wall: pole, backboard, rim and net
]
KEEP = [(762, 0, 772, 58), (762, 86, 772, 100)]
POST = (762, 772, 58, 86, 40, 12)  # x0, x1, y0, y1: the post is rebuilt there from its own 12 rows from y 40
VENT = (36, 106, 77, 165, 40, 36)  # y0, y1, x0, x1: the vent behind the left hoop, retiled from its slats at x 40..76


def paint_out_hoops(im: Image.Image) -> Image.Image:
    a = np.array(im).astype(int)
    orig = a.copy()
    h, w, _ = a.shape
    mask = np.zeros((h, w), bool)
    for kind, x0, y0, x1, y1 in HOOPS:
        px = a[y0:y1, x0:x1]
        r, g, b = px[..., 0], px[..., 1], px[..., 2]
        if kind == 'box':
            m = np.ones(r.shape, bool)
        elif kind == 'light':
            m = (r + g + b > 300) | (r > g + 40)
        else:
            m = ((r > 180) & (g < 150) & (b < 110)) | ((r > 200) & (g > 200) & (b > 200))
        mask[y0:y1, x0:x1] |= m
    for x0, y0, x1, y1 in KEEP:
        mask[y0:y1, x0:x1] = False
    grown = mask.copy()
    grown[1:] |= mask[:-1]
    grown[:-1] |= mask[1:]
    grown[:, 1:] |= mask[:, :-1]
    grown[:, :-1] |= mask[:, 1:]
    ys, xs = np.nonzero(grown)
    for y in sorted(set(ys.tolist())):
        row = xs[ys == y]
        reach = 60 if row.max() < 300 else 120
        lo, hi = max(0, row.min() - reach), min(w, row.max() + reach)
        clean = [x for x in range(lo, hi) if not grown[y, x]]
        dim = [x for x in clean if 300 < a[y, x].sum() < 690] or clean  # not the light fittings or the dark steel
        counts: dict[tuple[int, ...], int] = {}
        for x in dim:
            c = tuple(a[y, x].tolist())
            counts[c] = counts.get(c, 0) + 1
        best = max(counts.items(), key=lambda kv: (kv[1], kv[0]))[0]
        a[y, row] = best
    x0, x1, y0, y1, src, n = POST
    for y in range(y0, y1):
        a[y, x0:x1] = orig[src + (y - y0) % n, x0:x1]
    y0, y1, x0, x1, src, n = VENT
    for x in range(x0, x1):
        a[y0:y1, x] = orig[y0:y1, src + (x - x0) % n]
    return Image.fromarray(a.astype('uint8'))


def main() -> None:
    im = Image.open(SRC).convert('RGB')
    assert im.size == (2172, 724), im.size
    wall = paint_out_hoops(im.crop((0, 0, im.width, FLOOR_LINE)))
    wall = wall.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    wall.save(OUT, optimize=True)
    print(f'{OUT}: {wall.width} x {wall.height}, {os.path.getsize(OUT)} bytes')


if __name__ == '__main__':
    main()
