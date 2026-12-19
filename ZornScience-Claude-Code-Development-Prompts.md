# ZornScience: The Video Game
## Claude Code prompts for the first playable build

**Start with Prompt 1.** Use one Claude Code session to plan, implement, and verify a small movement test. Then review the working build and play it on a school laptop and your phone before expanding it into *The Demo Went Fine*.

## Set up the first session

1. Put **ZornScience-Revised-Game-Plan.md** in a dedicated local game folder or the existing game workspace. Open Claude Code in that folder.
2. Use the model picker via **/model** and confirm **Fable 5.2**. Set **/effort high** if available. **Sonnet 5.5 at high effort** can run the same prompt if Fable is unavailable or you prefer to save its usage. Compare the models using what your Claude Code account actually offers.
3. Paste Prompt 1 in a mode that permits edits. Keep the same session through the build and verification. If you want an independent check afterward, use Prompt 2 in a fresh session.

Anthropic recommends giving Fable a clear outcome and room to work through a cohesive task. This small milestone uses that approach. [Claude Code model configuration](https://code.claude.com/docs/en/model-config)

## Prompt 1 · Build and verify the movement test

~~~text
Implement and verify the first playable movement test for ZornScience: The Video Game. Read ZornScience-Revised-Game-Plan.md and inspect the workspace and repository instructions. I am the designer and playtester. You own the implementation and routine technical decisions for this milestone.

Deliver one short route in geometric placeholder art: a clear start, a low stool or table jump, a low ceiling, a higher shelf, one visibly telegraphed floor vent with a safe waiting area, fast repeatable retry for practice, and a clear exit. Keep the route forgiving from a normal approach. Make it feel like a small game I can play, finish, and replay.

Use the plan’s TypeScript and Canvas 2D target, 480 × 270 internal view, 16 px tile grid, and 60 Hz fixed-step simulation. Keep the build static and usable from a nested URL path without runtime services. Reuse working project tooling or scaffold a minimal local project. Choose the integrator, collision method, bundler, and test runner after inspecting the project. Keep layout and movement tunables editable. Routine local dependency installs, project edits, builds, tests, and temporary preview servers are in scope. Keep the work in this session and give brief milestone updates. Finish with a working build or identify the concrete blocker and what still runs.

Acceptance criteria

- The only gameplay actions are Left, Right, and variable-height Jump. Use arrows or A/D to move and Space, W, or Up to jump. Provide keyboard-focusable and touch-friendly Restart, Pause, and Mute controls. Start muted.
- A jump released before landing while it is still buffered results in a short hop. Preserve coyote time. After a vent hit, restore control within about 0.65 s, reset the vent, discard buffered jumps, and respect a direction still held. Input canceled by losing focus must stay cleared.
- In portrait, the playfield sits above a dedicated touch deck with 48 CSS px minimum targets and room for device safe areas. Landscape remains playable. Holding Left or Right while tapping or holding Jump must work, and releasing one touch must leave the other active. Handle pointer cancellation, loss of focus, and visibility changes. Hidden tabs must never cause catch-up bursts. Scope touch gesture handling to the game surface so ordinary browser navigation still works.
- Start near the plan’s movement defaults of 160 px/s, a 68 px full jump, 0.34 s time to apex, roughly 100 ms of coyote time, and roughly 117 ms of jump buffering. Start the vent near 1.40 s safe, 0.65 s warning, and 0.95 s active. Judge those values in the game and keep the warning legible with sound off.
- Leave the five-beat opening level, collectibles, score, limited lives, checkpoint, projector, goggles, final art, localization pass, and later stages for subsequent milestones. Keep this preview local. Do not publish, deploy, push, or introduce accounts, tracking, or runtime AI.

Evidence and handback

Run the typecheck, production build, and focused deterministic checks for jump/buffer/coyote behavior, solid and ceiling collisions, vent timing and respawn, and independent pointer input and cleanup. Measure short-hop and full-jump heights, time to apex, and standing/running reach to level and raised landings using the actual 60 Hz simulation. Compare the measurements with the required jumps on the route. Use the evidence to fix clear issues before handing it back.

If browser tools are available, serve the built output from an actual nested path and play the short course at desktop and narrow portrait sizes. Check the console and asset requests. Confirm a keyboard clear and a vent hit followed by recovery. Test simultaneous and canceled touch with the available tools, and label any synthetic or emulated input. Note precisely what you could not test.

Return the exact local startup command and URL. Also give an optional private Wi-Fi preview command and URL for my phone if the workspace can be reached from my network. Keep the default preview loopback-only. If both devices cannot reach the same network, tell me what is blocked. Add one short verification summary with the measured jumps, actual results, and what I still need to check on physical hardware.
~~~

## Prompt 2 · Independent review of the working build

Run after Prompt 1. Use a fresh Claude Code session with the repo, the plan, and the build command. If your Claude Code setup offers **/code-review**, it can review the current diff or a path. Use a fresh session and the prompt below for hands-on playability review. [Claude Code commands](https://code.claude.com/docs/en/commands)

~~~text
Review the working ZornScience movement test with fresh eyes. Read the game plan, inspect the current implementation, and launch the build if tools allow. Check for concrete issues that would be expensive to carry into Level 1: incorrect collisions, standing jumps requiring a running start, pre-landing release producing a full jump, an input release canceling an unrelated touch, stuck movement after interruptions, clipped warnings on a muted phone-sized viewport, and nested-path loading failures.

Treat the prior verification summary as a lead. Report actionable findings with a code location, a reproduction step, and the expected behavior. Distinguish confirmed blockers from feel or performance hypotheses requiring real hardware. Fix confirmed blockers where the change is clear and rerun the relevant checks. Leave art and later levels out of the review. Give me a playable preview and a short pass/fail summary.
~~~

## Five-minute device check before Level 1

| Device or check | What to try |
| --- | --- |
| School laptop | Clear the stools, low ceiling, shelf, and vent from normal approaches. Try a tap and a held jump. Use the keyboard to reach Restart and Pause. Try touch too if the laptop has a touchscreen. |
| Phone, muted | Hold a direction with one thumb and tap or hold Jump with the other. Release one thumb at a time, rotate once, and switch apps while holding a direction. Confirm the controls stay reachable and movement stops when you return. |
| Vent and retry | See the warning before stepping into danger. Take a hit deliberately and retry. Check that the route never demands a perfect takeoff. |
| Claude Code checks | Confirm measured jump clearance, a clean production build, and a nested-path browser pass. Check what was measured or emulated and what remains unknown on physical devices. |

If a blocker shows up, use Prompt 3 and retest the affected action. Advance when the core route, controls, and warnings work on your devices. Browser emulation can catch layout and many input-state bugs. Physical multi-touch, phone browser chrome, and the feel of a jump need a real playtest.

## Prompt 3 · Fix and retest my playtest feedback

~~~text
I playtested the ZornScience movement test on my devices. Read ZornScience-Revised-Game-Plan.md and inspect the current code and verification notes.

- Laptop and browser:
- Phone, browser, and orientation:
- What felt good and should stay the same:
- What I did, where, what I expected, and what happened:
- Any screenshot, video, or repeatable steps:

For each observation, identify a reproduced bug, a route problem, a feel-tuning choice, or a device-only issue that still needs evidence. Fix reproducible problems and clear route issues directly using the smallest coherent changes. If one jump is awkward, check that encounter before retuning all movement. If an issue still needs my hand on a device, give me exactly one short check to repeat.

Rebuild and rerun affected checks. Add a targeted regression check where feasible for a bug you fix. Remeasure jump reach if you change physics, and recheck nested-path delivery if you change build or asset handling. Return the preview command and URL, a short mapping from my notes to fixed or pending items, and a minimal retest list. Keep later content and publishing out of this pass.
~~~

## Prompt 4 · Build the complete opening level

Use after the movement test passes on your devices. Either model can run this prompt. Pick the model that fits your budget and the remaining ambiguity. Keep one model on the whole milestone.

~~~text
Build and verify the complete placeholder-art version of The Demo Went Fine. Read ZornScience-Revised-Game-Plan.md and reuse the tested movement, input, static build, and browser checks from the movement test. Keep the scope to Level 1 and deliver a playable local preview.

Build all five lab beats, 25 uniquely identified atoms (16 on the main route and 9 on optional routes), the floor vent, the Runaway Projector, one passive Safety Goggles shield, the halfway attendance checkpoint, and results and Game Over screens. The exit must work at any atom count. Give each unique atom 100 points and award one extra life at every 10 atoms in the current level attempt. Show score, atom count, and reserve lives. Award the Gold Lab Stamp at 25/25. Keep local bests when storage is available and degrade gracefully when it is blocked.

Start with Mr. Zorn active and three extra lives in reserve. An unshielded wipeout spends exactly one reserve and respawns him at the entrance or the halfway checkpoint, depending on whether he reached it. At zero reserves, the next wipeout shows Game Over. A hit absorbed by Safety Goggles consumes no life. Preserve collected atom IDs, points, and earned bonuses across either type of respawn. Backtracking to an earlier missed atom must remain possible. Retry Level after Game Over restarts at the entrance with three reserves and the current level's atoms, score, bonus progress, and checkpoint reset. Replay after completion is a separate run. Follow the plan’s campaign carryover rules if campaign state exists. Leave the campaign itself out of this milestone. Every level is limited to one Coffee pickup. In Level 1, place it on a safe shelf just before the combined vent-and-projector stretch. Collecting it grants eight active-play seconds of invincibility, with a steady outline and cup countdown. Protected contact does not spend a reserve or the Safety Goggles shield. It stays collected through respawns and resets on a new attempt.

Build two short in-engine cutscenes with placeholder art. Open with Mr. Zorn packing his lunch, finding the 1958 demonstrator, and seeing the Brassman escape with the sealed plutonium capsule. Close Level 1 with the HDMI 2 resolution and the Brassman disappearing into the hall. Include a visible keyboard/touch Skip and a fresh Jump-to-skip input. Keep gameplay timers and hazards paused during scenes and put the next objective on the results card. The opening and handoff must work muted. The later cafeteria and closing lunch callbacks belong to their campaign levels. Keep the silent hazard cues readable, and write UI and captions in English only (Spanish was removed on December 18). Fire the tardy bell once and register completion before any skippable finish animation. Keep the initial transfer at or below 3 MB on a cold load. Use placeholder art and no real school identifiers. Leave the rest of the campaign in the game plan. The Express Hall Pass and its temporary arms-back speed boost debut in Level 2.

Run the production build and verify a zero-atom clear, a 25/25 clear worth 2,500 points, +1 life at 10 and 20 atoms without duplicate awards after respawns, and a shielded hit that spends no life. Verify Coffee immunity and its expiry, paused timing, shield retention, and that backtracking or respawning never creates a second mug. With no bonus lives earned, confirm three respawns and Game Over on the fourth wipeout. Check entrance and midpoint spawns, backtracking, a full Retry Level with a clear checkpoint flag, a fresh Replay, natural and skipped intro and exit cutscenes with the same score and progression, a held Jump across the scene boundary, completion without storage, and a nested-path load. Open the game with browser tooling if available. Check touch and keyboard separately and label simulated coverage. Hand back an actual preview plus a short checklist I can use on my school laptop and phone. Do not publish, deploy, or push.
~~~

## When to use Fable next

Use Fable for an input or physics fault that survives a focused fix, or when a real browser produces behavior your current checks cannot explain. Provide the narrow reproduction case and the failed attempt. Bounded changes such as a ledge coordinate, caption, or button spacing are good candidates for Sonnet. Start an independent review at a playable boundary, where a fresh session has runnable evidence to examine.

## Sources and assumptions

- *ZornScience Claude Code Prompt Audit*, December 5, 2026, especially the replacement prompts and real-device acceptance section. The revised workflow combines planning and implementation, asks for in-engine measurements, and keeps independent review at a build boundary.
- *ZornScience-Revised-Game-Plan.md* supplies the scope and gameplay requirements. The prompt pack does not modify that plan.
- Model and account visibility can vary. The prompts assume a local workspace and do not presume access to Fable, browser automation, or a remote repository. No game build or device tests were run while editing this pack. [Claude Code best practices](https://code.claude.com/docs/en/best-practices)
