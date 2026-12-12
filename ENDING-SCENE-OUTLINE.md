> **Superseded December 12, 2026.** Nick changed the story: the device never goes to the basement, taking the capsule ends Level 9, and the ending happens in the classroom, then a joke in class and the title screen. What was built is described in `LEVEL-9-NOTES.md`, section "December 12". This outline is kept for its light limits and history.

# The ending scene: build outline

Written December 6, 2026, against `main` at `3178218` (Levels 1 to 4 merged; Levels 5 to 9 not built). This is a handoff: a plan for another session to build from. Nothing in it is built.

The scene plays after the Brassman is beaten. The capsule goes back into the 1958 box, the portal reverses, the Staticlings go home, and the school settles down. It replaces the one-paragraph `ending` entry in section 7 of `LEVEL-9-OUTLINE.md`.

## 0. Before you start

1. Level 9 must be merged. The scene is that level's exit scene and cannot be reached without it. If Level 9 is not built, stop and say so.
2. Read how Level 9 ends as built: what the player touches, and which step finishes the level. This outline assumes `LEVEL-9-OUTLINE.md` section 4: he carries the capsule to the station and touching it finishes the level.
3. Read `src/game.ts` (`SCENES`, `Panel`, `SceneState`, `skipScene`), `src/sceneart.ts` (`PANELS`, `drawScene`, the helpers `zorn`, `label`, `card`, and `LUNCH_INTRO` as the model) and `src/brass.ts` (`brassman`, the one drawing of the mascot every scene shares).
4. Follow `LEVEL-5-OUTLINE.md` sections 10 to 12 for order of work, tests and what done means.

## 1. Rulings

| Question | Ruling |
| --- | --- |
| The request says the plutonium is restored "after defeating the Brassman". In the game plan and the Level 9 outline, putting the capsule back is what defeats it: the Brassman freezes mid-stride as the pointer reaches HOME. | Both are kept. The player's touch on the station ends play. The scene then opens on that same moment in close-up, so the restoring is seen, and the Brassman freezes in panel 2. **Confirmed by the designer, December 6, 2026.** Nothing in the scene needs a second fight to have ended first. |
| The request says the creatures are "sucked back into their dimension". The game plan says they "see their world through the arch and hurry home", a Staticling points to the homeward arrow during the fight, and the smallest one stops to hand him a slip. | **Decided by the designer (December 6, 2026): sucked in against their will.** By the end they have come to enjoy the school's chaos and do not want to leave. They grab pipes, cables and floor grates and are dragged off one by one. The struggle is slapstick, not distress: no fear faces, no pain. The smallest one clings to the arch's rim longest; when its grip fails, the slip it was holding flutters out of its hand to Mr. Zorn. The slip is a lucky accident, not a gift. |
| "The machine." | The 1958 demonstration box, seated in the RETURN STATION beside the chamber door. One object throughout; use the game plan's look: brass face, big analog gauge, magenta trefoil on a faded yellow label. |
| "Creatures." | Staticlings. Trays, carts and paper are school property and stay. They appear in panel 5 behaving themselves. |
| A portal reversing invites a flash. | No flashes, strobes or white-outs. Section 4 gives the limits and section 7 a test for them. |

## 2. How scenes work in this code

- A scene is a list of still panels. `SCENES[id]` in `src/game.ts` gives each panel a caption key and a time in seconds. `PANELS[id]` in `src/sceneart.ts` gives each panel one draw function `(ctx, k, tick, words)`, where `k` runs from 0 to 1 across the panel's time.
- Motion inside a panel is a function of `k`, as in `LUNCH_INTRO` (the menu board flips between `k` = 0.22 and 0.34). There is no timeline, tweening library or sprite animation system, and this scene does not need one.
- Captions are DOM text from `src/strings.ts`, in English and Spanish, 90 characters or fewer. Words drawn on the canvas (HOME, 1958, the slip, the label) come in through `ScreenWords` (`src/labart.ts`) so they are translated too.
- The player can move to the next panel at any time, and can skip the scene. Every panel must make sense if it is left early: the caption carries the story, the picture supports it.
- `drawScene` draws one dot per panel at the top left. Six dots fit easily.
- Existing tests require every panel to last at least 3.5 s.

## 3. The panels

