# Level 9 · The Basement Below, and the Brassman: build outline

Written December 6, 2026, against `main` at `3178218` (Levels 1 to 4 merged, Levels 5 to 8 not built). This is a handoff: a plan for another session to build from. Nothing in it is built.

**Read `LEVEL-5-OUTLINE.md` first.** Its sections 1, 3 and 9 to 12 apply here unchanged. Then do the four checks in section 0 of `LEVEL-6-OUTLINE.md`, with Level 8 in place of Level 5.

This is the last level. The game plan calls it Level 8; it is Level 9 here because the sprite packs follow the nine-stage campaign, with the Field House before it. It is the furthest from the code as it stands today, so it is the outline most likely to need adjusting. The boss in section 4 is a concrete proposal that meets the game plan's three beats; the designer has not seen it.

## 1. Rulings

| Conflict | Ruling |
| --- | --- |
| The game plan's boss is two floor relays, a capsule and a box, solved "without precise baiting". The campaign PDF's boss is a three-phase arena of shockwaves, falling chandeliers and vents on 4.2, 4.8 and 5.4 s cycles. | Follow the game plan. From the PDF take only the retry contract: the awakening scene plays once, a respawn does not replay it, and the boss resets to the same starting state every time. |
| The PDF's descent is a dark vault with a taller, multi-level drop. | Darkness is art only. Everything he can stand on, and every warning, is fully visible at all times (the game plan says so too). Keep play within the heights the galleria already uses; the descent is told by the backdrop and a stair scene. |
| The PDF adds a rattling bulkhead door. | Reuse the locker door's logic and size (`LockerDoorDef`, 27 × 41) with basement art: a service hatch. No new code. |
| The game plan says this is "the quietest stretch of the game". | Fewer hazards than any level since the first, and no new mechanic before the chamber. |

## 2. What the level is

- `id: 'basement'`, title "The Basement Below", stage number 9, best-score key `zornscience.level9.best.v1`.
- About 255 tiles: six descent beats (tiles 0 to 225), then the chamber (30 tiles). 30 atoms (22 main, 8 bonus). Two check-ins, the second at the chamber door. One Coffee, in the chamber.
- New: the Brassman, two relays, the capsule, the station. Reused: 2 lift pairs (`LiftDef`), 3 steam vents, 2 service hatches (locker doors), 4 Staticlings, one-way tops.
- No pits. Any fall lands on a floor with a way back up.
- After this level the results card has no Next level. The ending scene plays instead.

## 3. Sizes, in this game's pixels

| Thing | Size | Why |
| --- | --- | --- |
| Shelf and pipe ledges | one-way, 52 px and 104 px above the floor | Each rise 16 px under his apex |
| Brassman | hurt box 40 wide × 76 tall | Taller than his 68 px jump: it cannot be jumped |
| Brassman's track | its left edge moves between 108 and 332 px from the chamber's left wall, so its body spans 108 to 372 at most | See the next row |
| Side tiers | one-way, 52 px up; left 16 to 84, right 396 to 464 | Refuges at both ends. The track stops 24 px short of each: a one-way surface holds him with as little as 1 px of his 20 px body over it (`lands` in `src/sim.ts` tests only horizontal overlap), so he can hang 19 px past a tier's edge, and at 52 px up he is within the Brassman's 76 px height. 24 px leaves 5 px spare |
| Centre catwalk | one-way, 104 px up, 148 to 332 | 28 px above the Brassman; a 64 px gap and 52 px rise from either tier |
| Relays | floor strips 80 px wide: relay 1 at 96 to 176, relay 2 at 304 to 384 | "Broad floor strips". The Brassman's centre can reach 128 to 352, so a target anywhere on a strip is limited to a point still on that strip |
| Dash | 260 px/s | The longest dash (224 px) takes about 0.9 s |

## 4. The Brassman

Model it on the Level 1 projector (`ProjectorPhase` and the `projector…` tunables): a body that warns, commits to a direction, charges and recovers. Read that code before writing this.

### 4.1 The chamber

