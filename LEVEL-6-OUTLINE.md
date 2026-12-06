# Level 6 · Gymnasium: build outline

Written December 6, 2026, against `main` at `3178218` (Levels 1 to 4 merged, Level 5 not built). This is a handoff: a plan for another session to build from. Nothing in it is built.

**Read `LEVEL-5-OUTLINE.md` first.** Its section 1 (what the two PDFs can and cannot give you), section 3 (rules every hazard must meet), section 9 (files to touch), section 10 (order of work), section 11 (tests that must exist) and section 12 (done means) all apply here unchanged. This file only says what is different for Level 6.

## 0. Before you start

This outline was written ahead of the code it depends on, so check it against what exists:

1. Level 5 must be merged. If it is not, stop and say so.
2. Read `LEVEL-5-NOTES.md` and the Level 5 code as built. Where it differs from `LEVEL-5-OUTLINE.md` (names, the shape of `Level`, how art sets are registered), follow the code.
3. Re-read `src/tunables.ts`. Every size below was worked out from: player 20 × 58, run 160 px/s, full jump 68 px high and about 108 px long, tile 16, floor line y = 224, view 480 × 270. If any of those changed, redo the arithmetic before placing anything.
4. Read `sprite-packs/README.md` and this level's pack README.

`LEVEL-7-OUTLINE.md`, `LEVEL-8-OUTLINE.md` and `LEVEL-9-OUTLINE.md` send their readers here for these four checks, each with its own previous level in place of Level 5.

## 1. Rulings

| Conflict | Ruling |
| --- | --- |
| The game plan makes the gymnasium Level 7, "Final Exam": an answer-sheet scanner sweeping four A to D bubbles. The campaign PDF and the Level 6 sprite pack make it Level 6: ball launchers and bleachers, with an exit to the auditorium. | Follow the pack and the PDF. The pack has no scanner and no bubbles. The scanner arena is kept as an appendix that is not built unless the designer asks. |
| The PDF teaches dropping through bleacher tiers. | This game has no Down input. He walks off the end of a tier. |
| The PDF's launcher needs a physics ball. | The ball's position is a formula of time. No physics, no per-ball state, nothing to reset. |
| The pack README gives reticle positions (22, 16 and 10 tiles) and the PDF gives distances. | Those are in the PDF's 32 px tiles. Use the sizes in section 3. Three reticles per span is kept. |
| The game plan's working title for the gym is "Final Exam". | With no exam in the level the title is undecided. Use "Full Court" as a placeholder; designer decision 2. |

## 2. What the level is

- `id: 'gym'`, stage number 6, best-score key `zornscience.level6.best.v1`.
- About 345 tiles in seven beats. 44 atoms (32 main, 12 bonus). Two check-ins. One Coffee. Exit: the backstage door to the auditorium.
- New: 5 ball launchers. Reused: pull-out bleachers (`TimedLedgeDef` kind `'bleacher'`, `bleacherCycle` in `src/tunables.ts`, from the galleria), about 7 Staticlings, one-way tops.
- No pits. Everything he can stand on is in front of the collision plane. Hoops, padding and the big bleacher banks are backdrop.

## 3. Sizes, in this game's pixels

| Thing | Size | Why |
| --- | --- | --- |
| Ball | 16 × 16 hurt box | |
| Bounce | 112 px high (lower edge at the top), one bounce per 1.0 s, 128 px/s sideways | Reticles land 128 px apart |
| Launcher span | 384 px from barrel to catch net, three landings | A ball lives 3.0 s; the launcher fires every 3.0 s; one ball per launcher |
| Reticle | 40 px wide, centred 64, 192 and 320 px from the barrel | Where the ball touches the floor |
| Safe box | painted on the floor, 48 px wide, centred 128 and 256 px from the barrel | The ball is above his head for the whole time it is over the box |
| Static bleacher tier | one-way, 52 px and 104 px above the floor | Each rise 16 px under his apex |
| Scoreboard balcony | one-way deck, 52 px up, 96 px wide | Holds check-in 1 |

