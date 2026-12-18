# Level 4 notes: Lunch Rush

Built and checked on December 6, 2026, on top of the first three levels. Nobody has played this level. Every run described here was automated, and the art was judged from screenshots. The game plan's uncoached student playtest has still not happened.

## What is in the build

- Eight beats, 6,272 px long (392 tiles), from the cafeteria doors to the SERVICE door. One screen high, like the lab and the hall.
- 46 atoms: 32 blue on the main route and 14 gold over the table tops and over the jump between the last two belts.
- Ten tables in three groups (one to practise on, then three, four and two), four benches, the closed serving line (two cabinets end to end), three stacks of chairs.
- Five tray belts in two lines, with a steel counter between each pair. Two run with him and three against him. Four trays ride the three opposing belts: one, then two on the long belt, then one with a Staticling sitting on it.
- Eight Staticlings on foot (seven in the aisle, four of those under tables; one on the far half of the serving counter), two carts patrolling the aisle, five steam grilles, two spills of milk. The carts, one Staticling fewer, and a shorter gap between the two trays on the long belt came from the designer's rebalance after this was first written; the scripted clear times in the table below predate it.
- Two check-ins: before the serving line, and after the first tray return. One Coffee, over the steel counter between the first two belts, where the plan puts it.
- Story: an arrival scene of three panels (the menu board flips to TODAY'S SPECIAL · BREAD WITH A SIDE OF BREAD; his own lunch and its GLUTEN-FREE · VEGETARIAN label; the tray return rattles and he follows it), a tray return up on the wall near each end with one tray going round on it, and an exit scene of two panels (PLEASE RETURN YOUR TRAY; the scrap stamped 1958 · STAFF ARCHIVE).
- The first ride on a belt puts one line in the caption lane. It gives way on the steel counter after that belt to the warning about the first tray.
- Level 3's results card now offers Next level into the cafeteria. This level's card offers Replay and Back to Level 1. Arriving from Level 3 carries the extra lives and the score, and plays the arrival scene.
- English and Spanish throughout. The Spanish is my translation and has not been read by a Spanish speaker.

## Rules that are new here

- **A table top is a floor from above only.** He walks past in front of a table in the aisle, and a jump from the aisle comes up through the top and lands on it. Walking off the end sets him down in the aisle. A missed jump costs nothing.
- **A tray belt carries him only while he stands on it,** at 60 px/s, the way its arrows and its moving slats point. He walks at 160 px/s, so against a belt he still makes 100. A jump leaves the belt behind. The machine itself is solid, 28 px high, level with the steel counters beside it.
- **A tray is low and it hurts.** It comes out of the hatch at the upstream end of its belt, rides the belt at belt speed, goes in at the other end, and is away for 1.6 s before it comes round again. The lamp on the hatch lights for the second before it comes out. One tray has a Staticling on it and takes a held jump. The Staticling comes out and goes in with its tray, a sliver at a time, and is drawn from the same box that hurts: it is in the picture on exactly the steps it can be touched. The hatch box stands flush with the belt's end, so none of that is behind it.
- Steel counters do not move, and no tray reaches them.

## How dense it is, against Level 3

You said Level 2 was not challenging enough. Level 3 was built dense in answer. This level has fewer things that hurt per tile than Level 3 does, and I am saying so here instead of leaving it for you to find.

| | Level 3 | Level 4 |
| --- | --- | --- |
| Length | 346 tiles | 392 tiles |
| Staticlings | 12 | 8 on foot, 1 on a tray |
| Timed hazards | 12 steam grilles | 5 steam grilles, 4 trays, 2 carts |
| Standing hazards | none | 2 spills |
| Things to time that do not hurt | 6 lifts, 2 bleachers, the Champion | 5 belts |
| Scripted clear, no hit | 48 to 56 s | 42 to 48 s |

Where the difference is: the first beat (46 tiles) has nothing that hurts, as the plan's practice table asks; and the plan's tray return is two belts, which I doubled into two lines to give the level a second half. The opposing belts are the hard part, and whether a tray against a moving floor is harder than it counts for is something only play will show.

If it is too easy, the levers in order: a second tray on the first opposing belt (one number), a Staticling on the first steel counter, a grille in the floor gap between the last two belts (which removes the safe wait), shorter gaps between tables in the second group. Each is an edit to `PLAN` in `src/lunch.ts`; the scripted routes in `src/bot.ts` then need their waiting points re-timed.

## Choices I made that you have not confirmed

1. **Staticlings walk under the tables, not on them.** The plan's table islands are an optional detour for atoms. With a Staticling under a table, the top is also the safe way across, and the aisle is the risky one. A Staticling on a table top would have hit a player walking the aisle at chest height, which reads as unfair.
2. **Steam, milk and Staticlings are not in the plan's cafeteria.** The plan has the tray as its only hazard. I added the others because of your note on Level 2.
3. **Dish steam is drawn pale here, not lab green.** In Level 3's notes I kept the green plume because white steam would be lost against pale stone. Here the plume stands in front of the sage tile dado for most of its height and keeps the pack's dark edge, and it read clearly in the 360 px screenshots. The grate, the stripes, the chevrons, the timing and the blue waiting line are unchanged. This breaks colour consistency with the first three levels; it is one call in `src/render.ts` to put the green back.
4. **The second line of belts is mine.** A long belt against him with two trays, a belt with him that ends in a jump over 48 px of bare floor, and the belt with the ridden tray. The floor in the gap is a safe place to stop.
5. **The tray return "seen before the first crossing" is on the wall.** One tray goes round a short belt mounted over head height before the serving line, and again beside the exit. It is scenery. A full jump under it does overlap its picture; nothing there can be stood on.
6. **The arrival scene plays when the level is reached by Next level, and at `?level=4`.** Restart, Retry and Replay do not replay it, and `?nointro` skips it. This is the first level other than the lab with a scene on the way in.
7. **The plan has him put the lunch box back in his bag.** The scene shows the box closed, then open with its label, then him running to the tray return. The bag sprite in the pack is not used.
8. **The lamp on the hatch** is not in the plan or the pack. It is the tray's "readable approach".
9. **A stack of chairs is solid and 44 px tall.** A tap does not clear it; a held jump does. Its hint says so.

## What departs from the sprite pack

- **Used as supplied:** round and long tables, bench, serving cabinet, belt ends and middle, steel counter, tray, floor arrows, window, pier, strip light, mural, chair stack, wood chair, far tables, plank floor, entry doors, service door, serving shutter, speaker, wall grille, menu board, lunch box closed and open, the cutscene tray with and without its tag, the tag, the return hatch.
- **Not used:** the tipping-tray frame (a tray goes in under the belt's end cap instead) and the lunch bag.
- **Drawn in code:** the stone courses and the tile dado (tiled from the pack's colours), the moving belt slats, the hatch box and its lamp, the milk, the signs (TRAY RETURN / CHAROLAS, SERVICE / SERVICIO), and the words on the menu board. The far tables and chairs are the pack's, washed toward the wall colour so none reads as an obstacle.
- **Two seams in the pack are covered:** the plank floor's outer columns are ragged, so each length laps the last by a pixel; the belt frames have a clear column where they join, so a second run of middles lies behind each join.
- **The pack's source sheets, README, previews and manifest are not in the repository.** Only the three processed PNG sheets are.

## Faults this pass found and fixed

- **The hint for the ridden tray started too late to read.** It began six pixels before the belt, so on the floor between the belts, the one place he can stop, the lane still showed the previous hint. It now starts with that floor. The browser check found it; a unit test holds it.
- **One atom carried the wrong beat number.** Nothing reads it in play. Corrected, and the test that checks every atom against its beat is part of this level's tests too.
- **The browser check ran every section at once, and with three more it began to fail by timing.** On this four-core machine two touch checks from earlier levels (a held touch, a second jump in mid-air) failed in full runs and passed alone, because the pages lost their frame rate. Sections now run six at a time (`JOBS=3` sets another number), and the full run passes. No game code changed for it.
- **The first tray was met before anything said to jump it** (review of the draft). With Right held from the first belt, the first-ride line still held the caption lane on the counter and on the next belt, and the tray took a segment about 1.3 s after he boarded. The counter's hint is now the warning itself (the belt ahead runs against him, jump its tray, the lamp lights first) and ends the first-ride line the moment his middle is over the counter; on the belt, the hint also ends the Coffee's line. The Coffee is no longer named in a hint: it is in plain view over the counter and its pickup line still confirms it. What this does not fix: at the worst moment of the tray's clock a player who never slows has under half a second between the warning and the tray. The hint is for the player who stops on the counter; the lamp and the tray in view are all a player who does not stop gets.
- **The tray's Staticling could be seen before it could hurt** (same review). Its sprite came out of the hatch with the tray, but its box existed only once the whole tray was out, about a third of a second later: walking through it was harmless on one step and cost a segment on the next. Its box is now the part of its body over the belt, it is drawn only while that box exists, and both are cut at the belt's end. Its box also sat 2 px above the drawn body; it now matches. The hatch box overlapped the belt's end by 2 px and would have hidden the first sliver, so it was moved flush.
- **A Level 3 check stood him where a Staticling walks.** The view check on the maintenance landing put him in the middle of it, inside its Staticling's patrol, and read the view after the camera had stopped. When the Staticling reached him first he was in the air and the check failed: once in the six full runs of this pass. He now stands at the landing's near end, short of where the Staticling turns, and the check says so. No game code changed for it.
- **Layout rules that came out of the scripted routes,** now tests: no atom floats over a belt that runs against him; a main-route atom in the aisle under a table has no Staticling under that table; no grille or spill is where a walk off the end of furniture sets him down; spilled milk lies in front of a table, so the table is the way over it; a high gold atom is out of reach from the aisle.

## Artwork that does not load

All three Level 4 sheets are separate files (63 kB, 247 kB and 189 kB). If one fails, Levels 1 to 3 play as before and the artwork card opens at the step into the cafeteria, with Try again and Replay. They are fetched in the background while earlier levels are played.

## What I would look at first when you play

1. Do you find that you can jump up through a table top, or do you read the tables as walls or as background?
2. On the first belt against you, do you see the tray in time? Do you notice the lamp at all?
3. Is the belt speed right? At 60 px/s it is a little over a third of his walk.
4. Does the long belt with two trays feel like a rush, or like a wait?
5. Is the ridden tray fair with a held jump?
6. Is pale steam as clear to you as the green was?
7. Are five grilles, eight Staticlings, two carts and four trays enough?
8. Does the arrival scene earn its eleven seconds, or do you reach for Skip?

## What was verified, and how

All of this is automated. None of it is a person playing.

- **Type check and build:** `npm run typecheck`, `npm run build`. Clean.
- **Unit tests:** `npm test`. 471 tests pass, 72 of them in `tests/lunch.test.ts`. They cover the belt (carrying at the tuned speed both ways, adding to and taking from his walk, a jump leaving it, setting him down at its end, stopping at a solid); the tray (its loop, coming out and going in a sliver at a time, never past either end of its belt, the lamp's notice, the rider's box at every step of the loop being the part of its body over the belt, the first and last steps it is there both hurting and the steps either side not, a touch costing one segment, a jump clearing it, with and without the rider); table tops (walked past, jumped onto from below, walked off, a Staticling underneath never meeting him); the layout rules above and the sizes of everything he stands on against the frames cut from the pack; captions in both languages within 90 characters and covering the level without gaps; the first tray's warning taking the lane on the counter and on the belt, and how much warning a run with Right held gets at every moment of the tray's clock; the painted words inside the pixel font; three scripted clears (0, 32 and 46 atoms; 0, 3,200 and 4,600 points; no hit; all five belts ridden; the same run every time); and the campaign from the galleria into the cafeteria, with and without the arrival scene.
- **Browser check:** `npm run check:browser`, the built game in headless Chromium from the nested path. 499 checks pass across the four levels and the title screen. For this level, at 1280 x 800 with synthesized keys and at 360 x 740 with emulated touch points:
  - the cafeteria opens from `?level=4` in play with `?nointro`, and on its arrival scene without it; the three panels in order with nothing in the level moving, Skip starting the level, Restart not replaying the scene;
  - a table walked past in the aisle with his feet on the floor throughout, jumped onto from below by key and by thumb, and walked off;
  - four seconds on a table island with a Staticling passing under him and no touch;
  - both check-ins stamped by walking past with one segment left, the life bar refilled;
  - the first belt measured at 60 px/s with no key down, its caption with the sound muted; the second measured at 60 px/s the other way; a jump on it with no drift in the air;
  - a tray watched for a whole loop from the steel counter: inside its belt at every step, at belt speed, away between trips, never reaching him; then walked into, costing one segment;
  - a whole loop of the ridden tray waited out on the floor between the last two belts without a touch;
  - the ridden tray's Staticling at the hatch and at the far end, a step at a time with the game paused and the clock set: the band above the tray read back from the playfield and compared with an empty belt, changed on exactly the steps the Staticling's box exists, from a sliver 1 px wide;
  - the first tray approached without a stop on a page that has not ridden a belt, Right held by key in English and by thumb at 360 px in Spanish: the first-ride line on the first belt, the tray warning on the counter and on the next belt at every step until the tray reaches him;
  - the steam's drawn pixels read back from the playfield as pale with none green, and a grille costing one segment;
  - the hints for tables, both kinds of belt and the ridden tray each showing where they apply;
  - the service door, both panels of the exit scene, and the results card, in English and Spanish, fitting the screen at 360 x 740 and at 740 x 360 without scrolling; the arrival scene's Spanish caption fitting at 360 px;
  - every one of the level's 23 captions shown in Spanish over its own stretch and fitting the caption lane at 360 px;
  - Level 1 to 2 to 3 to 4 through Next level with the extra lives carried and the campaign score adding up, and back to Level 1;
  - the room sheet blocked: the galleria starts and plays, Next level opens the artwork card instead of the cafeteria, and after the retry the plank floor is read back from the playfield;
  - the scripted player clearing the level with real key events (0 atoms) and on the touch pads (46 of 46, gold stamp), step for step the same as the page-free simulation.
- **Screenshots** of each of those moments are written to `test-results/browser-check/` (not tracked). I looked at every stretch of the level, the belts and trays close up, the steam through a cycle, all five scene panels in both languages, and the phone portrait views.

Emulated, not measured on a device: touch (DevTools touch points), the phone viewport sizes, and drawing cost. Not checked at all: how a belt feels under a thumb, whether the tray is seen in time by a person, sound, and whether the level is fun.

## Device checklist

Run `npm run build`, then `npm run preview:lan`, and open the printed address with `?level=4` added. For the full path, clear Levels 1 to 3 and choose Next level each time.

School laptop, keyboard:

1. Watch the arrival scene once, then Restart and check it does not play again.
2. Use the bench to reach the practice table, take the gold atom, and walk off the end.
3. Walk past the next table in the aisle. Then jump up through one from underneath.
4. Cross the three islands on top, then come back and take the aisle past the Staticling.
5. Clear a stack of chairs. Does a tap ever seem like it should have been enough?
6. Stand on the first belt with your hands off the keys.
7. Take the Coffee, wait on the steel counter, and watch the tray come round once before you go.
8. On the long belt, try it without stopping.
9. Wait on the floor between the last two belts for the ridden tray, then jump it instead.
10. Press ES and read the Spanish.

Phone, portrait, two thumbs, sound off:

1. Does the page fit with no scrolling?
2. Can you tell which way a belt runs at arm's length, from the arrows and the slats?
3. Can you see a tray on a belt at this size? The lamp?
4. Can you jump a tray with RIGHT held and one tap on JUMP?
5. Can you land on a table top and stop on it?
6. Is the pale steam visible against the wall above the tile?
7. Turn the phone sideways. Are the belts still readable?

Anything that felt unfair, unclear, or too small is what the next round should fix.

## December 7 rework: food fight, hiding students, no overlaps

From Nick's Dec 7 feedback ("many objects overlap", the tray conveyor "up so high", trays that disappear, food-throwing NPCs, scared students under tables).

- **The tray return on the wall is gone.** It hung over head height near each end and overlapped the first check-in and atoms. The tray belts on the floor are the tray return now, and a TRAY RETURN / CHAROLAS sign hangs high on the wall over each line of them.
- **Trays no longer vanish in mid-air.** Each belt with trays has a steel arch hung with rubber strips over its far end, dark inside. A tray (and the Staticling riding one) goes into it. The arch is drawn behind the tray, inside the belt's length, so what is seen of a tray is still exactly what can be touched.
- **Food fight.** Three Staticlings throw: Z2 (meatballs, in the gap between RT2 and LT2), Z3 (jello, on the serving counter) and Z8 (meatballs, between the last two tables). They use the hall's thrower rules (wind-up with the food held up, only at a player still to come, a rush cancels the throw) with two new lobbed props. Food that hits something leaves a splat for a moment; the splat hurts nobody. Z7 does not throw: the tomato for the soup is a standing jump in its range, and a thrower there could not be avoided.
- **Students hide under eight tables** (RT1, LT1, LT2 twice, RT3, LT3, LT4, RT6), never under a table something walks or rolls past. They tremble, and cover their heads while food flies within 120 px. Scenery only.
- **Overlaps fixed.** No Staticling walks under a table any more: Z2, Z6 and Z8 patrol the gaps between tables (LT2 moved to tile 81, RT5 to 243.6, RT6 to 348.875), so the tables beside them are still islands. The two spills moved off the table legs to open floor (tile 147.5, past the grilles; tile 109.75, after the first check-in). The far-wall chairs are dropped wherever something in the aisle stands within 10 px of them, and the faded far tables avoid spills, grilles and check-ins.
- **Art (Dec 7, round 2).** The students, the meatballs, jello and their splats, and the tray curtain are art prompts 16 to 18 (`sprite-packs/level-4/`), cut by `python3 -I scripts/cut-lunch-fight.py` into `src/assets/lunch-fight-sheet.png`. Students are art prompt 21 (`cafeteria-students-v2.png`, Dec 7 round 3), which replaced prompt 16's chibi students because they didn't match Mr. Zorn: drawn at his density (one sprite px per logical px) and proportions, 26 px tall (up to 20 wide), edged with his near-black outline by the cutter, stood on the floor by their bottom middle; they face right and are mirrored on the left of a leg. Food in flight swaps between its two frames every 6 steps (meatball spinning, jello wobbling); food held up in a wind-up is the plain frame. The curtain uses only the still frame, stretched to 38 px tall without the source's conveyor and legs: the tray rider checks read the picture at the belt's end, and swinging strips would show there with no rider to touch. Other levels' throws (stoppers, paper planes) are still drawn in code.
- **Kept:** the cart LC2 still rolls past in front of RT4 (a moving thing passing in front is depth, not clutter), and the soup challenge is unchanged.
- **Tests:** layout tests rewritten for the new rules (patrols beside tables, spills on open floor, students and chairs clear of the aisle, the throwers reach a player who stands still). Bot gates moved: 150 to 150.75, and 332.9 removed (Z7's patrol). The island browser check now stands on LT2, past Z2.

## Derrick, the security guard (Dec 18)

Nick's sprite sheet `sprite-packs/level-4/derrick-security.png` (12 poses) is cut by `python3 -I scripts/cut-derrick.py` into `src/assets/lunch-guard-sheet.png` and `src/lunchguardpack.ts`, scaled so he stands 64 px (Mr. Zorn's box is 58).

He chases the floor Staticlings named in `PLAN.decor.guards` (Z1, Z4, Z6, Z9), a step behind each. When one turns back past him he lunges and misses; when Mr. Zorn lands on it he startles, points at him, then talks into his radio. Z1, Z4 and Z9 come through the ceiling: he is out of sight until one lands, then runs in from the right, so he never tells the player a drop is coming. He is scenery only (`src/guard.ts`, stepped with the gags): drawn behind the tables, students, Staticlings and Mr. Zorn, never touched. `tests/guard.test.ts` checks a clear plays out identically with and without him.

Dec 18 follow-up (Nick): Z1's guard is gone (he ran in from behind table LT1 near the start). In its place Derrick stands at his post at tile 15 (`PLAN.decor.post`), where the first student on a phone stood (`students.ts` leaves out any student within `POST_ROOM` of it). He watches Mr. Zorn, points at him once he is within 150 px, then talks into his radio for the rest of the attempt (`GuardPost` in `src/guard.ts`).
