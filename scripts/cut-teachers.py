#!/usr/bin/env python3
"""The teachers who stand around the staff office (Nick, Dec 18: "only teachers, not students").

    python3 scripts/cut-teachers.py

Reads Nick's two teacher sheets in sprite-packs/level-5/teachers/ (each 1448 x 1086, 4 columns x 3 rows: four
walk frames, then eight standing poses; the third, the man in the black suit, came later the same day) and writes src/assets/teachers-sheet.png: 12 frames per row, each cell
48 x 64 px at 1 sheet px per game px, feet on y 58, facing right. Rows: 0 the man in the red shirt, 1 the
teacher in the tie-dye shirt, 2 the man in the black suit, each in his own colours. There are no recoloured
copies: each teacher stands in the office once (Nick, Dec 19). src/students.ts reads that layout.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'sprite-packs/level-5/teachers'
OUT = ROOT / 'src/assets/teachers-sheet.png'
SHEETS = ['teacher-red-shirt.png', 'teacher-tie-dye.png', 'teacher-black-suit.png']
COLS, ROWS = 4, 3
CW, CH, FEET = 48, 64, 58
TALL = 57  # game px from soles to the top of the hair: a grown-up beside Mr. Zorn (60)


def bands(mask: np.ndarray, gap: int = 8) -> list[tuple[int, int]]:
    idx = np.where(mask)[0]
    out, s, p = [], idx[0], idx[0]
    for i in idx[1:]:
        if i > p + gap:
            out.append((s, p))
            s = i
        p = i
    out.append((s, p))
    return out


def frames(path: Path) -> list[Image.Image]:
    """The twelve figures, each cropped to its own box, in reading order."""
    im = Image.open(path).convert('RGBA')
    a = np.array(im)[:, :, 3] > 128
    rows, cols = bands(a.any(1)), bands(a.any(0))
    if len(rows) != ROWS or len(cols) != COLS:
        sys.exit(f'{path.name}: found {len(rows)} rows x {len(cols)} columns, expected {ROWS} x {COLS}')
    out = []
    for (y0, y1) in rows:
        for (x0, x1) in cols:
            out.append(im.crop((x0, y0, x1 + 1, y1 + 1)))
    return out


def shrink(fig: Image.Image, scale: float) -> tuple[Image.Image, float]:
    """Scale a figure down to game size, hard alpha. Returns it and the x of its body's middle (legs and hips)."""
    w, h = max(1, round(fig.width / scale)), max(1, round(fig.height / scale))
    small = fig.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')
    px = np.array(small)
    alpha = px[:, :, 3]
    px[:, :, 3] = np.where(alpha >= 110, 255, 0)
    px[alpha < 110, :3] = 0
    small = Image.fromarray(px)
    # The middle of the body: where the lower half's pixels are, which arms and props do not reach.
    low = px[h // 2 :, :, 3] > 0
    xs = np.where(low.any(0))[0]
    mid = (xs[0] + xs[-1]) / 2 if len(xs) else w / 2
    return small, mid


PACK = ROOT / 'src/teacherspack.ts'


def write_table(rows: int, count: int) -> None:
    lines = [
        f'// The staff office teachers\' sheet: {rows} teachers (rows, one per drawn teacher, in his own colours) x {count} frames (columns), {CW} x {CH} px cells at 1 sheet px per logical px.',
        '// Cut from Nick\'s art (sprite-packs/level-5/teachers/) by scripts/cut-teachers.py. Do not edit by hand: run the script again.',
        '',
        'export const TEACHER_FRAMES = {',
    ]
    for r in range(rows):
        for f in range(count):
            lines.append(f"  'teacher-{r}-{f}': ['teachers', {f * CW}, {r * CH}, {CW}, {CH}],")
    lines += [
        '} as const;',
        '',
        '/** How many teachers the sheet has (each drawn once, no recolours), and how many frames each has. */',
        f'export const TEACHERS = {{ count: {rows}, drawn: {len(SHEETS)}, frames: {count} }} as const;',
        '',
        '/** Where a teacher stands in a cell: the middle of the feet, in logical px from the top left. */',
        f'export const TEACHER_ANCHOR = {{ x: {CW // 2}, y: {FEET}, w: {CW}, h: {CH} }} as const;',
        '',
    ]
    PACK.write_text('\n'.join(lines))


def main() -> None:
    drawn = [frames(SRC / name) for name in SHEETS]
    # One scale for each teacher, from the standing frame's height, so every frame of a teacher matches.
    cells: list[list[tuple[Image.Image, int, int]]] = []
    for figs in drawn:
        scale = figs[4].height / TALL
        row = []
        for fig in figs:
            small, mid = shrink(fig, scale)
            cell = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
            x = round(CW / 2 - mid)
            top = FEET - small.height
            cell.alpha_composite(small, (max(0, min(CW - small.width, x)), max(0, top)))
            row.append((cell, top, FEET))
        cells.append(row)
    total_rows = len(SHEETS)
    sheet = Image.new('RGBA', (CW * len(cells[0]), CH * total_rows), (0, 0, 0, 0))
    for r in range(total_rows):
        for f, (cell, _top, _bottom) in enumerate(cells[r]):
            sheet.paste(cell, (f * CW, r * CH))
    sheet.save(OUT, optimize=True)
    write_table(total_rows, len(cells[0]))
    print(f'teachers -> {OUT.relative_to(ROOT)}: {total_rows} rows x {len(cells[0])} frames, {sheet.size}')


if __name__ == '__main__':
    main()
