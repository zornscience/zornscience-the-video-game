# ZornScience Level 1 sprite pack

These original PNG assets are for **The Demo Went Fine**. The revised concept art supplied the design. Mr. Zorn wears an open white lab coat, blue polo and black dress clothes. His rounded bald head, light goatee and half-grin follow the glasses-free character study. The classroom uses the lab-photo version of the concept, including honey oak, blue blinds, black worktops and a warm tile floor.

## What's in the ZIP

| Location | Contents |
| --- | --- |
| `sprites/zorn/` | Twelve right-facing gameplay frames and four larger cutscene frames |
| `sprites/props/` | Main and bonus atoms, goggles, coffee, four projector states, vent grate, warning wisps, active plume and a vapor puff |
| `sprites/lab/` | Rectangular window, upper and lower oak cabinets, open-leg lab table, metal stool, periodic table, fluorescent fixture, warm tile strip and potted plant |
| `sprites/*-sheet.png` | Fixed-grid atlases. The individual PNGs contain the same frames. Choose one loading approach. |
| `sprite-manifest.json` | Exact file paths, frame sizes, draw anchors and atlas rectangles in pixels |
| `preview.png` | Enlarged contact sheet for art review |

All gameplay images are RGBA PNGs sized for the existing **480 × 270** logical canvas. The cutscene frames use their own larger canvas so the likeness holds up in close shots. Compile or copy the PNGs into the existing same-origin game build and retain nearest-neighbor rendering.

## Mr. Zorn animation

| Game pose | Frame IDs | Behavior |
| --- | --- | --- |
| Idle | `idle-0`, `idle-1` | Alternate while standing. |
| Run | `run-0` through `run-3` | Advance using the existing distance-based frame selection. |
| Jump | `rise`, `fall` | Use the rising pose before the apex and the falling pose after it. |
| Wipeout | `hit` | Use with the existing lift and fade. |
| Joke reaction | `thumb` | Hold for the existing thumbs-up cue. |
| Exit | `selfie`, `selfie-lower` | Use raised then lowered phone during the existing beat. |
| Cutscene close shots | `cutscene-idle`, `cutscene-rise`, `cutscene-selfie`, `cutscene-selfie-lower` | Larger versions of the matching poses. Draw at roughly one-third of the old scene scale multiplier and use the manifest anchors. |

Each gameplay tile is **48 × 40 px** with its foot anchor at **(24, 35)**. In the PR's `drawZorn`, where `x` and `y` are the collision box's top-left, draw the tile at **(x + 7 − 24, y + 30 − 35)**. For left-facing poses, reflect around the foot anchor. The coat, fists and shoes may extend beyond the **14 × 30 px** box during poses. Keep goggles and scalp sparkle attached to the visible head. Verify the vertical offsets separately for idle, rise, fall and selfie.

## Props and classroom

- **Atoms.** Center each asset on its existing collection point. The bonus atom is larger, with golden orbits and an orange nucleus. Preserve the existing bob and collection-pop timing.
- **Projector.** Place the visual at the horizontal center of the cart collision box and at floor height. Use roll for idle and patrol, then warn, charge or recover by phase. Mirror it by travel direction. Keep the existing beam and recovery display in their own draw passes.
- **Vent.** Put the grate at floor height. Use the warning wisps with the existing chevrons. Fit the active plume into the existing `plumeRect`. Keep the damaging area legible across its full width and height, including the tall vent variant. Use the puff as an optional timed effect.
- **Goggles and coffee.** Center the pickup sprites on the existing positions. Use a separate worn-goggles overlay fitted to the new character face. The pickup sprite also works for the knock-off effect.
- **Classroom.** Place blinds, cabinets, poster, plant and fluorescent lights in the scenery pass. Use the open-leg table art for table solids and the lower cabinet art for counters. Keep the existing solid top edge at the exact collision Y. The beige floor strip can be repeated beneath a separately drawn floor edge. Keep background contrast subdued enough for the character, hazards and landings to read.

## Claude Code handoff

> Integrate this ZIP into the Level 1 artwork in PR #5 of `zornscience/zornscience-the-video-game`. Use `sprite-manifest.json` for frame rectangles and anchors, and use the art as shipped as the visual target. Wire the assets into `src/zorn.ts`, `src/render.ts`, `src/labart.ts` and `src/sceneart.ts` as appropriate. Use integer draw positions, nearest-neighbor scaling and asset URLs that work under the existing nested build path. Keep movement, collision boxes, routes, hazard timing and gag timing unchanged. Run the existing build and browser checks. Capture the opening lab, idle and jump poses, an active vent and the projector warning/charge at desktop and 360 CSS px widths so Nick can compare them to the supplied concepts.

## References

- Bald Teacher Pixel Art Adventure (private link removed)
- Pixel-art science classroom platformer (private link removed)
- [Level 1 artwork PR](https://github.com/zornscience/zornscience-the-video-game/pull/5)

The artwork was generated from these references and prepared as game-sized bitmap assets. The pack contains artwork and integration metadata. Its positioning and hazard readability should be verified in the game after integration.
