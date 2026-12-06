# Level 7 · Final Exam (gymnasium): build outline

Written December 6, 2026, against `main` at `3178218` (Levels 1 to 4 merged, Levels 5 and 6 not built). This is a handoff: a plan for another session to build from. Nothing in it is built.

**Read `LEVEL-5-OUTLINE.md` first.** Its sections 1, 3 and 9 to 12 apply here unchanged. Then read section 0 of `LEVEL-6-OUTLINE.md` and do the same checks here, with Level 6 in place of Level 5.

## 1. Rulings

| Conflict | Ruling |
| --- | --- |
| The game plan's gymnasium is an exam arena: an answer-sheet scanner sweeps four A to D bubbles. The campaign PDF's gymnasium is a platforming level of ball cannons and bleachers, and the enemy PDF calls the scanner "potentially obsolete". | Build both, in that order: the PDF's court as the approach, the game plan's scanner as the finale. The story needs the scanner (it has the capsule), and a level that is only an arena would be the shortest in the game. Designer decision 1. |
| The PDF teaches dropping through bleacher tiers. | This game has no Down input. He walks off the end of a tier. |
| The PDF's cannon needs a physics ball. | The ball's position is a formula of time. No physics, no per-ball state, nothing to reset. |
| The game plan says quiz prompts are flavour. | The marking on the platforms tells him where to stand. Nothing ever depends on reading a prompt. |

## 2. What the level is

- `id: 'gym'`, title "Final Exam", stage number 7, best-score key `zornscience.level7.best.v1`.
- About 330 tiles: six approach beats (tiles 0 to 295), then the arena (30 tiles) and the landing. 40 atoms (30 main, 10 bonus). Two check-ins. One Coffee. Exit: the GRADE TEST landing.
- New: 4 ball cannons, the exam arena. Reused: pull-out bleachers (`TimedLedgeDef` kind `'bleacher'`, `bleacherCycle` in `src/tunables.ts`, from the galleria), about 7 Staticlings, 2 carts (`BookCartDef` drawn as ball carts), one-way tops.
- Everything he can stand on is in front of the collision plane. Hoops, rails, trusses and the big bleacher banks are backdrop.

## 3. Sizes, in this game's pixels

| Thing | Size | Why |
| --- | --- | --- |
| Ball | 16 × 16 hurt box | |
| Bounce | 112 px high (lower edge at the top), one bounce per 1.0 s, 128 px/s sideways | Reticles land 128 px apart |
| Cannon span | 384 px from mouth to catch net, three landings | A ball lives 3.0 s; the cannon fires every 3.0 s; one ball per cannon |
| Reticle | painted ring, 40 px wide, centred 64, 192 and 320 px from the mouth | Where the ball touches the floor |
| Safe box | painted, 48 px wide, centred 128 and 256 px from the mouth | The ball is above his head for the whole time it is over the box |
| Static bleacher tier | one-way, 52 px and 104 px above the floor | Each rise 16 px under his apex |
| Exam bubble | one-way top, 64 wide, 48 px above the floor | |
| Scan beam | 24 px wide, full height, 176 px/s | Cannot be jumped |
| GRADE TEST landing | one-way, 48 wide, 100 px above the floor | A 52 px rise from bubble D |

## 4. New mechanics

### 4.1 Ball cannon

```ts
interface BallCannonDef { id: string; x: number; dir: -1 | 1; offset: number }
// on Level: cannons: BallCannonDef[]
// in tunables: ball: { size: 16, height: 112, bounce: 1.0, speed: 128, period: 3.0, life: 3.0 }
```

With `tl` the seconds since this cannon's last shot (`(t + offset) mod period`):

```
x = mouth + dir * speed * tl
u = ((tl / bounce + 0.5) mod 1) - 0.5        // -0.5 to 0.5, zero at the top of an arc
lowerEdgeAboveFloor = height * (1 - 4 * u * u)
```

