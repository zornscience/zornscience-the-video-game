# Level 1 notes: The Demo Went Fine

Gate 2 of the game plan (the complete opening level) plus a first pass at gate 3 (classroom art and comedy). Built and checked on December 5, 2026. No play session by a person has been reported back for this build; every run described below was automated, and the art in place was judged only from screenshots. Mr. Zorn was then enlarged from 30 px to 60 px so he is in proportion to the furniture, and the level was re-laid around the bigger body (see "Mr. Zorn at 60 px" below). After the first look at the published build the designer asked for a longer level with more enemies and hazards, a life bar, and a clearer purpose for the goggles; that round is described in "The longer level and the life bar" below.

## What is in the build

- Eight lab beats, 8,048 px long (503 tiles): the walk-in, the first vents, the cart, the reagent racks, the Staticlings, the bench row (spills and burners), the mix, and the sprint to the door.
- 40 atoms, each with its own id: 25 small blue atoms on the main route and 15 larger gold atoms on detours (4/0, 3/2, 3/2, 3/3, 3/2, 3/2, 3/2, 3/2 by beat).
- Eight floor vents, four Runaway Projector carts, seven Staticlings, three Bunsen burners, five floor spills, one Safety Goggles pickup, one Coffee, two attendance stations, the exit door.
- A life bar of three segments, shown in the HUD beside the extra lives.
- An opening scene (four panels) and an exit scene (three panels), drawn in the game's own canvas, both skippable.
- HUD with the life bar, score, atoms, extra lives, and time. Results card and Game Over card. English and Spanish throughout.
- Best score, most atoms, and fastest time are kept on the device when the browser allows it.
- Gate 3 art pass, from the Level 1 sprite pack supplied on December 5 (see "The sprite pack" below): Mr. Zorn in twelve gameplay frames and three close-shot frames, atoms, goggles, the mug, the cart in four states, the vent grate, wisps and plume, and the classroom (window, wall and base cabinets, lab table, stool, periodic table, ceiling light, floor tile, plant). No real school identifiers.
- Gate 3 comedy: a Joke of the Day board with two posters that roll their eyes, a pull-down screen that reads NO SIGNAL until its autofocus finds his scalp, a chalk force arrow over a cart that has just bonked, INPUT? on the later carts' screens, and SIGNAL OK ✓ in the exit scene. Atoms pop when collected and the goggles fly off when they absorb a hit.

## Choices made here that the plan left open

These are mine to defend and yours to overrule. Each is one or two constants.

