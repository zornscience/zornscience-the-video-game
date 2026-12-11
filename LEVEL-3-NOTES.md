# Level 3 notes: The Galleria Has a Second Floor?

Built and checked on December 6, 2026, on top of the Level 1 and Level 2 builds. Nobody has played this level. Every run described here was automated, and the art was judged from screenshots. The game plan's uncoached student playtest has still not happened, so how hard any of the three levels is for a first-time player on a phone is unknown.

## What is in the build

- Eight beats, 5,536 px long (346 tiles), from the locker hall's doors to the CAFETERIA doors at the far end of the gallery.
- The first room taller than the screen: the concourse, a landing 80 px up, the gallery 160 px up, and two maintenance landings 256 px up. The view follows him up and down and never shows less than all of him.
- 41 atoms: 31 blue on the main route and 10 gold on detours (the entry shelf, the pedestal, both maintenance landings, the Cardboard Champion).
- Six lifts in three rope-linked pairs. The first pair is a staircase from the concourse to the gallery. The other two pairs cross the open wells in the gallery floor.
- Twelve steam grilles (two on the concourse, ten on the gallery), twelve Staticlings (two on the concourse floor, one on a planter, one on the landing, one on a maintenance landing, six on the gallery floor, one on the gallery planter), five benches, three planters, the Brassman's empty pedestal.
- Two bleachers and the Cardboard Champion: ledges that come and go on a fixed cycle.
- Two check-ins, both on the gallery. One Coffee, before three grilles in a row and a lift.
- Story: the empty pedestal on the concourse with its plaque and sheared bolts; the GYMNASIUM / GIMNASIO doorway in the concourse wall; the statue walking the far gallery and ducking through a doorway once he reaches the first well; hanging CAFETERIA signs; a fading tear beside the exit; an exit scene of two panels.
- The first lift ride and the first sight of the statue each put one line in the caption lane. A hop from one lift straight onto its partner gives him a short thought bubble of a pendulum.
- Level 2's results card now offers Next level into the galleria. Arriving from Level 2 carries the extra lives and the score. Since Level 4 was built, this level's card offers Next level into the cafeteria; Back to Level 1 is on the last level's card.
- English and Spanish throughout. The Spanish is my translation and has not been read by a Spanish speaker.

## How it answers "more enemies and hazards"

You said Level 2 was not challenging enough, so this level was built dense from the start instead of being thickened afterwards.

| | Level 2 (after its pass) | Level 3 |
| --- | --- | --- |
| Length | 446 tiles | 346 tiles |
| Staticlings | 8 on foot, 4 riders in the rush | 12 |
| Timed hazards | 13 locker doors, 8 wet floors | 12 steam grilles |
| Things to time that do not hurt | 4 book carts | 6 lifts, 2 bleachers, the Champion |

- No stretch of the gallery is a free walk: each of its three stretches has both grilles and Staticlings, and the landing between the last two lifts has a grille of its own.
- The gallery under each maintenance landing has its own grille. I added those two late, when a count showed the level had fewer threats per tile than the hall.
- After the Coffee come three grilles that vent one after another, then a lift over a well, then a stationary landing with a grille on it between two lifts.
- The last stretch is grille, Staticling, grille, Staticling, then a Staticling walking a planter in front of the exit.

The caveat from Level 2 stands: the only human who has played is the person who designed the game. The scripted player clears this level in 48 to 56 seconds without a hit, which says the route exists, not that it is the right difficulty. If it is too hard, the first levers are the two grilles under the landings and the Staticling on the planter by the exit.

## Choices I made that you have not confirmed

