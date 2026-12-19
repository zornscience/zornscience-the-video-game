# Level 9 notes: The Basement Below

Built and checked on December 10, 2026, on top of Levels 1 to 8, from `LEVEL-9-OUTLINE.md` and the Level 9 sprite pack. Nobody has played this level. Every run described here was automated, and the art was judged from screenshots.

## What is in the build

- Five beats and the chamber, 4,080 px long (255 tiles), from the foot of the Field House ladder to the Brassman's chamber in the last 30 tiles. Inside the chamber door the camera holds the whole chamber.
- 30 atoms: 22 blue on the main route and 8 gold (two on the tall shelves, three over the pipe run, three high over the floor before the chamber). All 30 can be taken in one run, and a scripted run does it.
- 4 utility shelves (two low at 52 px, two tall at 104 px), 2 service lifts, a stone landing at 80 px, a pipe run at 104 px, 2 hatches (the locker door's 3.2 s cycle with Nick's hatch art), 3 vents, 4 Staticlings (two drop from the pipes), 2 check-ins (fuse boxes), 1 Coffee (on the catwalk), 1 pair of Safety Goggles, 1 protein bar.
- **The Brassman** (`src/brassfight.ts`), redesigned Dec 11 as a bullfight at Nick's request (it replaced the outline's relay stamps): idle at least 1.0 s and only leaves idle while he stands on the chamber floor; a 1.2 s lean (head down) that picks the wall on his side; a 300 px/s charge all the way to that wall, stopping with its body 20 px short of the side tier's stone face (the charging art reaches the stone); dazed 2.0 s with circling stars. It is 40 × 76, cannot be jumped (his jump is 68 px) and hurts in every phase until it is out cold. The side tiers are now solid stone from the floor up: they are the walls. The side tiers and the catwalk are safe from every track position.
- **The unlock challenge: three crashes and the capsule.** The third crash knocks it flat (its standing pose laid on the floor: the pack has no lying pose) and the capsule flies out of its chest in a 0.6 s arc, landing 84 px from it on open floor. Walking into it takes it, and that ends the level (Dec 12: the return station and the 1958 plate are gone from the chamber; see below). The HUD chip counts charges (n/3), then says the capsule is on the floor.
- A wipeout in the chamber restores the Brassman (no crashes, capsule in its chest). The respawn is the second check-in, just outside the chamber door.
- Story: an arrival scene (2 panels), the awakening at the chamber door (2 panels, played once, mid-level: play resumes where he stood, with no stage card), and the ending (6 panels, see below).
- Level 8's results card now offers Next level into the basement. This level's card offers Replay and Back to Level 1.
- English and Spanish throughout. The Spanish is my translation and has not been read by a Spanish speaker.

## Where this departs from the outline

