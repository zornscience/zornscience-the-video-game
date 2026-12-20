# ZornScience: The Video Game

A browser platformer starring Mr. Zorn at Fair Verona High School. A 1958 science demonstrator opens a portal, the Brassman takes the sealed plutonium capsule, and Mr. Zorn has to get it back and send the Staticlings home.

**Version 1.0.0 release candidate:** all nine stages, opening and ending cinematics, local campaign checkpoints, and completed-stage practice. No account is required.

[Play the browser game](https://zornscience.github.io/zornscience-the-video-game/)

## Unlock challenges

Like the staff office's paper jam, most levels lock their exit behind a challenge (`task` in the level files, drawn by `src/challengeart.ts` until their sprite sheets arrive):

- Level 1: the projector is on the wrong input. Three HDMI switches hang on the wall in the last beat, each a full jump up (over the stool, over the last grille, over the last counter). Hit 1, 2, 3 in order within 12 s of the first, or they all go dark. The screen by the door shows the input and how long is left. The second classroom's lights are out over the Bunsen burners and spills: its room is drawn in a cool palette (black wall, teal room) while the flames and everything in play keep their own colours.
- Level 2: beat the bell, or start the hall over (see Level 2).
- Level 3: the school is under construction. A pit opens in the last gallery before the cafeteria doors, too wide to jump; falling in is a wipeout. Climb the scaffold and walk into the hoist switch, and a beam swings down over the pit a second later. A third check-in sits before the construction zone.
- Level 4: the soup pot by the SERVICE door is missing a carrot, cheese, a meatball and a tomato, each a full jump over a cabinet, a counter or the aisle. Collect all four (any order; they stay collected after a wipeout) and walk into the pot to open the door.

## Level 1: The Demo Went Fine

The opening level: eight lab beats, 40 atoms, a three-segment life bar, floor vents, the Runaway Projector cart, Staticlings, Bunsen burners, floor spills, Safety Goggles, one Coffee, two attendance stations, a short opening scene and exit scene, results and Game Over cards, a Joke of the Day board, and a few running gags. The character, props, and classroom come from the Level 1 sprite pack in `src/assets/`; the joke props and a few fixtures are drawn in code. Left, Right, and variable-height Jump are the only gameplay actions. Text is in English.

### Run it

You need Node.js 20.19 or newer (22.12 or newer on the 22 line).

```bash
npm install
```

```bash
npm run play
```

Then open http://127.0.0.1:4173/zornscience/level-1/ on the same computer and select **Start Game**. The title-screen Options control master sound, music, effects, reduced visual effects, and browser fullscreen. Settings are remembered on the device. `npm run play` builds the static folder (`dist/`) and serves it from that nested path, loopback only. Level 2 follows Level 1 from its results card (Next level), or opens directly at http://127.0.0.1:4173/zornscience/level-1/?level=2.

To try it on a phone on the same Wi-Fi, build once and use the LAN preview. It prints the address to type into the phone.

```bash
npm run build
```

```bash
npm run preview:lan
```

### Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Arrow keys or A / D | LEFT and RIGHT pads (slide between them with one thumb) |
| Jump | Space, W, or Up. Tap for a short hop, hold for a higher jump | JUMP pad |
| Story scenes | Opening and ending advance automatically; optional between-stage scenes advance with Jump or Right. Skip (⏭) ends a scene early | JUMP or RIGHT advances optional between-stage scenes; tap Skip to end early |
| Restart the level | Pause, then Restart, or R | Pause, then Restart |
| Pause | Pause button (⏸), P, or Esc | Pause button (⏸) |
| Sound | Mute button (speaker) or M (M also works on the title screen). The game starts muted and remembers the choice | Mute button, or ♪ Sound on the title screen |
| Return to title | Pause, Main Menu, then confirm | Pause, Main Menu, then confirm |

### Rules in short

- 25 small blue atoms mark the main route and 15 larger gold atoms sit on optional detours. Each is worth 100 points. The atom counter is a running total across the levels of a campaign: every 100 atoms adds an extra life and the counter starts again from 0 (it is saved with Continue; a replay of a cleared level counts on its own). Extra lives cap at 9 in reserve; at 9, the milestone pays 500 points instead. All 40 in one run earns the Gold Lab Stamp. The exit works with any atom count.
- The life bar has three segments. A hit costs one segment, knocks you back, and nothing can hurt you for the next 1.5 seconds. The hit that empties the bar is a wipeout.
- Some yellow Staticlings hold up a prop and grin before tossing it. In the lab they lob rubber stoppers. In the hall they glide paper planes down the corridor. They only throw at a player who has not passed them yet. Jump over the throw, or land on the Staticling to stop it.
- Each level cleared in the campaign is saved on the device: the title screen then leads with Continue (the next level, with the score and extra lives carried), and Start becomes New Game, which asks before replacing the old save. Quitting a stage leaves the latest completed-stage checkpoint intact. Replay Completed Stages offers previously cleared stages without changing the campaign. Clearing the last level ends the save. Direct-launch links (`?autostart`, `?nointro`, `?level=`) leave the campaign alone unless you return to the title and explicitly choose New Game or Continue.
- You start with 3 extra lives. A wipeout spends one, refills the bar, and puts you back at the entrance or at the last attendance station you stamped. With none left, the next wipeout is Game Over, then the title returns; Continue restarts the saved stage with at least the starting reserve of lives.
- There are two attendance stations. Walking past one stamps it, refills the life bar, and makes it the place you come back to.
- Safety Goggles show as a fourth, round segment on the life bar and take the next hit. Every level has two or three pairs; one pair is worn at a time, and a spare stays where it is until you need it.
- Coffee gives 6 seconds of extra speed (210 px/s instead of 160) and no protection, once per attempt. A wipeout ends it.
- A protein bar refills the life bar. It is only taken when the bar is not full, and it comes back after a wipeout.
- Vents are waited out. They give no warning: each one keeps a steady rhythm, so watch it and time your crossing. The plume is exactly the area that hurts. The cart's lens turns amber and its lane lights up with arrows for 0.6 s, then it charges. Only the charge hurts.
- A Staticling walks its own stretch of floor, table, or shelf. Touching it costs a segment. Landing on it grounds it until your next wipeout.
- Some Staticlings wait in the ceiling. As you come near, a ceiling tile cracks and rattles for about half a second (in the galleria a portal opens), then the Staticling drops onto its stretch. Stop when you see the crack and it lands in front of you. The first one each attempt gets a "Heads up!" caption.
- A Bunsen burner gives no warning before it flares: learn its rhythm. Only the tall flame hurts. A spill on the floor always hurts: tap Jump over a small one, hold Jump for a wide one.
- Best score, most atoms, and fastest time are kept on the device for this course. Records from the shorter first build are kept apart and are not shown.

### Address options

| Add to the address | Effect |
| --- | --- |
| `?autostart` | Bypass the title screen and show the opening scene |
| `?nointro` | Bypass the title screen and opening scene |
| `?level=2` to `?level=9` | Start in Level 2, the locker hall, Level 3, the galleria, Level 4, the cafeteria, Level 5, the staff office, Level 6, the gymnasium, Level 7, the Field House, Level 8, the auditorium, or Level 9, the basement, as a stand-alone run that does not touch the saved campaign. Invalid or fractional stage numbers fall back to Stage 1 |
| `?allscenes` | Enable optional between-stage scenes (off by default) |
| `?fps` | Show the frame-rate display |
| `?boxes` | Draw the collision and hazard boxes over the art |
| `?debug=1` | Inspection hook used by the browser check script. It exists only in the check's own build (`npm run build:check`), never in `npm run build` |

Combine them with `&`, for example `?nointro&boxes`.

### Tune it

- `src/tunables.ts` holds speed, jump, the life bar, vent, cart, burner and Staticling timing, goggles, Coffee and ceiling-drop times, lives, and points.
- `src/level.ts` holds the Level 1 layout in 16 px tiles: furniture, vents, cart lanes, burners, Staticlings, spills, atoms, pickups, both attendance stations, captions. `src/hall.ts` holds Level 2 the same way: lockers, book-cart lanes, wet floors, benches, shelves, the Coffee, goggles and protein bar, the check-in. Each level file names its ceiling Staticlings in its `withDrops` call. `src/galleria.ts` holds Level 3: floors, decks, piers, lifts, bleachers, the Cardboard Champion, grilles, Staticlings, both check-ins. `src/lunch.ts` holds Level 4: tables, benches, the serving counter, chair stacks, tray belts and their trays, grilles, milk, Staticlings, both check-ins. `src/office.ts` holds Level 5: desks, copiers and their paper bursts, filing cabinets, stop-start file carts, the shared copier's latches, Staticlings, both check-ins. `src/gym.ts` holds Level 6: bleacher tiers, the scoreboard balcony, pull-out bleachers, ball launchers, Staticlings, both check-ins. `src/auditorium.ts` holds Level 8: wing steps, risers, catwalks, drop flats, lighting booms, spotlights, Staticlings, both check-ins. `src/fieldhouse.ts` holds Level 7: stairs, mezzanine decks, hurdle islands, equipment carts, floor vents, volley zones, keys, Staticlings, both check-ins. `src/basement.ts` holds Level 9: shelves, service lifts, the stone landing, the pipe run, hatches, vents, Staticlings, both check-ins and the Brassman's chamber; `src/brassfight.ts` runs the Brassman.
- `src/strings.ts` holds every line of text, the jokes included.
- `src/gags.ts` holds the joke and gag timing. `src/pack.ts` loads the sprite packs; `src/zorn.ts`, `src/props.ts`, `src/labart.ts`, `src/hallart.ts`, `src/galleriaart.ts`, `src/lunchart.ts`, and `src/palette.ts` hold the character, the things in play, the lab, the hall, the galleria, the cafeteria, and the colours.
- `npm run measure` prints jump heights and reach from the real 60 Hz simulation and compares them with the jumps the level uses.

### Check it

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript check |
| `npm test` | Deterministic tests for movement, hazards, rules, scenes, storage, jokes and art placement, and three scripted full clears of each level |
| `npm run measure` | Jump and reach table |
| `npm run build` | Typecheck plus production build into `dist/` |
| `npm run check:browser` | Builds the check's own copy in `dist-check/` and plays it in headless Chromium with keyboard and emulated touch (about 6 minutes). Needs Playwright installed separately; see the top of `scripts/browser-check.cjs`. `CHECK_PORT` picks another port so two runs can share a machine. CI runs it on every pull request and before every deploy |

[LEVEL-1-NOTES.md](LEVEL-1-NOTES.md) has the choices made in this build, the measured jumps, what was verified and how, and the device checklist.

## Level 2: One-Minute Passing Period

The blue-locker hall, from the lab door to the galleria: eight beats, 35 atoms, 13 lockers, four book carts, eight wet floors, eight Staticlings (three of them drop from the ceiling), one Coffee, two pairs of goggles, one protein bar, one check-in, and a sixty-second countdown to the tardy bell (the lab demo ate most of the three-minute passing period). Mr. Zorn, the atoms and the pickups are Level 1's. The lockers, carts, jar, wall fittings, check-in stand and galleria doors come from the Level 2 sprite pack; the hall itself (ceiling, plaster, granite wainscot, wall lockers, doors, windows, terrazzo floor) is drawn in code.

### Rules that are new here

- The clock counts down from 1:30 once you first move, big on the playfield as well as in the HUD: it pops and ticks every second, turns red with 30 seconds left, and shakes with the playfield's edge glowing red in the last 10. At 0:00 the tardy bell rings and you are TARDY: a card comes up and the hall starts over from the lab door with the extra lives you entered it with. The announcement comes with a minute left and the late rush with 25 seconds.
- A locker is furniture. Its body is solid and its top is a safe place to stand. Its door is on a cycle: shut for 1.6 s, rattling for 0.7 s, open for 0.9 s. The open door swings out to the right of the body; its side costs a segment of the life bar, and its pale top can be landed on.
- A book cart rolls back and forth along its lane at walking pace. Its sides cost a segment; its top is a ride. The two wide wet floors are crossed on a cart, and those two carts wait at the near end of their lanes until he is aboard, so arriving a moment late never costs a whole lap of the clock. A Staticling boards a cart in the late rush only while he is not standing on it.
- A wet floor always costs a segment. A fold-out sign stands behind each one. Six are narrow enough to jump; the two wide ones are not.
- Eight Staticlings walk the hall: six on the floor and two on the gold-atom shelves. The long hall after the Coffee is a run of hurdles: two small wet floors, a Staticling, a wider wet floor, a locker.
- The Coffee sits where the Express Hall Pass used to, before the long straightaway. There is no double jump in any level.
- With one minute left the late rush starts: music notes drift from the wall speakers, a caption says so for anyone playing muted, the carts' wheels quicken, and a Staticling rides every cart. The carts keep their speed.
- 27 blue atoms mark the main route and 8 gold atoms sit on detours. All 35 in one run earns the Gold Hall Stamp.
- Arriving from Level 1 carries the extra lives and the score over (the campaign score is on the results card), and the results card offers Next level into the galleria. Replay, and a start from `?level=2`, are stand-alone runs.
- Records for this level are kept apart from those set on its easier first build, which are not shown.

[LEVEL-2-NOTES.md](LEVEL-2-NOTES.md) has the choices made, what departs from the plan and from the sprite pack, what was verified and how, and the device checklist.

## Level 3: The Galleria Has a Second Floor?

The galleria, from the locker hall's doors to the cafeteria doors upstairs: eight beats, 41 atoms, six lifts in three rope-linked pairs, twelve steam grilles, twelve Staticlings, two bleachers, the Cardboard Champion, two check-ins, one Coffee. It is the first level taller than the screen: the concourse, a landing, the gallery and two maintenance landings above it, with a view that follows him up and down. The walls, balcony, lifts, pulleys, bleachers, Champion, bench, check-in, exit doors and the strip of skylights come from the Level 3 sprite pack; the planters, the pedestal and the piers are drawn in code, and the statue is the cutscenes' sprite.

### Rules that are new here

- A lift is a plate on a rope. It travels between two floors at 80 px/s and waits 1.3 s at each. Stand on it and it carries you. It can be jumped onto from below and never hurts.
- Lifts come in pairs on one rope: as one rises, its partner descends by the same amount. The first pair is a staircase (concourse to landing, landing to gallery). The other two pairs span the open wells in the gallery floor: hop from one plate to the other while the far one is lower.
- A fall into a well costs time, not life: the concourse is underneath, and the lifts come back down.
- A steam grille is the lab's vent with the same timing, and like it gives no warning. Three of them are set into the gallery under the maintenance landings and beside the middle landing.
- A bleacher slides out of the wall above a bench: in for 1.6 s, a cue for 0.7 s, out for 2.2 s. Out, it is a ledge, and the step up to a maintenance landing with three gold atoms. It never hurts, and when it slides back you drop to the gallery.
- The Cardboard Champion stands under a leaking pipe. A drip lands, it goes soft, flops, and folds flat for 1.2 s; folded, its wings are a ledge under a gold atom. Then it dries and stands up. It never hurts.
- Both check-ins are up on the gallery. Each refills the life bar, and a wipeout after one puts you back beside it, upstairs.
- There is no bell and no countdown here: the clock counts up, as in Level 1.
- 31 blue atoms mark the main route and 10 gold atoms sit on detours. All 41 in one run earns the Gold Galleria Stamp.
- Arriving from Level 2 carries the extra lives and the score over, and the results card offers Next level into the cafeteria.

[LEVEL-3-NOTES.md](LEVEL-3-NOTES.md) has the choices made, what departs from the plan and from the sprite pack, what was verified and how, and the device checklist.

## Level 4: Lunch Rush

The cafeteria after lunch, from its doors to the SERVICE door: eight beats, 46 atoms, ten tables, five tray belts in two lines with steel counters between them, four trays, five steam grilles, eight Staticlings, two carts, two spills of milk, three stacks of chairs, two check-ins, one Coffee. It is one screen high. The tables, bench, serving cabinet, belts, counters, tray, windows, piers, lights, mural, chairs, floor, doors and the scene art come from the Level 4 sprite pack; the stone courses, the tile dado, the moving belt slats, the hatch lamp, the milk and the signs are drawn in code.

### Rules that are new here

- A table top is a floor from above only. Walk past in front of a table in the aisle, or jump up through its top and land on it. Walking off the end sets you down in the aisle.
- Some tables have a Staticling walking under them. On top is the safe way across; the gold atoms are up there too.
- A tray belt carries you only while you stand on it, at 60 px/s, the way its arrows and slats point. A jump leaves it behind. The steel counters between belts do not move.
- On a belt that runs against you a tray comes round and round. It is low and costs one segment of the life bar; jump it. The lamp on the hatch lights a second before a tray comes out. The last tray has a Staticling on it and takes a held jump.
- A stack of chairs is solid: hold the jump to clear it.
- Dish steam is the lab's vent with the same timing and no warning, drawn pale.
- There is no bell and no countdown: the clock counts up.
- 32 blue atoms mark the main route and 14 gold atoms sit over the tables and over the jump between the last two belts. All 46 in one run earns the Gold Lunch Stamp.
- Arriving from Level 3 carries the extra lives and score over; an arrival scene is available with `?allscenes`. Its results card offers Next level into the staff office.

[LEVEL-4-NOTES.md](LEVEL-4-NOTES.md) has the choices made, what departs from the plan and from the sprite pack, how its density compares with Level 3, what was verified and how, and the device checklist.

## Level 5: The Staff Office

The office behind the cafeteria's service door, to the door that looks onto the gymnasium: eight beats, 49 atoms, 17 desks, 4 copiers and the shared copier, 9 paper bursts, 7 file carts, 4 filing cabinets, 11 Staticlings, two check-ins, one Coffee. One screen high. Desks, copiers, carts, cabinets, the time clock, the door, the carpet and the board come from the Level 5 sprite pack (cut by `python3 -I scripts/cut-level5.py`); the latches, lamps, chevrons and signs are drawn in code.

### Rules that are new here

- A copier is solid. Its lid is always safe.
- A paper burst comes out of a copier's side: a low band that reaches the floor and the desks beside it. An amber lamp and chevrons warn 0.75 s before it. Jump onto the lid or wait it out.
- File carts stop at each end. Their lamp lights and they rattle just before they roll.
- The shared copier has three numbered latches. Land on them in the order they light. The third clears the jam and unlocks the door. Closed latches stay closed after a wipeout.
- 36 blue atoms on the main route and 13 gold. All 49 in one run earns the Gold Office Stamp.
- Its results card offers Next level into the gymnasium.

[LEVEL-5-NOTES.md](LEVEL-5-NOTES.md) has the choices made, what departs from the outline, what was verified and how, and the device checklist.

## Level 6: Full Court (the gymnasium)

The gymnasium past the office, to the backstage door: seven beats, 44 atoms, 5 ball launchers (two of them twins on one span), bleacher tiers, the scoreboard balcony, 5 pull-out bleachers, 7 Staticlings, two check-ins, one Coffee. One screen high. Launchers, balls, rings, tiers, seats, the balcony, scoreboards, hoops, padding, the floor and the door come from the Level 6 sprite pack (cut by `python3 -I scripts/cut-level6.py`); the painted boxes, stands, seat lamps, wall and signs are drawn in code. "Full Court" is a placeholder title.

### Rules that are new here

- A ball launcher fires along the floor toward him every 3 s. The ball touches the floor three times, 128 px apart, then drops into the catch bin. Its amber triangle lights before each shot, and each ring on the floor lights before the ball lands there.
- The painted boxes between the rings are safe: the ball is always over his head there. Wait in one while the ball passes, and go as it lands behind you.
- Tiers hold him from above. He walks past in front of them and jumps up through them. The top tiers are over the highest a ball goes, so they are a high road over a span.
- 32 blue atoms on the main route and 12 gold. All 44 in one run earns the Gold Court Stamp.
- Its results card offers Next level into the Field House.

[LEVEL-6-NOTES.md](LEVEL-6-NOTES.md) has where this departs from the outline, the choices made, what was verified and how, and the device checklist.

## Level 7: Field House

The indoor track past the gym's far doors, to the door on to the auditorium: seven beats, 44 atoms, 3 equipment carts, 7 floor vents, 2 volleyball gaps, 3 stairs, 6 mezzanine decks, 2 hurdle islands, 6 Staticlings (two drop from the roof), two check-ins, one Coffee. Carts, vents, the volleyball, the track floor, islands, decks, lap-timer posts, windows and racks come from the Level 8 sprite pack (cut by `python3 -I scripts/cut-level8.py`); the roof, wall, stairs, keys, signs, the "no food or drink" notices and the far door (Nick's art, prompt 49) are drawn in code. It was Level 8 until Dec 17, when it moved before the auditorium.