1. **The title is the plan's.** The sprite pack calls the level "The Atrium Has a Second Floor?". The game plan calls it "The Galleria Has a Second Floor?", and Level 2's exit scene already sends him to "the galleria", so I kept the plan's title. It is one string in each language.
2. **Bleachers and the Cardboard Champion are in the pack, not in the plan.** I used both as optional timed ledges that never hurt. A bleacher slides out above a bench and is the step up to a maintenance landing with three gold atoms; the plan's "stationary maintenance landing for optional atoms" is the landing itself. The Champion folds flat when the pipe drips on it and is the step up to one gold atom. Nothing on the main route needs either.
3. **The wells are crossed lift to lift.** Step onto the near lift as it waits level with the gallery, ride it down, hop to its partner as the two pass, ride that one up. A fall lands on the concourse and costs time only; the lifts come back down for him. This is my reading of "keep missed jumps recoverable on the lower concourse".
4. **The second well has a stationary landing in the middle,** with a grille on it. It is the plan's "short steam-grille crossing near a lift".
5. **Steam is drawn with the lab's green plume.** The plan asks for the established vent warning, and the green reads clearly against pale stone and glass at phone size where white steam would not. The captions call it steam. If that mismatch bothers you, the plume can be recoloured for this level.
6. **Both check-ins refill the life bar,** as in the lab, and both are on the gallery, so a wipeout upstairs never sends him back down.
7. **The statue's doorway on the far gallery is a plain opening.** The exit scene then shows it ducking through the CAFETERIA doors, as the story beat says. The two are 150 tiles apart, so read literally the statue goes through two doors. If that reads as a mistake, the walk can end off-screen instead.
8. **The run clock counts up,** as in Level 1. Only the hall has a bell.

## What departs from the sprite pack

- **Used as supplied:** limestone and curtain walls, skylight truss, balcony edge and guardrail, the strip of skylights over the atrium, lift (three frames), pulley (three frames), rope, bleacher (four frames), Cardboard Champion (five frames), leaking pipe, drip, splash, pendulum bubble, bench, PA speaker, keep-dry plaque, check-in (two frames), upper exit doors (two frames).
- **Not used:** the counterweight. The rope runs from each lift up over its pulley and across to its partner; there is nothing hanging on the other end to draw.
- **Drawn in code:** the planters, the pedestal and its plaque, the piers and the landing block, the GYMNASIUM doorway, the hanging signs, the CAFETERIA board over the exit, and the tear. The statue is the cutscenes' sprite.
- **The pack's README, preview images and manifest are not in the repository.** Only the six PNG sheets are.

## A fault this pass found and fixed

The browser check watched all six lifts for five seconds and found the first pair 4 px out of step. Each lift moved by adding its speed every step, and rounding gave one lift of a pair an extra step on some trips, so a pair that stops at different heights drifted apart by one step at a time. A trip now takes a whole number of steps and the height comes from the step count. A test steps the level for ten minutes and checks that every pair still adds up.

The same pass found two checks in the browser script that depended on how busy the machine was, once three more sections ran alongside them: one refilled the life bar and moved him out of a spill in two separate calls, and one asked for a reply within five simulation steps. Both now test the same thing without the race. Neither was a fault in the game.

## What changed after review

A review of the first Level 3 commit found three things, all fixed here.

- **The second check-in's hint said "The life bar is full again" before he reached it,** and said it down on the well floor too. The hint now reads "Second check-in, just ahead on the gallery. Passing it refills the life bar." and the stamp's own line announces the refill, as it already did. On the floor of either well the lane now shows a hint of its own: "The lower floor. Both lifts come down here: step on a plate and ride it back up."
- **The statue stopped half-way through the cafeteria doorway** in the first exit panel and a slice of it stayed in the second. The scenes were reworked on this branch at the same time (new statue art, the plutonium capsule), and that rework is what ships: he walks wholly behind the far jamb before the first panel ends and is not drawn in the second. The browser check measures both on the canvas.
- **The small Staticling stopped short of the tear.** In the level each try is now a run-up, a leap, a moment pressed into the opening, and a drop back. In the reworked exit scene it touches the fading tear and bounces away.

## A second review, of the whole branch

A review of the merged branch found four more things in Level 3, all fixed here. None changes how the level plays on its routes.

- **A hop on a well floor flipped the caption lane** to the gallery's hint and back, because the well-floor hint only held while his feet were on the floor. It now holds up to the landing's height, which a full jump from the floor does not reach.
- **A rising lift could step him up into a deck.** A lift picks up whoever stands across its shaft within a small step of its surface. After a bonk under a deck that step could put his head 0.7 px into the deck beside the shaft, once in 600 four-minute runs of random presses. The step is now refused when it would put him inside anything solid; the lift passes and he stays where he is. The run that found it is a test.
- **Three atoms carried the wrong beat number.** Nothing reads it in play. The labels are corrected and a test checks every atom against its beat, as the lab and the hall already did.
- **A timed ledge's starting offset was converted with a literal 60** where everything beside it uses the simulation rate. Same result at 60 Hz.

