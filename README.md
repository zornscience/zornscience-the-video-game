# ZornScience: The Video Game

A browser platformer starring Mr. Zorn at Fair Verona High School. A 1958 science demonstrator opens a portal, the Brassman takes the Return Dial, and Mr. Zorn has to get it back and send the Staticlings home.

## Level 1: The Demo Went Fine

The complete opening level with a first pass of classroom art: eight lab beats, 40 atoms, a three-segment life bar, floor vents, the Runaway Projector cart, Staticlings, Bunsen burners, floor spills, Safety Goggles, one Coffee, two attendance stations, a short opening scene and exit scene, results and Game Over cards, a Joke of the Day board, and a few running gags. The character, props, and classroom come from the Level 1 sprite pack in `src/assets/`; the joke props and a few fixtures are drawn in code. Left, Right, and variable-height Jump are the only gameplay actions. Text is in English and Spanish.

### Run it

You need Node.js 20.19 or newer (22.12 or newer on the 22 line).

```bash
npm install
```

```bash
npm run play
```

Then open http://127.0.0.1:4173/zornscience/level-1/ on the same computer. `npm run play` builds the static folder (`dist/`) and serves it from that nested path, loopback only.

To try it on a phone on the same Wi-Fi, build once and use the LAN preview. It prints the address to type into the phone.

```bash
npm run build
```

```bash
npm run preview:lan
```

### Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Arrow keys or A / D | LEFT and RIGHT pads (slide between them with one thumb) |
| Jump | Space, W, or Up. Tap for a short hop, hold for a higher jump | JUMP pad |
| Skip a scene | Skip button, or a fresh Jump press. Right shows the next panel | Skip button or JUMP pad |
| Restart the level | Restart button or R | Restart button |
| Pause | Pause button, P, or Esc | Pause button |
| Sound | Mute button or M. The game starts muted | Mute button |
| Language | ES / EN button | ES / EN button |

### Rules in short

- 25 small blue atoms mark the main route and 15 larger gold atoms sit on optional detours. Each is worth 100 points. Every 10 atoms in one attempt adds an extra life. All 40 in one run earns the Gold Lab Stamp. The exit works with any atom count.
- The life bar has three segments. A hit costs one segment, knocks you back, and nothing can hurt you for the next 1.5 seconds. The hit that empties the bar is a wipeout.
- You start with 3 extra lives. A wipeout spends one, refills the bar, and puts you back at the entrance or at the last attendance station you stamped. With none left, the next wipeout is Game Over, and Retry Level starts the level over.
- There are two attendance stations. Walking past one stamps it, refills the life bar, and makes it the place you come back to.
- Safety Goggles show as a fourth, round segment on the life bar and take the next hit. Coffee gives 8 seconds of invincibility, once per attempt.
- Vents are waited out: chevrons rise during the warning, and the plume is exactly the area that hurts. The cart's lens turns amber and its lane lights up with arrows for 0.6 s, then it charges. Only the charge hurts.
- A Staticling walks its own stretch of floor, table, or shelf. Touching it costs a segment. Landing on it grounds it until your next wipeout.
- A Bunsen burner shows a small blue flame, then flares. Only the tall flame hurts. A spill on the floor always hurts: tap Jump over a small one, hold Jump for a wide one.
- Best score, most atoms, and fastest time are kept on the device for this course. Records from the shorter first build are kept apart and are not shown.

### Address options

| Add to the address | Effect |
| --- | --- |
| `?lang=es` or `?lang=en` | Open in that language. Otherwise the last choice on this device, then the browser language |
| `?nointro` | Start in the level without the opening scene |
| `?boxes` | Draw the collision and hazard boxes over the art |
| `?debug=1` | Inspection hook used by the browser check script. Not for play |

Combine them with `&`, for example `?nointro&boxes`.

### Tune it

- `src/tunables.ts` holds speed, jump, the life bar, vent, cart, burner and Staticling timing, goggles and Coffee times, lives, and points.
- `src/level.ts` holds the level layout in 16 px tiles: furniture, vents, cart lanes, burners, Staticlings, spills, atoms, pickups, both attendance stations, captions.
- `src/strings.ts` holds every line of text in both languages, the jokes included.
- `src/gags.ts` holds the joke and gag timing. `src/pack.ts` loads the sprite pack; `src/zorn.ts`, `src/props.ts`, `src/labart.ts`, and `src/palette.ts` hold the character, the things in play, the room, and the colours.
- `npm run measure` prints jump heights and reach from the real 60 Hz simulation and compares them with the jumps the level uses.

### Check it

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript check |
| `npm test` | Deterministic tests for movement, hazards, rules, scenes, storage, jokes and art placement, and three scripted full clears |
| `npm run measure` | Jump and reach table |
| `npm run build` | Typecheck plus production build into `dist/` |
| `npm run check:browser` | Optional. Plays the built game in headless Chromium with keyboard and emulated touch. Needs Playwright installed separately; see the top of `scripts/browser-check.cjs` |

[LEVEL-1-NOTES.md](LEVEL-1-NOTES.md) has the choices made in this build, the measured jumps, what was verified and how, and the device checklist.

## Development reference

- [Game plan](ZornScience-Revised-Game-Plan.md) defines the campaign and acceptance checks.
- [Claude Code prompts](ZornScience-Claude-Code-Development-Prompts.md) contain the first build prompt and the follow-up sequence.
- [Level 1 polish brief](ZornScience-Level-1-Polish-Brief.md) covers readability, animation, cues, and playtests.
- [Readability mockup](ZornScience-Level-1-Readability-Mockup.png) compares the logical game view and a narrow portrait view.

Prompt 1 produced the movement test (gate 1). Prompt 4 produced the level above (gate 2). The art and comedy pass is a first cut of gate 3. Final audio and the later levels are separately requested milestones. Every push to `main` publishes the test page through `.github/workflows/pages.yml`.

## License

- **Code** is licensed under the [MIT License](LICENSE).
- **Non-code content**, including original artwork, audio, game text,
  documentation, and other creative assets, is licensed under
  [CC BY-NC-SA 4.0](LICENSE-CONTENT.md). This also covers original creative
  content embedded in source files. Third-party material retains its own license.
