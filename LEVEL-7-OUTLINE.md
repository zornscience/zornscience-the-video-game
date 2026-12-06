# Level 7 · Auditorium: build outline

Written December 6, 2026, against `main` at `3178218` (Levels 1 to 4 merged, Levels 5 and 6 not built). This is a handoff: a plan for another session to build from. Nothing in it is built.

**Read `LEVEL-5-OUTLINE.md` first.** Its sections 1, 3 and 9 to 12 apply here unchanged. Then do the four checks in section 0 of `LEVEL-6-OUTLINE.md`, with Level 6 in place of Level 5.

## 1. Rulings

| Conflict | Ruling |
| --- | --- |
| The game plan makes the auditorium Level 6, "Cue the Chaos": scenery carts cued by a STAND BY sign, crossed from the back aisle to a control desk. The campaign PDF and the Level 7 sprite pack make it Level 7: set flats that drop from the fly loft, a catwalk with a lighting boom, and an exit to the Field House. | Follow the pack and the PDF. The pack has no carts, signs or seats. The cued carts are kept as an appendix that is not built unless the designer asks. |
| The level is set on the stage, not in the house. | It starts at the backstage door and ends at the loading dock. Seats, if drawn at all, are backdrop. |
| The game plan asks for "a single repeatable scenery cycle" and stable lighting. | Every flat runs the same fixed cycle. House and stage lighting never change during play: no blackouts, strobes or flashes. The spotlight frame in the pack is steady scenery. |
| The game plan's finish (the tech check, "Can everyone see my screen?", the building survey) belongs to this room. | Keep it as this level's outro. It still comes before the basement is found, so it still works. Only the survey's detail changes: the entrance is under the Field House. |

## 2. What the level is

- `id: 'auditorium'`, title "Cue the Chaos", stage number 7, best-score key `zornscience.level7.best.v1`.
- About 325 tiles in seven beats. 44 atoms (32 main, 12 bonus). Two check-ins. One Coffee. Exit: the loading dock.
- New: 7 drop flats, 2 lighting booms. Reused: about 6 Staticlings, one-way tops (risers and catwalks).
- No pits. The stage floor is the floor line throughout.

## 3. Sizes, in this game's pixels

| Thing | Size | Why |
| --- | --- | --- |
| Flat | 48 wide, drawn 112 tall; its lower edge rests 96 px above the stage when up | 96 px clears a standing or jumping player |
| Drop-zone outline | 48 px of stage floor, gold | The flat only ever lands inside it |
| Safe bay between flats | at least 64 px, 96 px in the signature room | Room to stand and watch |
| Wing steps | solid treads, 16 px each | He hops them; no slopes |
| Catwalk riser | one-way, 52 px up | The step between stage and catwalk |
| Catwalk | one-way, 104 px up | Each rise is 52 px, 16 px under his apex |
| Lighting boom | 32 × 32 hurt box, 60 px/s, on a 140 px run of catwalk | A lap takes 3.6 s, the same as a flat's cycle; a full jump clears it |

## 4. New mechanics

### 4.1 Drop flat

Model it on the locker door (`LockerDoorDef`, which the tunables describe as "the same safe-warn-active cycle as a vent"). It is a timed hurt box, never solid.

```ts
interface DropFlatDef { id: string; x: number; offset: number }
// on Level: flats: DropFlatDef[]
// in tunables: flatCycle: [1.5, 0.7, 0.25, 0.7, 0.45]  // up, cue, drop, down, winch = 3.6 s
```

- `up`: harmless. `cue`: the warning frame (amber triangle and hazard stripe), the cables shake, the gold outline brightens; still harmless. `drop`: the lower edge travels 96 px to the stage. `down`: resting in the outline. `winch`: rising.
- It hurts during `drop`, `down` and `winch`, with the rectangle it is drawn at on that step. The hooks above the flat are not part of it.
- The fairness rule: a player who enters the outline on the first step of `cue` and keeps running is out before `drop` begins (he needs 0.43 s; the cue is 0.7 s).
- Flats hurt only while on screen (the camera rule in `LEVEL-5-OUTLINE.md` section 3).
- Paired flats are staggered by at least 0.6 s. The signature pair is 1.8 s apart, exactly opposed. The finale's three are 1.2 s apart.

### 4.2 Lighting boom

The book cart's patrol (`BookCartDef`) on a catwalk instead of the floor. Add an optional `y` (the surface it rolls on; the floor when absent) and an optional `kind: 'boom'` for drawing. No new behaviour.

- It hurts on touch and is not solid. A head-on full jump clears it.
- Both booms are on optional catwalks. Nothing on the main route depends on them.
- Check the lamp arm against the hurt box: the arm is drawn outside it and must not look as if it should hurt.

## 5. The beats

