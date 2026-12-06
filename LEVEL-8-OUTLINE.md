# Level 8 · Field House Atrium: build outline

Written December 6, 2026, against `main` at `3178218` (Levels 1 to 4 merged, Levels 5 to 7 not built). This is a handoff: a plan for another session to build from. Nothing in it is built.

**Read `LEVEL-5-OUTLINE.md` first.** Its sections 1, 3 and 9 to 12 apply here unchanged. Then do the four checks in section 0 of `LEVEL-6-OUTLINE.md`, with Level 7 in place of Level 5.

This level is not in `ZornScience-Revised-Game-Plan.md`. It comes from the campaign PDF, Stage 8, and the Level 8 sprite pack. The game plan therefore gives it no story; section 7 proposes one.

## 1. Rulings

| Question | Ruling |
| --- | --- |
| The PDF asks for a forward camera lead on wide rooms. | The camera stays as it is. |
| The PDF's `timed_zone` class with a decorative ball. | It is a steam vent with a different picture: a timed hurt box on the vent's own cycle. No new code beyond drawing. |
| The PDF's vents run on 3.2 s and its cart on 6.4 s. | Use the existing vent cycle, 3.0 s (`ventSafe` + `ventWarn` + `ventActive`), and make the cart's lap 6.0 s. The two-to-one relation is what matters. |
| The pack README gives the gap as 4.2 tiles. | That is in the PDF's 32 px tiles. Use 80 px and let rule 1 in section 6 decide. |
| The pack's vent plume is purple. | Level 4 already recoloured steam for its room. Use the pack's plume here; the cycle and the warning are unchanged. |

## 2. What the level is

