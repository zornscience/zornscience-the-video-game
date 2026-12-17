# Door art, December 17 (art prompts 48 and 49)

Original generated pixel art for the fictional Fair Verona High School, delivered by Nick on Dec 17.

- `auditorium-basement-door.png`: 1404 × 636, an exact 3× enlargement of 468 × 212. Three 156 × 212 frames: chained shut, shut, open on the steps down. The creepy door at the end of the auditorium (Level 8).
- `fieldhouse-far-door.png`: 1152 × 800, an exact 4× enlargement of 288 × 200. Two 144 × 200 frames: chained with three padlocks, unchained. The Field House's far door (Level 7).

`python3 -I scripts/cut-doors.py` shrinks them back (nearest neighbour), hardens the alpha and writes `src/assets/auditorium-door-sheet.png`, `src/assets/fieldhouse-door-sheet.png` and `src/doorpack.ts`.
