# ZornScience Level 7 — Auditorium

The campaign redesign pairs descending scenery on the main stage with an optional catwalk route. The pack contains 12 transparent PNG sprites in `sprites/` and the source sheet in `sheets/`.

| Files | Placement |
| --- | --- |
| `drop-flat-idle.png`, `drop-flat-warning.png`, `drop-zone-outline.png` | Use the matching flat frames for normal and warning states. Place the gold outline on the floor directly below each hazard and keep the hooks above its collision body. |
| `lighting-boom.png` | Move the wheeled lighting rig along the upper catwalk. Check the lamp arm's visible clearance against the hazard hitbox. |
| `stage-floor.png`, `wing-steps.png`, `catwalk.png`, `catwalk-riser.png` | Match the lit edges to the walkable surfaces. For the wing steps, align each tread to the corresponding step height in the level. |
| `stage-manager-checkpoint.png`, `grand-curtain.png`, `hanging-spotlight.png`, `loading-dock-exit.png` | Cyan checkpoint booth, stage dressing, and the breezeway exit to the Field House Atrium. |

Use nearest-neighbor sampling. Drive the flat's descent and winch return with the game's hazard timing. Check the gold warning and platform rims against the stage lighting during integration.