| Choice | Value | Why |
| --- | --- | --- |
| Cart behaviour | Patrols after waking, then reacts to a nearby player in view. The 0.55 s beam locks the direction and stopping point of a charge up to 160 px at 260 px/s. The cart is harmless for 1.35 s after stopping | Bait a charge from a low perch, jump it where the ceiling allows, or wait for the recovery. The two grilles in the racks wait through the charge and the first 0.60 s of recovery. |
| Mr. Zorn's size | 60 px tall, with a 20 by 58 px collision box. Running and jumping are unchanged in pixels: 160 px/s and a 68 px full jump | He is in proportion to the room: a stool reaches his knee, a table his hip, the exit door clears his head. The jump is now a little over his own height. |
| Shelves | Wall shelves are 80 px up (reached from a table) or 96 px up (reached from a counter). Each starts three tiles clear of the furniture you jump from, and nothing you must jump onto stands under one | He can walk under every shelf with 10 or 26 px to spare, but cannot jump there. A cart is jumped in the open stretches of its lane or waited out on the furniture at either end. |
| Cart and tables | A cart is 26 px tall and every table is 32 px | Standing on any table or counter is always safe from the cart. |
| Vents | Plumes are 72 px (one is 112 px) against a 68 px full jump | Vents are waited out, never jumped. The drawn plume is exactly the area that hurts. |
| Respawn | 0.5 s after the hit that empties the life bar, at the entrance or the last station stamped. The bar is refilled, vents, carts, and burners restart their cycles, grounded Staticlings wake up at their starting spots, the goggles pickup comes back, the mug does not | Inside the plan's 0.65 s. A direction still held keeps working; a Jump pressed during the pause is dropped. |
| Goggles | Take the next hit before any segment of the life bar is spent, then 1.0 s in which nothing can hurt you. While worn they are a fourth, round, blue segment on the bar | Enough time to walk out of a plume. The segment is the answer to "what are they for": they are spare life you can see. |
| Coffee | On the counter just before the vent-and-cart lane, a hop above head height. 8 s, steady warm outline that turns dashed for the last 2 s, countdown chip in the HUD | It has to be chosen, not walked into. |
| Tardy bell | Rings once: at the exit, or at 3:00 of active play, whichever comes first. Captioned [TARDY BELL] with a bell icon. If it rings at the exit, the cue sits beside the first exit caption; if it already rang at 3:00, the exit scene does not mention it again | Works with the sound off. It changes nothing in play. |
| Scenes | Opening 13.2 s, exit 7.4 s. A fresh Jump press or the Skip button skips; Right shows the next panel. The exit scene ignores presses, the Skip button included, for its first 0.25 s | A jump through the door cannot skip the scene by accident. The clear is saved before the exit scene starts. |
| Opening scene | Plays on every page load, not on Restart, Retry, or Replay | No "seen it" flag is stored. `?nointro` skips it. |
| Restart button | Always a new attempt from the entrance: 3 extra lives, a full life bar, atoms, score, both stations, and mug reset | Same as Retry Level and Replay. |
| Bests | Best score, most atoms, and fastest time are kept separately. What is saved on the device and what was earned this visit are combined, so a failed save never hides a better run. When nothing can be saved, the card still shows them as "Best so far" with a note that they cannot be saved | A fast zero-atom run and a slow 40/40 run both leave a mark. Records are saved per course: this 503-tile course uses its own key (`…best.v2`), and a record saved by the first published build stays under its old key, untouched and not shown, because a 28 s time or "25" atoms means nothing on this course. |
| Captions | One short message shows at a time, for 2.6 s. A more important one replaces it; a less important one waits and shows next (up to three wait). A wipeout clears the queue. The caption clock stops while paused. The goggles caption says what they do | A pickup just after the attendance stamp is announced a moment late instead of never. |
| Cards | Pause, results, and Game Over are modal: the page behind is inert and Tab stays on the card's one button. Results and Game Over ignore presses for 0.5 s. Game Over appears 0.6 s after the last hit | Restart cannot be reached from behind a card, a Jump in progress cannot restart by accident, and the last hit can be seen. |
| Leaving the page | Losing focus or hiding the tab pauses and stays paused until Resume. Tabbing past the last toolbar button counts as leaving | Paused and hidden time never counts toward the clock, the Coffee, or the bell. |
| HUD wording | "Life" for the bar, "Extra lives" for the reserve | The reserve at 0 still means you are playing. |
| Joke of the Day | Six jokes. The board shows one per attempt and moves to the next on every new attempt (Restart, Retry Level, and Replay), not on a respawn. The joke is the caption while you stand at the board (tiles 5.5 to 11), and it stays up for at least 3.0 s from the moment you reach the board even if you keep walking, as far as the end of the entry area (tile 58). The posters roll their eyes 1.6 s after you arrive, for 1.4 s, so the whole reaction happens under the joke. Then the hint for where you are takes over; if the first stool stopped you, that is the jump hint. Standing still at the board for the first 3.2 s gets the thumbs-up; moving cancels it | The plan asks for rotation; Replay alone would hide five of the six from most players. Walking straight through the board's zone takes 0.55 s, which is not long enough to read anything. 3.0 s is still short for the longest joke (19 words); stopping at the board keeps it up as long as you stand there. |
| Scalp gag | The pull-down screen is at tiles 104.5 to 112, just before the attendance station. Walking under it runs AUTOFOCUS for 0.7 s, then SCALP for 2.6 s with a shine on his head and the caption "No tengo pelo." Once per attempt, not again after a respawn | The plan puts it in beat 3, after the station. It sits before the station so its caption does not land on top of the checkpoint caption. Moving it is one pair of numbers in `src/level.ts`. |
| Cart lines | A cart that bonks into furniture gets a chalk force arrow pointing away from what it hit; the first such bonk in view is captioned "Finally. A physics problem." The first cart shows NO SIGNAL while stopped. Later carts show INPUT?, captioned once. Both captions are said once per attempt and only for a bonk in view. A cart that stops at the open end of its lane gets braking marks, no arrow | The arrow and screen are drawn only while the cart sits stunned, so they also mark the safe moment. The INPUT? screen is centred over the cart, then slid sideways until it is 2 px clear of the table or counter the cart stopped against, so it never covers an edge you can land on. Arrow, pips, and screen never overlap a table, counter, ledge, or plume (checked in the unit tests, in both languages). |
| Words on equipment | NO SIGNAL, AUTOFOCUS, SCALP, INPUT?, and SIGNAL OK are drawn with a small pixel font inside the canvas and are translated (SIN SEÑAL, AUTOENFOQUE, CALVA, ¿ENTRADA?, SEÑAL OK). Each also has a caption in the page text | The only canvas text in the game. Everything else a player reads stays in the page, where it scales and can be read aloud. |
| Not built from the plan's gate 3 list | The optional joke variants, the "Lock in" line, and the alternate selfie line | Left out to keep one clear version of each gag for the first playtest. |

## The longer level and the life bar

Asked for after the first published build: a longer first level with more enemies, challenges, and hazards, a life bar, and a reason for the goggles.