1. **No floor arrow and no target mark.** Your rule is no hazard warning animations. The lean pose is the Brassman's only tell. The pack's target mark and the hatch's rattle frame are not cut. Rule 9's "target mark, floor arrow" items therefore do not exist.
2. **Two single service lifts, not rope-linked pairs.** L1 is the only way up to the stone landing (80 px, which is not one of the outline's 52/104 heights; it matches the galleria lifts). L2 is optional and goes up to the pipe run with three gold atoms.
3. **Hatch and vent are not "opposed by 0.6 s".** The hatch uses the locker door's 3.2 s cycle and the vent 3.0 s, so their offset drifts. Each is learnable alone; the scripted runs pass both.
4. **Second check-in at the chamber door** (tile 218.5), so a wipeout in the fight costs only the walk in. The outline's beat table has it a little earlier.
5. **The ending is built (Dec 12), and it departs from `ENDING-SCENE-OUTLINE.md`.** See the section below.
6. **The pack exists.** The outline expected no Level 9 art; Nick's four sheets are used for the Brassman (all nine poses, each scaled so its drawing is exactly as tall as its 76 px hurt box, so a jump that clears the drawing clears the Brassman), station, capsule, arch, shelves, pipes, lamps and hatches. The sheets are quantized to 256 colours (about 210 KB together).

## Choices I made that you have not confirmed

- The bullfight numbers (1.2 s lean, 300 px/s charge, 2 s daze) and the stand-in lying pose (the standing art turned on its side). A drawn lying pose and a dazed pose would read better.
- The awakening plays mid-level, at the chamber door, and never again after a wipeout.
- The title "The Basement Below" and the 1958 plate are the outline's.

## What was verified, and how

All of this is automated. None of it is a person playing.

- **Type check and build:** `npm run build`. Clean.
- **Unit tests:** `npx vitest run`. 715 pass, 27 of them in `tests/basement.test.ts`: the chamber's numbers; rule 1 at every track pixel against every tier spot (including 19 px over the inner edge) and the whole catwalk; rule 2 (a full jump peaks under its 76 px); rule 3 from every 6 px of both relays against every 8 px of track, moving 0.5 s into the lean; rule 4 from every 8 px of floor; rule 5 on both tiers and the catwalk for 5 s; rule 6 strips, bare floor and a relay struck twice; rule 7; rule 8 (wipeout, respawn at the door, no second awakening; Retry Level after Game Over starts at tile 0); rule 10 from idle and mid-dash, and frozen it hurts no one; every pose drawn exactly 76 px tall, and a sweep of running jumps into the lean where every touch lands inside the drawn pose; rule 11 with scripted clears of 0, 22 and 30 atoms with no hits, relay 2 first, and two wasted dashes first; determinism; the Field House to basement campaign hand-off and the best-score key; captions, pixel-font words, scene lengths and art sizes. (Dec 11 bullfight: the relay rules became "back to either face, up onto the tier as it charges, it crashes dazed" and "three crashes knock it out, the capsule lands on open floor"; a scripted run baits it left, right, left. 768 unit tests pass.)
- **Browser checks** (`npm run check:browser`, headless Chromium): 717 checks, all passing on a fresh build. New sections `bsDesktop`, `bsPhone` and `bsArtFails` open `?level=9`, picture each beat, check the Brassman waits while he is on a tier, bait relay 1 by keyboard and check it lights with no hit, check the station refuses him empty-handed, take the capsule, play the exit scene to the results card, run the scripted player by keys (all 30) and by emulated touch (main route) on a 360 × 740 phone, play the arrival and the awakening scene and check play resumes where he stood, and block the sprite sheet to check the artwork card. The campaign section now plays on from the Field House into the basement. (Dec 11: the relay check is now a keyboard jump up onto the left tier as it charges, a dazed crash with no hit, and pictures of the crash, the daze and it lying out cold.)

## What needs a real device

- Whether a person reads the lean in time with no other cue, and whether 1.5 s is enough on a phone with thumbs.
- Whether 1.2 s of lean is enough to get up onto a tier with thumbs on a phone, and whether players find the catwalk crossing to bait it from the other side.
- Frame rate on a school Chromebook and a phone (headless Chromium uses software rendering).

## December 12: the device stays in the classroom, and the ending

Nick's notes: the device appeared in the basement before the fight, but the opening left it in his classroom. Remove that, go straight into the fight; once he grabs the plutonium, a cutscene where he puts it back in the device in the classroom and the portal sucks the Staticlings back in; then a final scene where he is back to teaching chemistry, tells a joke, the students laugh, The End, back to the title screen.

- **No device in the basement.** The awakening lost its first panel (him sliding the device into its station) and its homeward-arrow panel; it is now two panels: the Brassman planting its feet, and a Staticling peeking out from behind a pipe for a good seat. The station, its AWAY/HOME card and the 1958 plate are no longer drawn in the chamber, and the station is no longer the exit. The goal, hints, HUD chip and canvas label no longer mention a box or device.
- **Taking the capsule ends Level 9** (`sim.ts`): there is no door to reach afterwards. The Brassman stays out cold. The last pickup plays the old HOME chime.
- **The ending** (`SCENES.ending`, `ENDING` in `src/sceneart.ts`), six panels, played through on its own like the opening (Skip only, presses ignored): (1) he runs into the classroom past the Staticlings and slots the capsule into the device on the bench, which glows; (2) the portal pulls, paper drifts in, and the eight Staticlings are dragged in one by one; (3) the last one, hanging on by the door, lets go, the portal shrinks shut, he unplugs the device; (4) the next day, teaching, with the joke's question; (5) the punchline, the class bounces with HA! bubbles, thumbs-up; (6) THE END. It is drawn with the opening's classroom and sprites, which are asked for as Level 9 starts; if they cannot load, the ending is skipped.
- **The joke** (both languages, swappable in `strings.ts` `ending4`/`ending5`): “Why are chemists so good at solving problems?” “Because they have all the solutions!” In Spanish “solución/soluciones” carries the same double meaning.
- **After the ending, the title screen** (phase `ended`, `backToTitle()` in `main.ts`). Level 9 has no results card any more; its score is still banked and its best saved as the ending starts, and the campaign save is cleared, so the title offers New Game. The page's zoom lock is lifted on the title. A tester's direct `?level=9` page also goes back to the title, and New Game there plays on without saving. Each launch from that title loads and checks its own level's artwork again (the artwork card opens if it fails), as a fresh page does. The ending is drawn with Level 1's sheets; if any is missing it is skipped straight to the title.
- Not from the outline: no frozen-Brassman or galleria epilogue, no slip, no lunch. The outline's light limits are kept (the glow swells slowly, nothing flashes, the portal shrinks rather than flashing shut).

## December 14: the kick battle (replaces the bullfight)

Nick's notes: the fight takes place in an arena-like room; the Brassman and Mr. Zorn each have a life bar; a red "FIGHT!" appears; Mr. Zorn quickly changes into a taekwondo outfit; he kicks automatically when he gets close, and three kicks knock the plutonium core out; the Brassman has a rocket punch, accelerating with its fist out. Ignore the bullfight.

- **The opening** (`brassfight.ts`, `BrassState.intro`): once his centre is 40 px into the chamber, he changes into his dobok in a 0.8 s puff (first time in an attempt only: `sim.dobok` survives respawns, not Retry Level), then FIGHT! shows for 1.2 s. He is frozen exactly where he is (even mid-jump: no input, momentum or gravity) and the Brassman waits. After a wipeout, walking back in shows FIGHT! again without the change.
- **The Brassman:** idle at least 0.6 s; stalks at 45 px/s while he is on the arena floor out of reach; winds up (its lean pose, 0.7 s, then 0.6 and 0.5 after each kick) once the gap between their bodies is 120 px or less; the rocket punch then carries its body up to 150 px in 0.4 s, easing in (it speeds up), aimed 24 px past the near edge of his body and stopped 20 px short of either tier's face; then it recovers 1.3 s, fist still out, steaming. **Only the fist hurts** (18 × 14 px in front of its body, 36 to 50 px above the floor), and only during the punch. Its body never hurts.
- **His kick** (`kickBrass`): automatic when his body is within 6 px of its body. During its recovery the kick lands: it reels 40 px away over 0.7 s, then comes at him again. At any other time the kick is blocked: he bounces off and it winds up at once. Either way he bounces back (Left/Right ignored for 0.25 s), and he cannot kick again for 0.4 s.
- **Three ways out of a punch:** up onto a side tier, back out of its reach, or a well-timed full jump over the fist. Up on a tier or the catwalk it waits.
- **Three kicks** knock it flat; the capsule flies 70 px the way it was knocked (kept on the open floor) and taking it ends the level, as before.
- **Life bars** (drawn in the canvas, top corners, only once the fight opens): his is the same 3-segment life bar as the hearts (plus a blue pip while he wears goggles); the Brassman's has 3 segments, one per kick. The HUD chip says "Kicks n/3".
- **Fight artwork (#38–#42):** the five transparent source sheets are in `sprite-packs/level-9/sheets/`. Run `python3 scripts/cut-basement-fight.py` after editing them to rebuild the Level 9 runtime atlas. Mr. Zorn's dobok and change use the player pixel density. The Brassman, arena props and both language titles use two art pixels per logical pixel. The life bars, smoke puff, kick sparks and crowd movement are drawn in code.
- **Not confirmed by Nick:** every number above; that the body is harmless; that a blocked kick triggers a punch; that kicks work from a tier's edge; the Spanish ("¡PELEA!", "Patadas n/3").

## December 14, later: the wall stun (Nick's playtest)

Nick could not win the fight. Why the bot could and a person could not:

- A kick landed only in a 1.3 s recovery after a punch, and nothing on screen marked it.
- Walking into it at any other time was blocked, and the block made it wind up and punch at point-blank range.
- Backing out of reach failed near a wall: even a perfect back-off-and-return took a hit or two per fight there.
- The bot only won because it stood at one exact spot by the left tier's face.

The fix, as Nick asked:

- The rocket punch now carries it all the way to the wall on his side (420 px/s on average, ease-in). It slams into the tier's stone face (`brassCrash`) and is stunned for 2.5 s, with stars circling its head.
- The kick lands only while it is stunned. A blocked kick just bounces him off: no counter-punch.
- Dodges: jump over the fist (its body passes under him and he lands behind it), or get up on a side tier. Running away no longer works.
- Windup 0.8 / 0.7 / 0.6 s (was 0.7 / 0.6 / 0.5). The fist box is 32 to 46 px above the floor (was 36 to 50), to match the drawn fist and leave room to clear it.
- Jump timing: from four floor spots, a full jump pressed anywhere in a window of about 20 steps (a third of a second) late in the windup clears the fist and leads to a kick.
- Hint: "Jump over its rocket punch. When it hits the wall it is stunned: walk into it to kick."

## December 14, evening: no middle platform

Nick asked to remove the arena's middle platform (the catwalk), so the fight is about jumping from the side over the punch and kicking it from behind.

- The catwalk is gone. Only the two side tiers stand above the arena floor. The Brassman still waits while he is up on a tier.
- The Coffee that floated over the catwalk now floats over the left tier, where he comes in (a hop from the tier takes it).
- The bot takes the Coffee from the left tier and fights as before.
- The catwalk art (`bs-catwalk`) stays in the atlas, unused.
- Same day, Nick: no cutscene before the fight. The two-panel awakening at the chamber door (`brassAwake`) is gone: its scene, panel art and captions are removed. Walking through the door still lights the arch (`brassWoke`), and the dobok change and FIGHT! still open the fight. The basement's arrival scene (`basementIntro`) is unchanged.

## December 18: every touch hurts, Coffee across the arena, radiation surges

Nick's notes: the Brassman was not hurting Mr. Zorn when it ran into him. The only touch that should do anything to the Brassman is a kick from behind while it is stunned against the wall; every other touch should hurt Mr. Zorn. Move the Coffee to the other side of the arena. Make the basement harder with radiation surges shooting right to left, stopping once he reaches the arena.

- **Contact damage** (`brassBodyHurts`, `hazardTouched` in `sim.ts`): its body (inset 3 px each side, 4 px off the top) hurts in every phase of the fight (idle, stalk, windup, punch, recover, reel), as well as the fist mid-punch. Not before the fight opens, not while it lies knocked out, and not for the 0.3 s of a kick that has just landed.
- **The kick** (`kickBrass`) only happens while it is stunned and he comes up against its back: the side away from the wall it slammed into. Its front while stunned hurts. The blocked kick (and its `kickBlocked` sound) is gone; the unused `stomp.mp3` was removed with it.
- **Consequence:** its body (76 px) is taller than his jump (68 px), so the Dec 14 dodge of jumping over the fist on the open floor is now a hit. The way through is: up onto the tier on his side as it winds up, then, while it is stunned, a full jump off the tier's edge out over its head, and back against its back. The tier is 52 px up, so that jump clears it by about 40 px.
- **Coffee** now floats over the right tier (x 430 in the chamber), across the arena from the door.
- **Radiation surges** (`src/surges.ts`): a green bolt 30 × 12 px, 8 px above the floor (hurt box inset 4 px at each end), running left at 170 px/s. One every 1.6 s (first 1 s after he passes tile 12) appears just off the right edge of the view, never past the stone sill outside the chamber door and never within 120 px of him. Each one dies against the first stone, hatch or wall. Shelves, the landing, the pipe run and a raised lift keep him clear of them. Once he has been through the chamber door (`sim.brassWoke`) they stop for the rest of the attempt, even after a wipeout. Jump them. No warning, and drawn in code (no art yet). A synth zap plays as each appears.
- **Hint:** "Dodge its punch up on a ledge. Once it is stunned, jump over it and kick its back." The stairs caption and canvas label mention the surges.
- **Bot:** jumps surges after rehearsing the jump (it carries on, jumps straight up, or backs off a step so a zero-atom route takes no atom). In the fight it dodges onto the tier on its side, jumps over the stunned Brassman and kicks its back, then fights from the other tier.
- **Not confirmed by Nick:** surge speed, spacing, height and look; that a raised lift or shelf is safe from them (changed later on Dec 18: see below); that the floor jump-over is gone.

## December 18 (later): the old stone filled in, surges at his height

Nick's notes: the darker area before the fight is empty, so add things like shelves to jump on; the green radiation surges should come at different heights where the player is moving, so he has to avoid them.

- **The old stone (tiles 170 to the door):** a low shelf S5 (170.5) up to a catwalk C1 (175, 96 px: too high from the floor, a jump from S5), then a low shelf S6 (206.5) and a tall shelf S7 (210.5) by the door. The catwalk is the pack's catwalk (unused since the arena's middle platform went, Dec 14), hung from the ceiling on two iron rods drawn in code. The stretch with the last two Staticlings (187 to 205) is unchanged. Nothing new is solid, so the floor is still a way through underneath.
- **Atoms moved:** the two gold atoms that hung over the bare floor (176, 184) are now on the catwalk (178.5, 184); the third (213) is on the tall shelf (215.5). Main atoms: 180 moved to 174.7 (between S5 and the catwalk, so the catwalk route gets it too), 208 to 208.5 (over S6), and 72 to 70.4 (the bot's main route reached it more reliably). Still 22 main, 30 in all. The protein bar is on the tall shelf (212) instead of the floor, where it hid inside the shelf art.
- **Surges at his height** (`src/surges.ts`): each new surge runs along the surface he last stood on: the floor, a shelf top, the landing, the catwalk or the pipe run. It keeps that height, so dropping off or climbing out of its line also dodges it. While he rides a lift they keep to the floor under him (a surge at his height would cross him as he rises). Shelves, the landing and the pipe run no longer keep him clear.
- **Bot:** jumps a surge on any surface; up on a top it tries straight up first; on a route with no climbing plan it only takes a surge jump that lands back at the height it left and nothing hurts it for a moment after landing.
- **Not confirmed by Nick:** the catwalk's height and place, the shelf positions, surges following his height rather than a fixed pattern of heights.
