# Level 2 notes: Three-Minute Passing Period

Built and checked on December 6, 2026, on top of the Level 1 build, and made harder the same day after you played both levels and found this one not challenging enough. One playthrough by the person who designed it is the only human play so far: the game plan's uncoached student playtest has not happened, so how hard this level is for a first-time player on a phone is still unknown. Every other run described here was automated, and the art was judged from screenshots.

## What is in the build

- Eight hall beats, 7,136 px long (446 tiles), from the lab door to the galleria doors.
- 35 atoms: 27 blue on the main route and 8 gold on detours.
- 13 lockers in play, four book carts (each takes a Staticling rider in the late rush), eight wet floors (six narrow, two wide), eight Staticlings on foot (six on the floor, two on shelves), four benches, three bins, two trophy cases, four wall shelves, one check-in, one Express Hall Pass, one Dry-Ice Puff.
- A countdown to the tardy bell (3:00), an announcement at 2:00, the late rush at 1:00, the bell at 0:00.
- An exit scene of two panels. Results card with an ON TIME or LATE, BUT PRESENT stamp, time to spare, and the campaign score when the run came from Level 1.
- Level 1's results card offers Next level first. So does Level 2's, now that the galleria is built; Back to Level 1 is on the last level's card.
- English and Spanish throughout. The Spanish is my translation and has not been read by a Spanish speaker.

## What changed after you played it

You said the level needed more enemies and hazards. Nothing about the rules, the timings, the life bar or the warnings changed; there is more to get past.

| | Before | Now |
| --- | --- | --- |
| Lockers | 9 | 13 |
| Staticlings on foot | 2 | 8 |
| Wet floors | 3 | 8 |
| Carts with a rider in the late rush | 2 of 4 | 4 of 4 |

- **The opening is no longer empty.** A Staticling walks the floor between the first bin and the second bench. The first 28 tiles are still safe.
- **The two gold-atom shelves each have a Staticling walking them.** The pair of shelves that is a way over the first wide wet floor does not.
- **The long hall after the Hall Pass is a run of hurdles:** two small wet floors, a Staticling, a three-tile wet floor, a locker. Each is one jump, with at least five tiles between them, and the first comes a second and a half after the pass. The plan asks for a long clear straightaway here; this is the one place the change goes against it, and it is the first thing to undo if the sprint stops being fun.
- **The Hall Pass message now says to jump.** At pass speed the first small wet floor arrives a second and a half after the pickup, while the pickup message still holds the caption lane, so the hurdle hint was never seen in time. A review of this change found that. The message now reads "Hall Pass: 6 seconds faster, no protection. Jump the wet floors." in both languages, and the browser check takes the pass at a run on a 360 px screen and reads the lane all the way to the wet floor.
- **A locker stands before the Hall Pass doorway, and another on the far side of the first wide wet floor,** just before the Staticling there.
- **The third cart's lane has a wet floor in it.** Ride the cart over it, or jump it while the cart is at the far end.
- **The last stretch is a gauntlet:** Staticling, small wet floor, Staticling, then two lockers out of step.
- **Atoms moved** out of the jumps over the new hazards, so a run that collects nothing can still be made. The count is still 35.
- **Records start again.** A best time set on the easier hall could not be earned on this one, so this course keeps its records under a new key and the old ones are left alone, unread.

The scripted player now takes 55 to 62 seconds without a hit, up from 54, so the three minutes are still generous. If it is still too easy, the next levers are the ones this pass did not touch: door and cart timing, the life bar, and a new kind of threat.

## Choices I made that you have not confirmed

These fit the sprite pack and the plan as I read them. Each is easy to change.