| # | Tiles | Name | What happens | Atoms |
| --- | --- | --- | --- | --- |
| 1 | 0 to 35 | Backstage | Safe start. The stage floor with its lit front edge. Wing steps taught. One Staticling. | 5 |
| 2 | 35 to 80 | First cue | A safe bay wide enough to watch a whole cycle. Flat F1 alone. | 5 |
| 3 | 80 to 130 | Rigging | Wing steps and a riser up to a catwalk with nothing on it, then down. Two Staticlings on the stage below. Check-in 1, the stage manager's booth, at tile 128. | 4 + 2 bonus |
| 4 | 130 to 195 | Scene change | Flats F2 and F3, 1.8 s apart, with a 96 px safe centre bay. Optional catwalk above with boom L1 and 4 bonus atoms; walking off it lands in the centre bay. | 5 + 4 bonus |
| 5 | 195 to 245 | Prop room | Risers with three Staticlings between and under them, then flat F4 with a bay each side. The Coffee is on the last riser. Check-in 2 at tile 243. | 5 + 2 bonus |
| 6 | 245 to 310 | Grand curtain | Flats F5, F6 and F7 in a row, 1.2 s apart, with 64 px bays. Optional catwalk above with boom L2 and 4 bonus atoms; walking off it lands in a bay. | 6 + 4 bonus |
| 7 | 310 to 325 | Loading dock | The exit. | 2 |

## 6. Layout rules to enforce in tests

1. The fairness rule (4.1) holds for all seven flats.
2. Every safe bay is outside every hurt rectangle on every step of a 3.6 s cycle.
3. No Staticling patrol overlaps a drop outline, a bay or a check-in.
4. Walking off either optional catwalk, at either end, lands in a bay.
5. A head-on full jump started anywhere in a 12 px window clears each boom.
6. From each safe bay, the next flat's whole warning (flat, cables, outline) is inside the 480 × 270 view, and inside the portrait-phone crop the browser check uses.
7. Every main-route atom can be collected on the floor or with a jump of 55 px or less.
8. Two paired flats never begin `drop` less than 0.6 s apart.
9. The level is clearable by scripted players for: bays only with full waits, full speed, and both catwalks.

## 7. Captions and scenes

English and Spanish in `src/strings.ts`, 90 characters or fewer.

| Key | When | English draft |
| --- | --- | --- |
| `hintFlat` | Before F1 | "Shaking cables mean the scenery is about to drop. Stay out of the gold box." |
| `hintCatwalk` | Beat 3 | "The catwalk is the long way round. Sometimes it is the safe way." |
| `paAuditorium` | Beat 5, PA caption | "The staff copier is limited to one paper jam per period." |

- `auditoriumIntro` (skippable, not replayed on Restart): he comes in backstage from the gym. The auto-rehearsal is running by itself.
- `auditoriumOutro` (skippable), from the game plan, at the stage manager's desk by the loading dock: he selects the right input; the flats stop; the screen asks "Can everyone see my screen?"; one empty seat flips up; the screen shows the archived building survey with two basement levels and an entrance marked under the Field House; the dock door lights. The game plan's cut to the gymnasium is dropped, since the gym is behind him now.
- The results card offers Next level only if Level 8 exists.

## 8. Art

From `sprite-packs/level-7/`, cut as `sprite-packs/README.md` describes, with placement code in `src/auditoriumart.ts`.

| Pack frames | Use here |
| --- | --- |
| `drop-flat-idle`, `drop-flat-warning`, `drop-zone-outline` | The flat in `up` and `cue`, and the outline. `drop`, `down` and `winch` use the idle frame moved in code; the cable shake is drawn in code. |
| `lighting-boom` | Both booms. |
| `stage-floor`, `wing-steps`, `catwalk`, `catwalk-riser` | Match each lit edge to its standing surface. |
| `stage-manager-checkpoint` | Both check-ins. |
| `grand-curtain`, `hanging-spotlight`, `loading-dock-exit` | Backdrop and the exit. |

Not in the pack, so drawn in code: the projection screen and its slides, the flipping seat, and the other scene panels. Empty seats and generic slides only; no audience, performers, event signs or identifying marks.

## 9. Files, tests, done

As `LEVEL-5-OUTLINE.md` sections 9 to 12, with `auditorium`: `src/auditorium.ts`, `src/auditoriumart.ts`, `tests/auditorium.test.ts`, browser-check sections, `LEVEL-7-NOTES.md`, and the usual edits.

Tests beyond the standard list: the nine rules in section 6; every flat's cycle is identical after a respawn at each check-in; a flat hurts only with the rectangle it is drawn at; muted play shows every cue.

## 10. Decisions the designer should confirm

1. No cued scenery carts. The game plan's STAND BY and GO carts have no art and are not in the campaign PDF. The appendix keeps them available.
2. The tech-check finish stays here, with the survey pointing under the Field House.
3. Both booms are optional-route hazards only.
4. The intro and outro wording, and the PA line.

## Appendix: cued scenery carts (not built unless asked for)

From the game plan. They would be drawn in code and modelled on Level 4's trays (`trayRect` and the hatch lamp in `src/level.ts`).

- A lane is 208 px of floor with at least 48 px of standing area at each end that no cart enters.
- Cycle per lane: 1.0 s of STAND BY (sign lit, floor chevrons lighting in sequence and staying lit), then GO while a 32 × 24 cart crosses at 120 px/s against him, then 1.2 s clear.
- The cart is drawn, and hurts, only inside its lane. A head-on full jump clears it.
- A player who steps in as the cart leaves and holds Right is out 0.9 s before the next cart enters, so waiting always works.