### Rules that are new here

- An equipment cart is quicker than a book cart (100 px/s). It stops 0.6 s at each end of its run and comes straight back, with no warning. It hurts on touch, top included: jump it, never ride it.
- A hurdle island is always safe. A cart turns back just short of it.
- A volleyball flies through a mezzanine gap on the vents' 3.0 s beat. Jump the gap when the air is clear. A fall lands on the track, with a stair back up.
- Challenge: the far door has three padlocks. The custodian's three keys hang on hooks on the first mezzanine, the infield balcony and the low mezzanine. Walk into each one, any order.
- 32 blue atoms on the main route and 12 gold. All 44 in one run earns the Gold Lap Stamp.
- Its results card offers Next level into the auditorium.

[LEVEL-8-NOTES.md](LEVEL-8-NOTES.md) has where this departs from the outline, the choices made, what was verified and how, and what needs a real device.

## Level 8: Cue the Chaos (the auditorium)

The stage past the Field House's far door, to a creepy old door down to the basement: seven beats, 44 atoms, 7 drop flats, 2 lighting booms, wing steps, risers, 3 catwalks, 7 Staticlings, two check-ins, one Coffee. Flats, booms, catwalks, risers, steps, spotlights, booths, curtains, and the stage come from the Level 7 sprite pack (cut by `python3 -I scripts/cut-level7.py`); the wall, battens, ropes, screen, signs and the basement door (Nick's art, prompt 49) are drawn in code. It was Level 7 until Dec 17, when it moved after the Field House.

