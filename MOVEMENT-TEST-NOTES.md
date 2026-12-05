# Movement test notes

Gate 1 of the game plan: a short graybox route to judge movement, touch input, and the vent warning before Level 1 is built. Measured and checked on December 5, 2026.

## What is in the build

- Route, left to right: start mat, stool (16 px), lab bench (32 px), low ceiling with a crate under it, counter (48 px), reagent shelf (96 px, reached from the counter), marked waiting area, floor vent, exit door.
- Left, Right, and variable-height Jump. Restart, Pause, and Mute are buttons that work with keyboard focus and touch. The game starts muted.
- A vent hit puts Mr. Zorn back in the waiting area half a second later with a fresh vent cycle, so the vent can be practised without replaying the route. Restart (button or R) replays the whole route and resets the clock.
- The results card shows time and vent hits. The best time is kept for the page visit only; nothing is stored on the device.

## Choices made here that the plan left open

| Choice | Value | Why |
| --- | --- | --- |
| Short hop | A release caps upward speed at 140 px/s, after at least 0.05 s of full-speed rise | Gives a tap of about 27 px against a 68 px hold. Tune `jumpCutSpeed` and `minJumpTime`. |
| Vent plume height | 72 px, taller than the full jump | The vent is waited out, never jumped. The drawn plume is exactly the damaging area. |
| Retry delay | 0.50 s | Inside the plan's 0.65 s target. |
| Left and Right held together | The newest press still held wins, across keys and touches | Quick direction changes on a keyboard do not stall. |
| Results card | Ignores presses for the first 0.5 s | The card takes keyboard focus as the route clears; a Jump in progress must not replay by accident. |
| Losing focus or hiding the tab | Pauses and stays paused until Resume | Returning from another app never drops the player into a moving game. |
| Touch areas | The whole deck under the playfield is live: left part for direction, right part for Jump | A thumb that drifts off a pad keeps working. |

## Measured at 60 Hz

From `npm run measure`, which runs the real simulation.

| Hold | Apex | Time to apex | Air time |
| --- | --- | --- | --- |
| Tap (up to 50 ms) | 26.9 px | 0.167 s | 0.383 s |
| 67 ms | 32.4 px | 0.183 s | 0.433 s |
| 100 ms | 42.4 px | 0.217 s | 0.500 s |
| 167 ms | 58.7 px | 0.283 s | 0.617 s |
| Full hold | 68.0 px | 0.333 s | 0.683 s |

Top speed is 160 px/s. Coyote time is 6 steps (100 ms). Jump buffer is 7 steps (117 ms). A buffered press released before landing gives the 26.9 px tap hop; one still held gives the full 68 px.

Widest gap that still lands, in pixels between the takeoff lip and the landing's near edge:

| Landing is higher by | Standing start | Running, jump at the lip | Running, last step on the ledge |
| --- | --- | --- | --- |
| 0 px | 102 | 111 | 122 |
| 16 px | 97 | 106 | 116 |
| 32 px | 89 | 98 | 108 |
| 48 px | 78 | 87 | 98 |
| 64 px | 62 | 71 | 82 |

Required jumps against that envelope:

| Jump | Rise | Gap | Spare height | Standing reach | Spare reach |
| --- | --- | --- | --- | --- | --- |
| Floor to stool | 16 px | 0 | 52 px | 97 px | 97 px |
| Stool to bench | 16 px | 32 px | 52 px | 97 px | 65 px |
| Floor to bench | 32 px | 0 | 36 px | 89 px | 89 px |
| Floor to crate (low ceiling) | 16 px | 0 | 18 px under the ceiling | 97 px | 97 px |
| Floor to counter | 48 px | 0 | 20 px | 78 px | 78 px |
| Counter to shelf | 48 px | 32 px | 20 px | 78 px | 46 px |

Every required jump works from a standstill. The tightest are the two 48 px rises, with 20 px of spare height. Under the low ceiling a full jump is stopped at 34 px, which still clears the 16 px crate. Falling into the gap before the shelf is recoverable: the counter is one jump back.

Vent cycle: 84 steps safe (1.40 s), 39 steps warning (0.65 s), 57 steps active (0.95 s). Holding Right from any point in the cycle needs at most one retry to get through.

## What was checked, and how

