# Level 1 notes: The Demo Went Fine

Gate 2 of the game plan: the complete opening level in placeholder art. Built and checked on December 5, 2026. No person has played this build yet; every run described below was automated.

## What is in the build

- Five lab beats, 4,320 px long (270 tiles): the walk-in, the first vents, the cart, the reagent racks, and the sprint to the door.
- 25 atoms, each with its own id: 16 single-ring cyan atoms on the main route and 9 double-ring amber atoms on detours (4/0, 3/2, 3/2, 3/3, 3/2 by beat).
- Five floor vents, three Runaway Projector carts, one Safety Goggles pickup, one Coffee, one attendance checkpoint, the exit door.
- An opening scene (four panels) and an exit scene (three panels), drawn in the game's own canvas, both skippable.
- HUD with score, atoms, extra lives, and time. Results card and Game Over card. English and Spanish throughout.
- Best score, most atoms, and fastest time are kept on the device when the browser allows it.

## Choices made here that the plan left open

These are mine to defend and yours to overrule. Each is one or two constants.

| Choice | Value | Why |
| --- | --- | --- |
| Cart behaviour | Sleeps until you come within 16 tiles (about half a screen), then repeats: roll 0.8 s, lean back and show the beam 0.6 s, charge at 240 px/s to the end of its lane or a table, sit stunned 0.9 s, turn round | It never aims at the player, so the pattern can be learned. Only the charging body hurts; a rolling, warning, or stunned cart can be touched. |
| Cart and tables | A cart is 26 px tall and every table is 32 px | Standing on any table or counter is always safe from the cart. |
| Vents | Plumes are 72 px (one is 112 px) against a 68 px full jump | Vents are waited out, never jumped. The drawn plume is exactly the area that hurts. |
| Respawn | 0.5 s after a hit, at the entrance or the stamped checkpoint. Vents and carts restart their cycles, the goggles pickup comes back, the mug does not | Inside the plan's 0.65 s. A direction still held keeps working; a Jump pressed during the pause is dropped. |
| Goggles | Absorb one hit, then 1.0 s in which nothing can hurt you | Enough time to walk out of a plume. |
| Coffee | On the counter just before the vent-and-cart lane, a hop above head height. 8 s, steady warm outline that turns dashed for the last 2 s, countdown chip in the HUD | It has to be chosen, not walked into. |
| Tardy bell | Rings once: at the exit, or at 1:50 of active play, whichever comes first. Captioned [TARDY BELL] with a bell icon. If it rings at the exit, the cue sits beside the first exit caption; if it already rang at 1:50, the exit scene does not mention it again | Works with the sound off. It changes nothing in play. |
| Scenes | Opening 13.2 s, exit 7.4 s. A fresh Jump press or the Skip button skips; Right shows the next panel. The exit scene ignores presses, the Skip button included, for its first 0.25 s | A jump through the door cannot skip the scene by accident. The clear is saved before the exit scene starts. |
| Opening scene | Plays on every page load, not on Restart, Retry, or Replay | No "seen it" flag is stored. `?nointro` skips it. |
| Restart button | Always a new attempt from the entrance: 3 extra lives, atoms, score, checkpoint, and mug reset | Same as Retry Level and Replay. |
| Bests | Best score, most atoms, and fastest time are kept separately. What is saved on the device and what was earned this visit are combined, so a failed save never hides a better run. When nothing can be saved, the card still shows them as "Best so far" with a note that they cannot be saved | A fast zero-atom run and a slow 25/25 run both leave a mark. |
| Captions | One short message shows at a time, for 2.6 s. A more important one replaces it; a less important one waits and shows next (up to three wait). A wipeout clears the queue. The caption clock stops while paused. The goggles caption says what they do | A pickup just after the attendance stamp is announced a moment late instead of never. |
| Cards | Pause, results, and Game Over are modal: the page behind is inert and Tab stays on the card's one button. Results and Game Over ignore presses for 0.5 s. Game Over appears 0.6 s after the last hit | Restart cannot be reached from behind a card, a Jump in progress cannot restart by accident, and the last hit can be seen. |
| Leaving the page | Losing focus or hiding the tab pauses and stays paused until Resume. Tabbing past the last toolbar button counts as leaving | Paused and hidden time never counts toward the clock, the Coffee, or the bell. |
| HUD wording | "Extra lives" | It is the reserve, so 0 still means you are playing. |

## What I would look at first when you play