### Rules that are new here

- A drop flat hangs over the stage and comes down on a fixed 3.6 s beat. It hurts while it is down and while it winches back up. Wait in the bay beside it, and go as it lifts.
- A lighting boom rolls back and forth along a catwalk. Jump it as it comes at you.
- Challenge: three spotlights, one over each catwalk. Jump up into each one, any order. The basement door is chained shut until all three are on.
- 32 blue atoms on the main route and 12 gold. All 44 in one run earns the Gold Curtain Call.
- Its results card offers Next level into the basement.

[LEVEL-7-NOTES.md](LEVEL-7-NOTES.md) has where this departs from the outline, the choices made, what was verified and how, and what needs a real device.

## Level 9: The Basement Below

Down the steps behind the auditorium's basement door, to the Brassman's chamber: five beats and the chamber, 30 atoms, utility shelves, two service lifts, a stone landing, a pipe run, two hatches, three vents, 4 Staticlings (two drop from the pipes), two check-ins (fuse boxes), one Coffee. The Brassman, the station, the capsule, the arch, shelves, pipes, lamps and hatches come from the Level 9 sprite pack (cut by `python3 -I scripts/cut-level9.py`); the stone wall, floor, lifts, landing, tiers and signs are drawn in code.

### Rules that are new here

- The Brassman telegraphs its charge. Get onto a side tier before it hits the wall. While stunned, approach from behind to kick automatically; touching its front remains dangerous.
- Challenge: land three kicks to knock it down, collect the capsule and bring it to the station. The station does nothing without it.
- A wipeout in the chamber starts the fight over (no kicks, capsule back in its chest). The awakening scene plays once.
- 22 blue atoms on the main route and 8 gold. All 30 in one run earns the Gold Capsule Stamp.
- The final stage ends with the ending cinematic, then returns to the title screen. A cleared stage is available for practice from the title menu.

