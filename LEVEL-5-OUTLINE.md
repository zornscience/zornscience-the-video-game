# Level 5 · The Staff Office: build outline

Written December 6, 2026, against `main` at `3178218` (Levels 1 to 4 merged). This is a handoff: a plan for another session to build from. Nothing in it is built.

Sources, in the order they win when they disagree:

1. `CLAUDE.md` and the code on `main`. Real numbers come from `src/tunables.ts`, never from the PDFs.
2. `ZornScience-Revised-Game-Plan.md` (the level's place, goal and story).
3. *Campaign Level-Design Redesign* PDF, Stage 5 (the encounter structure).
4. *Enemy Behavior Overhaul* PDF (how a hazard must announce itself).

## 1. Read this first: what the two PDFs can and cannot give you

Both PDFs say on their first page that their authors could not open this repository. Every coordinate, jump margin and JSON patch in them is marked provisional and is built on a different game:

| | PDFs assume | This game (`src/tunables.ts`) |
| --- | --- | --- |
| Tile | 32 px | 16 px |
| View | 960 x 544 | 480 x 270 |
| Player box | 24 x 44 | 20 x 58 |
| Run speed | 256 px/s | 160 px/s |
| Full jump | about 102 px | 68 px (`measureJump(TUNE, Infinity).apex`) |
| Level data | JSON files | TypeScript plans (`src/lunch.ts` is the model) |

So:

- **Use their times.** Seconds transfer unchanged (cue lengths, cycle periods, stagger gaps).
- **Do not use their distances, heights or margins.** A "2.4 T plinth" is 77 px there and would be unclimbable here. Section 4 gives every size in this game's pixels.
- **Do not create JSON level files, an `EncounterCoordinator` class, or telemetry counters.** The repo has none and does not need them for this level. Section 5 says how the same rules are met with what exists.
- **Do not touch player movement.** Both PDFs and `CLAUDE.md` agree on this.

Three disagreements between the sources, and the ruling for this build:

| Disagreement | Ruling |
| --- | --- |
| The campaign PDF has nine stages (Gymnasium is 6, Auditorium 7, a Field House 8, the basement 9). The game plan has eight levels (Auditorium is 6, Gymnasium 7, the basement and the Brassman 8). | Both make Level 5 the Staff Office, so build it. The sprite packs supplied on December 6, 2026 follow the campaign PDF (the Level 5 pack's exit door is "to the Gymnasium", and the Level 6 pack is the gymnasium), so the exit hands off to the **gymnasium**. Only the outro's words depend on this. |
| The game plan's Level 5 is "paper critters" and three latches on a jammed copier. The campaign PDF's Stage 5 is paper bursts and stop-start file carts, with no latches. The enemy PDF calls copier ideas "potentially obsolete". | Combine them. The **goal** is the game plan's (three latches, Coffee, the archive card). The **encounters** are the campaign PDF's (teach each hazard alone, then together, then a finale). Paper critters are what a paper burst **looks like**, not a third enemy. |
| The game plan adds a Magnetic Stir Bar power-up here. | **Deferred.** It is a new player ability, and nothing else in this level needs it. Leave a line in the notes. |

## 2. What the level is

- **Id** `office`, fifth in `LEVELS`, played after Lunch Rush. One screen high (`top: 0`), about 400 tiles long, eight beats.
- **Story in:** Level 4 ends with a scrap stamped 1958 · STAFF ARCHIVE and a service door. This level starts in the service spur behind it.
- **Goal:** reach the shared copier, land on its three numbered latches in the order they light, then walk to its out-tray.
- **Story out:** the copier prints the archived equipment card (the capsule and the RETURN STATION, lowest floor label cut off). Through the service door's window, the Brassman is crossing the gymnasium. The game plan's AUDITORIUM TECH CHECK pass is dropped; see `LEVEL-7-OUTLINE.md` for where the auditorium now sits.
- **Signs** (canvas words, both languages): STAFF OFFICE / OFICINA DEL PERSONAL, PAPER JAM / ATASCO, FAIR VERONA HIGH SCHOOL. No real school or person.
- **Known from earlier levels:** Staticlings, check-ins, Coffee, atoms, one-way table tops, book carts.
- **New here:** paper bursts, carts that stop and start, the latch finale.

Targets: about 48 atoms (34 on the main route, 14 bonus), two check-ins, one Coffee, about 10 paper bursts, 7 carts, 6 Staticlings. That is roughly 23 hazards in 400 tiles. Level 3 has 24 in 346 and the designer found Level 2 "not challenging enough", so do not go below this.

## 3. Rules every hazard here must meet (from the enemy PDF, in this game's terms)

1. **Cue, commit, recover.** Each hazard shows a warning, then acts, then is visibly spent. Warning at least 0.6 s (36 steps). Danger colour amber, safe or spent colour blue-grey. Look at how the lab projector's phases (`ProjectorPhase` in `src/sim.ts`) are drawn and match them.
2. **Readable with the sound off and on a 360 px phone.** The cue is a shape or posture change at least 12 logical px across, not a 1 px outline and not words.
3. **Nothing starts off screen.** A paper burst that is not in view may run its clock, but a player must be able to see one full warning before the first time it can reach them. In practice: at least 6 tiles of approach with the copier in view, the same rule Level 4's tests use for hints.
4. **Same setup after every wipeout.** New hazard state lives in `SimState` and is restored in `resetThreats` (`src/sim.ts`), as vents and carts are. Do not make it a function of `state.tick` the way cafeteria trays are.
5. **Two threats never close every lane at once.** Where a burst and a cart share a screen, their warnings start at least 0.6 s apart and at least one of the three places to be (floor, desk, copier top) is safe at every moment. Section 5 gives the periods that make this hold; a unit test must prove it.
6. **What is drawn is what hurts.** Draw each hazard from the same rectangle the sim tests. Level 4's review found a rider drawn before it could hurt; `trayRiderRect` in `src/level.ts` is the fix to copy.
7. **A safe place is safe for all of him.** A one-way surface holds him with as little as 1 px of his 20 px body over it (`lands` in `src/sim.ts` tests only horizontal overlap), so he can stand with 19 px hanging past an edge. Measure every clearance between a refuge and a hazard from that position, and test landings at each edge. A review of the Level 9 outline found a boss refuge that was 4 px clear of the hazard and 15 px short of safe.

## 4. Sizes, in this game's pixels

Check each against `src/tunables.ts` and `measureJump` before laying anything out. If a number here is wrong, the code wins and the layout scales.

| Thing | Size | Why |
| --- | --- | --- |
| Desk top | 34 px above the floor, one-way (`Level.tops`, as cafeteria tables) | Same jump the player already knows. Carts (32 high) pass under it. |
| Desk-to-desk gap on a required route | at most 4 tiles | A full jump travels about 108 px; leave a third spare. |
| Small copier | solid, 40 wide, 48 high | Blocks holding Right in the aisle. Reachable from the floor with a near-full jump and from a desk with a hop. Level 4's serving cabinet is also 48. |
| Paper burst | a band from 64 to 92 px above the floor, 96 px long, out of one side of a copier | A player walking the floor (58 tall) passes 6 px under it. A player on a desk (34 to 92) or jumping from the floor is in it. A player on the copier's own top is beside it and safe. |
| File cart | the existing book cart, 32 x 32, 60 px/s | Reused art (`hallHazards` sheet) and code. |
| Latch tops (finale) | 24, 56 and 96 px above the floor | Each is one jump above the last; the third cannot be reached from the floor. |

Consequences the layout relies on:

- **Floor lane:** carts. Vaulting one takes a jump, and a jump under a live burst is a hit. So the floor asks: vault between bursts.
- **Desk lane:** bursts. Carts never reach it. So the desks ask: cross between bursts, or step down.
- **Copier top:** always safe. It is the place to stop and read.

## 5. New mechanics

### 5.1 Paper burst

- Data: `PaperJetDef { id, x, y, w, h, dir, offset }` on `Level.jets`. `x, y, w, h` is the fixed rectangle that hurts while it is active.
- Cycle: safe 1.5 s, warn 0.75 s, active 0.95 s (period 3.2 s). Add `jetSafe`, `jetWarn`, `jetActive` to `Tunables`. Reuse the vent cycle helpers (`cycleStart`, and a `jetFrames` beside `ventFrames`).
- State: `state.jets[]`, restored in `resetThreats`. Events `jetWarn` and `jetActive` for sound and captions.
- Harm: one life-bar segment, in `hazardTouched`, like a vent's plume.
- Look: during warn the copier's side tray lamp is amber and three sheets stick out and shiver. Active: a volley of folded-paper critters (small paper shapes with eyes) fills the rectangle and scrolls outward. Recover: sheets drift down, lamp blue-grey. Nothing flashes faster than the project's non-flashing rule allows.

### 5.2 Stop-start file cart

- Data: add `dwell?: number` (seconds) to `BookCartDef`. Absent means today's behaviour, so Levels 2 and 4 do not change.
- Behaviour: at each end of its patrol it stops for `dwell` (0.8 s). For the last 0.6 s of the stop its wheels rattle and an amber lamp shows on the end it is about to leave from. Then it rolls to the other end. It can still be landed on, as now.
- Patrol-end floor stripes: reuse `hazardStripe` in `src/render.ts`, which the cafeteria carts already use.
- Timing: give every cart a travel of 144 px (so `xMax - xMin` is 176). Its loop is then 2 x 144 / 60 + 2 x 0.8 = 6.4 s, exactly two burst periods, so a cart and a burst on the same screen keep the same relationship for ever. Set offsets so their warnings start at least 0.6 s apart.

### 5.3 Latches and the locked exit

- Data: `Level.latches: { id, top: Rect }[]` in order, each also listed in `Level.tops` so he can stand on it.
- State: `state.latch` (how many are closed). The lit latch is the next one. Landing on it from above closes it: event `latch`. Landing on an unlit one does nothing.
- After the last: event `jamCleared`. Every burst in the finale room goes to safe and stays there, the room's cart parks at its nearer end, and the exit opens.
- Exit: `level.exit` is ignored while `level.latches` exist and are not all closed. Reaching it early shows a hint and nothing else.
- Wipeout: closed latches follow whatever collected atoms do on a wipeout. Read the respawn code in `src/sim.ts` and match it; do not invent a second rule.
- HUD: a chip "Latch 2 of 3" while he is in the finale room, in the DOM, both languages, built the way `chipCoffee` is in `src/main.ts`.
- Score: latches score nothing. The level's score stays atoms x 100, so campaign totals stay simple.

## 6. The eight beats

Tile ranges are a starting point. Fit them to real jump tests.

| # | Tiles | Beat | What happens | Teaches |
| --- | --- | --- | --- | --- |
| 1 | 0 to 40 | Service spur | Pale stone, mail slots, the STAFF OFFICE sign. One Staticling on open floor. | Nothing new. Sets the room. |
| 2 | 40 to 88 | Mail room | Desks with atoms over them. One small copier with one burst, seen through a full cycle from safe floor before it can reach him. A gold atom inside the burst's band over a desk. | The burst alone. Floor is safe, desks are timed. |
| 3 | 88 to 138 | Counter and drawers | One cart in an open aisle with striped ends. Then a second under a row of desks, where the desks clear it. Check-in 1 at about 138. | The stop-start cart alone. |
| 4 | 140 to 196 | Coffee desk, first copier room | Coffee on a safe desk with the next copier in view (the game plan's placement). Then the campaign PDF's signature room: a copier in the middle with a burst out of each side, a desk each side, a cart in each aisle. | Both together. Copier top is the rest. |
| 5 | 196 to 250 | Supply cabinets | Tall cabinets and open drawers as steps. Staticlings under desks. One wall printer firing along a cabinet-top lane. Bonus atoms high. | Breather with climbing. |
| 6 | 250 to 312 | Copy alley | Two copiers whose bursts are half a period apart (offsets 0 and 1.6 s), two carts on the 6.4 s loop. Desk route goes copier top to copier top. Check-in 2 at about 312. | Offbeat rhythm. Waiting on one spot fails. |
| 7 | 312 to 372 | The shared copier | The big machine with latches 1, 2, 3. A burst out of each side and one cart on the approach. | The goal. |
| 8 | 372 to 400 | Out-tray | The unlocked exit and the outro. | |

Layout rules to hold as unit tests (Level 4's tests are the pattern):

- Every required climb is within a full jump less 16 px.
- Each hazard's hint starts at least 6 tiles before it, or on the last safe ground before it.
- No atom on the main route is inside a burst's band. Bonus atoms may be.
- No check-in respawn point is inside any burst's rectangle or any cart's patrol.
- Standing on any copier top is safe for a whole 6.4 s loop.
- In beats 4, 6 and 7, at every step of a 6.4 s loop at least one of floor, desk and copier top is safe within a jump of the others.

## 7. Captions and scenes

- Captions: about 22, each at most 90 characters in English and in Spanish, plain keys in `src/strings.ts` (key parity is enforced by types). Canvas words must be in `FONT_CHARS` (`src/font.ts`); there is a test.
- A hint that must be read before a hazard uses `takesOver` so a toast cannot cover it (Level 4's first-tray fix in `src/lunch.ts`).
- Toasts: one first-time line each for the burst and the cart, added beside `gagBelt` in `src/main.ts` and `src/gags.ts`.
- Arrival scene `officeIntro`, two panels: the service door and the sign; the shared copier showing PAPER JAM with paper critters hopping out and latches 1, 2, 3 lit in turn.
- Exit scene `officeOutro`, two panels: the equipment card printing (capsule, RETURN STATION, label cut off); the service door, and the Brassman crossing the gym beyond it. The second panel's words are a proposal for the designer.
- Stage card: the title key feeds it automatically (`src/main.ts` lines 139 to 140). Check it reads well in both languages.

## 8. Art

The Level 5 sprite pack is in `sprite-packs/level-5/`. Read its `README.md` and `sprite-packs/README.md` first. It was drawn for the campaign PDF's Staff Office, so it covers copiers, paper bursts and file carts, and not the game plan's latches.

| Pack frames | Use here |
| --- | --- |
| `copier-idle`, `copier-warning`, `copier-firing` | The small copier in the three phases of the paper-burst cycle. Scale it so its lid is the 40 x 48 solid top. The pack's copier fires from both sides; a `PaperJetDef` has one `dir`, so give a copier two jets where the layout wants both. |
| `paper-warning`, `paper-burst-left`, `paper-burst-right`, `paper-recovery` | The cue, the burst (fit it to the 96 px band in section 4), and a decorative after-effect that hurts nothing. |
| `file-cart-stopped`, `file-cart-left`, `file-cart-right` | The stop-start cart. Show the padlock frame while it dwells. The streaks are effects and lie outside its 32 x 32 box. This replaces the reused book-cart art. |
| `staff-desk`, `desk-platform` | The desk body and its 34 px one-way top. |
| `copier-plinth` | Under the shared copier in the finale. |
| `checkpoint-time-clock`, `service-exit` | The two check-ins and the exit door. |
| `office-carpet`, `filing-cabinet`, `bulletin-board`, `keys-and-pa-speaker` | Floor and scenery, kept subdued. |

Not in the pack, so drawn in code in `src/officeart.ts` (`sprite(key, build)` and `put1`, as the hatch, milk and signs are in `src/lunchart.ts`): the three latch plates, the latch chip in the HUD, the lock lamp on the exit, paper critters, and the scene panels.

Cut the pack into one or two processed sheets in `src/assets` and register an `office` art set in `src/pack.ts`, as Level 4 did.

## 9. Files to touch

| File | Change |
| --- | --- |
| `src/level.ts` | `LevelId` gains `office`; `PaperJetDef`, latch type, `BookCartDef.dwell`, `OfficeDecor`; `Level.jets`, `Level.latches` |
| `src/tunables.ts` | `jetSafe`, `jetWarn`, `jetActive`, `cartDwell`, `cartCue` |
| `src/sim.ts` | jet state and cycle, cart dwell, latch landing, `jamCleared`, exit lock, `resetThreats`, `hazardTouched` |
| `src/office.ts` (new) | the plan and `buildOffice()`, modelled on `src/lunch.ts` |
| `src/officeart.ts` (new) | drawing, modelled on `src/lunchart.ts` |
| `src/render.ts` | dispatch on `level.id === 'office'`; debug boxes for jets and latches |
| `src/levels.ts`, `src/game.ts`, `src/sceneart.ts` | the entry, two scene ids, their panels |
| `src/strings.ts`, `src/font.ts` | words, both languages |
| `src/storage.ts` | `OFFICE_BEST_KEY = 'zornscience.level5.best.v1'` |
| `src/pack.ts` | `office` art set |
| `src/bot.ts` | `zero`, `main` and `all` routes: wait out a burst, vault a stopped cart, the latch order |
| `src/main.ts`, `src/gags.ts` | toasts, latch chip, `jets` and `latch` in the debug `snapshot()` |
| `tests/office.test.ts` (new), `tests/lunch.test.ts` | new tests; the four-level campaign test becomes five |
| `scripts/browser-check.cjs` | `officeDesktop`, `officePhone`, `officeArtFails`; extend `campaign`; add to the `all` list and the header |
| `README.md`, `LEVEL-5-NOTES.md` (new), `package.json` | docs |

## 10. Order of work

Each step ends with `npx tsc --noEmit` and `npm test` green.

1. **Measure.** Print `measureJump(TUNE, Infinity)`, `(TUNE, 9)` and `(TUNE, 1)`. Correct section 4 if needed.
2. **Engine, on test rigs.** Jets, cart dwell, latches and the exit lock, each with unit tests in a small flat room (`beltRig` in `tests/lunch.test.ts` and `tests/helpers.ts` show how).
3. **Level data** and the layout-rule tests.
4. **Scripted routes.** Three deterministic clears with no hit, and the five-level campaign test.
5. **Drawing, scenes, words, chip.**
6. **Browser checks.** Then `npm run build && npm run check:browser`.
7. **Notes and a draft PR.**

## 11. Tests that must exist

- Unit: the jet cycle and its rectangle; harm only while active; drawn only while it hurts; a cart's dwell, cue and 6.4 s loop; Levels 2 and 4 carts unchanged; latches in order, out of order, after a wipeout; exit locked then open; every layout rule in section 6; captions within 90 characters and covering the level; canvas words in the font; three scripted clears; the campaign carrying lives and score into Level 5.
- Browser, at 1280 x 800 with keys and 360 x 740 with touch: `?level=5` opens; a burst watched through a cycle from safe floor and then walked into; a cart's stop, cue and roll; standing on a copier top for a whole loop untouched; the three latches by key and by thumb; the exit refusing early; the first burst met with Right held from the level's start, with its warning on screen first (Level 4's `approachFirstTray` is the pattern); Spanish captions fitting at 360 px; the scripted clear matching the page-free simulation.

Things that cost time on Level 4, so avoid them:

- Do not rebuild `dist` or start a second browser run while one is running (port 4199).
- The camera eases. Use `settle` before reading the screen.
- Placing the player past a check-in stamps it and its toast hides the next one. Wait for `!toast`.
- Never stand the player inside a hazard's reach or a patrol in a check that reads something else.
- Sections run six at a time (`JOBS=n`). `ONLY=officeDesktop` runs one.

## 12. Done means

- Type check, unit tests, build and the full browser check all pass, with the totals stated.
- `LEVEL-5-NOTES.md` lists what was built, every choice the designer has not confirmed, and what was verified, emulated, and left for a real phone or laptop.
- A **draft** PR against `main`. Not merged: merging publishes to GitHub Pages, and the level has placeholder art.
- The report gives `npm run play` and `http://127.0.0.1:4173/zornscience/level-1/?level=5`.

## 13. Decisions the designer should confirm

The build can proceed on the rulings above. These are the ones worth a second look before or after:

1. Paper critters as the look of a burst, not a separate walking enemy.
2. The exit hands off to the gymnasium, as the sprite packs and the campaign PDF have it, not the auditorium (game plan).
3. The Magnetic Stir Bar is deferred.
4. The latches have no art in the sprite pack, because the pack follows the campaign PDF, which has none. They are drawn in code. If the latches are dropped, the exit is simply the far door.
5. `ZornScience-Revised-Game-Plan.md` describes eight levels in a different order from the sprite packs and the campaign PDF (nine, with a Field House). `CLAUDE.md` tells every session to read the game plan for gameplay, so that file needs updating, or `CLAUDE.md` needs to say which wins. Until then, `LEVEL-6-OUTLINE.md` to `LEVEL-9-OUTLINE.md` follow the packs' order: gymnasium, auditorium, Field House, basement.