| Choice | Value | Why |
| --- | --- | --- |
| Life bar | Three segments. A hit costs one, knocks him back (a 150 px/s pop and a 110 px/s push away from what hit him), and gives 1.5 s in which nothing can hurt him. The hit pose shows for 0.3 s; he can steer the whole time, so a held direction soon overrides the push. The hit that empties the bar is a wipeout: one extra life spent and a respawn, as before | One mistake no longer sends him back to a station. 1.5 s is long enough to walk out of a plume or off a spill. |
| Showing it | Three boxes in the HUD labelled "Life": filled or hollow, and the last one turns amber. During recovery he has the same steady outline the goggles' recovery used, and the HUD chip says "Recovering" | Filled against hollow reads without colour. Nothing flashes. |
| Stations | Two, at tiles 120 and 280. Each refills the bar and is the respawn point from then on. The second is drawn with two check marks and says "STILL PRESENT" | With one station the second half of a level this long would be replayed from tile 120. |
| Staticling | A walking ball of static, 18 by 16 px, 34 px/s, turning at the ends of its own stretch of floor, table top, or shelf. Touching it from the side or below costs a segment. Landing on it grounds it for the rest of that life: it goes flat and grey under an electrical ground symbol, and he bounces. No points | The level's first enemy you can beat with the jump you already have. It is short enough to tap-jump. |
| Bunsen burner | Stands on a table top. 1.3 s off, 0.6 s with a small blue flame and marks stacking up to the height the flame will reach, 0.8 s lit: a flame 10 px wide and 40 px tall. Only the lit flame hurts, and it is drawn as exactly the rectangle that hurts | A vent for the table tops, on a shorter cycle, and low enough that a full jump clears it. |
| Spill | A purple puddle on the floor, two or three tiles wide, with no stripes around it. A tipped flask, beaker or broken beaker (chosen by the spill's id) lies in its far end so it reads as a chemical spill; it is scenery inside the puddle's width, and the hurt strip is unchanged. The hall's wet floors get the same glassware. It hurts whenever he stands in it. A tap jump clears two tiles; three need a held jump | The only hazard with no timing at all: it teaches the two jump lengths. Purple, so it is not mistaken for vent gas. |
| Spill instruction | The first puddle is 13 tiles past the second station, about 1.2 s at a run, and the station's line lasts 2.6 s. So from tile 286 the spill instruction ends that line and takes the caption lane: the stamp has 0.6 s, then the instruction has 0.6 s before the puddle | Found in review: holding Right through the station reached the puddle with the refill message still covering how to jump it. |
| Order | Staticlings alone in beat 5, then the second station, then spills and burners in beat 6, then every threat together in beat 7 and the sprint | One new thing at a time, each with its own caption, before they are combined. |
| Atoms and lives | 40 atoms, so an extra life at 10, 20, 30, and 40 | Kept the plan's one-per-ten rule rather than changing the numbers on the card. |
| Bell | 3:00 of play (was 1:50) | The scripted player needs 54 s for a level it used to clear in 29 s. |

Where this departs from `ZornScience-Revised-Game-Plan.md`, which was not edited: the plan gives Level 1 one hazard and one enemy, makes every unprotected hit a wipeout, and lists 25 atoms. The designer's request overrides those three. The plan's "first clear near two minutes" still fits.

Things considered and left out: a pickup that refills the bar (the stations do that), points for grounding a Staticling (it would make the zero-atom run score), and any new control.

## The sprite pack

The bitmap art is the ZornScience Level 1 sprite pack: generated artwork prepared as game-sized PNGs, supplied by the designer. Three sheets and three close-shot frames from it are in `src/assets/`; `src/pack.ts` holds the frame rectangles from the pack's manifest. The pack's own README is not in the repository because it links to a private library.

- **Density.** The pack is drawn one sprite pixel per logical pixel of the 480 x 270 view. The canvas is 960 x 540 with a 2x transform, so every sprite pixel is a clean 2 x 2 block, positions are whole logical pixels, and the page scales the canvas with hard pixel edges. Only on a screen where a logical pixel is under two screen pixels and not a whole number of them does smooth scaling take over.
- **Used as shipped:** Mr. Zorn's three close-shot frames in the scenes, atoms, goggles, mug, the four cart states, grate, wisps, window, wall cabinet, periodic table, ceiling light, plant.
- **Fitted to the collision boxes.** The pack's table is 92 x 32 and the level's tables are 80 x 32, so 12 plain columns come out of the middle of the top. Counters are 96 and 64 wide against the pack's 80, so plain door columns are repeated or dropped, and the kick-board is left off to make 48 px. The stool is 18 x 22 against a 32 x 16 box, so it is widened into a low bench and shortened in the legs. The top edge of each is exactly the collision top. The long counter along the back wall is the same cabinet cut down to waist height (a thinner worktop and two shallower drawers), so it no longer stands as tall as he does.
- **Changed for readability.** Each atom gets a one-pixel dark edge so it reads on the wall, the cabinets, and the windows. The active plume is the pack's cloud over a solid column of gas with a dark two-pixel edge, so the whole damaging rectangle is drawn, for the tall vent too. The back counter, wall cabinets, windows, periodic table, and plants are mixed toward the wall colour so they sit behind the furniture you can stand on, which keeps full colour and a floor shadow. The floor strip drops one border column so repeats meet on a single grout line.
- **Not in the pack, drawn in code to the same pixel size:** wall shelves (the table's worktop on brackets), the attendance station, the exit door, the warning chevrons, the worn-goggles overlay, and the Coffee timer pips.
- **Stand-ins waiting for pack art:** the Staticling (two walking frames, 24 x 20, and a flat grounded one, 24 x 9), the ground symbol, the Bunsen burner (12 x 9), its blue warning flame and lit flame (10 x 40, two frames), and the spill (two frames, 9 px tall, any width). I drew these in code to the pack's pixel size. They are the plainest things in the room.
- **Not in the pack, drawn in code at finer detail:** the joke props on the wall (board, eye posters, candy jar, pennant, BRAIN BREAK card, black belt, pull-down screen) and the equipment screens. Their thin lines are half the width of a sprite pixel. The cutscene objects (satchel, lunch bag, demonstrator, Brassman, portal, lockers) are still flat blocks.
- **Left out:** `vapor-puff` is not used by anything yet, so it is not shipped. The pack's 30 px character sheet is no longer shipped either.

## Mr. Zorn at 60 px

The pack draws him 30 px tall for play and 90 px tall for close shots; the furniture and scenery were drawn for a figure about 60 px tall. He now plays at 60 px.

- **The frames are stand-ins.** `src/assets/zorn-sheet-60.png` was made from the pack's own frames. Standing, jumping up, and the two selfie frames are the 90 px close shots reduced to two thirds. Running, falling, the hit, and the thumbs-up exist only at 30 px, so those are enlarged to twice the size, sharpened, and given a dark edge. The enlarged frames are softer and a little heavier in the head than the reduced ones, and the difference shows when he starts to run. The second standing frame is the first with the upper body moved down one pixel.
- **What drawn frames need to be.** One PNG, 384 x 240, transparent background, a 4 x 3 grid of 96 x 80 tiles in this order: idle 0, idle 1, run 0 to 3, rise, fall, hit, thumb, selfie, selfie lowered. He faces right, stands 60 px tall, with the soles of his shoes on row 69 and his centre line on column 48. One sprite pixel per pixel, hard edges, no partial transparency. A file like that replaces the stand-in with no code change; only the small table of head positions in `src/zorn.ts` (used for the goggles and the scalp shine) may need new numbers.
- **What moved in the level.** Atoms and the mug float 74 px above the surface under them (they were 42), which is a short hop over his head. The goggles sit at chest height. The exit door is 64 px tall. The shelves over the first cart lane, the vents shelf, and the sprint were moved one tile further from their tables. The reagent racks were re-spaced so the table at the far end of that lane is four tiles clear of the last shelf, which pushed everything after it six tiles to the right. Three atoms before the table at the end of the first cart lane moved half a tile left so a plain jump onto the table does not collect one.
- **What did not change.** Run speed, jump height and timing, coyote time, jump buffer, every hazard's size and timing, the atom counts per beat, and the furniture heights (stool 16, table 32, counter 48).

## What I would look at first when you play

- **Difficulty is untested by a person.** The scripted player clears in 54 seconds with perfect timing and without being hit. That says the level is possible, not that it is fair.
- **Whether three segments is the right number.** With the bar, the two stations, and three extra lives, a player can take at least twelve hits before Game Over, more if a station refills a part-used bar. That may be too forgiving for the first half and about right for the mix. It is one constant (`health`).
- **Whether the new threats are fair on sight.** The Staticling is 16 px tall beside a 60 px man and the burner is smaller still. Check both at arm's length on a phone. The spill's stripes are thin.
- **The knock-back can push him into a second hazard.** He cannot be hurt again for 1.5 s, but he can land in a spill or off a table. Check the bench row.
- **Landing on a Staticling bounces him 250 px/s upward**, a little less than a jump. On the Staticling table that bounce can carry him off the far end.
- **The Spanish is my own translation.** It needs a read by a fluent speaker, in particular "tropiezo" for wipeout, "tramo" for a segment of the life bar, "descargado a tierra" for grounded (the English pun on being grounded does not carry over; the Spanish line is "Te quedas sin carga"), "timbre de entrada" for tardy bell, "Tomen buenas decisiones," the six jokes (puns rarely survive translation; "sin carga" and "más grados" happen to), and "CALVA" for scalp.
- **Whether the jokes land is untested.** Gate 3 asks for three things on a muted phone held upright: the cart's bonk reads as a recovery, the INPUT? screen reads as the cart's problem and SIGNAL OK as the fix, and the eye-roll reads as a response to the joke. Only a person can say.
- **Mr. Zorn's gameplay frames are stand-ins.** See "Mr. Zorn at 60 px". The level is tuned for the new size, so drawn frames can replace them without touching the layout.
- **There is no jumping under a shelf.** He fits beneath every shelf but his head is 10 px (lower shelves) or 26 px (rack shelves) from the underside. Before the rework a cart could be hopped under the rack shelves; now it cannot. The scripted player crosses every cart lane by timing alone, so the level is possible, but check whether the reagent racks' lower lane still feels forgiving. If it does not, the fix is fewer or shorter shelves over that lane.
- **Three proportions are still off.** The counters you can stand on are 48 px, chest height on him, because they are the step up to the 96 px shelves. The cart is 26 px, about knee height; making it taller means a taller hazard to jump. A full jump is 68 px against his 60 px, so he looks less springy than he did at 30 px.
- **Stepping off a table or counter toward a shelf brushes the shelf's end** for three to five frames (under a tenth of a second) before he drops below it. Moving the shelves a fourth tile away would remove that and leave the detour jump only 14 px of spare reach.
- **Atoms are told apart by size and colour now, not ring count.** Main-route atoms are small and blue, detour atoms larger and gold; the hint text says so. Check that the size difference alone is enough for someone who cannot tell the colours apart.
- **The exit scene has no close-shot thumbs-up.** The pack's close shots are idle, selfie raised, and selfie lowered, so "Let's go!" plays over the idle frame and then the selfie. The cart beside him in that panel is the gameplay sprite enlarged three times, so its pixels are three times the size of his.
- **A quick Right tap during a scene can be missed** if it is shorter than one frame. Jump and the Skip button are not affected.
- **Captions can now run a few seconds behind the action** when two things happen close together. Check that "Safety Goggles on: a blue segment on the life bar. They take the next hit." after the attendance stamp reads as helpful, not late.
- **On a phone held sideways, the cards are laid out wide and tight** to keep the button on screen. Check that the text is still comfortable to read.

## Measured at 60 Hz

From `npm run measure`, which runs the real simulation. Movement is unchanged from the movement test; the wider body does not change these figures.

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
| Table or counter to upper shelf (detour) | 48 px | 48 px | 20 px | 78 px | 30 px |
| Shelf to shelf (detour) | 0 | 32 px | 68 px | 102 px | 70 px |

Every jump works from a standstill. The tightest are the 48 px climbs onto counters and shelves, with 20 px of spare height, and the jumps from a table or counter to a shelf, with 30 px of spare reach. Missing a detour jump drops you onto the main route below. Under a shelf a jump is stopped after 10 px (lower shelves) or 26 px (rack shelves), which is not enough to clear a cart.

Scripted clears, from the unit tests and repeated in the browser:

| Route | Atoms | Score | Time | Extra lives at the exit |
| --- | --- | --- | --- | --- |
| Ground route, with the Coffee | 0 | 0 | 54.3 s | 3 |
| Main route, without the Coffee | 25 | 2,500 | 54.3 s | 5 |
| Every detour, without the Coffee | 40 | 4,000 | 54.0 s | 7 |

None of the three is hit at any point: at each safe spot the scripted player rehearses the stretch ahead on a copy of the game and waits until it can cross untouched.

## What was verified, and how

**Deterministic tests (`npm test`, 228 tests).** These call the same 60 Hz step the browser runs.

- Vents and carts: timing, the warning, damage only during the charge, the cart stopping at lane ends and tables, its direction never following the player, and no sound events from a cart far outside the view.
- Life bar: a hit costs one segment with no life spent, the knock-back and its direction, no second hit during recovery, the third hit a wipeout, the bar refilled by a respawn and by each station, the goggles and the Coffee spending no segment.
- Staticlings, burners, and spills: patrol limits, grounding from above and a hit from the side, a grounded one harmless and awake again after a respawn, the burner's three phases with only the lit flame hurting, a tap jump clearing a two-tile spill and a held jump a three-tile one.
- Atoms and lives: 100 points each, +1 life exactly at every tenth atom, nothing counted twice after a respawn or on backtracking.
- Goggles: one hit absorbed, no life spent, the recovery window, the pickup returning after a respawn.
- Coffee: 480 protected steps, no life or goggles spent while it lasts, expiry, no second mug after backtracking or a respawn, a fresh mug on a new attempt.
- Three respawns, then Game Over on the fourth wipeout with no bonus lives. Entrance and station respawns, the second station taking over from the first. Hazards reset on respawn.
- Retry, Replay, and Restart: full reset, including the checkpoint.
- Scenes: nothing is simulated while one shows, a held Jump or direction does nothing, a fresh Jump skips, the Skip button is ignored for the exit scene's first quarter second and works after it, skipping does not repeat the previous step's events, watching and skipping give the same result, the clear is recorded once.
- Captions: replacing, waiting, order, the three-message limit, dropping a waiting message that is no longer true, and a message giving way to a hint that has to be read first.
- The bell: once at the exit, or once at 3:00 of play, and the exit caption carrying the bell cue only in the first case.
- A record saved by the first published build (28.48 s, 25 atoms) is not counted on this course and is left on the device unchanged; the first clear here is a new best.
- Bests with storage working, with storage throwing, with reads working but writes failing or silently dropped, and with stored junk. English and Spanish tables have the same keys.
- Layout rules: 25 + 15 atoms, the per-beat split, the two stations each 20 to 45 percent of the way along, a safe place to stand at each respawn spot, each new threat introduced alone and in order, no Staticling or spill under a shelf, standing room beside every burner, every atom a short hop above his head, room to walk under every shelf, no shelf overhanging furniture he stands on, every jump inside the measured reach, pickups where the plan puts them, captions covering the whole level.
- Three full scripted clears with no hit taken: zero atoms, the 25 main atoms, and all 40.
- Jokes and art: the joke rotates per attempt and holds through a respawn, the joke staying up 180 steps for a player who walks straight past (stopped by the stool, or jumping on), the eye-roll falling inside that time, thumbs-up timing, the scalp and cart lines said once per attempt, a full run through the game matching the same run on the bare simulation (player state compared every 50 steps, and the finishing step), no wall prop drawn over furniture, ledges, plumes, cart lanes, atoms, or pickups, cart marks and the INPUT? screen clear of every table, counter, ledge, and plume at both ends of each lane, every equipment word drawable by the pixel font and fitting its screen in both languages, and the furniture art coming out exactly the size of every table, stool, and counter box in the level.

**Headless Chromium against the built files (`npm run check:browser`, 271 checks, all passing), served from `/zornscience/level-1/`.**

- Delivery: every request stays under the nested path, the server answers 404 outside it, the cold load is 200,946 bytes uncompressed in nine requests, six of them the sprite sheets (limit 3 MB), no console errors or warnings on any page, apart from the browser's own line for each request the next check blocks on purpose.
- A sprite sheet that does not load: with the request for Mr. Zorn's sheet aborted (1280 x 800, English) and then the prop sheet (320 x 568, Spanish), the game does not start and nothing is drawn; a card says so in both languages and fits the small phone without scrolling; Right, P, Escape, R and Tab do nothing behind it; Try again asks only for the missing sheet, shows Loading while it waits and ignores a second press; once the request is let through, Enter or a tap on the button starts the game from the entrance or the opening scene, and Mr. Zorn is drawn and walks.
- Keyboard, 1280 x 800: the opening scene watched to the end, skipped by mouse, by a held Jump key, and by Space on the Skip button; pausing a scene; backtracking for an atom; entrance and checkpoint respawns; control back 0.50 s after a hit; goggles picked up under the attendance caption, with their caption shown after it; a caption not used up behind the pause card; four wipeouts to Game Over (captioned "Life bar empty. No extra lives left.", not as a life spent) and Retry Level; a Skip press on the first frame of the exit scene ignored; goggles; Coffee through a pause and a hidden tab; the shielded hit; the exit with zero atoms while holding Jump; results card contents; Replay; language switch and memory; focus moving to and from cards; Tab and Shift+Tab staying on the pause, results, and Game Over cards with nothing behind them focusable; the bell caption on an early clear and on a late one.
- Life bar and new threats, 1280 x 800: three full segments at the start; a plume costing one segment with no life spent, the hit pose, the Recovering chip, and the explaining caption once per attempt; no second hit during recovery; the amber last segment; the emptying hit a wipeout and the bar full after the respawn; the goggles as a fourth round segment that goes first; a Staticling patrolling, grounded by a landing with its caption, harmless afterwards, awake again after a respawn, and costing a segment from the side; a spill costing a segment; a burner safe beside it and while it warns, and costing a segment when lit; the second station's own caption, its refill, and the respawn there; Right held from the second station to the first puddle, in English at 1280 x 800 and in Spanish at 320 x 568, with the station's line up for 35 steps and the spill instruction up for the 39 steps before the puddle. At 320 x 568 in Spanish the bar with the goggles segment and both chips fits the two status rows without moving the playfield.
- A device that already holds the published build's record: the first clear of this course shows its own time as the new best, shows nothing of the old record, and leaves the old record in place under its own key.
- Three full keyboard clears (0, 25, and 40 atoms) with the exit scene watched once, skipped by mouse once, and skipped by keyboard once. Each matched the same route run with no page at all, step for step, and extra lives were 3 + one per ten atoms on every frame of the 40-atom run.
- Touch, 360 x 740 and 320 x 568 portrait and 740 x 360 landscape: layout fits with no scrolling, pads and buttons at least 48 CSS px, no clipped labels in either language, two thumbs at once, sliding between LEFT and RIGHT, cancelled touches, app switch, toolbar by touch, the opening skipped by the JUMP pad and by the Skip button, full clears through the touch pads at each size, cards fully on screen.
- Jokes and art, 1280 x 800: the joke caption at the board in both languages, a different joke after Restart, the eye-roll and thumbs-up and its cancel by moving, Right held from the entrance with no jump (controls hint, then the joke for 180 steps with the eye-roll under it, then the jump hint at the stool), NO SIGNAL then AUTOFOCUS then SCALP with its caption once and not again after a respawn, the physics line on the first bonk in view and not on later ones, INPUT? once, SIGNAL OK in the exit scene, and the cost of drawing a frame (0.3 ms of drawing commands in headless Chromium, which is not a phone). Stills with the colour removed were saved for the vent warning against the plume and the cart warning against the stunned cart; I looked at them and the shapes differ, but that is one reader on a monitor.
- Storage blocked: the level completes twice, the card shows "Best so far" with the note that bests cannot be saved, a slower second run keeps the first run's time, the longer card fits 320 x 568, 360 x 740, and 740 x 360 in both languages without scrolling, Replay and the language button still work.

**How that input was produced. None of it is a person.**

| Label in the check output | What it is |
| --- | --- |
| keys, mouse | Key and mouse events synthesized by the browser automation layer |
| multi-touch | Emulated touch points through the DevTools protocol, one id per finger |
| bot | The scripted player running inside the page, pressing the game's own key and touch-pad handlers with dispatched DOM events. Full clears use this |
| dispatched | Hidden tab, focus loss, single-finger cancel, and the presses made inside a lockout (first frame of the exit scene, of the results card, and of the Game Over card) are events the script fires, not real system behaviour |
| placed | For hazard, pickup, and exit checks the player is put in position with the `?debug=1` hook instead of walking there. Checks about a wipeout also set the life bar to its last segment with the hook first |

**Not checked at all.**

- A real phone and a real school laptop: thumb reach, palm contact, glare, the feel of the jump, real frame rate.
- Safari, iOS, Firefox, and Chromebook builds of Chrome. Only desktop Chromium was run.
- Whether the art reads on a real screen in daylight, whether the sprites look right at a phone's real pixel density (the 360 px captures were emulated at 2x, where the picture is smoothed), and whether any joke is funny.
- Whether the sounds are pleasant or even audible. The game starts muted; the sound code ran without errors and nobody listened to it.
- A real 3:00 wait in a browser. The late-bell check moves the clock to just before 3:00 with the debug hook; the full wait is covered in the unit tests.
- Notch and home-bar insets, screen readers, and sessions longer than a few minutes.

## Device checklist

Run `npm run build`, then `npm run preview:lan`, and open the printed address. Use a private window on the second pass to see the first-visit state.

School laptop, keyboard:

1. The opening scene shows four panels with captions and a Skip button. Watch it once. Reload and skip it with Space.
2. Clear the level without trying for atoms. The exit should work and the results card should show Score, Atoms, Time, Wipeouts, and Replay.
3. Stand in a vent on purpose. The first two plumes should each cost a segment of the life bar and knock you back; the third should put you back at the entrance, or the last attendance station, in about half a second with one fewer extra life and a full bar.
4. Watch one cart: amber lens and lane arrows, charge, bonk. Was the warning long enough? Can you tell the charge is the only dangerous part?
5. Take the goggles: a fourth, round, blue segment should appear on the life bar. Take a hit: that segment goes and the other three stay.
6. Hop for the Coffee and walk through a plume. Does the outline make the 8 seconds clear, including the last 2?
7. Lose all lives on purpose (twelve hits). Game Over should offer Retry Level and start you at the entrance with 3 extra lives and 0 atoms.
8. Press ES. Read the Spanish, the jokes included.
9. Stand at the Joke of the Day board for three seconds. Do the posters seem to be reacting to the joke? Press Restart: the joke should change.
10. Walk under the pull-down screen before the attendance station. Is AUTOFOCUS then SCALP readable, and is it funny or just odd?
11. Past the reagent racks, meet the first Staticling. Jump over one, land on one, and walk into one. Is it clear which of those hurt? Does the grounded one read as finished?
12. On the bench row, watch a burner through one cycle. Is the blue flame enough warning? Jump a small spill with a tap and a wide one with a held jump.
13. Play the last two beats without stopping. Is "everything at once" hard in a good way, or just crowded?

Phone, portrait, two thumbs, sound off:

1. Does the whole page fit with no scrolling, with the pads under your thumbs?
2. Hold RIGHT and tap JUMP for the first atoms. Does a tap versus a hold feel different enough?
3. Skip the opening with the JUMP pad, and the exit scene with the Skip button.
4. Switch to another app mid-run and come back. It should be paused, and the clock should not have moved.
5. Can you read the captions, tell a small blue atom from a larger gold one, and see the vent chevrons and the cart's lane at arm's length?
6. Turn the phone sideways and finish a run. Is the results card readable?
7. With the sound off, watch a cart bonk into a table. Does the chalk arrow read as "it hit something and is stuck for a moment"? On the second cart, can you read INPUT? at arm's length?
8. At the exit, does SIGNAL OK ✓ read as the fix for the INPUT? screens you saw earlier?
9. Is the life bar readable at the top of the screen while you play, and can you tell a full segment from a spent one without relying on colour?
10. Can you see a Staticling, a burner's warning flame, and a spill at arm's length?

Anything that felt unfair, unclear, or too small is what the next round should fix.

## Two classrooms and the prep area (Dec 7, 2026)

Asked for after the Dec 7 playtest: the stage should look like two classrooms with a teacher prep area between them, the second classroom the dark one with the Bunsen burners, and the HDMI switches spread through the stage with the last one by the exit and none in the dark classroom. Collision, hazards, atoms and checkpoints are where they were; the rooms are scenery.

| Choice | Value | Why |
| --- | --- | --- |
| Rooms | Classroom 1 (room 214) to tile 215, the prep area (room 215) from 216.5 to 286, classroom 2 (room 216) from 287.5 to the exit. Open doorways with blue frames at tiles 215 and 287.5, from art prompt 15 (`room-doorway.png`, same cutter); the room number is drawn in the game font on the art's blank plate | The Staticling beat and the second attendance station fit inside the prep area, so no gameplay moved. |
| Prep area | No windows or back counter. Fume hood with a mini hoop, two 3D printer tents on a drawer cabinet, the chemical storage door, the peg rack over the sink, the desk under two shelves of binders. Art prompt 14 (`sprite-packs/level-1/prep-area-sheet.png`), cut by `python3 -I scripts/cut-prep.py` into `src/assets/prep-sheet.png`, drawn by `src/prepart.ts` and washed toward the wall like the back counter. One scale for every piece: the doorway opening is 56 px wide | The art was made from the designer's photos; the photos are not in the repository. No brand names. |
| Lights out | Tiles 291.25 to the end of the level (503): from the side of classroom 2's doorway all the way to the exit (Nick, Dec 10: no lit stretch before the door). Drawn as a cool palette, not an overlay: black wall, teal ceiling, floor, counters, cabinets and windows (`src/tint.ts`) | All three burners are in the unlit stretch. Switch 3, the exit door, hazards and pickups are drawn in their own colours on top, and switch 3 has a goal pointer. |
| Seeing in the unlit room | Only the room is recoloured. Burners, flames, vents, spills, carts, Staticlings, atoms, pickups, the switches and Mr. Zorn keep their own colours, so the warm flames stand out on the cold room | Replaced the darkness overlay (Dec 7, Nick): it redrew a full-screen shadow layer with a dozen soft lights every frame and dropped that room to about 20 fps on a 6x CPU-throttled test, against about 53 in the lit rooms. The palette swap costs what drawing the room normally does: about 50 to 57 fps in the same test. Each sprite's teal copy is made once, the first time it is drawn. |
| Walls between the rooms | At each doorway a full-height wall stands in front of Mr. Zorn: the doorway art's sides and head (with the room plate), the partition above it up through the ceiling, and the sides carried down to the floor he walks on. He walks through the open door in it (Nick, Dec 7). Atoms by a doorway are drawn again over the wall | No Staticling patrols, hazard or checkpoint sits behind a wall side (tiles 211-219 and 284-291). Where the wall covers Mr. Zorn it fades to 30%, so he never vanishes if he stops behind it (owner review). The wall is scenery: a jump at the doorway passes behind it. |
| HDMI switches | Switch 1 under the first classroom's projector screen (tile 111, from the floor), switch 2 in the prep area over the bench at 244.5, switch 3 over the last counter by the exit (488). Any order, no time limit; each stays switched after a wipeout. Every switch still to hit has the amber frame | A 12 s window cannot span the stage, and backtracking for a skipped switch 1 would be punishing. The HUD chip counts switches from the first one on. |
| Projector screen | 56 px tall (was 66) | Its bottom edge now clears switch 1's number tag. |
| Missed switch | Near the exit and at the locked door, the hints only name switches still to hit: "Door locked. HDMI switch still to hit: classroom 1 (screen)." The HUD chip reads "HDMI 2/3 · left: …" with the same places. A hint about one switch (prep bench, last counter) is not shown once that switch is done | Found in review: skipping switch 1 sent the player to switch 3, which was already done, 386 tiles from the one missed. |

## December 10: simpler play (Nick's phone playtest)

| Change | Detail |
| --- | --- |
| Messages | Only the bell, tardy, Game Over, a challenge finished, the jam cleared, the Brassman's capsule lines and, at a locked exit, what is still to do are written during play. They show in a banner over the top of the picture (`#caption.play`), so the page never moves. Hints, gag lines, pickups and checkpoint lines are no longer captioned; their sounds still play. The spill instruction above is gone with them. |
| Goal pointers | A yellow arrow bobs beside or over each target still to do (`src/goals.ts`, `drawGoalPointers` in `src/render.ts`); with none in view, one arrow at the edge points to the nearest. Goals only, never hazards, nothing on the floor. |
| Objective card | One line. The HDMI card still names the three places. |
| Results card | Title, stamps, the atom and score count, buttons. |

## The physics teacher on the lab table (Dec 18)

Nick asked for the physics teacher from his sprite atlas to walk on a table in the science classroom.

- Source: `sprite-packs/level-1/physics-teacher-atlas.png` (1448 x 1086, a 4 x 3 grid of 362 px cells, all facing right). `python3 -I scripts/cut-physics-teacher.py` box-shrinks each cell to Mr. Zorn's density and writes `src/assets/physics-teacher-sheet.png` and `src/physicsteacherpack.ts`: twelve 64 x 64 frames, feet on row 62, about 59 px tall.
- He paces table T2 (tiles 45 to 50, the table after the second stool in the first classroom), turning 0.875 tiles in from each end so his feet never leave the top. The loop (`src/physicsteacher.ts`): chalk, walk right, dynamics cart, present, walk to the middle, pendulum, walk left, Newton's cradle, wave (two frames), stand. About 17 s.
- He is scenery like the phone students and Mr. Hoyt: drawn after the furniture and before anything in play, no collision, nothing reacts to him. Mr. Zorn can stand on the same table and is drawn in front of him. His sheet loads beside Level 1's but is not part of its set (`SCENERY` in `src/pack.ts`): if it fails to load, Level 1 starts anyway and he is simply not drawn (browser check "physics teacher art fails").
- Not confirmed with Nick: the table, the pose order, and whether he should react to Mr. Zorn.
