# Sprite packs

The artist's source packs for Levels 1 to 9, as delivered. They are here so that whoever builds a level has the art to hand.

- The game does not import anything from this folder. Nothing here is in the build, and the Pages deploy uploads only `dist`.
- The game's own art is the processed sheets in `src/assets`, registered in `src/pack.ts`.

## What is here

| Folder | Level | State |
| --- | --- | --- |
| `level-1` | The Demo Went Fine (lab) | Already in the game. Do not cut again. |
| `level-2` | Three-Minute Passing Period (hall) | Already in the game. |
| `level-3` | Galleria | Already in the game. |
| `level-4` | Lunch Rush (cafeteria) | Already in the game. Three large sheets, no README. |
| `level-5` | Staff Office | In the game (`src/officepack.ts`). The three teacher sheets in `level-5/teachers/` (Dec 18) are cut by `scripts/cut-teachers.py` into `src/assets/teachers-sheet.png`; they stand in the office instead of the phone students. |
| `level-6` | Gymnasium | In the game (`src/gympack.ts`). |
| `level-7` | Auditorium | In the game (`src/auditoriumpack.ts`, cut by `scripts/cut-level7.py`). The drop-zone outline is not cut (no floor markings). |
| `level-8` | Field House Atrium | In the game (`src/fieldhousepack.ts`, cut by `scripts/cut-level8.py`). The equipment cart's streaks are cut off and drawn in code only while it rolls; the vent grate's amber lamp is painted dark (no warning). |
| `level-9` | The Basement Below | In the game (`src/basementpack.ts`, cut by `scripts/cut-level9.py`, quantized to 256 colours). The hatch's rattle frame and the target mark are not cut (no warnings). |
| `coach-dec18` | Field House (Level 7) | Nick's cross-country coach atlas (Dec 18): 12 poses, cut by `scripts/cut-coach.py` into `src/assets/coach-sheet.png`. |
| `shared` | Several levels | December 7 additions. The Staticling, ceiling tile, portal and protein bar are cut by `scripts/cut-shared.py` into `src/assets/shared-sheet.png`. |

There is no pack for the ending scene. It is drawn in code.

The packs for Levels 5 to 8 follow the nine-stage campaign redesign, not the eight-level order in `ZornScience-Revised-Game-Plan.md`. The level outlines follow the packs.

## Using a pack for Levels 5 to 8

1. Read the pack's `README.md`. It says what each frame is and how it is meant to line up.
2. The frames are several times game size (the basketball is 191 px across for a ball about 16 px across in play). Scale each family down so that its standing surface or hazard body matches the size in the level's outline. The art is fitted to the collision, never the other way round.
3. Pack the scaled frames into one or two sheets per level in `src/assets` and register them in `src/pack.ts`, as the Level 4 sheets are. There is no cutting script in the repository; write one under `scripts/`, make it repeatable, and say in the level's notes how it was run.
4. Look at every frame at game scale in the running game. Large pixel-style art does not always survive scaling: lamps, warning triangles and rims are the parts that must still read.
5. Frames that share a canvas (idle and warning, for example) must be scaled and anchored identically so they can be swapped in place.

## What was changed on the way in

- Two links to a private image library were removed from the Level 1 and Level 2 READMEs. Nothing else was edited.
- The only metadata in the images is creation dates.

Per `CLAUDE.md`, reference photos, personal information and credentials do not belong in this folder or anywhere else in the repository.

## December 7 additions

Fourteen sheets made for the December 7 playtest feedback (new level challenges, falling Staticlings, the dark classroom, the protein bar) and for Level 9. The four shared sheets are cut by `scripts/cut-shared.py`, and the six Level 1, 3 and 4 challenge sheets by `scripts/cut-challenges.py` (into `src/assets/challenge-sheet.png`; the Level 3 dust sheet, caution strip and hard hat, and the Level 4 spill, are not used yet). The Level 9 sheets are not cut yet. All are RGBA with real transparency and no metadata.

Read each sheet left to right, then top to bottom.

