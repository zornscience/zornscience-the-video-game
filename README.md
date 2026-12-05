# ZornScience: The Video Game

A browser platformer starring Mr. Zorn at Fair Verona High School. A 1958 science demonstrator opens a portal, the Brassman takes the Return Dial, and Mr. Zorn has to get it back and send the Staticlings home.

## Movement test (first milestone)

A short graybox route in placeholder rectangles: start mat, stool, lab bench, low ceiling with a crate, counter, high shelf, one floor vent with a marked waiting area, and an exit door. Left, Right, and variable-height Jump are the only gameplay actions.

### Run it

You need Node.js 20.19 or newer (22.12 or newer on the 22 line).

```bash
npm install
```

```bash
npm run play
```

Then open http://127.0.0.1:4173/zornscience/movement-test/ on the same computer. `npm run play` builds the static folder (`dist/`) and serves it from that nested path, loopback only.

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
| Restart | Restart button or R | Restart button |
| Pause | Pause button, P, or Esc | Pause button |
| Sound | Mute button or M. The game starts muted | Mute button |

### Tune it

- `src/tunables.ts` holds speed, jump height, time to apex, coyote time, jump buffer, vent timing, and retry delay.
- `src/level.ts` holds the route layout in 16 px tiles.
- `npm run measure` prints jump heights and reach from the real 60 Hz simulation and compares them with the jumps the route requires.

### Check it

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript check |
| `npm test` | Deterministic simulation, input, and timing tests |
| `npm run measure` | Jump and reach table |
| `npm run build` | Typecheck plus production build into `dist/` |
| `npm run check:browser` | Optional. Plays the built game in headless Chromium with keyboard and emulated touch. Needs Playwright installed separately; see the top of `scripts/browser-check.cjs` |

[MOVEMENT-TEST-NOTES.md](MOVEMENT-TEST-NOTES.md) has the measured jumps, what was verified and how, and the five-minute device checklist.

## Development reference

- [Game plan](ZornScience-Revised-Game-Plan.md) defines the campaign and acceptance checks.
- [Claude Code prompts](ZornScience-Claude-Code-Development-Prompts.md) contain the first build prompt and the follow-up sequence.
- [Level 1 polish brief](ZornScience-Level-1-Polish-Brief.md) covers readability, animation, cues, and playtests.
- [Readability mockup](ZornScience-Level-1-Readability-Mockup.png) compares the logical game view and a narrow portrait view.

Prompt 1 in the development prompts produced the movement test above. Prompts 2 and 3 cover the independent review and playtest fixes; Prompt 4 builds the complete opening level.

## License

- **Code** is licensed under the [MIT License](LICENSE).
- **Non-code content**, including original artwork, audio, game text,
  documentation, and other creative assets, is licensed under
  [CC BY-NC-SA 4.0](LICENSE-CONTENT.md). This also covers original creative
  content embedded in source files. Third-party material retains its own license.
