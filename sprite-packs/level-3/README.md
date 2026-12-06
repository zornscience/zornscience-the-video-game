# ZornScience Level 3 sprite pack

**The Atrium Has a Second Floor?** is a vertical climb through a high school galleria with square blue-gray curtain walls, exposed steel skylight trusses, beige limestone, and practical school railings. The logical art scale matches the Level 2 pack at 480 × 270.

| File or folder | Contents |
| --- | --- |
| `sprites/mechanisms/` | Three lift states, three pulley-gauge frames, repeatable rope, counterweight, and four telescoping bleacher states |
| `sprites/mascot/` | Five Cardboard Champion states and its leaking pipe |
| `sprites/fx/` | Water droplet, three splash frames, and three pendulum thought-bubble frames |
| `sprites/architecture/` | Modular curtain wall, limestone, skylight truss, balcony guardrail, balcony edge, and school bench |
| `sprites/fixtures/` | PA speaker, keep-dry pictogram, midpoint checkpoint, and upper exit |
| `sprites/*-sheet.png` | Atlases containing the same RGBA frames |
| `backdrops/galleria-upper.png` | Optional opaque 720 × 240 scenic strip for the top of the atrium |
| `sprite-manifest.json` | Frame dimensions, anchors, atlas rectangles, animation groups, and visible landing edges |
| `preview.png` | Stacked room mockup and sprite contact sheet |

## Place the moving parts

| Asset | Integration |
| --- | --- |
| Maintenance lifts | Place each lift by its deck-center anchor. Use its idle, up, or down frame based on current movement. Attach the cable at `ropeHook` and clip the final rope segment to the gap. Put the rear safety rail behind Mr. Zorn. The bright deck edge is at anchor height. |
| Pulley and counterweight | Use the pulley’s two `ropeExits` and the lift or counterweight hooks to connect the mechanism with the repeatable rope. Drive the gauge frames from travel or use the 100 ms loop while motion is visible. |
| Bleachers | Align all four frames at the same mounting point. The retracted and amber cue frames have no walkable rim. Use `visibleTopEdge` for the mid and extended ledges, and reverse the state order for retraction. Mirror both the art and its landing coordinates for an opposite-facing unit. |
| Cardboard Champion | Keep the standee on the same foot anchor. Run dry → damp → flop → folded → drying → dry. The folded and drying frames have a standable edge at the same height, 36 px above the foot anchor. Keep the combined folded and drying hold near 2 seconds per the design. Start the falling drip at the pipe's `dripOrigin`. Trigger the splash where the drop hits the crown. |
| Visual cues | Use the pendulum bubble after a clean transfer and render any PA caption separately for localization. The plaque and bubble contain no baked-in text. |
| Entry and exit | Reuse the Level 2 galleria doorway for continuity at the lower entry if needed. Put the upper exit and the checkpoint on their own threshold or floor anchors. Swap each state in place. |

## Integrate in Claude Code

> Integrate this ZIP into Level 3 of `zornscience/zornscience-the-video-game` with the existing loader and deployed relative paths. Use the preview as the art direction. Reuse the existing Mr. Zorn, planetary atom, and coffee sprites, along with the existing movement and Dry-Ice Puff assets where the level uses them. Set the background behind the action, align gameplay geometry with the bright rims, and keep missed transfers recoverable. Verify lift travel, bleacher changes, the mascot’s timed ledge, the checkpoint, and the exit in gameplay at desktop and a 360 CSS px viewport. Check that cues still read with sound muted.

The manifest uses zero-based sprite pixels. Subtract `anchor` from the world placement position before drawing, and add sprite-space landing edges or attachment points to the resulting draw origin. Use nearest-neighbor sampling and integer screen coordinates. The modular wall and trim support repetition along the axes specified in the manifest. The optional upper strip is a single composition best placed once. Frame delays are suggestions. The pack supplies artwork and placement metadata for the existing level code.
