# Level 6 notes: Full Court (the gymnasium)

Built and checked on December 6, 2026, on top of Levels 1 to 5, from `LEVEL-6-OUTLINE.md` and the Level 6 sprite pack. Nobody has played this level. Every run described here was automated, and the art was judged from screenshots.

## What is in the build

- Seven beats, 5,520 px long (345 tiles), from the office's service door to the backstage door. One screen high.
- 44 atoms: 32 blue on the main route and 12 gold. All 44 can be taken in one run (the Gold stamp needs that), and a scripted run does it.
- 5 ball launchers (B4 and B5 are twins on one span, 1.5 s apart), 20 bleacher tiers (one-way tops at 52, 104 and 136 px), the scoreboard balcony, 5 pull-out bleachers, 7 Staticlings, 2 check-ins, 1 Coffee.
- **The ball launcher.** It hangs on a stand with its barrel 120 px up and fires toward him. The ball's place is a formula of the clock, as the outline gives it: it leaves the barrel at the top of an arc, touches the floor 64, 192 and 320 px out, and drops into a catch net 384 px away as the next one leaves. The launcher shows its amber warning frame for the last 0.6 s before a shot, and each ring lights 0.6 s before its landing. Two painted boxes (128 and 256 px out) are where the ball is always over his head. A respawn does not move the ball.
- Story: an arrival scene of two panels (the gym through the office door with a launcher running; boot prints across the court) and an exit scene of two panels (the BACKSTAGE door; stage lights coming up as he steps through).
- One caption line for the first launcher warning. Warning lamps and lit rings are a steady amber for the whole warning, never flashing. Simple sounds for the warning, the shot and each bounce (sound is off by default).
- Level 5's results card now offers Next level into the gym. This level's card offers Replay and Back to Level 1, and says the auditorium is not built yet.
- English and Spanish throughout. The Spanish is my translation and has not been read by a Spanish speaker.

## December 18: three hoops to score (the unlock challenge)

Nick asked for a gym objective that has to be done before the level can be finished, and picked "shoot hoops". The doors to the Field House stay locked until he has scored three hoops on the wall.

- **Where.** Each hoop hangs over a piece of floor that every route crosses, including the running-track route, which comes down there: 124 (just before the scoreboard balcony), 188 (where the track comes down past the second launcher), and 239.5 (past the equipment room, before the second check-in). None of them is over a launcher's span, a Staticling's patrol, a tier, the track, or a pull-out. Jumping straight up under one does not pick up a floor atom.
- **How.** A full jump straight up into the net scores it. Standing under it or a short hop does not. Hoops can be scored in any order, and a scored hoop stays scored after a wipeout. A scored hoop keeps a ball sitting in its rim.
- **Why not near the door.** A hoop by the door would have opened the lock right next to the Brassman, so he would bolt without his turn. All three are well behind the door, so the chase plays as usual.
- **What the player is told.** The stage card says "Score 3 hoops: by the balcony, where the track comes down, past the equipment room. Jump up into each net." The HUD chip shows Hoops n/3. Goal pointers hang over the hoops still to score. Each hoop's caption reads "A hoop still to score" until it is scored. At the locked doors, the caption names the hoops still missing. When the last one goes in, the caption lane says "Three hoops. The doors unlock."
- **Scenery.** The three faded wall hoops (28, 122 and 240) are gone, so every hoop on the wall counts. The catch nets at the ends of the launcher spans are the same hoop art on a post. They are not targets.
- The gym was the last stage without an objective, so every stage card now waits for a press. The unit test for a stage without an objective now removes the gym's objective for that test, and the browser check now looks for the gym's objective on its card.

## Where this departs from the outline

