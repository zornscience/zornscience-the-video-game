# Level 5 notes: The Staff Office

Built and checked on December 6, 2026, on top of Levels 1 to 4 (PR 11's sprite packs and PR 12's ending fixes), from `LEVEL-5-OUTLINE.md`. Nobody has played this level. Every run described here was automated, and the art was judged from screenshots.

## What is in the build

- Eight beats, 6,144 px long (384 tiles), from the cafeteria's service door to the office's service door. One screen high.
- 49 atoms: 36 blue on the main route and 13 gold (over desks in a burst's reach, over copier lids, over the filing cabinets, and one over the first cart's lane taken from the cart's top).
- 17 desks (one-way tops, like Level 4's tables), 4 filing cabinets, 4 copiers and the big shared copier. A cabinet and a desk past the shared copier are the way back up to its lid, so a player who goes over it before closing the latches is never stranded (the shared copier's right burst reaches that cabinet until the jam clears).
- 9 paper bursts, 7 stop-start file carts, 6 Staticlings, 2 check-ins, 1 Coffee.
- The finale: three numbered latches up the shared copier's left side. Land on them in the order they light. The third closes the jam: the shared copier's bursts stop that step (a burst under way turns to harmless drifting paper), the last cart parks (switched off: blue-grey lamp, harmless, and it stays at that end after a wipeout), and the door unlocks. Until then the door is locked and the caption lane says why.
- Story: an arrival scene of two panels (the STAFF ONLY door; the jammed copier with its latches lighting 1, 2, 3) and an exit scene of two panels (the equipment card with the capsule and RETURN STATION, floor torn off; the Brassman crossing the gymnasium through the door's window).
- HUD chip "Latch n of 3" while he is in the shared copier's room, until the jam is cleared. One caption line each for the first burst warning, the first cart cue, each latch, and the cleared jam. Simple sounds for all of them (sound is off by default).
- Level 4's results card now offers Next level into the office. This level's card offers Replay and Back to Level 1, and says the gymnasium is not built yet.
- English and Spanish throughout. The Spanish is my translation and has not been read by a Spanish speaker. Two letters, Á and Ó, were added to the pixel font for CÁPSULA and ESTACIÓN.

## Rules that are new here

- **A copier is solid and its lid is always safe.** A test stands him at every pixel of every lid and cabinet top against every burst band.
- **A paper burst** comes out of a copier's side tray: a low band 96 px long, 18 to 42 px above the floor, on a 3.2 s cycle (1.5 s safe, 0.75 s warning with an amber lamp and chevrons, 0.95 s burst, then spent sheets drifting down that hurt nothing). It reaches the floor and the desk tops beside a copier, so those desks are timed spots. It hurts only while active.
- **A file cart** stands 0.8 s at each end. Its lamp lights and it rattles for the last 0.6 s, then it rolls the lane at the old cart speed. Its whole loop is 6.4 s, exactly two burst cycles, so carts and bursts never drift against each other. Its top can be ridden, as before.
- **Latches** close only in order. Landing on a lit one closes it; others do nothing. Closed latches stay closed after a wipeout, like atoms.

## Choices I made that you have not confirmed

1. **The burst band is low, not the outline's 64 to 92 px.** The outline's height would have sat above a 48 px copier lid and hit a player standing on it, which breaks "the lid is always safe". The low band also matches where the pack's side tray is drawn. The big copier's band is higher (50 to 74 px) to match its taller tray.
2. **Latches 1 and 2 are inside the big copier's left burst.** Latch 3 is above it. So the first two latches are timed, the climax of the level. If that reads as unfair, move the stands left by 100 px or lower the big band; both are numbers in `src/office.ts`.
3. **The wall printer from the outline is dropped.** Nine bursts from copiers were enough to meet the outline's hazard count.
4. **The cart's box stays the old 32 px book-cart box.** The pack's cart is 40 px wide, so the picture overhangs the box by 4 px each side. That is lenient: a graze on the drawn edge does not hurt.
5. **When the jam clears, the last cart parks at the end it was heading for,** not the nearer end, so it never jumps.
6. **The Magnetic Stir Bar is deferred,** as the outline says. Nothing in this level needs a new ability.
7. **The exit hands off to the gymnasium,** following the pack order and the outline's ruling.
8. **Two carts were retimed** so that a burst warning and a cart cue on the same screen never start within 0.6 s of each other (the outline's rule 5). A unit test now holds that. The cart in copy alley meets it with no margin to spare: four bursts share its screen and only one moment of the cycle is 0.6 s from all of them.

## What the outline asked that is not proven

- Rule 5's second half, "at least one of floor, desk and copier top is safe at every moment", is not tested. The copier lids are always safe, so it holds wherever a lid is in reach, but I have not checked every stretch of floor between copiers.
- The sprite pack has no art for the latches, the cart's lamp, or the burst's warning chevrons. Those are drawn in code.

## How dense it is

| | Level 3 | Level 4 | Level 5 |
| --- | --- | --- | --- |
| Length | 346 tiles | 392 tiles | 384 tiles |
| Staticlings | 12 | 8 + 1 on a tray | 6 |
| Timed hazards | 12 grilles | 5 grilles, 4 trays, 2 carts | 9 bursts, 7 carts |
| Scripted clear, no hit | 48 to 56 s | 42 to 48 s | about 49 to 56 s |

## What was verified, and how

All of this is automated. None of it is a person playing.

- **Type check and build:** `npm run typecheck`, `npm run build`. Clean.
- **Unit tests:** `npm test`. 509 pass, 38 of them in `tests/office.test.ts`: the burst cycle and that it hurts exactly on its active steps; bands never reaching a copier lid or cabinet top; the cart's dwell, cue and 6.4 s loop, and that Level 2 and 4 carts are unchanged; burst warnings and cart cues on a shared screen at least 0.6 s apart; latches in order, out of order, and after a wipeout; the locked door; the cleared jam stopping its bursts and parking its cart; sizes against the cut sprite frames; captions covering the level in both languages within 90 characters; canvas words inside the font; three scripted clears (0, 36 and 49 atoms, no hit, the same run every time); and the campaign from the cafeteria into the office.
- **Browser check:** `npm run check:browser`, the built game in headless Chromium from the nested path. 527 checks pass across all five levels. For this level, at 1280 x 800 with synthesized keys and at 360 x 740 with emulated touch: the office opens from `?level=5`; a burst watched from safe floor and from a lid through two whole cycles without a touch; a cart's lamp and its caption; latches out of order and in order; the jam's bursts stopping; the locked door's caption; the door, both exit panels and the results card; both arrival panels and Skip; a desk reached with two thumbs; the scripted player clearing it by keys (49 of 49) and by touch (main route); the office sheet blocked, then retried; and Level 4 to Level 5 through Next level with lives and score carried.
- **Screenshots** in `test-results/browser-check/` (not tracked). I looked at the bursts, the cart cue, the latches, the scenes and the phone view.

Emulated, not measured on a device: touch, phone sizes, drawing cost. Not checked at all: whether a person sees the amber lamp in time, sound, and whether it is fun.

## Device checklist

Run `npm run play` and open `http://127.0.0.1:4173/zornscience/level-1/?level=5`. On a phone on the same network, `npm run preview:lan` and the printed address with `?level=5`.

1. Watch the first copier from the floor. Do you see the warning before the burst?
2. Stand on a copier lid through a burst. Does it feel safe, or do you flinch?
3. Wait for a file cart's lamp. Is it clear which way it will go?
4. Climb the filing cabinets by their desks.
5. Close the latches. Did you understand the order from the numbers alone?
6. Try the door before the latches. Is the locked caption enough?
7. On a phone: can you see the amber lamp and chevrons at arm's length?

## December 7 revision: overlaps and posters

- **Desks over a cart lane are work tables** (D6, D7, D8 and D16): the desk's top on open steel legs, drawn in front of the cart, so the cart reads as rolling under the table instead of through a desk. Play is unchanged.
- **Wall pieces spaced.** The first mail slots no longer run into the first bulletin board. A test keeps every board, key rack, slot bank, window and poster at least 4 px apart, in both languages, and clear of the shared copier and the door.
- **Posters.** Fourteen posters of twelve kinds, in the player's language: six HR notices (wash your hands, employee rights, days since last jam: 0, lift with your legs, label your lunch, report paper cuts) and six not-quite-inspirational prints (teamwork: blame is shared; persevere: it will jam again; hang in there; synergy; believe: the copier doesn't; dream big: inbox zero). Their words are in `src/strings.ts` (`poster…`) and drawn in the game font; the Spanish is mine and has not been read by a Spanish speaker.

## December 11 revision: the jammed copier, the paper's edge, the carts

Nick asked for three changes after playing (Dec 11).

- **The finale is now the jammed copier itself.** The three numbered latches are gone. The shared copier rolls about the far end of the office on its own (its left edge anywhere from tile 345.5 to 367, at 84 px/s, standing 0.5 to 1.3 s at each stop), and every other stop is within 3 tiles of the platform. It fires its burst out of one side or the other at random, 1.1 to 2.6 s apart, always after the usual 0.75 s amber warning, and it stands still while it warns and fires. The band is the old big band, 50 to 74 px up, so it reaches the floor beside it and the platform when it is close, never its lid. Its body is scenery: he walks the floor in front of it either way.
- **The platform** is two filing cabinets side by side (a 70 px top, 62 px up, tiles 339 to 343.4), with desk D17 in front of it as a step. A full jump from the floor reaches it too. Its right edge is 34 px short of the copier's nearest stop, so the copier never touches it, and a running jump from its end lands on the lid when the copier is near.
- **Each landing on the lid counts once and throws him off**, up and to the right, away from the platform (330 px/s up, 190 px/s sideways, Left and Right ignored for 0.35 s). The lid does not catch him again until he has landed somewhere else, so he always comes down to the floor and has to climb back. A landing also stops a burst under way and gives at least 1.1 s before the next. Three landings clear the jam: the copier stops where it stands, its paper stops at once, the cart on the approach parks, and the door unlocks. Landings count after a wipeout, like atoms.
- **Random, but repeatable.** The copier has its own seeded generator in the game state. Each attempt (wipeouts counted) plays a different pattern, and the same attempt always plays the same one, so the scripted player can rehearse and the tests are exact.
- **What the player sees.** Objective card: "Land on top of the jammed copier 3 times to clear the jam." HUD chip "Jam n/3". Three lamps under the lid, amber until landed on, green after. The goal pointer hangs over the lid wherever it rolls. The Staticling that patrolled the approach (Z6) is gone, so the walk back to the platform is the copier alone; the ceiling drop moved to Z5 so the office still has two.
- **Paper burst edge.** A burst now squeezes out of the tray's slot and opens to the band's full height over 18 px, and its far end thins out over the last 26 px instead of stopping at a line. The band that hurts is unchanged.
- **Carts and desks.** A desk over a cart lane (D6, D7, D8, D16) is now a counter fixed to the wall on two brackets. Nothing stands on the floor in a lane, so a cart never meets a leg; it rolls along in front of the counter.

How hard it is: with the scripted player, which only jumps when a rehearsal says the jump lands and nothing hurts it for half a second after, the three landings take about 27 s, and a whole careful run about 69 to 80 s (was 49 to 56). Measured from a fixed spot at the platform's end, a jump onto the lid works about a quarter of the time, in windows of 1 to 4 s, with gaps of up to about 9 s between them. This is emulated, not played: whether it feels fair on a phone with two thumbs needs a person.

## December 18: teachers only, no stained glass

Nick asked for teachers, not students, in the staff office, and for the multicoloured light near the end to go.

- **Teachers.** The phone students no longer stand in the office (`NO_STUDENTS` in `src/students.ts`, and the office no longer loads their sheet). Teachers stand on the same open floor instead (`officeTeachers`, `drawTeachers`), placed by the same rules, so they never stand in or beside anything in play. The art is Nick's two teacher sheets in `sprite-packs/level-5/teachers/`, cut by `python3 scripts/cut-teachers.py` into `src/assets/teachers-sheet.png` and `src/teacherspack.ts`: 57 px tall (Mr. Zorn is 60), each drawn teacher in three shirt colours. They stand still and every twelve seconds or so read, think, wave, point, explain or check a calculator. The walk frames are cut but not used.
- **Stained glass.** The stained-glass ceiling panel at tile 352 and its coloured glow are gone; plain ceiling there now.
- **Third teacher (later on Dec 18).** Nick's sheet of a man in a black suit, saved as `sprite-packs/level-5/teachers/teacher-black-suit.png`, is cut by the same script into rows 2, 5 and 8 (black suit and blue tie, navy suit and red tie, grey suit and gold tie). His poses differ from the other two (book, clipboard, stack of books, chalk, an idea, thinking), so `teacherFrame` keeps a pose list per drawn teacher and only the first two wave.