[LEVEL-9-NOTES.md](LEVEL-9-NOTES.md) has where this departs from the outline, the choices made, what was verified and how, and what needs a real device.

## Development reference

- [Game plan](ZornScience-Revised-Game-Plan.md) defines the campaign and acceptance checks.
- [Claude Code prompts](ZornScience-Claude-Code-Development-Prompts.md) contain the first build prompt and the follow-up sequence.
- [Level 1 polish brief](ZornScience-Level-1-Polish-Brief.md) covers readability, animation, cues, and playtests.
- [Readability mockup](ZornScience-Level-1-Readability-Mockup.png) compares the logical game view and a narrow portrait view.

Prompt 1 produced the movement test (gate 1). Prompt 4 produced Level 1 (gate 2). The art and comedy pass is a first cut of gate 3. Levels 2, 3 and 4 were built ahead of the student playtest the plan puts before them. The complete campaign includes music, effects, all nine stages and the ending. Every push to `main` publishes the test page through `.github/workflows/pages.yml`.

### Adding a level

Each of these is required; the type checker stops the build when one of the first four is missing.

1. `src/<room>.ts`: the layout, exporting a `Level` with a new `LevelId` (add it to the union in `src/level.ts`).
2. `src/levels.ts`: its entry, with its scenes, its best-score key (`src/storage.ts`) and its card words.
3. `src/looks.ts`: how it draws its room (backdrop, furniture, check-in, exit). Anything left out falls back to the lab's drawing; `src/render.ts` needs no change.
4. `src/bot.ts`: zero, main-route and all-atom routes, which the unit and browser checks run.
5. `src/game.ts` `SCENES` and `src/sceneart.ts` for its arrival and exit scenes; `src/strings.ts` for every word; `src/pack.ts` for its sheets.
6. A new hazard goes in `src/sim.ts` (stepping and `hazardTouched`) with its timing in `src/tunables.ts`.

## License

- **Code** is licensed under the [MIT License](LICENSE).
- **Non-code content**, including original artwork, audio, game text,
  documentation, and other creative assets, is licensed under
  [CC BY-NC-SA 4.0](LICENSE-CONTENT.md). This also covers original creative
  content embedded in source files. Third-party material retains its own license.