| Sheet | Layout | Frames in reading order | Notes for the cutter |
| --- | --- | --- | --- |
| `shared/sprites/protein-bar.png` | 2 × 1 | rest, shimmer | |
| `shared/sprites/staticling-sheet.png` | 4 × 2 | walk A, walk B, fall A, fall B, landing squash, smug recovery, discharged, discharged with sparks | Faces **right** (eyes on the right, rear spike on the left); mirror for leftward walking. Can replace the code-drawn walker in `src/props.ts`. |
| `shared/sprites/ceiling-tile-break.png` | 4 × 1 | intact, cracked, hinged down, empty | Anchor on the ceiling rails. |
| `shared/sprites/ceiling-portal.png` | 5 × 1 | slit, half open, open A, open B, collapse | Anchor on the portal centre. Open A and B loop. |
| `level-1/sprites/hdmi-input-panel.png` | 3 × 1 | amber (wrong input), right button pressed, green (correct input) | |
| `level-1/sprites/projection-screen.png` | 3 × 1 | blue (game adds NO SIGNAL), static, atom slide | Also serves the Level 7 projection screen. |
| `level-1/sprites/bunsen-burner.png` | 4 × 1 | unlit, flame left, flame right, tall flame | Replaces the code-drawn burner and flame. No glow in the art; the dark-room glow is code. |
| `level-1/prep-area-sheet.png` | 5 × 1 | fume hood, printer tents, chemical door with whiteboard, sink and peg rack, desk and shelves | Round 2 (prompt 14). Cut by `scripts/cut-prep.py`. Splits at x = 453, 873, 1288, 1670. |
| `level-1/room-doorway.png` | 2 × 1 | open doorway, blank room plate | Round 2 (prompt 15). Cut by `scripts/cut-prep.py`; split at x = 900. The game adds the room number. |
| `level-3/sprites/construction-props.png` | 3 × 3 | scaffold, plank, barricade, cone, dust sheet, caution strip, pallet, hard hat on toolbox, cage lamp | The scaffold plank top is the standing surface. |
| `level-3/sprites/construction-hoist.png` | 4 × 2 | beam still, sway left, sway right, slack chains; lever up (red), two middle positions, lever down (green) | The beam is not drawn lower in the slack frame: move it in code. |
| `level-4/food-challenge.png` | 4 × 2 | carrot, cheese, meatball, tomato; empty pot, half pot, bubbling pot, spill | Rows split at y = 385. |
| `level-4/cafeteria-students.png` | 4 × 2 | four students peeking; the same four ducking | Round 2 (prompt 16). Face **right**. Cut by `scripts/cut-lunch-fight.py`. |
| `level-4/cafeteria-food-fight.png` | 6 × 1 | meatball, meatball spinning, jello, jello wobbling, meatball splat, jello splat | Round 2 (prompt 17). Splits at x = 330, 640, 960, 1330, 1760. |
| `level-4/tray-return-curtain.png` | 3 × 1 | strips still, pushed in, swinging back | Round 2 (prompt 18). Only the still frame is used (see the cutter). Each frame includes a conveyor and legs below y = 494, which the game leaves out. |
| `level-9/sheets/basement-environment.png` | 3 × 3 | fieldstone, floor strip, shelf, pipe ledge, cage light, dark arch, warm arch, blue-violet arch, catwalk | Check the stone tile seams at game scale before repeating them. |
| `level-9/sheets/basement-mechanisms.png` | 3 rows | hatch shut, rattling, open; station empty, capsule in, needle at HOME with green lamp; relay dark, relay lit, arrow, target, blank plaque | Rows split at y = 336, 653. Row 3 splits at x = 343, 679, 1004, 1290. The game adds the plaque's date and any words. |
| `level-9/sheets/brassman.png` | 3 × 3 | stand, turn, boot scrape, lean, dash A, dash B, stomp, recover, frozen | The stand and recover frames face front. The turn, lean, dash and stomp frames face **left** (visor and leading boot on the left, motion trail on the right); mirror them for rightward moves. |
| `level-9/sheets/basement-small-props.png` | 5 × 1 | capsule in chest, loose capsule, capsule held in a brass hand, pointing Staticling, paper slip | Splits at x = 550, 920, 1310, 1785. |
| `level-6/bleacher-stand.png` | 3 × 1 | stands of 4, 7 and 10 planks | Round 2 (prompt 19). About half as tall as asked; `scripts/cut-gym-extras.py` rebuilds them to the tier heights. |
| `level-6/running-track.png` | 4 × 1 | left end, middle, right end, bracket | Round 2 (prompt 20). Note the order. Cut by `scripts/cut-gym-extras.py`. |