Left as it is: when a lift rises past a deck edge with him overhanging it, he is slid back onto the platform in one step, by 8 to 13 px in the runs above (about once per four-minute run of random presses). That is the rule working as written; easing it over a few steps would be a change of feel to try on a real play.

## Merged with the title screen and the new scenes

While the review fixes were being made, three commits were pushed to this branch from the owner's account: a clearer opening scene with new sprites, level transitions that follow the stolen plutonium capsule, and a title screen with About and Options. They are merged here. Where they overlapped with the review fixes (the exit scene), their version is the one kept.

Three browser checks were out of date against those commits and are brought in line; none was a fault in the game:

- The toolbar's Tab order was read from the top of the page. Starting the game now puts focus on the playfield, which comes after the toolbar, so the check goes back with Shift+Tab and then reads the order. Tab forward from the playfield leaves the page, and leaving the page pauses, as it already did after a resume.
- Level 1's exit scene is 7.9 s now, not 7.4 s.
- The exit-scene statue was found by its three drawn brass colours. He is a sprite now, so the check finds him by the pixels that change while he walks.

One hall check depended on machine speed and is steadied: it stood in a Staticling's patrol while measuring the first cart. It measures the second cart now.

## Artwork that does not load

Five of the six Level 3 sheets are under 4 kB and are built into the script, so they cannot fail on their own. The strip of skylights (241 kB) is a separate file. If it fails, Levels 1 and 2 play as before and the artwork card opens at the step into the galleria, with Try again and Replay. That file is the largest single download in the game; it is fetched in the background while Level 1 is being played.

## What I would look at first when you play

1. Is it clear how to cross a well? Do you find the hop from one lift to its partner, or do you wait for something else to happen?
2. On the gallery beside a well you cannot see a lift that is waiting down on the concourse. Is the wait for it to come up confusing?
3. Does the view move up and down comfortably, or does it lag or lurch when you ride a lift or fall?
4. Do you notice the bleacher's cue before it slides out, and is the jump from the bench to it fair?
5. Do you understand the Cardboard Champion without reading the caption?
6. Do you see the statue on the far gallery, or is it gone before you look?
7. Is twelve Staticlings and twelve grilles the right amount, or is the gallery now a chore?
8. Is the green plume acceptable as steam?

## What was verified, and how

All of this is automated. None of it is a person playing.

