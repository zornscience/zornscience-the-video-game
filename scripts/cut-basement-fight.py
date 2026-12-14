"""Rebuild the Level 9 fight atlas from the five centered, integer-scaled PNG sheets.

Run: python3 scripts/cut-basement-fight.py (requires Pillow).
Frame coordinates for the combined atlas live in src/fightpack.ts.
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SHEETS = ROOT / "sprite-packs/level-9/sheets"
LAYOUT = (
    ("zorn-dobok-sheet", (384, 320), 3, (0, 0)),
    ("zorn-dobok-change", (384, 96), 4, (384, 0)),
    ("brassman-rocket-punch", (512, 384), 2, (0, 320)),
    ("basement-arena", (512, 320), 3, (512, 320)),
    ("fight-title", (400, 220), 3, (0, 704)),
)

atlas = Image.new("RGBA", (1024, 924))
for name, (width, height), scale, dest in LAYOUT:
    with Image.open(SHEETS / f"{name}.png") as png:
        if png.size != (1536, 1024) or png.mode != "RGBA":
            raise ValueError(f"{name}: expected a 1536 x 1024 RGBA image")
        x = (png.width - width * scale) // 2
        y = (png.height - height * scale) // 2
        art = png.crop((x, y, x + width * scale, y + height * scale))
        source = art.resize((width, height), Image.Resampling.NEAREST)
        if source.resize(art.size, Image.Resampling.NEAREST).tobytes() != art.tobytes():
            raise ValueError(f"{name}: expected an exact {scale}x nearest-neighbor enlargement")
        atlas.paste(source, dest)
atlas.save(ROOT / "src/assets/basement-fight-sheet.png", optimize=True)