1. **A third tier height, 136 px, for the high roads.** The outline has tiers at 52 and 104 only. A ball's top edge reaches 128 px, so a high road at 104 px would be hit. Top tiers and the two pull-outs over beat 6's span are at 136 px.
2. **The high roads end in the boxes.** Walking off T5 lands in B2's far box, T6 in its near box, T11 in B3's far box (tested to within 8 px). Walking off T12 lands past B3's barrel. The outline says this for beat 4; I did it in beat 6 too.
3. **Rule 6 cannot hold as written.** A pull-out is 62 px wide and a box 48 px, so a pull-out cannot sit "wholly above" a box. Each one is centred over its box instead (tested to 1 px).
4. **The ceiling is out of sight.** A full jump from a 136 px tier would hit the top of a one-screen room, so the gym's ceiling is 80 px above the view. On those jumps his head goes up to 38 px off the top of the screen for a moment. The other way out was a taller room whose view climbs with him, which would hide the floor and the balls while he is on the high road. If the moment off-screen reads badly in play, that is the alternative.
5. **Atoms moved so all 44 fit in one run.** With main atoms in every box under a high road, a player could not take both the box atoms and the gold above them. So beat 4's far-box atom is on the observation tier instead, and beat 6's two box atoms are on its steps and the floor before them. Boxes in beats 2 and 7 keep their atoms. The equipment room's gold sits at the far end of each high step, a hop up, so the zigzag through the room does not take it by accident.
6. **Which cue to teach.** From a box, "go the moment the ball passes over your head" is safe with one launcher or two, and both captions (the first span and the twins) now teach it. The first draft said "go as it lands behind you", which a review showed gets hit at the twins; a test now proves that, and another that the captions say the overhead cue. From before a span, setting off the moment a ball drops into the net gets clipped by the twin's ball by 1 px; setting off as a ball bounces on the ring nearest you is safe, and rule 2's test uses that.
7. **Rule 7, before a span.** From the safe spot before a span the launcher is off screen: the span is 384 px and the camera looks 56 px ahead, so 480 px does not reach the barrel. From both boxes the barrel, all three rings and the other box are in view (tested). The warning sound and its caption now fire when any part of a span is in view, not only the barrel.
8. **Check-ins (a rule change for every level).** The balcony check-in is stamped only from the balcony, as Level 3's upper ones are, and only over it: a jump from the floor past its right edge does not stamp it (a check-in can now carry the right edge of its surface). Before this change, a player who walked under it never got the floor check-in after it either. Now a missed upper check-in no longer holds back the next one. That also applies in the galleria.
9. **Pull-out timing.** X3 comes out 1.4 s after X2, and P2 1.4 s after P1, so each can be crossed in one cycle. The first offsets I wrote had the sign the wrong way round.
10. **The catch net is the pack's basketball hoop on a post.** The pack has no net. It is drawn behind the tiers.
11. **Small things.** Z1 and Z3's patrols are a little shorter, so walking off T2 or X3 does not land on them. The Spanish card says TIROS ACTIVOS, because the pixel font has no Z for LANZADORES. The title "Full Court" is still the outline's placeholder (designer decision 2).

## Choices I made that you have not confirmed

- The bot that takes all 44 also takes the Coffee. The floor-only bot takes neither atoms nor Coffee (in earlier levels the zero-atom run took the Coffee).
- The launcher frame is drawn at the pack's size. Twins are drawn one behind and above the other.

## What the outline asked that is not proven

- Rule 5 is tested walking off the right-hand end of every tier, the balcony and every pull-out at full speed, and when a pull-out retracts under him. Walking off a left-hand end is not tested.
- Rule 7 is tested from the boxes only (see departure 7).
- Whether a person sees a lit ring in time, and whether the boxes read as safe at a glance.

## How dense it is

| | Level 4 | Level 5 | Level 6 |
| --- | --- | --- | --- |
| Length | 392 tiles | 384 tiles | 345 tiles |
| Staticlings | 8 + 1 on a tray | 6 | 7 |
| Timed hazards | 5 grilles, 4 trays, 2 carts | 9 bursts, 7 carts | 5 launchers, 5 pull-outs |
| Scripted clear, no hit | 42 to 48 s | 49 to 56 s | 37 to 47 s |

## What was verified, and how

All of this is automated. None of it is a person playing.

- **Type check and build:** `npm run typecheck`, `npm run build`. Clean.
- **Unit tests:** `npm test`. 550 pass, 38 of them in `tests/gym.test.ts`:
  - the ball's arcs, landings and boxes against the outline's numbers, and that a respawn does not move it;
  - the warning and the rings at least 0.6 s ahead;
  - rule 1, every box for 12 s with one launcher and with two, 6 px either side of centre, plus the observation tier and the balcony with him hanging 19 px past either edge;
  - rule 2, every span crossed box to box from every start time;
  - rules 4 to 8;
  - the check-in change;
  - captions covering the level in both languages within 90 characters, and canvas words inside the font;
  - sizes against the cut frames;
  - three scripted clears (0, 32 and 44 atoms, no hit, the same run every time);
  - the campaign from the office into the gym.
- **Browser check:** `npm run check:browser`, the built game in headless Chromium from the nested path. 552 checks pass across all six levels. For this level, at 1280 x 800 with synthesized keys:
  - the gym opens from `?level=6`;
  - the first warning and its caption are shown from the safe spot;
  - he stands in both boxes of B1, in the twins' near box and on the high road through two shots each without a touch;
  - the door, both exit panels and the results card;
  - both arrival panels and Skip;
  - the scripted player clears all 44 by keys.

  At 360 x 740 with emulated touch:
  - a tier is reached with two thumbs;
  - the main route is cleared by touch.

  The check also covers the gym sheet blocked and then retried, and Level 5 to Level 6 through Next level with lives and score carried.
- **Screenshots** in `test-results/browser-check/` (not tracked). I looked at the spans, boxes, rings, the high road, the pull-outs, the twins and the scenes.

Emulated, not measured on a device: touch, phone sizes, drawing cost. Not checked at all: sound, and whether it is fun.

## Device checklist

Run `npm run play` and open `http://127.0.0.1:4173/zornscience/level-1/?level=6`. On a phone on the same network, `npm run preview:lan` and the printed address with `?level=6`.