The ball leaves the mouth at the top of an arc and lands at `tl` = 0.5, 1.5 and 2.5 s. At 3.0 s it enters the net and the next one leaves.

- The cue: each reticle lights 0.6 s before its landing and goes dark on the landing. Use the same formula; do not keep a timer.
- The ball hurts only while on screen. One segment per hit.
- Why the safe box is safe: the lower edge is above 60 px for 0.34 s either side of the top of an arc, which is 43 px of travel. Take off half the ball and half the player (18 px) and his centre may be up to 25 px from the box's centre. A 48 px box is that zone with 1 px spare each side. Test it; do not trust this paragraph.
- Twin cannons share a span and its boxes, with offsets 1.5 s apart. The boxes stay safe because both balls follow the same arcs.

### 4.2 The exam arena

The last 30 tiles of the level, between two walls. The camera already stops at the level's right edge, so the whole arena is on screen once he is inside. Do not add a camera lock unless the browser check shows part of the arena off screen.

Layout, in px from the arena's left wall: sideline 16 to 64; bubbles A 64 to 128, B 160 to 224, C 256 to 320, D 352 to 416; sideline 416 to 464; the landing above the right sideline.

State `exam: { round, phase, t, dir }`, null until he crosses the arena door, cleared in `resetThreats`.

- Each round has a fixed cycle: `prompt` 2.5 s, `standby` 1.0 s, `sweep` 2.0 s, `rest` 1.0 s.
- `prompt`: three bubbles show the hatch (`hazardStripe` in `src/render.ts`) and one shows a solid rim. The prompt caption appears. The scanner is parked at one sideline, lamp dark.
- `standby`: the scanner's lamp is amber and a thin steady line shows the beam's path.
- `sweep`: the beam travels from x = 64 to x = 416, or back, alternating every sweep.
- The beam hurts anyone it overlaps, unless he is standing on the rimmed bubble with his centre inside its span. The sidelines are never swept; they are the game plan's "marked safe lanes".
- A round is answered when the beam's centre passes the rimmed bubble's centre while he is standing on it. The bubble fills in and the next round begins after `rest`. If it is not answered, the same round repeats. Nothing else punishes a wrong answer.
- Rounds, fixed: B, D, A, C, then ALL OF THE ABOVE.
- In the last round all four bubbles are hatched, the landing slides out during `prompt` (its rim lit) and stays out. Standing on it parks the scanner and finishes the level. The landing is not there before the last round, so the exam cannot be skipped.
- A wipeout respawns him at the arena door with `exam` null. The exam starts again at round 1.
- The Coffee is on a bench on the left sideline. It is his to use whenever he likes.

## 5. The beats

| # | Tiles | Name | What happens | Atoms |
| --- | --- | --- | --- | --- |
| 1 | 0 to 35 | Double doors | Safe start. Static tiers taught: up 52, up 104, walk off. One Staticling. | 5 |
| 2 | 35 to 85 | First serve | A safe spot before the span. Cannon B1 alone, firing toward him. Reticles and both safe boxes painted. | 5 |
| 3 | 85 to 135 | Pull-out seats | One pull-out bleacher over plain floor with nothing to fall into, then two more with a Staticling beneath each. Check-in 1 (the scoreboard) at tile 132. | 5 + 2 bonus |
| 4 | 135 to 200 | Full court | A safe observation tier at the entrance. Cannon B2 across the floor. Above, an optional row of static tiers with 3 bonus atoms; walking off it lands in a safe box, never on a reticle. | 5 + 3 bonus |
| 5 | 200 to 245 | Equipment room | Two ball carts patrolling, three Staticlings, static tiers to hop between. | 5 + 5 bonus |
| 6 | 245 to 295 | Double fault | Twin cannons B3 and B4 on one span, 1.5 s apart, with two static tiers rising toward the arena door. Check-in 2 at the door, tile 293. | 5 |
| 7 | 295 to 325 | Final Exam | The arena: five rounds. | none |
| 8 | 325 to 330 | Grade test | The landing and the stair door. | none |