**Deterministic tests (`npm test`, 79 tests).** Jump height and time to apex, tap hop, buffer window, buffered release, coyote window, no double jump, floor, wall, and ceiling collisions, no tunnelling at terminal speed, vent phase lengths, hit timing, retry position, vent reset, discarded jump presses, held direction after a retry, independent pointers, direction order across overlapping keys and touches, cancel and focus cleanup, the fixed-step clock under 30 to 144 Hz and long gaps, and three scripted players clearing the route.

**Browser play-through (`npm run check:browser`, 118 checks).** The production build, served from `/zornscience/movement-test/` by a server that returns 404 everywhere else, in headless Chromium. All input here is automated:

| Area | Result | Kind of input |
| --- | --- | --- |
| Delivery | 3 requests, all under the nested path, 28 kB uncompressed, no console errors or warnings | Real page load |
| Keyboard clear at 1280 x 800 | Cleared in 7.5 s with no hits | Synthesized key events |
| Vent hit and recovery | Control back about 0.5 s after the hit, in the waiting area, vent reset, held Right honoured, jump pressed during the pause discarded, route then finished | Synthesized key events |
| Restart, Pause, Mute | Reached with Tab, worked with Enter and Space, and by tap | Synthesized keys and taps |
| Pause and results cards | Focus moves to Resume or Play again when the card opens and returns to the control it came from, or to the playfield, when it closes; a Jump key held across the pause does not press Resume | Synthesized keys and clicks |
| Focus loss and hidden tab | Paused, input cleared, nothing simulated while hidden, no catch-up, held keys stayed cleared | Dispatched blur and visibilitychange events |
| Long frame | A 1.5 s main-thread stall produced at most 6 steps | Deliberate busy loop |
| Two-thumb touch at 360 x 740 and 320 x 568 | Direction and Jump held together, each released alone, slide Left to Right, full touch clear in 10.3 s | Emulated multi-touch (DevTools protocol) |
| Cancelled touch | Cancel-all cleared both; a single-finger cancel left the other held and did not come back on move | Emulated touchcancel, plus a dispatched pointercancel for the single finger |
| Layout | Portrait deck below the playfield, pads 70 px or larger, buttons 48 px, no scrolling; landscape 740 x 360 pads beside the playfield, cleared in 7.2 s | Emulated viewports |
| Vent warning at phone size | Flat grate, stacking hollow chevrons, and solid plume are distinct in colour and in grayscale screenshots | Judged from emulated 360 px screenshots |

## Not checked

- Any physical device. No real thumbs, no real phone browser chrome, no notch or home-indicator insets, no rotation, no real app switch.
- Safari on iPhone, Firefox, and a Chromebook. Only Chromium was run.
- How the jump feels. The numbers match the plan's starting values; whether they feel right is a playtest call.
- Frame rate on a school laptop or a low-end phone.
- Sound. The synthesized effects were not listened to.

## Five-minute device checklist

**School laptop, about two minutes**

1. Open the game. Without reading the caption, can you tell where to go and what you can stand on?
2. Tap Jump at the stool, then hold Jump at the bench. Does a tap feel clearly shorter than a hold?
3. Walk under the low ceiling and jump. Does the bonk make sense, and does the crate still feel easy?
4. Climb the counter and jump to the shelf from a normal approach, then from a dead stop at the lip.
5. Tab to Restart, Pause, and Mute and press Enter on each. Then press P, R, and M.

**Phone, muted, portrait, about two minutes**

1. Hold RIGHT with one thumb and tap, then hold, JUMP with the other. Release one thumb at a time.
2. Slide one thumb from LEFT to RIGHT without lifting.
3. Hold RIGHT and switch to another app. Come back. The game should be paused, and after Resume Mr. Zorn should stand still.
4. Rotate to landscape and back. Are the pads still reachable, and clear of the notch and home bar?
5. Do the pads sit where your thumbs rest, or do you want them higher or larger?

**Vent and retry, about one minute**

1. Stand in the marked light-blue waiting area and watch one full cycle with sound off. Can you tell warning from danger at a glance?
2. Walk into the plume on purpose. Is the retry fast enough, and is it obvious where you came back?
3. Hold RIGHT through the hit. You should walk straight through on the retry.

If something fails, note the device, browser, orientation, what you did, and what happened. Prompt 3 in the development prompts takes it from there.
