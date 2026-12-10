# Level 9 notes: The Basement Below

Built and checked on December 10, 2026, on top of Levels 1 to 8, from `LEVEL-9-OUTLINE.md` and the Level 9 sprite pack. Nobody has played this level. Every run described here was automated, and the art was judged from screenshots.

## What is in the build

- Five beats and the chamber, 4,080 px long (255 tiles), from the foot of the Field House ladder to the Brassman's chamber in the last 30 tiles. Inside the chamber door the camera holds the whole chamber.
- 30 atoms: 22 blue on the main route and 8 gold (two on the tall shelves, three over the pipe run, three high over the floor before the chamber). All 30 can be taken in one run, and a scripted run does it.
- 4 utility shelves (two low at 52 px, two tall at 104 px), 2 service lifts, a stone landing at 80 px, a pipe run at 104 px, 2 hatches (the locker door's 3.2 s cycle with Nick's hatch art), 3 vents, 4 Staticlings (two drop from the pipes), 2 check-ins (fuse boxes), 1 Coffee (on the catwalk), 1 pair of Safety Goggles, 1 protein bar.
- **The Brassman** (`src/brassfight.ts`), as outline section 4: idle at least 1.0 s and only leaves idle while he stands on the chamber floor; a 1.5 s lean with the target locked on its first step; a 260 px/s dash that stops at the target; a 0.3 s stamp; a 1.5 s rest (2.5 s after the stamp that lights the second relay). It is 40 × 76, cannot be jumped (his jump is 68 px) and hurts in every phase. The side tiers and the catwalk are safe from every track position.
- **The unlock challenge: the relays and the capsule.** A stamp centred on a floor relay lights it; anywhere else lights nothing. Both lit, the capsule drops onto the catwalk patch. Walking into it takes it; touching the station by the door with it ends the level, and the Brassman freezes mid-stride in the one shared `frozen` pose (`src/brass.ts`), which the exit scene draws too. The HUD chip counts relays, then shows the capsule.
- A wipeout in the chamber restores the Brassman and darkens both relays. The respawn is the second check-in, just outside the chamber door.
- Story: an arrival scene (2 panels), the awakening at the chamber door (3 panels, played once, mid-level: play resumes where he stood, with no stage card), and an exit scene (2 panels).
- Level 8's results card now offers Next level into the basement. This level's card offers Replay and Back to Level 1.
- English and Spanish throughout. The Spanish is my translation and has not been read by a Spanish speaker.

## Where this departs from the outline

1. **No floor arrow and no target mark.** Your rule is no hazard warning animations. The lean pose is the Brassman's only tell. The pack's target mark and the hatch's rattle frame are not cut. Rule 9's "target mark, floor arrow" items therefore do not exist.
2. **Two single service lifts, not rope-linked pairs.** L1 is the only way up to the stone landing (80 px, which is not one of the outline's 52/104 heights; it matches the galleria lifts). L2 is optional and goes up to the pipe run with three gold atoms.
3. **Hatch and vent are not "opposed by 0.6 s".** The hatch uses the locker door's 3.2 s cycle and the vent 3.0 s, so their offset drifts. Each is learnable alone; the scripted runs pass both.
4. **The Brassman starts standing on relay 2.** The outline puts its start at the right end of its track (332), which is inside relay 2's strip. So "relay 2 first" needs it baited off its start once (onto the bare floor), and the scripted "relay 2 then 1" run does exactly that.
5. **Any dash to the far left lights relay 1.** The track's left limit (centre 128) is inside relay 1. Baiting it onto bare floor needs him on the floor between 176 and 304 px; with the catwalk overhead, the way there is a low hop off a tier's inner edge at a run. The scripted "two wasted dashes" run uses it.
6. **Second check-in at the chamber door** (tile 218.5), so a wipeout in the fight costs only the walk in. The outline's beat table has it a little earlier.
7. **The ending scene is not built.** `ENDING-SCENE-OUTLINE.md` says it follows once Level 9 is merged. The exit scene here is a two-panel placeholder, and the results card says the ending comes later.
8. **The pack exists.** The outline expected no Level 9 art; Nick's four sheets are used for the Brassman (all nine poses, each scaled so its drawing is exactly as tall as its 76 px hurt box, so a jump that clears the drawing clears the Brassman), station, relays, capsule, arch, shelves, pipes, lamps and hatches. The sheets are quantized to 256 colours (about 210 KB together).

## Choices I made that you have not confirmed

- The relays-and-capsule fight as this level's unlock challenge (the station stays locked until he carries the capsule).
- The awakening plays mid-level, at the chamber door, and never again after a wipeout.
- The title "The Basement Below" and the 1958 plate are the outline's.

## What was verified, and how

All of this is automated. None of it is a person playing.

- **Type check and build:** `npm run build`. Clean.
- **Unit tests:** `npx vitest run`. 715 pass, 27 of them in `tests/basement.test.ts`: the chamber's numbers; rule 1 at every track pixel against every tier spot (including 19 px over the inner edge) and the whole catwalk; rule 2 (a full jump peaks under its 76 px); rule 3 from every 6 px of both relays against every 8 px of track, moving 0.5 s into the lean; rule 4 from every 8 px of floor; rule 5 on both tiers and the catwalk for 5 s; rule 6 strips, bare floor and a relay struck twice; rule 7; rule 8 (wipeout, respawn at the door, no second awakening; Retry Level after Game Over starts at tile 0); rule 10 from idle and mid-dash, and frozen it hurts no one; every pose drawn exactly 76 px tall, and a sweep of running jumps into the lean where every touch lands inside the drawn pose; rule 11 with scripted clears of 0, 22 and 30 atoms with no hits, relay 2 first, and two wasted dashes first; determinism; the Field House to basement campaign hand-off and the best-score key; captions, pixel-font words, scene lengths and art sizes.
- **Browser checks** (`npm run check:browser`, headless Chromium): 717 checks, all passing on a fresh build. New sections `bsDesktop`, `bsPhone` and `bsArtFails` open `?level=9`, picture each beat, check the Brassman waits while he is on a tier, bait relay 1 by keyboard and check it lights with no hit, check the station refuses him empty-handed, take the capsule, play the exit scene to the results card, run the scripted player by keys (all 30) and by emulated touch (main route) on a 360 × 740 phone, play the arrival and the awakening scene and check play resumes where he stood, and block the sprite sheet to check the artwork card. The campaign section now plays on from the Field House into the basement.

## What needs a real device

- Whether a person reads the lean in time with no other cue, and whether 1.5 s is enough on a phone with thumbs.
- Whether the tier hop onto bare floor is discoverable for a "relay 2 first" plan, or whether players simply light relay 1 first as intended.
- Frame rate on a school Chromebook and a phone (headless Chromium uses software rendering).