Every sheet carries a faint haze of nearly transparent pixels (alpha below 16) around the art, up to a quarter of the canvas on `brassman.png`. It is invisible at full size, but the cutter should clear alpha below 16 before trimming, or the trimmed frames will be far larger than the art.

## Dec 12 pack (prompts #22, #27-#37)

Every Dec 12 sheet is an exact nearest-neighbour enlargement with hard alpha, and `dec12-atlas.json` gives each frame's source rectangle and enlargement. `scripts/cut-dec12.py` reduces each sheet, checks the enlargement is exact, crops the frames and packs them by level into `src/assets/*-kit-sheet.png`, writing the frame table to `src/kitpack.ts`. `scripts/cut-hall-students.py` cuts the hall runners (#22, 5x) into `src/assets/hall-students-sheet.png` at 1x.

| Sheet | Prompt | Used for |
| --- | --- | --- |
| `level-1/lab-checkin-exit.png` | 27 | check-in post (waiting, checked in, twice), classroom exit doorway |
| `shared/sprites/spills-and-props.png` | 29 | puddles, tipped flask/beaker, broken beaker, stopper, paper plane, ground symbol, wet-floor sign |
| `level-1/lab-joke-props.png` | 30 | joke whiteboard, posters (code adds the rolling eyes), pause card, black belt, candy jar, felt pennant |
| `level-1/lab-room-doorway-v2.png` | 31 | doorway wall tile, lintel, open door |
| `level-2/hall-wall-kit.png` | 28 | sash window, locker bank (re-composed to any number of doors), classroom door, fire alarm, pennants |
| `level-2/hall-runners.png` | 22 | four hall runners, 4 frames each, face right |
| `opening/opening-brass-walk.png` | 32 | six-frame Brassman walk in opening beat 10 |
| `opening/classroom-scene-kit.png` | 33 | atom whiteboard (code adds the electrons), clock face (code adds the hands), teacher's desk, outlet, plug |
| `level-3/sprites/galleria-extras.png` | 34 | gym entrance, empty pedestal (code adds the plaque words), planter, hanging sign (stretched for words) |
| `level-5/sheets/office-extras.png` | 35 | copier idle and happy hop, corridor window, mail slots, wall shelf |
| `level-8/sheets/fieldhouse-extras.png` | 36 | stair flight (stretched to the game's landing), ball machine (drawn at 1.5x), key hooks, padlocks, closed hatch |
| `level-9/sheets/basement-extras.png` | 37 | knocked-out Brassman and twitch, lift platform and chain, fuse box off/on |

## Dec 20 pre-release cafeteria polish

Two original sprite sheets refresh the gameplay-plane furniture to match the
character art's crisp, dark blue-gray outlines and warm/cool highlights:
`level-4/cafeteria-furniture-polish.png` (round table, long table, bench,
serving cabinet) and `level-4/cafeteria-service-polish.png` (steel counter,
two tray-cart frames). Run `bash scripts/cut-lunch-furniture.sh` (ImageMagick)
to repack their seven cells into `src/assets/lunch-gameplay-sheet.png`.
The cutter preserves every original frame rectangle and visible bounding box,
uses hard alpha, and leaves the belt, tray, and direction-arrow pixels untouched.
The cabinet is still one pixel below its cell top; the carts retain their
identical four-pixel side margins and one-pixel top margin. No level geometry,
sprite manifest, physics, or timing has changed.

Audit: all runtime atlas sheets were inspected; all nine level starts were
rendered in headless Chromium. The new cafeteria furniture, cabinet, cart,
and counter were inspected in desktop and emulated 360px portrait previews.
The lighter/faded backdrop art was intentionally retained for gameplay contrast.
Real-device testing and an end-to-end campaign playthrough remain separate
release checks.
