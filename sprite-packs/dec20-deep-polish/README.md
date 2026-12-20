# Release graphics pass — December 20, 2026

Original pixel-art source: `folding-table-and-chair-stack.png` (folding staff table with rolling chair and stacked navy cafeteria chairs). Cut into the existing runtime atlases with `bash scripts/cut-release-props.sh` (ImageMagick). Reapply after any upstream rebuild of those two atlas sheets. Runtime frame rectangles and alpha extents are unchanged; the tabletop retains its standing-surface height.

The same release pass improves the recessed Galleria pit (rebar fixed to world coordinates) and replaces rectangular cellar light effects with cached, stepped elliptical glows. The changes are visual only and do not change level geometry, collision boxes, or enemy behavior.

## Review scope

- 188 sampled gameplay views covering all nine levels, including elevated routes and selected hazards.
- 94 cutscene artwork captures across all 16 scenes (including currently disabled transitions; the setting remains unchanged).
- 667 registered rectangles across 62 static atlases checked for nonempty, in-bounds crops.
- Targeted render checks of the changed artwork, player poses, boss phases, and title/stage at desktop and emulated portrait/landscape dimensions.

These are sampling and render checks, not a complete manual campaign playthrough or physical mobile-device test. Preserve existing artwork where it already fits the game's retro style.
