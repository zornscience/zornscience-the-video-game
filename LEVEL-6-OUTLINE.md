# Level 6 · Cue the Chaos (auditorium): build outline

Written December 6, 2026, against `main` at `3178218` (Levels 1 to 4 merged, Level 5 not built). This is a handoff: a plan for another session to build from. Nothing in it is built.

**Read `LEVEL-5-OUTLINE.md` first.** Its section 1 (what the two PDFs can and cannot give you), section 3 (rules every hazard must meet), section 9 (files to touch), section 10 (order of work), section 11 (tests that must exist) and section 12 (done means) all apply here unchanged. This file only says what is different for Level 6.

## 0. Before you start

This outline was written two levels ahead, so check it against what exists:

1. Level 5 must be merged. If it is not, stop and say so.
2. Read `LEVEL-5-NOTES.md` and the Level 5 code as built. Where it differs from `LEVEL-5-OUTLINE.md` (names, the shape of `Level`, how the exit locks, how art is drawn), follow the code.
3. Re-read `src/tunables.ts`. Every size below was worked out from: player 20 × 58, run 160 px/s, full jump 68 px high and about 108 px long, tile 16, floor line y = 224, view 480 × 270. If any of those changed, redo the arithmetic before placing anything.
4. Check whether a Level 6 sprite pack has been supplied. If not, draw the room in code as section 8 says.

## 1. Rulings

