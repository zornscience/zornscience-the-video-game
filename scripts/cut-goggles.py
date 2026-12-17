"""Cut Nick's splash-goggles art (prompt #50) to its native pixel grid.

sprite-packs/shared/goggles-pickup.png is ChatGPT's enlarged drawing; its blocks are about 30 px.
This samples the centre of each block of a 51 x 21 grid over the drawing's opaque box and writes
src/assets/goggles-pickup-sheet.png at twice logical density (about 25 x 10 game px).

Run: python3 scripts/cut-goggles.py
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
COLS, ROWS = 51, 21

src = Image.open(ROOT / 'sprite-packs/shared/goggles-pickup.png').convert('RGBA')
box = src.split()[3].point(lambda v: 255 if v > 128 else 0).getbbox()
art = src.crop(box)
bw, bh = art.width / COLS, art.height / ROWS
out = Image.new('RGBA', (COLS, ROWS))
for j in range(ROWS):
    for i in range(COLS):
        r, g, b, a = art.getpixel((int((i + 0.5) * bw), int((j + 0.5) * bh)))
        out.putpixel((i, j), (r, g, b, 255 if a > 128 else 0))
out.save(ROOT / 'src/assets/goggles-pickup-sheet.png')
