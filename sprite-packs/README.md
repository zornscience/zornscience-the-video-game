# Sprite packs

The artist's source packs for Levels 1 to 8, as delivered. They are here so that whoever builds a level has the art to hand.

- The game does not import anything from this folder. Nothing here is in the build, and the Pages deploy uploads only `dist`.
- The game's own art is the processed sheets in `src/assets`, registered in `src/pack.ts`.

## What is here

| Folder | Level | State |
| --- | --- | --- |
| `level-1` | The Demo Went Fine (lab) | Already in the game. Do not cut again. |
| `level-2` | Three-Minute Passing Period (hall) | Already in the game. |
| `level-3` | Galleria | Already in the game. |
| `level-4` | Lunch Rush (cafeteria) | Already in the game. Three large sheets, no README. |
| `level-5` | Staff Office | Not used yet. See `LEVEL-5-OUTLINE.md`. |
| `level-6` | Gymnasium | Not used yet. See `LEVEL-6-OUTLINE.md`. |
| `level-7` | Auditorium | Not used yet. See `LEVEL-7-OUTLINE.md`. |
| `level-8` | Field House Atrium | Not used yet. See `LEVEL-8-OUTLINE.md`. |

There is no pack for Level 9 (the basement and the Brassman) or for the ending scene. Those are drawn in code until one exists.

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
