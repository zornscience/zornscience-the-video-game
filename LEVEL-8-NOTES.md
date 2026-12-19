# Level 8 notes: Field House

Built and checked on December 10, 2026, on top of Levels 1 to 7, from `LEVEL-8-OUTLINE.md` and the Level 8 sprite pack. Nobody has played this level. Every run described here was automated, and the art was judged from screenshots.


## December 18 (evening): a quicker coach, and his ready pose

Nick: the coach was too easy to beat. `RACE.seconds` went from 50 to 47 (about 123 px/s, 77% of Mr. Zorn's top speed; was 117 px/s). The scripted main route now wins by about 9.3 s, the all-atom route with the Coffee by about 4.4 s, and the careful zero-atom route by about 0.5 s (46.5 s). 47 s is the quickest the coach can go while the game plan's zero-atom clear still holds with the race on (review on PR 103: a first try at 44 s made the zero-atom route lose). A quicker coach would need a quicker zero-atom route; that route loses about 6 s waiting for cart C4 near tile 146, and moving or adding bot gates there does not change it. Nick's ready-pose art (`sprite-packs/coach-dec18/coach-ready.png`) replaces the stand-in run frame at the start line. `scripts/cut-coach.py` cuts it as an extra frame at 124 sheet px tall.

## December 18 (later): a start line

Nick asked for a start line with the coach waiting there in the ready position. A white line is painted across the track at tile 7 (`RACE.line`, 54 px ahead of Mr. Zorn's spawn centre), leaning with the track's perspective, with START / SALIDA painted behind it. The coach waits with his centre 18 px behind it, his front toe on the line. The race clock (`state.race.t`) now starts the step Mr. Zorn's centre crosses the line, not at the first input: moving about behind the line does nothing, and the chip reads "Race the coach" until he crosses. The atlas has no crouched ready pose, so the leaning run frame `coach-run-1` stands in (`COACH_READY` in `src/fieldhouseart.ts`). An art prompt for a real ready pose is in the project's `art-prompts/dec18-coach-ready-prompt.md`.

## December 18: a race against the coach instead of the keys

Nick replaced the keys with a race. The cross-country coach (his art, `sprite-packs/coach-dec18`, cut by `python3 -I scripts/cut-coach.py` into `src/assets/coach-sheet.png` and `src/coachpack.ts`, 64 px tall standing) (as first built) started beside Mr. Zorn with his stopwatch out and set off with the first input; see the start line above for how the race starts now, and runs the track at a steady pace to the far door's centre. Mr. Zorn must be through the door first. If the coach gets there first he stops at the door with a fist pump, a whistle sounds, the caption says so, and a "COACH WINS!" card offers "Race him again", which starts the level over (the same path as the hall's tardy bell: sim mode `tardy`, event `raceLost`).

- The coach runs in the track's back lane: he is drawn behind the furniture and everything in play, and carts, islands, Staticlings and gaps never stop him. He never touches Mr. Zorn. A wipeout does not stop him.
- His position is a formula of the run clock (`src/race.ts`), so a replay of the same inputs gives the same race.
- The pace is one number, `RACE.seconds` in `src/fieldhouse.ts`: 50 s start to door (about 117 px/s; Mr. Zorn's top speed is 160). The scripted runs win by about 3 s (zero atoms, 47.0 s), 6.4 s (all 44 atoms with Coffee, 43.6 s) and 11.8 s (main route, 38.2 s). A test keeps every scripted run at least 1.5 s ahead, and the all-atom run less than 10 s ahead.
- The chip beside the clock reads "Race the coach" before the start, then "Ahead of Coach by N s", "Neck and neck with Coach" or "Coach ahead by N s" (whole seconds).
- The keys, their hooks, the padlocked door and every key string are gone. The mezzanines are now optional: atoms up there, a quicker run on the track. The door art's locked frame is no longer used here.
- Not confirmed by Nick: the 50 s pace, restarting the whole level when the coach wins (rather than only losing a life), the whistle sound, the back-lane passing, and the chip wording. The Spanish is my translation.

## December 17: moved to Level 7, and a door instead of the hatch

Nick changed the order: the Field House now comes right after the gym (Level 7), and the auditorium is the last stage before the basement (Level 8). The maintenance hatch is gone. The way out is a pair of steel doors on the track past the low mezzanine (the room is 4 tiles longer, 372, to fit them), chained with the custodian's three padlocks until all three keys are taken; the Brassman now runs out through it like every other door. Three "No food or drink is permitted in the Field House" notices (Spanish: "Prohibido comer y beber dentro del pabellón") hang in place of a window each, at tiles 50, 176 and 330, in the player's language. The notices are drawn in code; the door is Nick's art (prompt #49, sprite-packs/doors-dec17, cut by scripts/cut-doors.py), with the code drawing as a fallback until its sheet is in. Records stay under the old `zornscience.level8.best.v1` key.

## December 11 changes (Nick's playtest notes)

- **Bigger carts, with riders.** The equipment cart is drawn at 1.5x its cut art: 48 × 36, nearer Zorn's 58 px. Two Staticlings ride on top of each cart and hurt like the cart (riders and cart together stay 16 px under a full jump). The run is 224 px so the cart still covers the same 272 px of track; the lap is now about 5.7 s.
- **No floor vents.** All seven vents are gone from the track. A fourth cart (C4) now runs where beat 4's vent pair was, from tile 148 to 165, so that stretch is not empty. Beat 7's vent bay is plain track.
- **Stairs.** The stray black post to the left of each stair is gone. Each stair is now a flight of three treads on a stringer with a handrail, up to the landing; the flight is scenery and he still jumps to the landing. Deck legs no longer stand inside a stair (the one under the first key's deck was dropped) and no longer run down into the track.
- **Volleyballs.** The haze box and the dotted trail are gone. A ball machine is clamped under the left lip of each volleyball gap, always visible, and the ball leaves its mouth when the zone fires. Only the ball itself hurts now, not the whole air over the gap.

## What is in the build (as first built, Dec 10)

- Seven beats, 5,888 px long (368 tiles), from the auditorium's loading dock to the maintenance hatch at the far end of the indoor track. The view climbs with him onto the mezzanines, as it does on the auditorium's catwalks.
- 44 atoms: 32 blue on the main route and 12 gold. All 44 can be taken in one run (the Gold Lap Stamp needs that), and a scripted run does it.
- 3 equipment carts, 7 floor vents, 2 volleyball gaps, 3 stairs, 6 mezzanine decks (4 high, 2 low), 2 hurdle islands, 6 Staticlings (two of them drop from the roof trusses), 2 check-ins (lap-timer posts), 1 Coffee, 2 Safety Goggles, 1 protein bar.
- **The equipment cart.** A book cart that is quicker (100 px/s) and lower (32 × 24). It rolls a 240 px run, stops 0.6 s at each end, and comes straight back: a 6.0 s lap, exactly two vent cycles. It hurts on touch, its top included, so it is never ridden. Speed lines are drawn behind it only while it rolls.
- **The floor vent.** Level 1's vent with the pack's purple plume: the same 3.0 s cycle, no warning.
- **The volley zone.** A vent placed in a mezzanine gap. While it is active, a volleyball arcs through the gap and the whole air over the gap hurts; that air is drawn as a pale haze with a bright rim for exactly as long as it hurts, so a muted player sees all of it, not just the ball. Nothing is drawn before it starts.
- **The hurdle island.** A solid block 28 px high. Standing on one, nothing reaches him. A cart's run ends 4 px short of the island's face.
- **The unlock challenge: three keys.** The maintenance hatch has three padlocks. The custodian's keys hang on hooks on the first mezzanine, the infield balcony and the low mezzanine. He takes one by walking into it, in any order. The hatch stays locked until he has all three, and the locked hatch, the hints and the HUD chip name the decks where keys still hang.
- Story: an arrival scene and an exit scene of two panels each. The exit carries "There's a basement under the basement?", as the outline proposed; it is said only here.
- Level 7's results card now offers Next level into the Field House. This level's card offers Replay and Back to Level 1.
- English and Spanish throughout. The Spanish is my translation and has not been read by a Spanish speaker.

## Where this departs from the outline

1. **The cart is 100 px/s on a 240 px run with a 0.6 s stop, not 120 px/s on 300 px with 0.5 s.** At the outline's numbers the cart's whole run cannot be in view from a spot just short of it (rule 4): from there the view reaches about 280 px ahead, and the run plus the cart is 332 px. The lap is still 6.0 s, two vent cycles, which is the relation the outline says matters.
2. **The hurdle island is 80 px wide, not 48.** That is the pack's island at game size; squeezing it to 48 would distort it.
3. **No warning anywhere.** Your rule is no hazard warning animations. The vent grate's amber lamp is painted dark, the volleyball and its haze do not rise into view during the warn phase (they appear only while the zone hurts, and the plume is drawn at full height from its first active step), and the cart sets off from a stop with no cue. The cycles are fixed, so watching one teaches it.
4. **The volley zone starts 8 px above the deck line, not on it.** Under the low mezzanine (52 px), his head on the track reaches 6 px above the deck line, so a zone starting at the line would hit him walking underneath. Lifted 8 px, the floor route under the low gap is safe (2 px clear), as the outline intends.
5. **The keys make the infield balcony gap mandatory.** The outline has the upper route optional. The second key hangs past volleyball gap Z1, and the far deck cannot be reached from the island under it (76 px up, more than his 68 px jump), so every route jumps that gap. The low gap (Z2) can still be skipped: the low mezzanine is a jump up from the track.
6. **No scripted "fall at every gap" route (rule 9).** Scripted clears cover zero atoms, the main route and all 44. Tests check that each fall has a way back instead: a stair under the second deck, the island and then the stair before the balcony, and a jump up to the low deck.
7. **Seven floor vents, not six.** The infield needs three under the balcony to make the stretch below it a real alternative to the gap.
8. **The stair is drawn in code** (the pack has none): a landing on a post with three treads as scenery. He jumps 52 px to the landing, then 52 px to the deck.
9. **A fall off the low mezzanine's left end lands 5 px clear of vent V7.** Rule 7 holds, but with little room. If you widen anything at that end, recheck it.

## Choices I made that you have not confirmed

- The keys challenge itself (the outline has no unlock challenge; this follows the pattern of Levels 1 to 7).
- The title "Field House" is the outline's placeholder.
- The purple plume, as the outline proposes (outline section 10, item 4).
- The vent cycle stays 3.0 s, not the PDF's 3.2 s (outline section 10, item 3).
- The arrival and exit scenes, including the basement line moving here (outline section 10, item 1).

## How dense it is

| | Level 6 | Level 7 | Level 8 |
| --- | --- | --- | --- |
| Length | 345 tiles | 330 tiles | 368 tiles |
| Staticlings | 7 | 7 (2 drop in) | 6 (2 drop in) |
| Timed hazards | 5 launchers, 5 pull-outs | 7 flats, 2 booms | 7 vents, 2 volley gaps, 3 carts |
| Scripted clear, no hit | 37 to 47 s | about 43 to 44 s | about 40 to 46 s |

## What was verified, and how

All of this is automated. None of it is a person playing.

- **Type check and build:** `npm run build`. Clean.
- **Unit tests:** `npx vitest run`. 688 pass, 36 of them in `tests/fieldhouse.test.ts`: the cart's size, speed, stop and 6.0 s lap; carts in other levels unchanged; the cart hurts on its top and gives no cue; carts back in step after a wipeout at each check-in; the outline's rules 1 to 8 (a running jump clears each 80 px gap from a take-off window of at least 16 px and a standing jump does not; 20 s on an island is never hit; on an island, even hanging 19 px off an edge, he is clear of every vent; each cart's whole run is in view from just short of it; neighbouring vents turn on at least 0.6 s apart; no Staticling patrol overlaps a cart run, vent, island or check-in; walking off any deck lands clear of every vent and cart run; every main atom is a hop above a surface); the keys and the padlocked hatch; both languages fit the caption lane and the pixel font; scripted clears with 0, 32 and 44 atoms, no hits, 40 to 46 s, deterministic; the auditorium to Field House campaign hand-off and the best-score key.
- **Browser checks** (`npm run check:browser`, headless Chromium): 691 checks, all passing on a fresh build. New sections `fhDesktop`, `fhPhone` and `fhArtFails` open `?level=8`, watch a cart for a whole lap from just short of its run and get hit standing in it, take a key with the keyboard, stand on an island for a lap, check the locked hatch names the decks where keys hang, play the exit scene to the results card, run the scripted player by keys (all 44) and by emulated touch (main route) on a 360 × 740 phone, and block the sprite sheet to check the artwork card. The campaign section now plays on from the auditorium into the Field House.

## What needs a real device

- Whether a person reads the cart's stop-and-return beat with no cue, and whether jumping a 100 px/s cart head-on feels fair with thumbs on a phone.
- Whether the volleyball gap's beat can be learned when the ball appears only as the zone turns on.
- Frame rate on a school Chromebook and a phone (headless Chromium uses software rendering).
- The Spanish text, read by a Spanish speaker.