1. Watch B1 from before its span. Do the rings and the amber triangle tell you where and when?
2. Stand in a painted box while a ball passes. Does it feel safe, or do you flinch?
3. Cross B2 on the floor, then again on the high road. Did you notice the high road?
4. Jump along the top tiers. Does your head leaving the top of the screen bother you?
5. Cross the pull-outs over the Staticlings and over B3.
6. Cross the twins. Did "go as it lands behind you" work?
7. On a phone: are the lit rings readable at arm's length?

## December 7 revision: bleachers, a running track, two storeys

Nick's playtest note: objects overlapped, and he asked for bleachers and a running track above the floor that he can get to.

- **A taller room.** The ceiling is now 324 px above the floor, and the view climbs once his feet are more than 100 px up (`cameraLift`, a new level setting). From the floor, the steps and the balcony the court stays in view as before; on the upper rows and the track the view shows the deck and the tops of the balls' arcs. His head no longer leaves the screen.
- **The running track** (192 px up) is the new high road: R1 over all of B2's span in beat 4, then a 3-tile gap just past B2's barrel (a fall at any speed lands on safe floor; owner review found a short fall from the first placement landed on a ring), then R2, and R3 and R4 over B3's span in beat 6, joined by the two pull-outs (now at track height, mounted on the wall). Two joggers (Z8, Z9) run laps on it. The old 136 px top tiers (T5, T6, T11, T12) are gone; the track replaces them.
- **Upper rows** (U1, U2, 148 px) are the step from the observation tiers up to the track: up and back from the 104 px row, then up and on.
- **Bleachers.** Every tier is drawn as a pulled-out bleacher section: rows of wooden seats stepping down to the floor, in the shadow behind him, with the seat he stands on in front. Lower rows stand in front of higher ones.
- **Art (Dec 7, round 2).** The bleacher stands and the running track are art prompts 19 and 20 (`sprite-packs/level-6/bleacher-stand.png`, `running-track.png`), cut by `python3 -I scripts/cut-gym-extras.py` into `src/assets/gym-extra-sheet.png`. The source stands are about half as tall as the tiers and one plank short on the two taller, so the cutter rebuilds each at 52, 104 and 148 px with 4, 8 and 11 planks at an even pitch from the source's own top, feet and one plank; a 48 px tier keeps both ends and loses the middle, a 128 px one repeats it. The track is one scale for all pieces (deck and fascia 16 px deep, rail about 18 px over the deck), the middle tiled from gold end post to gold end post; the source's lone bracket is not used. The shared seat plank drawing and the code-drawn rail, fascia chevrons and gussets are gone.
- **Scenery moved off the play structures.** Wall hoops only on clear wall (28, 122, 240); scoreboards high on the wall over the track; pennants from the roof beams; "8 laps = 1 mile" signs over the track; the FAIR VERONA sign away from the PA horn. A test keeps every piece of scenery clear of the tiers, the track, launchers, nets, pull-outs, the exit and each other.
- **Atoms.** Still 44 (32 main, 12 gold). The seven gold atoms that were on the top tiers and high pull-outs are on the track and pull-outs. Main atoms that sat under the track's line moved to where the track comes down (183, 186.5, 300), so all 44 still fit in one run.
- **Ceiling drops.** Z4 and Z6 (equipment room) drop from portals now; Z7 no longer drops, because it is under the track.
- **New font glyphs:** W, X, Z, É, Ú, 0, 4–9 and some punctuation.

Not proven by a person: whether the 3-tile gap and the joggers feel fair, and whether the climbing view is comfortable. The camera lift is one number in `src/gym.ts`.

## December 11 rework (Nick's notes)

- **No landing marks.** The cyan down-arrow plates and the wall lamps over the landings are gone. Nothing on the wall or the court shows where a ball lands or where it is safe. The safe spots still exist in the simulation and the tests (rule 1, rule 2); they are just not painted. The launcher still swaps to its amber warning frame before each shot (Nick did not name it).
- **The gray box with a black stem** was the PA horn over the equipment room. Removed, with its `pa` decor field.
- **The running track runs most of the room.** Seven pieces at 192 px: R1 and R2 over beat 1 and B1's span, R3 and R4 over B2's span (as before), R5 and R6 with the pull-outs over B3, and R7 over the twins. Climbs up to it in beats 1 (new U0 over T1), 4 and 6; 3 to 4 tile gaps that a running jump crosses and that drop him to safe floor if he walks off. So the floor is the way under the balls, and the track is the way past the runners.
- **Runners.** Six Staticlings on the track run at 96 px/s (a walker is 34, he runs 160), drawn with a quicker stride and a bounce. Each piece keeps 3 tiles clear at both ends for landing and waiting.
- **The backstage door is on the floor** at the far end; the T13/T14 steps are gone. Its main atom moved to the floor at 335.
- Atom totals are unchanged (44: 32 main, 12 gold). The new track pieces (R1, R2, R7) carry no atoms, so the all-atom run still drops through R6's gap for the twins' floor atoms.
- A fourth scripted route, `GYM_TRACK`, takes every piece of the track; a unit test and the phone browser check (by touch) clear the level with it without a hit.
