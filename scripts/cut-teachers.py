#!/usr/bin/env python3
"""The teachers who stand around the staff office (Nick, Dec 18: "only teachers, not students").

    python3 scripts/cut-teachers.py

Reads Nick's two teacher sheets in sprite-packs/level-5/teachers/ (each 1448 x 1086, 4 columns x 3 rows: four
walk frames, then eight standing poses; the third, the man in the black suit, came later the same day) and writes src/assets/teachers-sheet.png: 12 frames per row, each cell
48 x 64 px at 1 sheet px per game px, feet on y 58, facing right. Rows: 0 the man in the red shirt, 1 the
teacher in the tie-dye shirt, 2 the man in the black suit, then recoloured sets of the three (rows % 3 is
still the drawn teacher), so the office is not a room of triplets. src/teachers.ts reads that layout.
"""

import colorsys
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


# ---- Recoloured variants -------------------------------------------------------------------------
# A shirt pixel: below the chin and above the belt, in the shirt's colour. Each drawn teacher's test, and the
# new colours for each variant set (a target hue and saturation; brightness keeps the art's own shading).

def red_shirt(h: float, s: float, v: float, y: float) -> bool:
    return 0.30 < y < 0.62 and (h < 0.035 or h > 0.95) and s > 0.45 and 0.18 < v < 0.85


def tie_dye(h: float, s: float, v: float, y: float) -> bool:
    return 0.35 < y < 0.62 and s > 0.25 and v > 0.3 and not (0.03 < h < 0.11)  # not skin


def black_suit(h: float, s: float, v: float, y: float) -> bool:
    # The jacket and trousers: dark and nearly grey, below the chin. The tie is done separately (blue_tie).
    return 0.33 < y < 0.95 and s < 0.3 and v < 0.32


def blue_tie(h: float, s: float, v: float, y: float) -> bool:
    return 0.33 < y < 0.62 and 0.52 < h < 0.7 and s > 0.15 and v > 0.5


TESTS = [red_shirt, tie_dye, black_suit]
# Per variant set: (hue, saturation, brightness factor) for the red shirt; a hue turn for the tie-dye; for the
# black suit, the suit's (hue, saturation, brightness factor) and the tie's (hue, saturation).
VARIANTS = [
    [(0.60, 0.55, 1.05), 0.33, ((0.62, 0.45, 1.6), (0.0, 0.6))],  # navy shirt; tie-dye a third round; navy suit, red tie
    [(0.33, 0.45, 1.0), 0.66, ((0.08, 0.12, 2.0), (0.13, 0.65))],  # green shirt; tie-dye two thirds; grey suit, gold tie
]


def recolour(cell: Image.Image, top: int, bottom: int, drawn: int, variant) -> Image.Image:
    out = cell.copy()
    px = out.load()
    for y in range(cell.height):
        for x in range(cell.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            fy = (y - top) / max(1, bottom - top)
            if drawn == 2:
                (sh, ss, sk), (th, ts) = variant
                if black_suit(h, s, v, fy):
                    nr, ng, nb = colorsys.hsv_to_rgb(sh, ss, min(1.0, v * sk))
                elif blue_tie(h, s, v, fy):
                    nr, ng, nb = colorsys.hsv_to_rgb(th, ts, v)
                else:
                    continue
                px[x, y] = (round(nr * 255), round(ng * 255), round(nb * 255), 255)
                continue
            if not TESTS[drawn](h, s, v, fy):
                continue
            if drawn == 0:
                th, ts, k = variant
                nr, ng, nb = colorsys.hsv_to_rgb(th, ts, min(1.0, v * k))
            else:
                nr, ng, nb = colorsys.hsv_to_rgb((h + variant) % 1, s, v)
            px[x, y] = (round(nr * 255), round(ng * 255), round(nb * 255), 255)
    return out


PACK = ROOT / 'src/teacherspack.ts'


def write_table(rows: int, count: int) -> None:
    lines = [
        f'// The staff office teachers\' sheet: {rows} teachers (rows: {len(SHEETS)} drawn, then recoloured sets of them) x {count} frames (columns), {CW} x {CH} px cells at 1 sheet px per logical px.',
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
        '/** How many teachers the sheet has, how many were drawn (the rest are recolours of them), and how many frames each has. */',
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
    total_rows = len(SHEETS) * (1 + len(VARIANTS))
    sheet = Image.new('RGBA', (CW * len(cells[0]), CH * total_rows), (0, 0, 0, 0))
    for r in range(total_rows):
        d = r % len(SHEETS)
        k = r // len(SHEETS)
        for f, (cell, top, bottom) in enumerate(cells[d]):
            art = cell if k == 0 else recolour(cell, top, bottom, d, VARIANTS[k - 1][d])
            sheet.paste(art, (f * CW, r * CH))
    sheet.save(OUT, optimize=True)
    write_table(total_rows, len(cells[0]))
    print(f'teachers -> {OUT.relative_to(ROOT)}: {total_rows} rows x {len(cells[0])} frames, {sheet.size}')


if __name__ == '__main__':
    main()
