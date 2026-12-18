# Level 7 notes: Cue the Chaos (the auditorium)

Built and checked on December 10, 2026, on top of Levels 1 to 6, from `LEVEL-7-OUTLINE.md` and the Level 7 sprite pack. Nobody has played this level. Every run described here was automated, and the art was judged from screenshots.


## December 17: moved to Level 8, with a creepy basement door

Nick changed the order: the auditorium is now the last stage before the basement (Level 8), after the Field House. The loading dock door is replaced by a creepy old door down to the basement: a stone arch round warped planks on rusted straps, cobwebs, a crooked BASEMENT / SÓTANO tag, a sickly green glow under it and a bare caged bulb beside it (steady, no flicker). It is chained and padlocked until all three spotlights are on, and stands open on dark steps down as he nears it. It is Nick's art (prompt #48, sprite-packs/doors-dec17, cut by scripts/cut-doors.py: chained, shut, open frames), with the BASEMENT / SÓTANO words drawn over its blank tag in code; the code drawing remains as a fallback until its sheet is in. Records stay under the old `zornscience.level7.best.v1` key.

## What is in the build

- Seven beats, 5,280 px long (330 tiles), from the backstage door to the loading dock. The view climbs with him onto the catwalks.
- 44 atoms: 32 blue on the main route and 12 gold. All 44 can be taken in one run (the Gold Curtain Call needs that), and a scripted run does it.
- 7 drop flats, 2 lighting booms, 2 flights of wing steps, 5 risers, 3 catwalks, 7 Staticlings (two of them drop from the ceiling), 2 check-ins (the stage manager's booths), 1 Coffee, 2 Safety Goggles, 1 protein bar.
- **The drop flat.** A painted scenery panel on two cables. Every flat runs the same cycle: up 1.5 s, a still hold 0.7 s (the outline's cue phase, drawn the same as up), drop 0.25 s, down on the stage 0.7 s, winch back up 0.45 s (3.6 s in all). It hurts while it drops, rests and winches; while it is up or holding it is safe. Flats are offset from each other, never randomised. A wipeout does not move them.
- **The lighting boom.** A wheeled light stand that rolls back and forth along a 140 px run of a catwalk at 60 px/s. Jump it as it comes at you.
- **The unlock challenge: three spotlights.** One hangs over each catwalk. Jump up into it to switch it on, any order. The loading dock stays locked until all three are lit, and the locked door, the hints and the HUD chip name the catwalks still dark. This makes the catwalks and booms part of the main route, as the other levels' challenges do.
- Story: an arrival scene of two panels (the auto-rehearsal running by itself; boot prints across the stage) and an exit scene of three (the stage manager's desk, "Can everyone see my screen?", the 1958 building survey with the way in under the Field House).
- Level 6's results card now offers Next level into the auditorium. This level's card offers Replay and Back to Level 1.
- English and Spanish throughout. The Spanish is my translation and has not been read by a Spanish speaker.

## December 11 changes (Nick's notes on the stage)

- **Curtains hang full height.** Each bay of the grand curtain now runs from the top of the wall (y 60) down to the stage, 164 px, about 2.8 times Zorn's height, and is 208 px wide. `scripts/cut-level7.py` cuts the pack's curtain into three bands (rod and swags, plain drape, fringed hem); the game stretches the plain drape down the wall (its folds run straight down, so there is no seam). Three bays (tiles 39, 66 and 309.5), each where nothing else stands in front: no flat, catwalk, booth, sign, rail or door. A test checks this.
- **The stage manager's booth is bigger.** 132 × 75 px (it was 72 × 41), so the desk is about hip height and Zorn fits inside it. The second check-in moved half a tile (243 to 243.5) to sit in the bay between F4 and F5; the fly rail at tile 128 moved to 132 to clear the first booth.
- **A Staticling rides each lighting boom**, on the base behind the mast, facing the way it rolls. It is part of the boom's hurt box (`BOOM_PARTS`, `BOOM_RIDER` in `src/level.ts`), so touching it hurts. It sits lower than the lamp, so the jump that clears a boom is unchanged, and the open space under the arm still does not hurt.
- **No projection screen.** The screen that lit up after the third spotlight is gone. The last spotlight just unlocks the exit (its lamp turns green). The objective card reads "Switch on 3 spotlights to unlock the exit: first catwalk, second catwalk, third catwalk." The locked-door line and the done line say "exit" instead of "dock". Goal pointers are unchanged: they point at the spotlights still off, and stop once the exit is open.
- **No LOADING DOCK / CARGA sign.**

## Where this departs from the outline

1. **Flat size comes from the art.** The outline has 48 × 112 px flats. The pack's flat panel is about 80 × 42 at game size, and stretching it to 48 × 112 would distort it. The flat is 80 wide; up, its lower edge is 96 px above the stage as the outline asks.
2. **No drop-zone outline on the floor.** Nick's standing rule is no floor markings. The flat hangs straight above where it lands, on two visible cables.
3. **No warning frame.** Nick asked for no hazard warning animations (Dec 6). The pack's warning frame is cut but not drawn (`SHOW_FLAT_CUE = false` in `src/auditoriumart.ts`). Nothing on screen warns of a drop; the cycle is fixed, so watching one cycle teaches it, and the caption says so. There is a drop and a landing sound (sound is off by default).
4. **Catwalks never run over a flat.** A dropping flat would pass through the deck. A test checks this.
5. **The spotlight challenge is new.** The outline has the spotlight frame as steady scenery and says lighting never changes in play. Here each spotlight switches on once, when he jumps into it, and stays on: no blackouts, flashes or strobes. If you would rather keep the stage lighting fixed, the challenge can become three switches on the catwalk rails.
6. **Booms are required, not optional.** Because the spotlights are on the catwalks, every route crosses at least two booms.
7. **No seats.** The outline allows seats as backdrop. I left them out; the stage, curtains, battens and fly ropes fill the wall. (Dec 11: the curtains hang full height.)
8. **Atoms moved so the zero-atom route can stay at zero.** Hover atoms over steps, Staticling jumps and catwalk walk-off columns were taken by accident on the floor route, so they sit where only a deliberate hop reaches them.

## Choices I made that you have not confirmed

- The flat cycle (3.6 s) and the two offsets in the finale (1.2 and 2.4 s, so the three flats drop one after another).
- The bot that takes all 44 also takes the Coffee.
- The title "Cue the Chaos" is the game plan's.

## How dense it is

| | Level 5 | Level 6 | Level 7 |
| --- | --- | --- | --- |
| Length | 384 tiles | 345 tiles | 330 tiles |
| Staticlings | 6 | 7 | 7 (2 drop in) |
| Timed hazards | 9 bursts, 7 carts | 5 launchers, 5 pull-outs | 7 flats, 2 booms |
| Scripted clear, no hit | 49 to 56 s | 37 to 47 s | about 43 to 44 s |

## What was verified, and how

All of this is automated. None of it is a person playing.

- **Type check and build:** `npm run typecheck`, `npm run build`. Clean.
- **Unit tests:** `npm test`. 652 pass, 46 of them in `tests/auditorium.test.ts`: the flat cycle, lift and hurt phases; flats back in step after a wipeout; layout rules (bays at least 64 px, 96 in the signature room, catwalks clear of flats, walk-offs landing on bare stage, every rise a jump); boom bounds, hurt boxes that follow the drawn base, mast, arm and lamp (nothing under the arm), and jump window; the view climbing with a full jump from each catwalk; the spotlights and the locked dock; both languages fit the caption lane and the pixel font; scripted clears with 0, 32 and 44 atoms, no hits, about 43 s, deterministic; the gym to auditorium campaign hand-off and the best-score key.
- **Browser checks** (`npm run check:browser`, headless Chromium): new sections `audDesktop`, `audPhone` and `audArtFails` open `?level=7`, watch a flat cycle from the bay and get hit standing under one, switch on a spotlight with the keyboard, check the locked dock names the dark catwalks, play the exit scene to the results card, run the scripted player by keys (all 44) and by emulated touch (main route) on a 360 × 740 phone, and block the sprite sheet to check the artwork card. The campaign section now plays on from the gym into the auditorium.

## What needs a real device

- Whether a person learns the flat beat from one cycle with no visual warning. If not, the cheapest fix is turning on the pack's warning frame.
- Whether jumping a boom on a narrow catwalk feels fair with thumbs on a phone.
- Frame rate on a school Chromebook and a phone (headless Chromium uses software rendering).
- The Spanish text, read by a Spanish speaker.

## Mr. Hoyt rehearsing (Dec 18)

Nick's sprite atlas of Mr. Hoyt, the drama teacher (`sprite-packs/level-7/hoyt-drama-atlas.png`, 12 poses on a 4 x 3 grid of 362 px cells), is cut by `scripts/cut-hoyt.py` into `src/assets/hoyt-sheet.png` and `src/hoytpack.ts` at Mr. Zorn's density (about 59 px tall). The painting is not an exact pixel-grid enlargement, so cells are box-shrunk rather than sampled; feet sit on row 62 and the hips are centred in every frame.

`src/hoyt.ts` has him pace tiles 67.5 to 77.5, in front of the second curtain bay just past flat F1, running a fixed rehearsal loop (script, present, "one more time", headset, mask, clap, bow) worked out from the tick alone. He is scenery like the phone students: drawn with the room, never touched, and the students keep clear of his stretch (`busySpans`). `tests/hoyt.test.ts` keeps his stretch clear of flats, steps, risers, catwalks, Staticlings and check-ins.