## 6. Layout rules to enforce in tests

1. A player standing still at the centre of any safe box for 12 s is never hit, with one cannon or two.
2. A scripted player crossing each span box to box, leaving each box as a ball passes overhead, is never hit.
3. Each reticle lights at least 0.6 s before its landing.
4. No Staticling patrol or cart range overlaps a reticle, a safe box or a check-in.
5. Falling or walking off any tier lands on plain floor outside every reticle.
6. In the arena: from any bubble or either sideline, a scripted player who starts moving 0.5 s after `prompt` begins is standing on the rimmed bubble before the beam reaches it, for every round and both sweep directions.
7. A player standing on a sideline for the whole exam is never hit and never advances a round.
8. The landing cannot be reached before the last round (it is not there), and can be reached from bubble D during the last round's `prompt` and `standby`.
9. The whole arena, the scanner's lamp and every bubble marking are inside the view on desktop and in the portrait-phone crop.
10. The level is clearable by scripted players for: the main route, the bonus route, and an exam with one deliberately missed round.

## 7. Captions and scenes

English and Spanish, 90 characters or fewer. Canvas letters A to D must pass the pixel-font test. Draw the tick on the landing as a shape, not a character.

| Key | When | English draft |
| --- | --- | --- |
| `hintBall` | Beat 2 | "The rings show where the ball lands. The painted boxes are safe." |
| `hintExam` | Round 1 | "Stand on the bubble with the solid rim. The scanner skips it." |
| `examQ2` to `examQ4` | Rounds 2 to 4 | Drafts, for the designer to replace: "Question 2. Which of these is a bubble?" "Question 3. Show your work. No, not like that." "Question 4. Is this going to be on the test?" |
| `examAll` | Last round | "Last question. ALL OF THE ABOVE. Get to the bleacher landing." |
| `examComplete` | On the landing | "EXAM COMPLETE" |

- `gymIntro` (skippable): he comes in behind the bleachers. The scanner has taken the capsule for an answer sheet and has taken over the court.
- `gymOutro` (skippable), from the game plan: the scanner parks; the way to the basement stair opens; the Brassman stomps down ahead of him; EXAM COMPLETE looks like the end until the box points down. "There's a basement under the basement?"
- The results card offers Next level only if Level 8 exists.

## 8. Art

Code-drawn in `src/gymart.ts` until a sprite pack arrives. Palette from the game plan: glossy maple, slate-teal padding, charcoal framing, cream striping. A fictional colour scheme; no real mascot, banner or team name.

Frames an artist would need: court floor; reticle (dark, lit); safe box; cannon; ball; catch net; static tier; ball cart; scoreboard check-in; bubble platform (plain, hatched, rimmed, filled) for A to D; scanner (parked, amber, sweeping); beam; sideline bench; landing with tick; stair door (shut, open).

## 9. Files, tests, done

As `LEVEL-5-OUTLINE.md` sections 9 to 12, with `gym`: `src/gym.ts`, `src/gymart.ts`, `tests/gym.test.ts`, browser-check sections, `LEVEL-7-NOTES.md`, and the usual edits.

Tests beyond the standard list: the ten rules in section 6; the ball's position at a given time is identical before and after a respawn; `exam` is null after a wipeout and the round list restarts; a hit in the arena does not change the round.

## 10. Decisions the designer should confirm

1. Court approach plus scanner arena, or the arena alone as the game plan words it, or the PDF's court with no scanner.
2. An unanswered round repeats and costs nothing but time. The alternative, a wrong answer costing a segment, is harsher and needs the prompts to be readable.
3. The round order B, D, A, C and the three joke prompts. The prompts are placeholders in the designer's voice, not final.
4. The Coffee sits in the arena from the start rather than appearing for the late rounds.
5. Placeholder art until a Level 7 sprite pack exists.