- **Difficulty is untested by a person.** The scripted player clears in 28 to 30 seconds with perfect timing. That says the level is possible, not that it is fair.
- **The Spanish is my own translation.** It needs a read by a fluent speaker, in particular "tropiezo" for wipeout, "timbre de entrada" for tardy bell, and "Tomen buenas decisiones."
- **A quick Right tap during a scene can be missed** if it is shorter than one frame. Jump and the Skip button are not affected.
- **Captions can now run a few seconds behind the action** when two things happen close together. Check that "Safety Goggles on. They absorb one hit." after the attendance stamp reads as helpful, not late.
- **On a phone held sideways, the cards are laid out wide and tight** to keep the button on screen. Check that the text is still comfortable to read.

## Measured at 60 Hz

From `npm run measure`, which runs the real simulation. Movement is unchanged from the movement test.

| Hold | Apex | Time to apex | Air time |
| --- | --- | --- | --- |
| Tap (up to 50 ms) | 26.9 px | 0.167 s | 0.383 s |
| 67 ms | 32.4 px | 0.183 s | 0.433 s |
| 100 ms | 42.4 px | 0.217 s | 0.500 s |
| 167 ms | 58.7 px | 0.283 s | 0.617 s |
| Full hold | 68.0 px | 0.333 s | 0.683 s |

Top speed is 160 px/s. Coyote time is 6 steps (100 ms). Jump buffer is 7 steps (117 ms).

Jumps the level uses, against what the simulation can reach from a standstill:

| Jump | Rise | Gap | Spare height | Standing reach | Spare reach |
| --- | --- | --- | --- | --- | --- |
| Floor to stool | 16 px | 0 | 52 px | 97 px | 97 px |
| Floor to table | 32 px | 0 | 36 px | 89 px | 89 px |
| Floor to counter | 48 px | 0 | 20 px | 78 px | 78 px |
| Stool to table | 16 px | 32 px | 52 px | 97 px | 65 px |
| Table to table over a vent | 0 | 64 px | 68 px | 102 px | 38 px |
| Table or counter to upper shelf (detour) | 48 px | 32 px | 20 px | 78 px | 46 px |
| Shelf to shelf (detour) | 0 | 32 px | 68 px | 102 px | 70 px |

Every jump works from a standstill. The tightest are the 48 px climbs onto counters and shelves, with 20 px of spare height, and the table-to-table jump over the tall vent, with 38 px of spare reach. Missing a detour jump drops you onto the main route below. Under an upper shelf a full jump is stopped at 38 px.

Scripted clears, from the unit tests and repeated in the browser:

| Route | Atoms | Score | Time | Extra lives at the exit |
| --- | --- | --- | --- | --- |
| Ground route, with the Coffee | 0 | 0 | 28.1 s | 3 |
| Main route, without the Coffee | 16 | 1,600 | 30.2 s | 4 |
| Every detour, without the Coffee | 25 | 2,500 | 28.0 s | 5 |

## What was verified, and how

**Deterministic tests (`npm test`, 170 tests).** These call the same 60 Hz step the browser runs.

- Vents and carts: timing, the warning, damage only during the charge, the cart stopping at lane ends and tables, its direction never following the player, and no sound events from a cart far outside the view.
- Atoms and lives: 100 points each, +1 life exactly at the 10th and 20th atom, nothing counted twice after a respawn or on backtracking.
- Goggles: one hit absorbed, no life spent, the recovery window, the pickup returning after a respawn.
- Coffee: 480 protected steps, no life or goggles spent while it lasts, expiry, no second mug after backtracking or a respawn, a fresh mug on a new attempt.
- Three respawns, then Game Over on the fourth hit with no bonus lives. Entrance and checkpoint respawns. Hazards reset on respawn.
- Retry, Replay, and Restart: full reset, including the checkpoint.
- Scenes: nothing is simulated while one shows, a held Jump or direction does nothing, a fresh Jump skips, the Skip button is ignored for the exit scene's first quarter second and works after it, skipping does not repeat the previous step's events, watching and skipping give the same result, the clear is recorded once.
- Captions: replacing, waiting, order, the three-message limit, dropping a waiting message that is no longer true.
- The bell: once at the exit, or once at 1:50 of play, and the exit caption carrying the bell cue only in the first case.
- Bests with storage working, with storage throwing, with reads working but writes failing or silently dropped, and with stored junk. English and Spanish tables have the same keys.
- Layout rules: 16 + 9 atoms, the per-beat split, every atom a short hop above a surface, every jump inside the measured reach, pickups where the plan puts them, captions covering the whole level.
- Three full scripted clears: zero atoms, the 16 main atoms, and all 25.

**Headless Chromium against the built files (`npm run check:browser`, 195 checks, all passing), served from `/zornscience/level-1/`.**

