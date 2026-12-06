# ZornScience Level 8 — Field House Atrium

The campaign redesign places this level on a wide indoor track with a lower concourse and an upper mezzanine. The pack contains 14 transparent PNG sprites in `sprites/` and the source sheet in `sheets/`. The left-facing cart and mezzanine edge are mirrored exports.

| Files | Placement |
| --- | --- |
| `equipment-cart-left.png`, `equipment-cart-right.png` | Align the wheels with the track floor. The motion streaks trail the cart and sit outside its collision body. |
| `vent-grate-warning.png`, `vent-plume.png` | Set the grate into the floor and place the plume above it during the active phase. Use the bright amber lamp for the warning cue. |
| `volleyball.png` | Place the ball along the high arc over the mezzanine gap. Sync it with the existing timed hazard zone. |
| `track-floor.png`, `hurdle-island.png`, `mezzanine-deck.png`, `mezzanine-edge-left.png`, `mezzanine-edge-right.png` | Use the marked end caps on each side of the gap and align their top edges with the main deck. The signature encounter's planned gap is 4.2 tiles. |
| `track-overpass-checkpoint.png`, `maintenance-hatch.png` | Cyan lap-timer checkpoint and the final descent into the basement. Align the hatch lip to the track floor. |
| `atrium-window-panel.png`, `equipment-rack.png` | Repeat window panels in the scenery layer to establish the long concourse. Use the rack as background dressing. |

Use nearest-neighbor sampling. Fit art to the level's existing platform and hazard geometry and verify its placement at gameplay scale.
