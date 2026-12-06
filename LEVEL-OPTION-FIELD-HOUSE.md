# Optional level · Field House Atrium: short outline

Written December 6, 2026. **Do not build this unless the designer asks for it.** It is not in `ZornScience-Revised-Game-Plan.md`, which has eight levels and ends gymnasium, then basement. It comes from the *Campaign Level-Design Redesign* PDF, Stage 8, which has nine stages.

If it is built, it sits between the gymnasium (Level 7) and the basement, and the basement becomes Level 9. That costs more than one level:

- The game plan's story goes straight from the gym to the basement stair ("There's a basement under the basement?"). A level between them needs a new reason to exist and new intro and outro scenes. That writing is the designer's.
- The gym's outro, the basement's intro, the stage numbers, the best-score keys and `ZornScience-Revised-Game-Plan.md` all change.

Read `LEVEL-5-OUTLINE.md` sections 1, 3 and 9 to 12, and section 0 of `LEVEL-6-OUTLINE.md`, before anything here.

## What the PDF asks for, in this game's terms

- **The room.** A wide, bright concourse with long sightlines: a track painted on the floor, a mezzanine above. About 360 tiles, six beats, two check-ins, one Coffee, about 40 atoms.
- **Momentum gap, taught with nothing near it.** A gap in the mezzanine 80 px wide. A full running jump (about 108 px) clears it; anything less drops him to the concourse below, unhurt, with a stair back up.
- **Fast cart.** `BookCartDef` with a new optional `speed` (120 px/s against the usual 60). It needs a longer warning than a book cart: a floor lamp at each end of its range that lights 0.6 s before it turns.
- **Signature room.** Below: two floor vents on opposed 3.2 s cycles (the existing vent cycle is 3.0 s; add a per-vent cycle only if 3.0 s will not do) with a fast cart whose lap is exactly two vent cycles, and a hurdle island in the middle that nothing reaches. Above: the momentum gap, timed against a high lob.
- **Lob.** The Level 7 ball formula with one arc instead of three bounces: one landing spot with a reticle, one ball every 3.2 s. If Level 7's cannon exists, this is a parameter change, not a new mechanic.
- **Finale.** Three short remixes of the above in a row, ending at a maintenance hatch.

## What to leave out

- The PDF's forward camera lead. The camera stays as it is.
- The PDF's `timed_zone` class and its JSON level files. Use the existing level modules.
- Any distance from the PDF. It assumes 32 px tiles and a different jump.

## Rules to test

1. A running jump clears the gap from a 16 px take-off window; a standing jump does not, and lands on plain floor.
2. The hurdle island is outside every hurt rectangle on every step of the combined cycle.
3. The fast cart's lamp lights at least 0.6 s before it reverses.
4. No two threats in the signature room begin their danger phase less than 0.6 s apart.
5. Clearable by scripted players on the lower route, the upper route, and a route that falls at every gap.
