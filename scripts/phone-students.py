#!/usr/bin/env python3
"""The students in hoodies and pajamas who stand around the levels staring at their phones.

    python3 scripts/phone-students.py          draw the old stand-in sheet (replaced by Nick's art, Dec 17)
    python3 scripts/phone-students.py --cut    cut Nick's sheet, sprite-packs/shared/phone-students.png
                                               (4x enlarged, 768 x 1536), back down to 1x

Either way it writes src/assets/phone-students-sheet.png: 4 frames x 6 students, each cell 48 x 64 px at
1 sheet px per game px, feet on y 58, facing right. src/students.ts reads that layout (art prompt 43).
"""

import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'src/assets/phone-students-sheet.png'
SRC = ROOT / 'sprite-packs/shared/phone-students.png'
CW, CH, FRAMES, STUDENTS, SCALE = 48, 64, 4, 6, 4
FEET = 58


def cut() -> None:
    im = Image.open(SRC).convert('RGBA')
    w, h = CW * FRAMES * SCALE, CH * STUDENTS * SCALE
    if im.size != (w, h):
        # ChatGPT sometimes pads the image: keep the centred sheet.
        if im.width < w or im.height < h:
            sys.exit(f'{SRC.name} is {im.size}, expected {w} x {h}')
        left, top = (im.width - w) // 2, (im.height - h) // 2
        im = im.crop((left, top, left + w, top + h))
    small = im.resize((w // SCALE, h // SCALE), Image.NEAREST)
    # Hard alpha: a pixel is there or it is not.
    px = small.load()
    for y in range(small.height):
        for x in range(small.width):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a >= 128 else (0, 0, 0, 0)
    small = with_variants(small)
    save(small)
    print(f'cut {SRC.name} -> {OUT.relative_to(ROOT)}: {small.height // CH} students')


# ---- Recoloured variants -------------------------------------------------------------------------
# Six students looked like a handful of clones (Nick, Dec 17). Each drawn student also comes in more
# colourways: the hoodie takes a new colour with its own shading, and the pajama pattern's colours turn
# round the colour wheel. Rows 6-11 are the first set of variants, rows 12-17 the second, and so on;
# row % 6 is still the drawn student (5, in jeans, is the one who got dressed).

import colorsys

# Each student's hoodie, as hue (0-1), saturation and value, and how far a pixel may stray and still count.
HOODIES = [
    (None, 0.06, 0.57),  # grey
    (0.64, 0.30, 0.40),  # navy
    (0.97, 0.45, 0.50),  # maroon
    (0.37, 0.19, 0.41),  # forest green
    (None, 0.09, 0.28),  # black
    (0.10, 0.67, 0.87),  # mustard
]
# New hoodie colours (r, g, b) and how far the pants' colours turn (0-1 of the wheel), per variant set.
VARIANTS = [
    [((196, 64, 58), 0.33), ((60, 150, 160), 0.55), ((122, 82, 168), 0.20), ((226, 132, 48), 0.70), ((222, 216, 204), 0.45), ((92, 156, 214), 0.15)],
    [((232, 150, 176), 0.60), ((46, 52, 64), 0.25), ((214, 196, 66), 0.80), ((150, 40, 110), 0.40), ((92, 128, 60), 0.10), ((52, 60, 128), 0.50)],
]


def hoodie_pixel(row: int, r: int, g: int, b: int) -> bool:
    h, sat, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    kh, ks, kv = HOODIES[row]
    if v < 0.16:
        return False  # outline
    if kh is None:  # grey or black: low saturation, near the hoodie's brightness
        return sat < 0.16 and abs(v - kv) < 0.2
    dh = min(abs(h - kh), 1 - abs(h - kh))
    return dh < 0.06 and abs(sat - ks) < 0.22 and abs(v - kv) < 0.3


def recolour(cell: Image.Image, row: int, hood, turn: float) -> Image.Image:
    out = cell.copy()
    px = out.load()
    kv = HOODIES[row][2]
    th, ts, tv = colorsys.rgb_to_hsv(*(c / 255 for c in hood))
    for y in range(CH):
        for x in range(CW):
            r, g, b, a = px[x, y]
            if not a:
                continue
            if y < 42 and hoodie_pixel(row, r, g, b):
                # Keep the shading: this pixel's brightness against the hoodie's own.
                v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)[2]
                nr, ng, nb = colorsys.hsv_to_rgb(th, ts, max(0.0, min(1.0, tv * v / kv)))
                px[x, y] = (round(nr * 255), round(ng * 255), round(nb * 255), 255)
            elif 42 <= y < FEET - 3:
                h, sat, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
                if sat > 0.2 and v > 0.18:
                    nr, ng, nb = colorsys.hsv_to_rgb((h + turn) % 1, sat, v)
                    px[x, y] = (round(nr * 255), round(ng * 255), round(nb * 255), 255)
    return out


def with_variants(sheet: Image.Image) -> Image.Image:
    rows = STUDENTS * (1 + len(VARIANTS))
    out = Image.new('RGBA', (CW * FRAMES, CH * rows), (0, 0, 0, 0))
    out.paste(sheet.crop((0, 0, CW * FRAMES, CH * STUDENTS)), (0, 0))
    for k, variant in enumerate(VARIANTS):
        for row, (hood, turn) in enumerate(variant):
            for f in range(FRAMES):
                cell = sheet.crop((f * CW, row * CH, (f + 1) * CW, (row + 1) * CH))
                out.paste(recolour(cell, row, hood, turn), (f * CW, ((k + 1) * STUDENTS + row) * CH))
    return out


def save(sheet: Image.Image) -> None:
    """Write the atlas src/phonestudentspack.ts reads: every row it names, whichever command made it."""
    want = (CW * FRAMES, CH * STUDENTS * (1 + len(VARIANTS)))
    if sheet.size != want:
        sys.exit(f'atlas is {sheet.size}, the frame table needs {want}')
    sheet.save(OUT)


# ---- The stand-in ------------------------------------------------------------------------------

INK = (26, 22, 38)

# hoodie, hoodie shade, skin, pants, pants pattern, pattern kind, shoes, shoe shade
STUDENTS_LOOK = [
    ((128, 132, 142), (92, 96, 108), (236, 190, 156), (176, 52, 56), (44, 52, 92), 'plaid', (128, 86, 54), (96, 62, 38)),
    ((52, 64, 112), (36, 44, 82), (160, 106, 72), (126, 182, 226), (246, 248, 252), 'clouds', (240, 240, 240), (196, 196, 204)),
    ((128, 40, 58), (94, 28, 42), (240, 196, 166), (238, 156, 186), (200, 40, 60), 'hearts', (250, 250, 250), (214, 210, 218)),
    ((44, 102, 64), (30, 74, 46), (104, 66, 44), (34, 76, 50), (240, 210, 70), 'stars', (150, 150, 156), (112, 112, 120)),
    ((42, 42, 50), (26, 26, 34), (206, 156, 112), (236, 128, 44), (70, 120, 50), 'dinos', (96, 200, 84), (64, 150, 60)),
    ((214, 164, 50), (168, 122, 34), (186, 134, 96), (66, 96, 156), (48, 70, 120), 'jeans', (246, 246, 246), (190, 190, 196)),
]


def draw_student(cell: Image.Image, look, frame: int) -> None:
    hood, hoodLo, skin, pants, pat, kind, shoe, shoeLo = look
    px = cell.load()

    def put(x, y, c):
        if 0 <= x < CW and 0 <= y < CH:
            px[x, y] = c + (255,)

    def box(x, y, w, h, c):
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                put(xx, yy, c)

    dip = 1 if frame == 2 else 0  # dozing: the head sinks a pixel
    shift = 1 if frame == 3 else 0  # weight on the back foot
    top = FEET - 48  # top of the hood

    # Legs: back leg, then front leg, loose pajama pants down to the ankles.
    back_x, front_x = 18 - shift, 24 - shift
    box(back_x, 37, 6, 18, tuple(max(0, v - 28) for v in pants))
    box(front_x, 37, 6, 18, pants)
    # The pattern on the pants.
    for (lx, shade) in ((back_x, 28), (front_x, 0)):
        p = tuple(max(0, v - shade) for v in pat)
        for y in range(38, 55):
            for x in range(lx, lx + 6):
                if kind == 'plaid' and ((x - lx) % 3 == 1 or y % 4 == 0):
                    put(x, y, p)
                elif kind == 'clouds' and (x - lx + y) % 7 == 0 and y % 3 == 0:
                    put(x, y, p)
                    put(x + 1, y, p)
                elif kind == 'hearts' and (x - lx) % 4 == 1 and y % 5 == 1:
                    put(x, y, p)
                    put(x + 1, y, p)
                    put(x, y + 1, p)
                elif kind == 'stars' and (x - lx + 2 * y) % 6 == 0 and y % 3 == 0:
                    put(x, y, p)
                elif kind == 'dinos' and (x - lx) % 5 == 1 and y % 6 == 2:
                    box(x, y, 3, 2, p)
                    put(x + 2, y - 1, p)
                elif kind == 'jeans' and x == lx + 4 and y % 2 == 0:
                    put(x, y, p)
        # Cuffs.
        box(lx, 54, 6, 1, tuple(max(0, v - 40) for v in pants))
    box(front_x, 38, 1, 17, tuple(max(0, v - 60) for v in pants))  # the gap between the legs
    # Slippers or shoes, toes to the right.
    box(back_x - 1, 55, 8, 3, shoeLo)
    box(front_x, 55 - (1 if frame == 3 else 0), 9, 3, shoe)
    if kind == 'hearts':  # bunny ears on the front slipper
        put(front_x + 6, 52, shoe)
        put(front_x + 7, 52, shoe)
        put(front_x + 6, 53, (238, 156, 186))
    box(back_x - 1, 57, 8, 1, tuple(max(0, v - 50) for v in shoeLo))
    box(front_x, 57, 9, 1, tuple(max(0, v - 50) for v in shoe))

    # The hoodie body, hunched a little forward.
    box(16, 22 + dip, 14, 17 - dip, hood)
    box(17, 21 + dip, 13, 1, hood)
    box(16, 22 + dip, 2, 17 - dip, hoodLo)  # its back, in shadow
    box(18, 37, 12, 1, hoodLo)  # the hem band
    box(22, 32, 7, 1, hoodLo)  # the pocket
    box(22, 32, 1, 4, hoodLo)

    # The hood, up, the head bowed toward the phone; the face shows at its right.
    hy = top + 2 + dip
    hx = 2  # the head leans forward over the phone
    box(18 + hx, hy + 1, 13, 12, hood)
    box(19 + hx, hy, 10, 1, hood)
    box(17 + hx, hy + 3, 1, 9, hood)
    box(31 + hx, hy + 3, 1, 8, hood)
    box(18 + hx, hy + 1, 3, 11, hoodLo)  # the hood's back, in shadow
    # The face: a lit profile looking down to the right.
    box(26 + hx, hy + 4, 5, 8, skin)
    put(31 + hx, hy + 7, skin)  # nose
    put(31 + hx, hy + 8, skin)
    put(29 + hx, hy + 6, INK if frame != 2 else tuple(max(0, v - 60) for v in skin))  # eye, looking down; shut when dozing
    put(30 + hx, hy + 6, INK if frame != 2 else skin)
    box(29 + hx, hy + 10, 2, 1, tuple(max(0, v - 50) for v in skin))  # mouth
    box(25 + hx, hy + 4, 1, 8, hoodLo)  # the hood's rim
    box(26 + hx, hy + 3, 5, 1, hoodLo)
    # Phone glow on the face.
    glow = (150, 230, 255) if frame != 1 else (255, 200, 240)
    put(28 + hx, hy + 9, tuple((a + b) // 2 for a, b in zip(skin, glow)))
    put(30 + hx, hy + 9, tuple((a + b) // 2 for a, b in zip(skin, glow)))
    # Drawstrings.
    box(26 + hx, hy + 12, 1, 4, (238, 236, 226))
    box(28 + hx, hy + 12, 1, 3, (238, 236, 226))

    # The arm: shoulder down to the elbow, forearm forward to the phone.
    box(21, 24 + dip, 4, 7, hoodLo)
    box(22, 24 + dip, 3, 6, hood)
    box(23, 29, 9, 3, hood)
    box(23, 31, 9, 1, hoodLo)
    # Hands and phone.
    box(31, 27, 3, 4, skin)
    box(34, 24, 2, 6, INK)  # the phone, edge on, its screen toward the face
    box(33, 24, 1, 5, glow)
    thumb = 26 if frame == 1 else 27
    put(33, thumb, skin)
    put(32, thumb, skin)
    if shift:  # shrug: the shoulders come up a pixel
        box(17, 21, 12, 1, hood)

    # The outline: every empty pixel beside the figure.
    solid = [[px[x, y][3] > 0 for x in range(CW)] for y in range(CH)]
    for y in range(CH):
        for x in range(CW):
            if solid[y][x]:
                continue
            if any(0 <= x + dx < CW and 0 <= y + dy < CH and solid[y + dy][x + dx] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                px[x, y] = INK + (255,)


def stand_in() -> None:
    sheet = Image.new('RGBA', (CW * FRAMES, CH * STUDENTS), (0, 0, 0, 0))
    for s, look in enumerate(STUDENTS_LOOK):
        for f in range(FRAMES):
            cell = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
            draw_student(cell, look, f)
            sheet.paste(cell, (f * CW, s * CH))
    sheet = with_variants(sheet)
    save(sheet)
    print(f'stand-in -> {OUT.relative_to(ROOT)}')


if __name__ == '__main__':
    cut() if '--cut' in sys.argv else stand_in()