Thirty tiles between two walls at the end of the level, so the camera stops with all of it on screen (the camera already stops at the level's right edge; add no camera lock unless the browser check shows a need). He enters through a door in the left wall, standing on the left tier. The station that holds the box is on the wall beside that door, at tier level, with the 1958 plate next to it. The copper-rimmed arch is on the back wall in the centre, behind the play lane. The Brassman starts at the right end of its track, facing left. The Coffee is on the catwalk at 200 px; the capsule's marked patch is on the catwalk at 280 px.

### 4.2 Its cycle

State `brass: { phase, t, x, dir, targetX, relays: [boolean, boolean], capsule: 'chest' | 'loose' | 'carried' | 'home' }`, created when he passes the chamber door, restored to its starting value in `resetThreats`.

| Phase | Time | What it does |
| --- | --- | --- |
| `idle` | at least 1.0 s | Stands and turns to face him. It leaves `idle` only on a step when he is standing on the chamber floor. While he is on a tier or the catwalk it waits, scraping a boot. |
| `cue` | 1.5 s | Plants one boot, pulls the other back, leans. Direction and target are locked on the first step: the target is his centre at that moment, limited to the track. A floor arrow runs from the Brassman to an amber mark at the target. |
| `dash` | distance ÷ 260 | Moves to the target. |
| `strike` | 0.3 s | The boot comes down. If the Brassman's centre is over a relay strip, that relay lights and stays lit. |
| `recover` | 1.5 s, or 2.5 s after the second relay lights | Stands still. |

- Touching the Brassman costs one segment in every phase. It is not solid.
- While the Coffee lasts he cannot be hurt, as everywhere else. The relays still have to be lit the normal way.
- Relays may be lit in either order. Relay 1 is by the door, so the game plan's order is the natural one.
- When the second relay lights, both show the homeward arrow and the capsule drops out of its chest onto the marked patch on the catwalk.
- Walking over the loose capsule picks it up (`carried`). Touching the station while carrying it sets `home`: the pointer swings to HOME, and the Brassman freezes on that step whatever its phase: its position on the track is kept, but its drawing switches at once to one shared `frozen` pose (mid-stride, one boot in the air, facing the station), defined once in `src/brass.ts` and used again by both `ending` panels that show it. The level is then complete.
- Why this meets "without precise baiting": to light a relay he stands anywhere on an 80 px strip until the Brassman leans, then climbs the tier beside it. From the far end of a strip that takes about 1.0 s; he has 1.5 s plus the dash.
- A refuge must be safe for his whole body wherever on it he can stand, including hanging over its inner edge. That is why the track stops 24 px short of each tier (section 3, and rule 1 in section 6).
- Why he can never be trapped: the dash stops at its target, and on the side of the target away from the Brassman there is always a tier.

### 4.3 The three beats, as the game plan lists them

1. **Read the charge.** From the left tier he drops to relay 1. The Brassman leans; he climbs back; the boot lights relay 1.
2. **Wake the other side.** He crosses by the catwalk or the floor while it recovers, stands on relay 2, and climbs the right tier. Relay 2 lights; the capsule lands on the catwalk patch.
3. **Recover the capsule.** Up to the catwalk, over the capsule, along to the left tier, touch the station. This beat is off the floor and safe by design: the game plan calls the patch "safe".

## 5. The beats

| # | Tiles | Name | What happens | Atoms |
| --- | --- | --- | --- | --- |
| 1 | 0 to 30 | Stair foot | Safe start. Utility shelves, wide steps in the backdrop. PA caption. | 4 |
| 2 | 30 to 70 | Shelving | Shelf tops at 52 and 104 px. Two Staticlings on the floor between shelf units. | 5 + 2 bonus |
| 3 | 70 to 112 | Service lift | One lift pair with nothing near it, then a steam vent on the landing beyond. Check-in 1 at tile 110. | 4 |
| 4 | 112 to 170 | Pipe run | The second lift pair up to a pipe ledge with a vent, then a service hatch whose cycle is opposed to the vent's by at least 0.6 s, then a second hatch and vent. An optional alcove off the upper ledge holds 3 bonus atoms. Below it all is a plain floor with a climb back to the start of the beat. | 5 + 3 bonus |
| 5 | 170 to 215 | Old stone | Fifteen tiles with nothing in them but dust and stone. Then two Staticlings, the last enemies before the chamber. The arch shows in the distance. | 4 + 3 bonus |
| 6 | 215 to 225 | Chamber door | Check-in 2. The awakening scene plays the first time he reaches it. | none |
| 7 | 225 to 255 | The chamber | The Brassman. | none |

## 6. Layout rules to enforce in tests

1. With the Brassman at every position on its track, a player standing on a side tier is never inside its hurt box. Test him at every position the landing check allows, including with a single pixel over the tier's inner edge and the other 19 px beyond it, at both tiers. Test the same on the catwalk at both of its ends.
2. A full jump cannot clear the Brassman.
3. (If this fails, lengthen `cue`; do not move the tiers closer to the track.) From any point on either relay strip, with the Brassman anywhere on its track, a scripted player who starts moving 0.5 s after `cue` begins reaches the nearer tier before the Brassman's hurt box reaches him.
4. From any point on the chamber floor, the same player can get clear of the dash.
5. The Brassman never leaves `idle` while he is on a tier or the catwalk.
6. A strike with its centre on a strip lights that relay; a strike anywhere else lights nothing; a lit relay stays lit until a wipeout.
7. The capsule cannot be picked up before both relays are lit, and the station does nothing unless he carries it.
8. After a wipeout he respawns at the chamber door; `brass` equals its starting value; both relays are dark; the awakening scene does not replay. After Game Over, Retry Level starts at tile 0.
9. Tiers, catwalk, relays, the target mark, the floor arrow, the capsule and the station are all inside the view on desktop and in the portrait-phone crop, and all are drawn at full brightness.
10. Returning the capsule switches the Brassman to the shared `frozen` pose from every phase. Test at least from `idle` and from mid-dash; in both cases the pose drawn on the HOME frame is the same `frozen` pose that `ending` panel 2 draws.
11. The level is clearable by scripted players for: relay 1 then 2, relay 2 then 1, and a run that wastes two dashes on the bare floor first.

## 7. Captions and scenes

English and Spanish, 90 characters or fewer. Canvas words (1958, HOME) must pass the pixel-font test.

| Key | When | English draft |
| --- | --- | --- |
| `paBasement` | Beat 1, PA caption | "The mascot is asked to remain on its pedestal." |
| `hintBrass1` | First time on the left tier | "When it leans, it has picked its spot. Stand on a floor relay, then climb." |
| `hintBrass2` | Relay 1 lit | "One relay lit. Wake the other side." |
| `hintCapsule` | Capsule loose | "The capsule is on the catwalk. Take it to the box by the door." |

- `basementIntro` (skippable): the ladder down from the Field House's maintenance hatch.
- `brassAwake` (skippable, once per level start, never on respawn), from the game plan: he slides the box into the station; the Brassman plants its feet in front of the arch with the capsule in its chest; a Staticling peers from behind a pipe and points at the homeward arrow.
- `ending` (skippable): the capsule goes back in the box, the portal reverses, the Staticlings go home, and the school settles. `ENDING-SCENE-OUTLINE.md` is the one source for its panels, count and timing. Build it from that file.
- After `ending`, the results card shows the campaign total and offers what it offers today minus Next level. There is no level-select screen in the game; do not add one here.

## 8. Art

Code-drawn in `src/basementart.ts` until a sprite pack arrives. From the game plan: fictional stone foundation walls, old equipment shelves, shallow pipe alcoves, warm utility lights, then rougher stone, dust and a copper-rimmed arch. Every standing surface gets a bright rim strip. The Brassman must match the galleria statue (see how `drawGalleriaWall` in `src/galleriaart.ts` draws it and its `brass` argument).

Frames an artist would need: shelf unit; pipe ledge; service hatch (shut, rattle, open); stone wall and floor; arch (dark, lit, reversed); 1958 plate; station (empty, box in, pointer at HOME); relay strip (dark, lit, arrow); tier and catwalk with rim; target mark; floor arrow; Brassman (stand, turn, boot scrape, lean, dash two frames, strike, recover, frozen mid-stride); capsule (in chest, loose, carried); Staticling pointing; slip of paper.

## 9. Files, tests, done

As `LEVEL-5-OUTLINE.md` sections 9 to 12, with `basement`: `src/basement.ts`, `src/basementart.ts`, `tests/basement.test.ts`, browser-check sections, `LEVEL-9-NOTES.md`, and the usual edits. Also: `src/main.ts` needs an end-of-campaign path (no Next level, the `ending` scene, a campaign total), and `README.md` needs the full level list.

Tests beyond the standard list: the ten rules in section 6; the same inputs give the same fight twice running; a campaign run from Level 8 carries lives and score in and ends on the ending scene; Skip works on all three scenes in both languages.

## 10. Decisions the designer should confirm

1. The boss as specified in section 4. The game plan gives the three beats but not the rules; these rules are a proposal.
2. The whole Brassman hurts and cannot be jumped, so refuges are at the ends and above. The alternative (only its boots hurt, ledges directly over the relays) is easier to read as "jump onto a ledge" but lets him jump through a statue.
3. It waits while he is off the floor. This removes all time pressure. The alternative is a dash on a fixed clock aimed under wherever he stands.
4. The capsule lands on the catwalk and the box is by the door, so beat 3 is a safe walk. If beat 3 should carry risk, put the station on the floor in the centre.
5. Relays in either order.
6. There is no sprite pack for this level. Everything is drawn in code until one exists; the Brassman's frames are the largest single art need in the game.