1. **Lockers are furniture, not timing gates.** The pack draws a locker as a free-standing half-height cabinet with a door that swings out to one side. So the body (27 x 41 px) is solid and can be jumped onto, and only the open door hurts, from the side. Its top can be landed on. The first version of this level had full-height wall lockers whose doors blocked the corridor until they shut, with a marked place to wait. That version is gone.
2. **Book carts keep one speed.** The pack has an easy roll and a panic roll. I use the panic frames in the late rush and leave the speed at 60 px/s, so the rush changes how the hall looks and who rides the carts, not the timing a player has already learned.
3. **The cart's top is a ride, and the game draws its landing edge.** Everywhere else a pale top edge marks a surface you can stand on. The pack's cart is a dark shelf trolley whose books and handle break up its outline, so a pale rim with a dark line round it is drawn over every cart frame, exactly at the height he lands on and exactly as wide as the cart's box. The two wide wet floors can only be crossed on a cart, so this matters. The PNG is as supplied; the rim is drawn in code.
4. **The Dry-Ice Puff is one extra midair jump.** One jar, in the doorway after the check-in. A fresh Jump press in midair spends it for a second full jump. It survives a wipeout and the jar does not return. Nothing on the main route needs it; it reaches one gold atom from the floor and forgives one mistimed jump.
5. **The exit doors open as he approaches** (within 112 px), rather than only when he touches them.
6. **The run clock starts on his first move,** the same as Level 1's timer.
7. **The Cardboard Champion poster** from the pack hangs in the hall beside the plan's BRASSMEN poster, with a plate that reads UNBENDABLE (KEEP DRY).

## The hall's look

You asked for the hall to look like a photograph of a real school corridor. The photograph is a reference only: it is not in the repository, nothing is traced from it, and nothing that identifies a real school is drawn (no room numbers, programme names, or pennant lettering).

Taken from it, drawn in code as original art:

- A dropped ceiling of white tiles with recessed light panels, and a camera dome now and then.
- White plaster walls over a speckled granite wainscot with a dark base.
- Long banks of royal blue wall lockers on cream tile plinths, with louvres, latches and number plates.
- Dark wooden classroom doors in granite surrounds, with a fire-alarm pull beside each.
- Sash windows in dark frames looking onto brick, with chart paper taped along the wainscot beside them.
- Strings of paper pennants up by the ceiling, the school's name in green cut-out letters, and brown hanging signs.
- A cream terrazzo floor with a grey border along the wall and the ceiling lights reflected in the polish.

Two rules keep it readable:

- **No wall lockers stand behind a locker in play.** The banks stop short on both sides, so a locker that can hurt you always stands against bare wall. A test enforces this.
- **Lockers in play are brighter than the banks,** have a dark outline, a cream cap. The floor where the door swings is unmarked (Dec 7: no floor markings anywhere).

## What departs from the sprite pack

- **The pack's lockers are olive; Fair Verona's are blue.** The four locker frames are re-tinted when they are loaded: olive pixels take a royal blue hue and keep their shading. Cream caps, steel handles, the boxes inside and the orange rattle marks are untouched. The PNG files are as supplied.
- **Not used:** the pack's limestone wall tile, wainscot tile, stone floor tiles, Gothic window, and wall locker bank. They belong to the earlier limestone look, which the photograph replaced. `hall-tiles-sheet.png` is therefore not in the build.
- **Used as supplied:** book cart (three frames, with the landing rim drawn over them), locker (four frames, tinted), Dry-Ice Puff jar and burst, music notes, locker rattle cue, bench, clock, speaker, pennant, safety sign, Cardboard Champion poster, check-in stand, galleria doors.
- **Still drawn in code:** bins, trophy cases, wall shelves, wet floors and their signs, the Hall Pass, the BRASSMEN poster.
- The pack's README and preview image are not in the repository.

## Artwork that does not load

Level 1 draws nothing from the Level 2 pack, so it does not wait for it. The game starts when the first level's own sheets are in, and fetches the later ones behind play. The step into Level 2 checks again: if a hall sheet is still missing, the artwork card opens there in both languages, with Try again and Replay. Opening `?level=2` directly waits for every sheet, as before.

## What I would look at first when you play

1. Does a locker read as something to jump onto, and does the rattle give enough warning before the door?
2. Do you try to ride the first book cart without being told twice? Does its pale rim read as a place to land?
3. Can you tell the lockers in play from the lockers along the wall at a glance, on a phone?
4. Is three minutes about right? The scripted player clears the hall in about a minute.
5. With the sound off, do you notice the late rush start?
6. Is the Dry-Ice Puff worth having, or does it go unused?
7. Is the hall too busy behind the action? The windows, papers and pennants can be thinned out.

