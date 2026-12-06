# ZornScience Level 5 — Staff Office

These sprites follow the Staff Office stage in the campaign redesign, where Mr. Zorn encounters side-firing copiers and stop-start file carts between the Cafeteria and Gymnasium. The two sprite sheets are in `sheets/`. The 19 individual transparent PNGs are in `sprites/`.

| Files | Placement and use |
| --- | --- |
| `copier-idle.png`, `copier-warning.png`, `copier-firing.png` | Swap in place for the copier's resting, warning, and firing phases. The amber triangle is visible during the warning. Line up the lid with the safe perch surface when using the copier as a platform. |
| `paper-warning.png`, `paper-burst-left.png`, `paper-burst-right.png`, `paper-recovery.png` | Place these at the side chutes and fit the active streams to the existing hazard rectangles. Keep the perch above the streams clear. The recovery effect is decorative. |
| `file-cart-stopped.png`, `file-cart-left.png`, `file-cart-right.png` | Show the padlock frame during the stop. Switch to the corresponding direction when it moves. Align the wheel bottoms to the aisle floor and treat the colored speed streaks as visual effects. |
| `staff-desk.png`, `desk-platform.png`, `copier-plinth.png` | Use the desk body beneath a desk route, the platform strip at the jump surface, and the plinth to support the central copier if the layout calls for it. |
| `office-carpet.png`, `filing-cabinet.png`, `bulletin-board.png`, `keys-and-pa-speaker.png` | Office flooring and scenery. Keep wall and cabinet props visually subdued in gameplay so the hazard cues stay readable. |
| `checkpoint-time-clock.png`, `service-exit.png` | Place the time clock at the checkpoint and the push-bar door at the exit to the Gymnasium. |

Use nearest-neighbor sampling at the game's render scale. Individual PNGs retain their original pixel density, and the phase frames in each family share a fixed canvas. Use the engine's collision geometry for platforms, paper lanes, and carts. The pack contains art exports only, so final placement and alignment should be checked during integration.
