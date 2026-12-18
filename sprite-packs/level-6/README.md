# ZornScience Level 6 — Gymnasium

The campaign redesign places the Gymnasium after the Staff Office and before the Auditorium. The pack contains 12 transparent PNG sprites in `sprites/` and the source sheet in `sheets/`.

| Files | Placement |
| --- | --- |
| `ball-launcher-idle.png`, `ball-launcher-warning.png` | Left-facing launcher. The two frames share a canvas. Switch to the amber triangle during the warning and anchor the projected ball at the barrel opening. |
| `basketball.png`, `bounce-reticle.png` | Rotate or move the ball along the game's arc. Put the reticle at each floor contact point. In the signature encounter, the three floor markers are at local x = 22, 16, and 10 tiles. |
| `hardwood-floor.png`, `bleacher-step.png`, `bleacher-platform.png` | Court floor, observation seat, and reusable pull-out bleacher tiers. Align the bright top surfaces to the corresponding collision surfaces. |
| `scoreboard-balcony.png`, `scoreboard-checkpoint.png` | Balcony deck and wall-mounted scoreboard with a cyan checkpoint light. |
| `basketball-hoop.png`, `wall-padding.png`, `auditorium-exit.png` | Gym dressing and the backstage exit to the Auditorium. |

Use nearest-neighbor sampling and keep collision geometry in the level data. The launcher warning frame is a visual cue. Set its duration during integration and verify the launcher and ball anchors in-game.

## Back wall (Dec 18)

`gym-background.png` is Nick's 2172 x 724 panorama of the Fair Verona gym, drawn from his two reference photos (the photos themselves are not in the repository). Its banners name only fictional schools: Fair Verona, Foxhollow, Maplevale, Willowmere and Copper Ridge. `scripts/cut-gym-wall.py` cuts it at the court line (y 628) into `src/assets/gym-wall.png`; `src/gymart.ts` (PANO) repeats the stretch between its two white columns to fill the room and slides it by slower than the play. It is decoration only: nothing painted on it has collision.