- Delivery: every request stays under the nested path, the server answers 404 outside it, the cold load is 70,496 bytes uncompressed in three requests (limit 3 MB), no console errors or warnings on any page.
- Keyboard, 1280 x 800: the opening scene watched to the end, skipped by mouse, by a held Jump key, and by Space on the Skip button; pausing a scene; backtracking for an atom; entrance and checkpoint respawns; control back 0.50 s after a hit; goggles picked up under the attendance caption, with their caption shown after it; a caption not used up behind the pause card; four hits to Game Over (captioned "Wipeout. No extra lives left.", not as a life spent) and Retry Level; a Skip press on the first frame of the exit scene ignored; goggles; Coffee through a pause and a hidden tab; the shielded hit; the exit with zero atoms while holding Jump; results card contents; Replay; language switch and memory; focus moving to and from cards; Tab and Shift+Tab staying on the pause, results, and Game Over cards with nothing behind them focusable; the bell caption on an early clear and on a late one.
- Three full keyboard clears (0, 16, and 25 atoms) with the exit scene watched once, skipped by mouse once, and skipped by keyboard once. Each matched the same route run with no page at all, step for step, and extra lives were 3 + one per ten atoms on every frame of the 25-atom run.
- Touch, 360 x 740 and 320 x 568 portrait and 740 x 360 landscape: layout fits with no scrolling, pads and buttons at least 48 CSS px, no clipped labels in either language, two thumbs at once, sliding between LEFT and RIGHT, cancelled touches, app switch, toolbar by touch, the opening skipped by the JUMP pad and by the Skip button, full clears through the touch pads at each size, cards fully on screen.
- Storage blocked: the level completes twice, the card shows "Best so far" with the note that bests cannot be saved, a slower second run keeps the first run's time, the longer card fits 320 x 568, 360 x 740, and 740 x 360 in both languages without scrolling, Replay and the language button still work.

**How that input was produced. None of it is a person.**

| Label in the check output | What it is |
| --- | --- |
| keys, mouse | Key and mouse events synthesized by the browser automation layer |
| multi-touch | Emulated touch points through the DevTools protocol, one id per finger |
| bot | The scripted player running inside the page, pressing the game's own key and touch-pad handlers with dispatched DOM events. Full clears use this |
| dispatched | Hidden tab, focus loss, single-finger cancel, and the presses made inside a lockout (first frame of the exit scene, of the results card, and of the Game Over card) are events the script fires, not real system behaviour |
| placed | For hazard, pickup, and exit checks the player is put in position with the `?debug=1` hook instead of walking there |

**Not checked at all.**

- A real phone and a real school laptop: thumb reach, palm contact, glare, the feel of the jump, real frame rate.
- Safari, iOS, Firefox, and Chromebook builds of Chrome. Only desktop Chromium was run.
- Whether the sounds are pleasant or even audible. The game starts muted; the sound code ran without errors and nobody listened to it.
- A real 1:50 wait in a browser. The late-bell check moves the clock to just before 1:50 with the debug hook; the full wait is covered in the unit tests.
- Notch and home-bar insets, screen readers, and sessions longer than a few minutes.

## Device checklist

Run `npm run build`, then `npm run preview:lan`, and open the printed address. Use a private window on the second pass to see the first-visit state.

School laptop, keyboard:

1. The opening scene shows four panels with captions and a Skip button. Watch it once. Reload and skip it with Space.
2. Clear the level without trying for atoms. The exit should work and the results card should show Score, Atoms, Time, Wipeouts, and Replay.
3. Stand in a vent on purpose. You should be back at the entrance, or the attendance station, in about half a second with one fewer extra life.
4. Watch one cart: lean back, beam, charge, bonk. Was the warning long enough? Can you tell the charge is the only dangerous part?
5. Take the goggles, then take a hit. No life should be lost.
6. Hop for the Coffee and walk through a plume. Does the outline make the 8 seconds clear, including the last 2?
7. Lose all lives on purpose. Game Over should offer Retry Level and start you at the entrance with 3 extra lives and 0 atoms.
8. Press ES. Read the Spanish.

Phone, portrait, two thumbs, sound off:

1. Does the whole page fit with no scrolling, with the pads under your thumbs?
2. Hold RIGHT and tap JUMP for the first atoms. Does a tap versus a hold feel different enough?
3. Skip the opening with the JUMP pad, and the exit scene with the Skip button.
4. Switch to another app mid-run and come back. It should be paused, and the clock should not have moved.
5. Can you read the captions, the atom rings, the vent chevrons, and the cart's beam at arm's length?
6. Turn the phone sideways and finish a run. Is the results card readable?

Anything that felt unfair, unclear, or too small is what the next round should fix.