## 4. The ball launcher

```ts
interface BallLauncherDef { id: string; x: number; dir: -1 | 1; offset: number }
// on Level: launchers: BallLauncherDef[]
// in tunables: ball: { size: 16, height: 112, bounce: 1.0, speed: 128, period: 3.0, warn: 0.6 }
```

With `tl` the seconds since this launcher's last shot (`(t + offset) mod period`):

```
x = barrel + dir * speed * tl
u = ((tl / bounce + 0.5) mod 1) - 0.5        // -0.5 to 0.5, zero at the top of an arc
lowerEdgeAboveFloor = height * (1 - 4 * u * u)
```

The ball leaves the barrel at the top of an arc and lands at `tl` = 0.5, 1.5 and 2.5 s. At 3.0 s it enters the net and the next one leaves.

- Two cues, both from the same formula with no timers: the launcher shows its warning frame (amber triangle) for the last 0.6 s before each shot, and each reticle lights 0.6 s before its landing.
- The ball hurts only while on screen. One segment per hit.
- All five launchers fire toward him (`dir: -1`); the pack's launcher faces left. A ball travelling with him is slower than he is and cannot be passed safely.
- Why the safe box is safe: the lower edge is above 60 px for 0.34 s either side of the top of an arc, which is 43 px of travel. Take off half the ball and half the player (18 px) and his centre may be up to 25 px from the box's centre. A 48 px box is that zone with 1 px spare each side. Test it; do not trust this paragraph.
- Twin launchers share a span and its boxes, with offsets 1.5 s apart. The boxes stay safe because both balls follow the same arcs.

## 5. The beats

| # | Tiles | Name | What happens | Atoms |
| --- | --- | --- | --- | --- |
| 1 | 0 to 35 | Double doors | Safe start. Static tiers taught: up 52, up 104, walk off. One Staticling. | 5 |
| 2 | 35 to 85 | First serve | A safe spot before the span. Launcher B1 alone. Reticles and both safe boxes painted. | 5 |
| 3 | 85 to 135 | Pull-out seats | One pull-out bleacher over plain floor, then two more with a Staticling beneath each. Check-in 1 on the scoreboard balcony at tile 132. | 4 + 2 bonus |
| 4 | 135 to 200 | Full court | A safe observation tier at the entrance. Launcher B2 across the floor. Above, an optional row of static tiers with 3 bonus atoms; walking off it lands in a safe box, never on a reticle. | 5 + 3 bonus |
| 5 | 200 to 245 | Equipment room | Three Staticlings and static tiers to hop between. The Coffee is on the last tier. Check-in 2 at tile 243. | 5 + 3 bonus |
| 6 | 245 to 295 | Rally | Launcher B3 across the floor. Above each safe box, a pull-out bleacher: a high road for a player who times the bleachers instead of the ball. | 4 + 4 bonus |
| 7 | 295 to 345 | Double fault | Twin launchers B4 and B5 on one span, 1.5 s apart, with static tiers rising over the far end to the backstage door. | 4 |

## 6. Layout rules to enforce in tests

1. A player standing still at the centre of any safe box for 12 s is never hit, with one launcher or two. The same holds on the observation tier in beat 4 and the scoreboard balcony, tested with him hanging 19 px past each edge.
2. A scripted player crossing each span box to box, leaving each box as a ball passes overhead, is never hit.
3. Each reticle lights, and each launcher shows its warning frame, at least 0.6 s ahead.
4. No Staticling patrol overlaps a reticle, a safe box or a check-in.
5. Falling or walking off any tier or bleacher lands on plain floor outside every reticle.
6. Every pull-out bleacher over a span sits wholly above a safe box.
7. From each safe spot, the launcher, its span's reticles and the next safe box are inside the 480 × 270 view, and inside the portrait-phone crop the browser check uses.
8. Every main-route atom can be collected on the floor or with a jump of 55 px or less.
9. The level is clearable by scripted players on the floor route, the high route, and with zero atoms.