- **Type check and build:** `npm run typecheck`, `npm run build`. Clean.
- **Unit tests:** `npm test`. 471 tests pass across the four levels, 68 of them for this level. They cover lift travel, waiting, boarding, stepping off, being picked up from below, and pairs staying in step; the view in a tall room; the raised check-ins and where a wipeout puts him back; the bleacher and Champion cycles, their ledges matching their art, and neither ever hurting; the layout rules (every lift stops level with a floor and has a clear shaft, a fall into a well lands on clear floor, four clear tiles after furniture before a grille, each bleacher one jump above its bench); captions in both languages within 90 characters; canvas words inside the pixel font; three scripted full clears (0, 31 and 41 atoms); and a three-level campaign carrying lives and score.
- **Browser check:** `npm run check:browser`, the built game in headless Chromium from the nested path. 499 checks pass across the four levels and the title screen. For this level, at 1280 x 800 with synthesized keys and at 360 x 740 with emulated touch points:
  - the galleria opens from `?level=3` in play, with a plain clock and the sound muted;
  - a lift measured at 80 px/s between its two stops, every pair summing to the same height at every step, a ride from the concourse to the landing with his feet on the plate throughout, and a step off at the top by key;
  - the view higher on the landing, higher again on the gallery and on a maintenance landing, never past the ceiling, with all of him on screen each time, and back at floor level on the concourse;
  - the gallery check-in stamped by walking past it with one segment left, the life bar refilled, and a wipeout on a gallery grille putting him back beside it upstairs;
  - a bleacher and the Champion each watched through a whole cycle in order, stood on while out, and dropping him to the gallery unhurt when they go;
  - the statue starting across the far gallery, with its caption, sound muted;
  - the cafeteria exit, both panels of the exit scene, and the results card, in English and Spanish, fitting the screen at 360 x 740 and at 740 x 360 without scrolling;
  - every one of the route's 20 captions shown in Spanish over its own stretch and fitting the caption lane at 360 px, and the well-floor hint the same;
  - the second check-in approached with two segments (the hint promises the refill, the stamp's line announces it), and the well floor under it showing the way back up;
  - the Staticling drawn inside the tear's opening at the top of a try and clear of it at rest; the statue's pixels counted on screen while it walks in, none of them left by the end of the first exit panel, and the doorway bare in the second;
  - Level 1 to Level 2 to Level 3 through Next level with the extra lives carried and the campaign score adding up, and back to Level 1;
  - the skylight strip blocked: the hall starts and plays, Next level opens the artwork card instead of the galleria, and after the retry the strip's own pixels are read back from the playfield;
  - the scripted player clearing the level with real key events (0 atoms) and on the touch pads (41 of 41, gold stamp, bleachers and Champion included), step for step the same as the page-free simulation.
- **Screenshots** of each of those moments are written to `test-results/browser-check/` (not tracked). I looked at the lifts, the wells, the bleacher, the Champion dry, damp and folded, the statue, both exit panels, the pendulum bubble, and the phone portrait and landscape views.

Emulated, not measured on a device: touch (DevTools touch points), the phone viewport sizes, and drawing cost. Not checked at all: how the vertical view feels to a person, sound, and whether the level is fun.

## Device checklist

Run `npm run build`, then `npm run preview:lan`, and open the printed address with `?level=3` added. For the full path, clear Levels 1 and 2 and choose Next level each time.

School laptop, keyboard:

1. On the concourse, take the bench, planter and shelf for the gold atoms, then the pedestal's atom from the top of the pedestal.
2. At the first grille, wait on the blue line through one cycle. Is it the lab's vent to you?
3. Ride the first lift, then the second. Does the view follow comfortably?
4. At the bench on the gallery, wait for the bleacher, jump to it, then to the landing above.
5. At the first well, cross lift to lift. Then fall in on purpose. Is the way back up obvious?
6. After the first check-in, take a wipeout on purpose. Do you come back upstairs?
7. Watch the Cardboard Champion through one cycle, then take the gold atom over it.
8. Take the Coffee and run the three grilles.
9. At the second well, stop on the middle landing. Is its grille fair?
10. Press ES and read the Spanish.

Phone, portrait, two thumbs, sound off:

1. Does the page fit with no scrolling?
2. Can you tell a lift plate from a balcony edge at arm's length?
3. Can you step onto a lift with RIGHT and stop on it?
4. Can you hop from one lift to its partner with RIGHT held and one tap on JUMP?
5. Can you see the bleacher's cue and the drip over the Champion?
6. Is the statue on the far gallery visible at this size?
7. Turn the phone sideways. Is the gallery still readable with less height above him?

Anything that felt unfair, unclear, or too small is what the next round should fix.

## December 11: the construction zone, reworked

From Nick's playtest notes ("the player never sees the beam that needs to move or it moving"; "it's too linear").

- **The gap first, the switch below.** The scaffold tower and its switch on the gallery are gone. The gallery now runs past a third well (tiles 304–313, its own pair of lifts, G and H) and on to the edge of the pit (321). The beam hangs 48 px over the gallery's level, so it is in plain view from the pit's edge, and the locked caption there says its switch is down in the work yard. The goal pointer points down at it.
- **The work yard.** Under the gallery's last stretch, on the concourse, from the third well to a new pier beside the pit's shaft (304–319). The hoist switch stands on its floor at 315.5. From there the view takes in the pit's shaft, so he sees the beam swing down when he throws it; it now takes 1.6 s instead of 1 s. Either lift takes him back up. Nothing in the yard hurts.
- **Removed:** the scaffold tower, the planter and Staticling before the pit (P6, Z12), the Staticling and grille in the new well's place (Z11, V10), the Cardboard Champion with its pipe and KEEP DRY plaque. Ten Staticlings and eleven grilles now; eight lifts.
- **Art swaps.** Nick flagged two sprites as not matching. The Champion's step up to its gold atom is now a pallet of drywall from the December 7 construction art. The check-in stand (the dark sign) is now that sheet's site toolbox with a hard hat, plus a code-drawn beacon that turns green.
- **Lights.** Every work lamp hangs on a drop rod from the roof truss, or from the gallery's underside over the yard. The CAFETERIA and PARDON OUR DUST signs hang on wires from the truss too.
- The scripted player has a work-yard detour (bot.ts yardDetour): rides the near lift down, throws the switch, stands in the far lift's shaft to be carried back up.