## What was verified, and how

All of this is automated. None of it is a person playing.

- **Type check and build:** `npm run typecheck`, `npm run build`. Clean.
- **Unit tests:** `npm test`. 471 tests pass across the four levels. For this level they cover the locker cycle and its hit boxes, standing on a locker and on an open door, book carts and riders, wet floors, the Hall Pass, the Dry-Ice Puff, the countdown, the announcement, the rush and the bell, the layout rules (every required climb is within a full jump less 16 px; nothing in play is hidden behind a bank), captions in both languages within 90 characters, canvas words inside the pixel font, and three scripted full clears (0, 27 and 35 atoms), each with and without the late rush.
- **Browser check:** `npm run check:browser`, the built game in headless Chromium from the nested path. 499 checks pass across the four levels and the title screen. For this level, at 1280 x 800 with synthesized keys and at 360 x 740 with emulated touch points:
  - the hall opens from `?level=2` with the countdown showing and the sound muted;
  - a locker seen shut, rattling and open; standing in the door's swing costs one segment; standing on top is safe for a whole cycle;
  - a book cart measured at 60 px/s before and during the rush, with riders aboard in the rush, and its pale landing rim read from the canvas along the whole top of its box;
  - the Dry-Ice Puff picked up, its chip and caption shown, and a second press in midair lifting him about twice as high, by key and by touch;
  - the late rush, muted: the caption lane shows the [MUSIC] line and the countdown reads one minute;
  - the tardy bell at zero, play continuing, and a late arrival clearing the level;
  - the galleria exit, the exit scene, and the results card with its stamps, in English and Spanish, fitting the screen at 360 x 740 and at 740 x 360 without scrolling;
  - Level 1 to Level 2 through Next level with the extra lives carried, and back;
  - one hall sheet blocked: Level 1 starts and plays, Next level opens the artwork card instead of the hall, Replay works from it, and the hall starts once the sheet loads;
  - the scripted player clearing the hall with real key events (0 atoms) and on the touch pads (35 of 35, gold stamp), step for step the same as the page-free simulation.
- **Screenshots** of each of those moments are written to `test-results/browser-check/` (not tracked).

Emulated, not measured on a device: touch (DevTools touch points), the phone viewport sizes, and drawing cost.

## Device checklist

Run `npm run build`, then `npm run preview:lan`, and open the printed address with `?level=2` added. For the full path, clear Level 1 and choose Next level.

School laptop, keyboard:

1. At the first locker, wait and watch one cycle. Then jump onto it, and off the far side over the door.
2. Stand where the door swings and let it hit you once. Is it clear why?
3. At the row of three lockers, cross without stopping if you can.
4. At the first book cart, try to ride it across the wet floor. Then let its side hit you once.
5. Take the Express Hall Pass. Is six seconds of extra speed noticeable, and is it clear when it ends?
6. At the check-in, take a wipeout on purpose afterwards. Do you come back at the check-in?
7. Jump into the jar in the doorway. Then jump and press Jump again in midair. Does the second jump feel like a reward?
8. Stand still until 1:00. Do you see the notes from the speakers and the riders on the carts? Is the hall noticeably harder?
9. Stand still until 0:00. The bell should ring, a caption should say you are late, and the level should still clear with LATE, BUT PRESENT.
10. Press ES and read the Spanish.

Phone, portrait, two thumbs, sound off:

1. Does the page fit with no scrolling, with the countdown readable at the top?
2. Can you tell a locker in play from the lockers on the wall at arm's length?
3. Can you see a locker rattle before it opens?
4. Can you ride a cart with RIGHT held, and step off it where you mean to?
5. Does the Dry-Ice Puff work with two quick taps on JUMP?
6. With one minute left, do you notice the rush without sound?
7. Turn the phone sideways at the end. Is the results card readable?

Anything that felt unfair, unclear, or too small is what the next round should fix.
