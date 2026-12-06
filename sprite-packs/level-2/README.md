# ZornScience Level 2 sprite pack

**Three-Minute Passing Period** takes Mr. Zorn through a warm limestone hallway with olive lockers, old school fixtures and a cool blue glimpse of the galleria at the exit. The Level 1 concept art and sprite pack supplied the visual reference. Keep the existing glasses-free Mr. Zorn frames, planetary atoms and coffee so the two levels share the same character and pickup art.

| File or folder | Contents |
| --- | --- |
| `sprites/hazards/` | Driverless book cart, swinging locker and Dry-Ice Puff pickup |
| `sprites/fx/` | Dry-Ice Puff burst, musical notes and the locker rattle cue |
| `sprites/hall/` | Locker bank, Gothic window, Cardboard Champion poster, speaker, pennant, clock, safety sign, bench, checkpoint and galleria exit |
| `sprites/tiles/` | Repeatable 16 × 16 wall, wainscot and floor tiles |
| `sprites/*-sheet.png` | Atlas copies of the individual PNGs |
| `sprite-manifest.json` | Frame sizes, draw anchors, atlas rectangles and animation groups |
| `preview.png` | Hallway mockup and enlarged frame contact sheet |

## Animation and placement

| Asset | States | Suggested use |
| --- | --- | --- |
| Book cart | `cart-roll-0`, `cart-roll-1`, `cart-panic` | Draw with its foot anchor at the center of the collision box on the lane floor. Alternate roll frames every 110 ms. Alternate roll and panic poses at the faster passing-period tempo. Mirror around the anchor for leftward travel. |
| Swinging locker | `locker-closed`, `locker-rattle`, `locker-opening`, `locker-open` | Place the same anchor at the locker hinge on the floor in every state. Use the rattle cue before opening. Align the bright top of the open door with the authored solid surface. Reverse the intermediate opening frame when closing. |
| Dry-Ice Puff | `dry-ice-pickup`, `dry-ice-burst-0` through `dry-ice-burst-2` | Center the pickup on its collection point. Play the burst under Mr. Zorn when the optional second midair jump is spent. Start at 70 ms per burst frame. |
| Midpoint checkpoint | `checkpoint-idle`, `checkpoint-active` | Set the bottom anchor on the floor at the checkpoint. Switch the lamp as soon as the checkpoint is set. |
| Galleria exit | `exit-closed`, `exit-open` | Align at the same threshold. Change the sprite when the exit triggers. |
| Music cue | `speaker`, `note-single`, `note-pair`, `pennant-0`, `pennant-1` | At 1:00, emit notes near the speaker and quicken the pennant cycle. Show the cue with audio muted too. |
| Scenery | `locker-bank`, `gothic-window`, `champion-poster`, `wall-clock`, `safety-sign` | Place behind hazards. For the poster gag, render “UNBENDABLE (KEEP DRY)” as localized scene text when useful. |
| Geometry | `hall-bench`, `wall-stone`, `wall-wainscot`, `floor-edge`, `floor-fill` | Place floor and bench top rims on the collision surface. Use the wall and floor tiles at integer multiples of 16 px. |

All sprites are RGBA PNGs designed for the game's 480 × 270 logical canvas. Frame delays are suggestions. Collision and state changes should use the existing level logic. The manifest uses zero-based pixel coordinates measured from each PNG's top-left. Subtract the anchor from the world placement coordinate before drawing. Atlas rectangles use the same anchors relative to their frame. Use nearest-neighbor sampling and integer draw coordinates. The optional `visibleTopEdge` fields identify the bright landing rims in sprite coordinates for alignment with the level geometry.

Start the passing-period clock at 3:00. Use localized HUD text for the 2:00 warning, 1:00 music cue and on-time results stamp. Reuse the Level 1 gameplay and cutscene character art from the existing project or Level 1 pack. The low-contrast background locker bank is scenery. The outlined single locker has the interactive door frames.

## Claude Code handoff

> Integrate this pack into Level 2 of `zornscience/zornscience-the-video-game`. Use the manifest and the shipped preview as the art reference. Load individual PNGs or the atlases through the existing asset loader, using URLs that work under the deployed nested path. Map the supplied states onto the existing level entities and keep native collision geometry aligned with frame anchors. Reuse Level 1's Mr. Zorn, atoms and coffee. Verify the hallway opening, a rattling and open locker, both cart tempos, the Dry-Ice Puff and the galleria exit in gameplay at desktop and 360 CSS px widths. Check that the timer and music cue read with sound muted.

## Art references

- Level 1 sprite pack (private link removed)
- Original classroom concept (private link removed)