| Conflict | Ruling |
| --- | --- |
| The game plan makes Level 6 the auditorium. The campaign PDF makes Stage 6 the gymnasium and Stage 7 the auditorium. | Follow the game plan: auditorium is Level 6. Its story chain needs that order (the copier's pass leads here; the survey shown here points to the gym). |
| The game plan's hazard is a cued scenery cart (STAND BY, then GO). The PDF's is a set flat that drops from the fly loft. | Build both. Carts own the house and the first crossings, as the game plan says. Flats own the stage, taken from the PDF. Designer decision 1 if two is one too many. |
| The game plan says "a single repeatable scenery cycle". | Each hazard has exactly one fixed cycle and never varies it. Two hazard kinds, one cycle each. |
| The PDF adds a moving lighting boom on the catwalk. | Leave it out. The catwalk is an unthreatened bonus route. |
| The game plan calls the balcony atoms "amber". The enemy PDF reserves amber for danger. | Use the bonus-atom look the earlier levels use. Do not tint pickups amber. |

## 2. What the level is

- `id: 'auditorium'`, title "Cue the Chaos", stage number 6, best-score key `zornscience.level6.best.v1`.
- About 400 tiles in eight beats. 48 atoms (34 on the main route, 14 bonus). Two check-ins. One Coffee. Exit: the stage-side control desk.
- New: 5 cue carts, 4 drop flats. Reused: about 8 Staticlings, one-way tops (seat backs, balcony, catwalk).
- No pits. The house floor is the floor line; the stage is 32 px higher (two solid one-tile steps he hops up).
- Lighting never changes during play. No blackouts, strobes or flashes.

## 3. Sizes, in this game's pixels

| Thing | Size | Why |
| --- | --- | --- |
| Seat-back top | one-way, 28 px above the floor, 32 or 48 px wide | An easy hop; Staticlings (16 tall) fit under |
| Cue cart | 32 × 24, 120 px/s | A full jump clears it head-on with about 0.36 s to spare |
| Lane | 208 px (13 tiles); the two tightest lanes are 160 px | See the waiting rule in 4.1 |
| Standing area at each lane end | at least 48 px that no cart ever enters | The game plan requires one per lane |
| Stage steps | two solid steps, 16 px each | He hops them; no slopes |
| Flat | 48 wide, drawn 112 tall; its lower edge rests 96 px above the stage when up | 96 px clears a standing or jumping player |
| Drop-zone box | 48 px of stage floor, outlined | The flat only ever lands inside it |
| Safe bay between flats | at least 64 px, 96 px in the signature room | Room to stand and watch |
| Balcony and catwalk | lower ledge 52 px up, upper 104 px up, each one-way | Each rise is 52 px, 16 px under his apex |

## 4. New mechanics

### 4.1 Cue cart

Model it on Level 4's trays (`trayRect`, the hatch lamp, `trayRiderRect` in `src/level.ts`): a thing that appears at one end of a span, crosses it, and is gone until its next cycle. Hold no per-cart state; compute everything from the sim clock.

```ts
interface CueCartDef { id: string; x: number; w: number; dir: -1 | 1; offset: number }
// on Level: cueCarts: CueCartDef[]
// in tunables: cueCartSpeed: 120, cueCartCycle: { standby: 1.0, clear: 1.2 }
```

- Cycle: `standby` 1.0 s, `go` for `(w + 32) / 120` s (2.0 s on a 208 px lane), `clear` 1.2 s. `offset` is seconds into the cycle at the start of an attempt.
- `standby`: the STAND BY sign above the lane is lit and the floor chevrons light one after another in the cart's direction, then stay lit. No blinking. The cart is not in the lane.
- `go`: the sign reads GO, the cart enters at the upstream end and crosses. Touching it costs one segment. It is not solid.
- `clear`: sign dark, lane empty.
- Draw only the part of the cart inside the lane, and hurt only with that part. This was a review finding on Level 4's tray rider; do not repeat it.
- Carts hurt only while on screen (the camera rule in `LEVEL-5-OUTLINE.md` section 3).
- All five carts run against him (`dir: -1`), so a jump is always a head-on jump.
- The waiting rule: a player who steps into the lane on the step the cart leaves, and holds Right, is out the far side at least 0.5 s before the next cart enters. On a 208 px lane he needs 1.3 s and has 2.2 s.

### 4.2 Drop flat

Model it on the locker door (`LockerDoorDef`, a fixed shut-rattle-open cycle with an `offset`). It is a timed hurt box, never solid.

```ts
interface DropFlatDef { id: string; x: number; offset: number }
// on Level: flats: DropFlatDef[]
// in tunables: flatCycle: [1.5, 0.7, 0.25, 0.7, 0.45]  // up, cue, drop, down, winch = 3.6 s
```

- `up`: harmless. `cue`: the cables shake, the box outline turns amber, the flat dips 4 px; still harmless. `drop`: the lower edge travels 96 px to the stage. `down`: resting in the box. `winch`: rising.
- It hurts during `drop`, `down` and `winch`, with the rectangle it is drawn at on that step.
- The fairness rule: a player who enters the box on the first step of `cue` and keeps running is out before `drop` begins (he needs 0.43 s; the cue is 0.7 s).
- Paired flats are staggered by at least 0.6 s (section 3 of the Level 5 outline). The signature pair is 1.8 s apart, exactly opposed.

## 5. The eight beats

Tile positions are targets; move them to make the rules in section 6 pass.

| # | Tiles | Name | What happens | Atoms |
| --- | --- | --- | --- | --- |
| 1 | 0 to 40 | House lights | Safe start under the balcony. Aisle lights lead right. Seat-back tops taught with nothing under them, then one Staticling under the second row. | 6 |
| 2 | 40 to 90 | Stand by | A safe landing 5 tiles wide from which the first lane, its sign and one whole cycle can be seen. Cart C1 alone. Two bonus atoms sit over the lane at jump height. | 5 + 2 bonus |
| 3 | 90 to 140 | The aisle | Seat rows with three Staticlings patrolling under and between them. Check-in 1 at tile 135. | 6 |
| 4 | 140 to 195 | Second cue | Two lanes (C2, C3) with a 64 px island between, cycles half a cycle apart. One Staticling on the approach, none in a lane or on an island. | 5 |
| 5 | 195 to 245 | Balcony detour | Lower route: plain aisle, two Staticlings, then the stage steps. Optional upper route: side stair to the 52 px ledge, the 104 px balcony landing with 8 bonus atoms, and a marked return ledge back to the aisle before the steps. Climbing edges are drawn in front of the balcony rail. | 4 + 8 bonus |
| 6 | 245 to 290 | Fly loft | On the stage. Flat F1 alone, with a safe bay before it wide enough to watch a whole cycle. Check-in 2 (the prompt corner) at tile 288. | 4 |
| 7 | 290 to 345 | Scene change | Flats F2 and F3, 1.8 s apart, with a 96 px safe centre bay. Optional catwalk above (52 px wing step, 104 px catwalk) with 4 bonus atoms; walking off it lands in the centre bay. The Coffee is on a prop table at tile 343. | 2 + 4 bonus |
| 8 | 345 to 400 | Places, please | The tightest stretch: 160 px lane C4, a 48 px island, flat F4, a 48 px bay, 160 px lane C5. C4 and C5 are 1.4 s apart. Then the control desk. | 2 |

## 6. Layout rules to enforce in tests

1. Every lane end has 48 px that no cart rectangle ever overlaps, on every step of a cycle.
2. The waiting rule (4.1) holds for all five lanes.
3. A head-on full jump started anywhere in a 12 px window clears each cart.
4. The flat fairness rule (4.2) holds for all four flats.
5. Every safe bay and island is outside every hurt rectangle on every step of the least common cycle of its neighbours.
6. No Staticling patrol overlaps a lane, a drop box, an island or a bay.
7. From each safe landing, the whole warning (sign, chevrons or cables and box) is inside the 480 × 270 view, and inside the portrait-phone crop the browser check uses.
8. Every main-route atom can be collected on the floor or with a jump of 55 px or less. Bonus atoms may need a full jump.
9. Two paired threats never begin their danger phase less than 0.6 s apart.
10. The level is clearable by three scripted players: no jumps over carts (waits only), full speed with jumps, and the bonus route.

## 7. Captions and scenes

Words live in `src/strings.ts` in English and Spanish, 90 characters or fewer. Canvas words (STAND BY, GO) must pass the pixel-font test.

| Key | When | English draft |
| --- | --- | --- |
| `hintStandBy` | On the first landing | "STAND BY means a cart is coming. Wait for it, or jump it." |
| `hintFlat` | Before F1 | "Shaking cables mean the scenery is about to drop. Stay out of the box." |
| `toastTechCheck` | Check-in 2 | "Prompt corner. Checked in." |
| `paAuditorium` | Beat 3, PA caption | "The staff copier is limited to one paper jam per period." |

- `auditoriumIntro` (skippable, not replayed on Restart): he arrives holding the AUDITORIUM TECH CHECK pass the copier printed. The rehearsal is running itself.
- `auditoriumOutro` (skippable), in this order from the game plan: he selects the right input; the carts stop; the screen asks "Can everyone see my screen?"; one empty seat flips up; the screen shows the archived building survey with two basement levels and an entrance behind the gymnasium bleachers; a short cut to the gym, where the capsule glints and the answer-sheet scanner wakes; the wing exit lights.
- The results card offers Next level only if Level 7 exists.

## 8. Art

Code-drawn in `src/auditoriumart.ts` until a sprite pack arrives, the way `LEVEL-5-OUTLINE.md` section 8 describes. Palette from the game plan: forest-green seats, wood armrests, dark wood panels, cream plaster. Draw empty seats, generic slides and original patterns only. No audience, performers, event signs or identifying marks.

Frames an artist would need: seat row; aisle light; STAND BY sign (dark, STAND BY, GO); floor chevron (dark, lit); scenery cart; stage apron and step; flat (two painted designs); cable (still, two shake frames); drop box (plain, amber); prop table; control desk (idle, selected); projection screen (three slides); seat flipping up (three frames); balcony rail; catwalk.

## 9. Files, tests, done

As `LEVEL-5-OUTLINE.md` sections 9 to 12, with `auditorium` in place of `office`: `src/auditorium.ts`, `src/auditoriumart.ts`, `tests/auditorium.test.ts`, new sections in `scripts/browser-check.cjs`, `LEVEL-6-NOTES.md`, and the usual edits to `src/levels.ts`, `src/level.ts`, `src/tunables.ts`, `src/strings.ts`, `src/main.ts`, `src/render.ts`, `src/pack.ts` and `README.md`.

Tests beyond the standard list: the ten rules in section 6; both cycles reproduce exactly after a respawn at each check-in; the cart is drawn and hurts only inside its lane; muted play shows every cue.

## 10. Decisions the designer should confirm

1. Carts and flats together, or carts only as the game plan words it.
2. All carts run against him. A cart running with him is easy to add but can only be followed, not jumped.
3. Leaving out the PDF's lighting boom.
4. The outro cut to the gymnasium assumes the gym is Level 7. If the level order changes, only the outro changes.
5. Placeholder art until a Level 6 sprite pack exists.