- `id: 'fieldhouse'`, title "Field House" (placeholder), stage number 8, best-score key `zornscience.level8.best.v1`.
- About 360 tiles in seven beats. 44 atoms (32 main, 12 bonus). Two check-ins. One Coffee. Exit: the maintenance hatch.
- Nothing wholly new. Extended: the cart gains a speed (and uses Level 5's dwell). Reused with new art: 6 vents, 2 volley zones (vents in a gap), 3 carts, about 6 Staticlings, one-way tops.
- No pits. A fall from the mezzanine lands on the concourse, unhurt, with a stair back up.

## 3. Sizes, in this game's pixels

| Thing | Size | Why |
| --- | --- | --- |
| Equipment cart | 32 × 24 hurt box, 120 px/s | Twice a book cart's speed |
| Cart run | 300 px of travel, with a 0.5 s stop at each end | Lap = 2 × (2.5 + 0.5) = 6.0 s, two vent cycles |
| Hurdle island | solid, 48 wide, 28 px high | An easy hop. The cart cannot climb it: its run ends 4 px short of the island's face |
| Mezzanine | one-way deck 104 px up, reached by a 52 px step | Each rise 16 px under his apex |
| Mezzanine gap | 80 px | A running full jump (about 108 px) clears it with 28 px spare |
| Volley zone | hurt box over the gap, 80 wide, from the deck line to 96 px above it | Exactly the air a jump across the gap passes through |

## 4. Mechanics

### 4.1 Fast cart

`BookCartDef` with a new optional `speed` (60 when absent) and the optional `dwell` that `LEVEL-5-OUTLINE.md` section 5.2 adds for the file cart. If Level 5 was built without `dwell`, add it here as that section describes.

- While it dwells, it shows no streaks. Streaks are drawn only while moving, trail behind it, and lie outside its hurt box.
- It hurts on touch and is not solid. A head-on full jump clears it easily.
- It must be seen coming. A cart entering the view at full speed against a running player meets him in about 0.86 s, which is inside the fairness rule but only just, so every cart's run is fully visible from the safe spot before it (rule 4).

### 4.2 Volley zone

A vent placed in the mezzanine gap, drawn as a volleyball instead of steam. Same three phases and times as every vent.

- Safe: no ball. Warn: the ball rises into view from below the deck. Active: the ball arcs through the air over the gap; the zone hurts.
- The ball's drawn position is a function of the phase clock. The hurt box is the zone, not the ball.
- A jump across takes 0.5 s; safe plus warn is 2.05 s.

## 5. The beats

| # | Tiles | Name | What happens | Atoms |
| --- | --- | --- | --- | --- |
| 1 | 0 to 35 | Breezeway | Safe start. Track floor, long windows. | 5 |
| 2 | 35 to 90 | Lap one | A safe spot, then cart C1 alone on a long straight. | 5 |
| 3 | 90 to 145 | Mezzanine | A step and a stair up. The gap, with nothing in it, over plain concourse. Check-in 1, the track overpass, at tile 143. | 4 + 2 bonus |
| 4 | 145 to 190 | Crosswind | Two vents, one after the other, then two Staticlings. | 5 |
| 5 | 190 to 265 | Infield | Below: vent V3, the hurdle island, vent V4, the two vents half a cycle apart, and cart C2, whose run ends at the island's near face. Above, optional: the gap with volley zone Z1 and 4 bonus atoms. | 5 + 4 bonus |
| 6 | 265 to 300 | Rack row | Three Staticlings between equipment racks (backdrop). The Coffee. Check-in 2 at tile 298. | 4 + 2 bonus |
| 7 | 300 to 360 | Last lap | Three short remixes: cart C3 with an island; vents V5 and V6 opposed with a bay between; a low mezzanine with volley zone Z2 and 4 bonus atoms above a plain floor route. Then the hatch. | 4 + 4 bonus |

## 6. Layout rules to enforce in tests

1. A running full jump clears each gap from a 16 px take-off window. A jump from a standstill at the edge does not, and lands on plain floor. If the second half fails, widen the gap.
2. A player standing on a hurdle island for 20 s is never hit, and no cart's hurt box ever overlaps an island.
3. A player standing on an island is outside every vent's hurt box on every step, wherever the landing check lets him stand: test him hanging 19 px past each edge.
4. From the safe spot before each cart, the cart's whole run is inside the 480 × 270 view, and inside the portrait-phone crop.
5. Two vents in a pair never begin their active phase less than 0.6 s apart.
6. No Staticling patrol overlaps a cart run, a vent, an island or a check-in.
7. A fall from any mezzanine lands outside every vent and cart run.
8. Every main-route atom can be collected on the floor or with a jump of 55 px or less.
9. The level is clearable by scripted players on the lower route, the upper route, and a route that falls at every gap.

## 7. Captions and scenes

English and Spanish in `src/strings.ts`, 90 characters or fewer.

| Key | When | English draft |
| --- | --- | --- |
| `hintFastCart` | Beat 2 | "That cart is quicker than the others. Jump it early." |
| `hintGap` | Beat 3 | "A running jump clears the gap. Fall, and the stairs bring you back." |
| `hintIsland` | Beat 5 | "The island is safe. The cart turns back at it." |

- `fieldIntro` (skippable, not replayed on Restart): he follows the survey from the auditorium's loading dock into the Field House.
- `fieldOutro` (skippable): the maintenance hatch. The game plan's line moves here from the gym: the box points down, and he says, "There's a basement under the basement?" The Brassman's boot prints go down the hatch.
- Both are proposals. The game plan has no Field House, so this link is the designer's to write.
- The results card offers Next level only if Level 9 exists.

## 8. Art

From `sprite-packs/level-8/`, cut as `sprite-packs/README.md` describes, with placement code in `src/fieldhouseart.ts`.

| Pack frames | Use here |
| --- | --- |
| `equipment-cart-left`, `equipment-cart-right` | The cart. The streaks are part of the frame: cut them off for the dwell, or draw them separately. |
| `vent-grate-warning`, `vent-plume` | The vents. The grate's amber lamp is the warning; a grate with the lamp dark is the same frame with the lamp painted over in code. |
| `volleyball` | The volley zones. |
| `track-floor`, `hurdle-island` | Floor and island. |
| `mezzanine-deck`, `mezzanine-edge-left`, `mezzanine-edge-right` | The deck, with a striped end cap each side of a gap. |
| `track-overpass-checkpoint`, `maintenance-hatch` | Both check-ins, and the exit. Align the hatch lip to the floor. |
| `atrium-window-panel`, `equipment-rack` | Backdrop. |

Not in the pack, so drawn in code: the mezzanine stair, and the scene panels.

## 9. Files, tests, done

As `LEVEL-5-OUTLINE.md` sections 9 to 12, with `fieldhouse`: `src/fieldhouse.ts`, `src/fieldhouseart.ts`, `tests/fieldhouse.test.ts`, browser-check sections, `LEVEL-8-NOTES.md`, and the usual edits.

Tests beyond the standard list: the nine rules in section 6; a cart with no `speed` behaves exactly as before in Levels 2, 4 and 5; a cart's position at a given time is identical after a respawn; muted play shows every cue.

## 10. Decisions the designer should confirm

1. The story link in and out, including moving "There's a basement under the basement?" here.
2. The level's title.
3. The 3.0 s vent cycle in place of the PDF's 3.2 s.
4. The purple plume, which differs from the steam in Levels 1 to 3 and from Level 4's pale steam.
