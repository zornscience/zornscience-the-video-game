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

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'sprite-packs', 'level-6', 'gym-background.png')
OUT = os.path.join(ROOT, 'src', 'assets', 'gym-wall.png')
FLOOR_LINE = 628


def main() -> None:
    im = Image.open(SRC).convert('RGB')
    assert im.size == (2172, 724), im.size
    wall = im.crop((0, 0, im.width, FLOOR_LINE))
    wall = wall.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    wall.save(OUT, optimize=True)
    print(f'{OUT}: {wall.width} x {wall.height}, {os.path.getsize(OUT)} bytes')


if __name__ == '__main__':
    main()