## 7. Captions and scenes

English and Spanish in `src/strings.ts`, 90 characters or fewer.

| Key | When | English draft |
| --- | --- | --- |
| `hintBall` | Beat 2 | "The rings show where the ball lands. The painted boxes are safe." |
| `hintBleacher` | Beat 3 | "These seats slide out and back. Wait for them." |
| `paGym` | Beat 5, PA caption | "The mascot is asked to remain on its pedestal." |

- `gymIntro` (skippable, not replayed on Restart): he comes through the office's service door. The ball launchers have been left running.
- `gymOutro` (skippable): the backstage door. The Brassman's boot prints lead through it; beyond, stage lights. These words are a proposal: the game plan's story put the auditorium before the gym, so the link between them is the designer's to write.
- The results card offers Next level only if Level 7 exists.

## 8. Art

From `sprite-packs/level-6/`, cut as `sprite-packs/README.md` describes, with placement code in `src/gymart.ts`.

| Pack frames | Use here |
| --- | --- |
| `ball-launcher-idle`, `ball-launcher-warning` | The launcher. Swap frames in place; anchor the ball at the barrel. |
| `basketball`, `bounce-reticle` | The ball, scaled to its 16 px box, and the reticle at 40 px wide. A lit reticle is the same frame brightened in code. |
| `hardwood-floor`, `bleacher-step`, `bleacher-platform` | Court floor, static tiers, and the pull-out bleachers. |
| `scoreboard-balcony`, `scoreboard-checkpoint` | The deck and check-in 1. Check-in 2 reuses the scoreboard frame on the wall. |
| `basketball-hoop`, `wall-padding`, `auditorium-exit` | Backdrop and the exit door. |

Not in the pack, so drawn in code: the painted safe boxes, the catch net, and the scene panels. A fictional colour scheme; no real mascot, banner or team name.

## 9. Files, tests, done

As `LEVEL-5-OUTLINE.md` sections 9 to 12, with `gym`: `src/gym.ts`, `src/gymart.ts`, `tests/gym.test.ts`, new sections in `scripts/browser-check.cjs`, `LEVEL-6-NOTES.md`, and the usual edits to `src/levels.ts`, `src/level.ts`, `src/tunables.ts`, `src/strings.ts`, `src/main.ts`, `src/render.ts`, `src/pack.ts` and `README.md`.

Tests beyond the standard list: the nine rules in section 6; the ball's position at a given time is identical before and after a respawn; muted play shows both cues.

## 10. Decisions the designer should confirm

1. No scanner. The game plan's Final Exam arena has no art and is not in the campaign PDF. The appendix keeps it available.
2. The level's title.
3. The intro and outro wording, and the PA line.
4. Five launchers, all firing toward him.

## Appendix: the exam arena (not built unless asked for)

From the game plan. It would be the last 30 tiles of this level, drawn in code, and would add about 30 seconds of play.

- Four one-way bubbles A to D, each 64 px wide and 48 px up, with 32 px gaps and a 48 px sideline at each end. A landing 100 px up over the right sideline slides out only in the last round.
- A full-height scan beam, 24 px wide, crosses the bubble row at 176 px/s, alternating direction. Each round: 2.5 s showing three hatched bubbles and one with a solid rim, 1.0 s of amber warning, 2.0 s of sweep, 1.0 s of rest.
- The beam hurts anyone it overlaps unless he is standing on the rimmed bubble. The sidelines are never swept.
- A round is answered when the beam passes the rimmed bubble with him on it. An unanswered round repeats. Fixed order B, D, A, C, then ALL OF THE ABOVE: every bubble hatched, the landing out, and standing on it ends the level.
- A wipeout restarts the exam at round 1. Quiz prompts are captions and flavour only; the markings say where to stand.