One scene, `ending`, six panels, about 26 s if nothing is skipped (designer decision, December 6, 2026: six panels, about 25 s; the game plan's ending budget was raised to match). Panels 1 to 4 are what was asked for. Panels 5 and 6 are the game plan's epilogue, condensed.

| # | Seconds | Picture | Motion, by `k` |
| --- | --- | --- | --- |
| 1 | 5.0 | Close on the station: Mr. Zorn's hand, the box's open capsule bay and 1958 plate at the left, the big gauge at the right. | The capsule slides into the bay from 0.1 to 0.35. The bay's cover closes by 0.45, and the trefoil lamp comes up slowly from there and stays on. The pointer swings steadily from its old position to HOME between 0.5 and 0.85 and stops without bouncing. |
| 2 | 4.0 | The chamber, wide. The Brassman in front of the arch, facing him. Mr. Zorn on the left tier. | The same instant the pointer reached HOME in panel 1, seen wide: the Brassman is already frozen in the shared `frozen` pose (mid-stride, one boot in the air) from `k` = 0. Gameplay switches to that same pose on the HOME step from any phase (`LEVEL-9-OUTLINE.md` section 4), so the replay always matches what the player saw. It never moves in this panel. Behind it, the arch's swirl slows to a stop by 0.5 and begins to turn the other way. |
| 3 | 4.5 | The arch fills the right half. Through it, their world: a soft landscape in the Staticlings' own colours. Mr. Zorn at the far left, holding his goggles on. Staticlings around pipes, cables and a floor grate. | Dust motes and one loose worksheet drift toward the arch at a steady pace throughout. The Staticlings grab handholds between 0.1 and 0.35, bodies leaning toward the arch. From 0.4 they lose their grip one at a time and are dragged along one curved path into the arch, evenly spaced, one entering about every 0.1 of `k`. Each is drawn stretched toward the handhold it just lost, in a cartoon pose. Movement along the path stays at a steady speed; the struggle is in the pose, not in shaking. |
| 4 | 4.0 | Close on the arch's copper rim. The smallest Staticling clings on with both hands, a slip pinched in one. | One hand slips at 0.3 and the slip flutters loose toward Mr. Zorn, landing in his hand by 0.55. The slip's words show from 0.55. Its last grip fails at 0.8 and it is gone by 1.0. |
| 5 | 4.0 | The galleria. The pedestal, a maintenance dolly, the Brassman frozen mid-stride exactly as in panel 2. Along the top, three small inset pictures: the lab projector, the staff copier, the cafeteria tray return (reuse each level's backdrop and props). | Insets, left to right: the projector's picture sharpens by 0.2; one page comes out of the copier by 0.35; a tray rolls to a stop by 0.5. The dolly rolls in and stops by 0.65. A small label appears under the statue at 0.8. |
| 6 | 4.5 | The science closet, then his desk. The box on a shelf, its cord coiled beside it. His lunch. | The closet door swings shut by 0.3. The view becomes his desk by 0.5. He takes a bite at 0.85. |

Captions. English drafts follow the game plan where it has the words; Spanish drafts need the designer's eye.

| Key | English | Spanish |
| --- | --- | --- |
| `ending1` | Mr. Zorn seats the capsule in the 1958 box and turns the pointer to HOME. | El Sr. Zorn coloca la cápsula en la caja de 1958 y gira la aguja hasta CASA. |
| `ending2` | At that instant, the Brassman stops mid-stride, one boot in the air. | En ese instante, el Brassman se detiene a medio paso, con una bota en el aire. |
| `ending3` | The portal reverses. The Staticlings grab anything, but it drags them home one by one. | El portal se invierte. Se agarran de todo, pero uno a uno los arrastra a casa. |
| `ending4` | The smallest holds on longest. As it lets go, a slip flutters out of its hand. | El más pequeño aguanta más que nadie. Al soltarse, se le escapa un papelito. |
| `ending5` | Projector, copier and tray behave. The Brassman goes back on his pedestal, newly labeled. | Proyector, copiadora y charola en orden. El Brassman vuelve a su pedestal, con etiqueta. |
| `ending6` | “The cafeteria will close in one minute.” He takes a bite anyway. | «La cafetería cierra en un minuto». Él da un bocado de todos modos. |

Canvas words, through `ScreenWords` (add an `ending` group): `1958`; `HOME` / `CASA`; the slip, `MAKE SMART CHOICES` / `TOMA BUENAS DECISIONES`; the pedestal label, `PLEASE REMAIN STILL` / `FAVOR DE NO MOVERSE`.

## 4. Limits on light and motion

The reversal is the one place in the game where a flash would be the obvious choice. Do not use one.

- No full-screen colour change. No frame is mostly white.
- Any change in a large area's brightness takes at least 0.6 s from start to finish.
- The swirl never turns faster than one revolution in 2 s, and slows to a stop before reversing.
- Nothing blinks. A light that comes on stays on for the rest of its panel.
- The pull is shown by things drifting toward the arch at a steady speed, not by shaking the picture or stretching sprites.
- The other world is seen through the arch only. It is calm, pale and has no bright centre.

## 5. Art

Code-drawn in `src/sceneart.ts`, as every scene so far is, reusing what exists:

- `brassman` from `src/brass.ts` for panels 2 and 5. Use the shared `frozen` pose that Level 9 switches to on the HOME step, in both panels. If Level 9 did not add it, add it to `src/brass.ts`, not the scene file, and make the level use it too.
- The Staticling drawing the levels use, at scene scale, plus two new poses: clutching a handhold while stretched toward the arch, and clinging to the rim with both hands.
- The galleria, lab and cafeteria backdrops already used by scenes (`drawLunchBackdrop` and its siblings), and Level 5's copier and Level 9's chamber once those exist.
- `zorn` for Mr. Zorn in panels 2, 3 and 6 (his hand only in panel 1).

New drawings: the station close-up and capsule bay; the gauge face and pointer; the arch with a swirl that can turn either way; the other world; the slip; the dolly; the pedestal label; the closet shelf with the unplugged box; his lunch.

Original fictional art only. No real school, mascot or person, and nothing that reads as real radiological equipment beyond the game's own magenta trefoil.

## 6. Wiring

| File | Change |
| --- | --- |
| `src/levels.ts` | Add `'ending'` to `SceneId`. Set the basement entry's `outro` to `'ending'`. |
| `src/game.ts` | Add `SCENES.ending` with the six panels and times above. It is not an arrival scene; leave `ARRIVALS` alone. |
| `src/sceneart.ts` | Add `ENDING: PanelArt[]` and register it in `PANELS`. |
| `src/strings.ts` | `ending1` to `ending6` in both languages. |
| `src/labart.ts`, `src/main.ts` | The `ending` group in `ScreenWords`, filled per language where the other groups are filled. |
| `tests/basement.test.ts` | The tests in section 7. |
| `scripts/browser-check.cjs` | A section that plays the scene on desktop and on the 360 px phone. |
| `LEVEL-9-NOTES.md` | What was built, what was chosen, what nobody has checked. |

After the scene, the results card appears as after any level, without Next level (see `LEVEL-9-OUTLINE.md` section 7). No credits screen is specified; do not invent one.

Sound: the scene must be complete with sound off. If cues are added in `src/audio.ts`, keep them soft and optional.

## 7. Tests

1. `SCENES.ending` has six panels with keys `ending1` to `ending6` in order, each at least 3.5 s.
2. Every caption and canvas word exists in both languages; captions are 90 characters or fewer.
3. Finishing Level 9 starts `ending` at panel 0. A wipeout, a restart or Game Over never starts it.
4. Advancing from each panel reaches the next; advancing from the last, or skipping from any panel, reaches the results card.
5. The press that finished the level cannot skip the scene (the existing lockout applies).
6. Browser: on desktop and on the 360 px phone in Spanish, each caption is fully visible and nothing scrolls.
7. Browser, the light limit: sample the canvas's average brightness on every frame of panels 2 to 4. Between consecutive frames it changes by less than 4% of full scale, and it does not reverse direction more than three times in any second.
8. Browser: one screenshot per panel, at `k` near 0.9, saved outside the repository and sent to the designer. Nobody but the designer can say whether the scene reads.

## 8. Decisions the designer should confirm

1. ~~Pulled but willing, or pulled against their will.~~ Decided December 6, 2026: against their will. See section 1.
2. ~~Length.~~ Decided December 6, 2026: six panels, about 25 s. See section 3.
3. Whether anything besides Staticlings goes through the arch.
4. The caption wording in both languages. The English follows the game plan; the Spanish is a draft.
5. Whether the game should end on the results card or on a title card of its own.
