# ZornScience: The Video Game
## Level 1 polish brief · The Demo Went Fine

**Use this alongside the revised game plan and Claude Code prompts.** Start the movement test with a visible landing edge, a clearly readable vent warning, and a stable view of the next safe place to stand. The same course can test readability before it has final sprites. Keep full character animation, cutscene art, and sound production for the complete opening level.

Research reviewed December 5, 2026. All proposed scales, pose counts, timings, and pass/fail checks below are starting points for the playable build. The sample screen is a layout study. No gameplay or hardware performance was measured for this brief.

## 1. One-screen lab art brief

[ZornScience-Level-1-Readability-Mockup.png](ZornScience-Level-1-Readability-Mockup.png) shows a 480 × 270 logical view and a 360 CSS px-wide portrait playfield. It brings examples from different beats together to compare silhouette and contrast. Introduce the vent and projector separately in the real level.

A 360 px playfield scales the 480 px logical width to **75%**. A 16 px tile becomes **12 CSS px** and a proposed 32 px tall Mr. Zorn becomes **24 CSS px**. A one-pixel sprite detail is only 0.75 CSS px before device scaling. Make the white coat, bald outline, vent chevrons, and table edge readable as larger blocks. Use bold, crisp playfield art, then size the HUD, captions, and touch buttons independently in CSS so they remain legible. Compare 320, 360, and 390 CSS px playfield widths. Browser scaling and the device pixel ratio can affect the apparent width of individual pixels. [MDN · Crisp pixel art](https://developer.mozilla.org/en-US/docs/Games/Techniques/Crisp_pixel_art_look)

| Layer | Art direction | Phone-size check |
| --- | --- | --- |
| Rear walls | Cream stone can be a cool, muted gray in shadow. Give tall windows, cabinets, and a simplified periodic-table poster soft edges and restrained contrast. Keep a recognizable repeat of window, cabinet, and baseboard. | A player looking for a jump dismisses window sills, poster frames, and chair backs as scenery. |
| Playable surfaces | Warm wood or dark lab tops with a pale 2–3 logical px top lip as a first trial. Show enough of the support or shelf thickness to establish depth. Reserve the pale lip style for standable surfaces. | In one muted look, a player points to the stool, table, and shelf they can land on. |
| Player and atoms | Try an approximately 20 × 32 px starting box for Mr. Zorn. Use distinct bald head, white coat, blue shirt, and dark shoes before refining the goatee. Use a **single ring** for cyan route atoms and **double rings** for amber detours. | The player can find Mr. Zorn against a window and tell the two atom types apart in grayscale. |
| Threats | A low flat grille is safe, broken rising chevrons and wisps warn, and a solid rising plume is active. The projector has a visible stop-and-lean pose and a directional beam before charging. Its wheels and headset silhouette settle during recovery. | Compare stills of each state at the same size. The warning and active state should look different with color removed. |
| HUD and touch | Put **Atoms**, **Score**, and **Extra lives** in a separate status strip. Keep the 48 CSS px target minimum and touch deck outside the game view. Give captions a dark backing in the reserved lane. | At the narrowest width, both languages stay readable and the HUD and captions leave landing edges and the hazard approach uncovered. |

Sandro Maglione’s platformer-art guide separates gameplay objects from supporting layers. Pedro Medeiros’s pixel-art tutorials give practical examples of run cycles and subtle idle motion. Their methods inform the layer and pose suggestions. [Maglione · Platformer level design](https://www.sandromaglione.com/articles/pixel-art-platformer-level-design-full-guide) · [Medeiros · Pixel Art Tutorials](https://saint11.art/blog/pixel-art-tutorials/)

### Minimum pose list for the first art pass

| Asset | Start with | Spend more art time when |
| --- | --- | --- |
| Mr. Zorn | 1 idle, 4 run poses, 1 rising jump and 1 falling jump pose, 1 fast landing or wipeout reaction. Mirror left/right. Add goggles and Coffee effects as separate overlays. | The coat silhouette disappears against scenery, or players mistake the falling pose for standing on an edge. Jump physics should start with the input. Keep any wind-up cosmetic. |
| Sputtering Floor Vent | 1 flat grate, 2 warning poses with staggered rising chevrons, and 1–2 active plume poses with a clearly distinct filled shape. | Muted players confuse the warning with damage or step in before the cue enters view. Add shape or time before adding extra detail. |
| Runaway Projector | 1 rolling pose with separate wheel movement, 1 lean-back warning pose, 1 charge pose, 1 impact pose, and 1 droop or wobble for recovery. | A first-time player misses where the cart will move or cannot tell when the damaging body has stopped. Make the outline change bigger before adding in-between frames. |
| Small feedback | Reuse a silver rim for goggles, cup outline for Coffee, a stamp for attendance, and two atom ring shapes. One or two reusable impact marks can serve the cart bonk and the lab’s chalk-diagram gag. | Several effects compete with a vent or projector cue. Reserve that part of the frame for the hazard until it finishes. |

Microsoft’s game accessibility guidance supports reinforcing cues across senses and avoiding reliance on color alone. Keep full-screen shakes and rapid flashes out of the basic pass. [Xbox Accessibility Guideline 103 · Visual and audio cues](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/103) · [Xbox Accessibility Guideline 117 · Motion settings](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/117)

## 2. First 30 seconds of active play

Start timing **when the player gains control**. The planned 10–15 second intro is separate. The intervals below describe the intended pacing for someone who moves soon after spawning. The layout does the teaching and the player can wait at each safe spot.

| Moment | What the player sees and does | What Fable should test |
| --- | --- | --- |
| **Intro or Skip** | The 1958 demonstrator opens a portal and the Brassman takes the sealed plutonium capsule. A short objective appears in both paths. After Skip, give control on the same safe floor with the same objective and no carried-over jump. | A skipped player can say what they’re pursuing. Skip works from a fresh press and keeps the same spawn, score, and clock state. |
| **~0–5 s** | A safe start overlooks a low stool and bright table edge. Put the first route atom just above the line of a small hop. Keep the rotating joke board visible away from the landing edge. | With no coaching, the player knows where to go and can make one small jump without damage. A miss lands on the normal floor. |
| **~5–15 s** | Place a slightly higher, broad landing after the stool. Draw a short atom trail near the measured jump arc, offset enough to preserve a zero-atom clear. Give a safe landing before the first threat. | Both standing and moving approaches are comfortable. The player can miss or bypass the atoms and still find the route. |
| **~15–30 s** | Reveal the entire first vent and safe waiting tile together. The grate rattles and chevrons rise, the plume fills the hazard area, then the grate goes flat. Keep the first crossing on one level. Give a visible safe landing beyond it. | Without sound and before stepping in, the player can see what the vent is about to do and where to wait. No projector telegraph, story caption, or instant landing hazard competes here. |

Give the camera modest forward look-ahead on the flat approach and keep the first vent steady in view during short hops. At the plan’s starting 160 px/s, a player already at top speed covers **104 logical px during a 0.65 s warning**. That calculation is a prompt to check visibility and stopping distance in the build. It does not set a required buffer or establish a reaction-time threshold. Keep a safe place to watch a complete cycle. Nintendo’s developers describe removing surprise enemies placed immediately after jumps or pickups, and Itay Keren documents how camera behavior can support a game’s movement and cues. [Nintendo · Iwata Asks](https://iwataasks.nintendo.com/interviews/3ds/super-mario-3d-land/0/5/) · [Keren · Scroll Back](https://www.gamedeveloper.com/design/scroll-back-the-theory-and-practice-of-cameras-in-side-scrollers)

## 3. Visual and audio cue sheet

Use a short, distinct sound where it reinforces something already visible. Start muted with an explicit sound toggle. Load only what is needed to start play, and defer music, voiced dialogue, and later-level audio. Keep the game playable if audio activation is blocked. Browsers may block audible autoplay before an interaction. [MDN · Autoplay guide](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay)

| Event | Visible, even muted | Suggested sound | Priority for first level |
| --- | --- | --- | --- |
| Atom | Ring collapses inward once, count and score move together. No persistent floating text on every pickup. | Short soft ping. | High |
| Extra life at 10 or 20 | **+1 EXTRA LIFE** plus a reserve counter tick. | Two notes rising, audibly distinct from an atom. | High |
| Coffee | Warm outline and cup countdown. Near expiry, use an outlined or stepped cup change and numeric time. Drop the outline exactly when protection ends. | Sip on pickup, small dry click on expiry. | High after mechanics |
| Vent | Grate, rising chevrons, then filled plume. The plume’s visible footprint matches its damaging area. | Short rattle and airy burst. | High |
| Projector | Lean and direction, charge, bonk, then loss of forward pressure. Put the chalk-impact overlay in recovery so that it never reads as an attack. | Whirr, then a short mechanical clunk. | High |
| Attendance checkpoint | Stamp **PRESENT**, turn on a checkpoint icon, and keep the marker visible. Later respawns should make the activated location obvious. | Distinct dry stamp. | High |
| Tardy bell | Bell icon and short label in the caption lane. The screen stays stable and routes remain visible. | Single short bell hit. | High |
| Wipeout and Game Over | Brief non-flashing feedback and visible reserve change. Game Over offers **Retry Level**. Say explicitly that Retry starts at the entrance. | Optional soft stop cue. | High for action, low for extra effects |
| Gold Lab Stamp | Show **25/25** and the stamp together on results. For partial clears, report the actual count and keep Replay easy to find. | Short stamp accent, optional. | Medium |

One caption pair for a narrow screen is **[TARDY BELL]** / **[TIMBRE DE ENTRADA]**. Put it in a dedicated backing and verify both strings at actual size. In a cutscene, allow enough time to read and keep Skip reachable on touch and keyboard. Use a visible notification for the non-speech bell. Vent and cart safety cues should live in the playfield where the hazard is. [Xbox Accessibility Guideline 104 · Subtitles and captions](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/104)

## 4. Three five-minute playtests

Run these on an actual phone and school laptop at the appropriate milestone. The first can run on the movement test. The others need an end-to-end build or a dev-only starting position. Let someone new try the course before explaining it. Record device, orientation, action, and outcome. Ask about their interpretation after the hazard or jump. A handful of observations helps identify design problems. It cannot establish a reliable success rate. [Steve Bromley · Moderating playtesting sessions](https://www.stevebromley.com/blog/2015/01/06/some-things-ive-learned-about-moderating-playtesting-sessions/)

| Test | Run it | Watch for | Change if it fails |
| --- | --- | --- | --- |
| **1. First approach** · Movement test | On the school laptop, ask a player to get through the first obstacle without coaching. On a muted portrait phone, try the same physical path with fresh eyes, ideally with a second player. Include one simultaneous move-and-jump and one released touch. | Wrong landing assumptions, a slide off a touch pad, unexpected long buffered jumps, or a first hit before the player sees the warning. Mark the exact step or screen edge. | Clarify the foreground edge first when the surface was misunderstood. Move the vent into view or enlarge the safe wait area for a blind hit. Fix input state if releasing one touch affects another. |
| **2. Checkpoint and Coffee** · Complete Level 1 | Use a dev-only fixture near the checkpoint with nine atoms, known reserve lives, and Coffee available. Collect the tenth, activate the checkpoint, test one unshielded wipeout, then collect Coffee and cross a hazard. Check a hit during protection and one after expiry on a follow-up pass. | The player can say why they earned an extra life, where they respawned, and whether Coffee is still protecting them. Verify retained atoms and the absence of duplicate life or mug rewards. | Tie reserve feedback to the HUD and make the **PRESENT** marker persist. Clarify the cup countdown before changing the duration. Test the state changes separately if the player gets conflicting feedback. |
| **3. Results and Replay** · Complete Level 1 | Use a dev-only fixture near the exit for a partial clear, then try 25/25 on a separate run or fixture. Watch the default results before asking anything. Include a fast finish skip once. | The player knows a partial run cleared, understands what 25/25 earns, can find Replay, and knows why Mr. Zorn continues. Skipping does not double-count a reward. | Improve exit hierarchy and the call to action. Put collection progress next to the Gold Lab Stamp, and show the next story objective on the results. Investigate reward state if watched and skipped exits differ. |

Use the existing game plan’s broader uncoached playtest after these checks. A player familiar with the story can test controls and clarity, and a first-time player is a better check of whether the jokes and objective read without explanation.

## 5. What to schedule for Fable

| Priority | Work and timing | Relative effort |
| --- | --- | --- |
| First · movement prototype | High-contrast placeholder platform edges, floor/vent states, visible waiting area and landing, and phone-safe controls. Test at actual viewport sizes before final art. | Low |
| Next · playable opening | Stable camera approach, distinct projector warning and recovery, one pass through the muted feedback sheet, and a clean transition to results. Run both result paths. | Medium |
| After those pass · art and sound production | The minimum sprite set, rotating joke board, chalk gag, caption polish, short effects, and the first art performance check. | Medium |
| Later polish | More jokes, richer scenery and music, and additional frames. Add them when they preserve quiet space for warning cues. | Optional |

Track **bytes actually transferred before first play** with cache disabled on the production build. Keep the game plan’s **3 MB** ceiling, including initial assets. For internal review, capture a narrow portrait screenshot and try the first vent, projector charge, and Coffee expiry muted on actual hardware before calling the level polished. Keep the research brief beside the plan. Give Fable the movement prompt first and use this work as a readability reference for that prototype.
