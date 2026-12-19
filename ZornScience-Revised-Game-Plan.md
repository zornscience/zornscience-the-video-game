# ZornScience: The Video Game

**Revised design and build plan · Express Hall Pass · December 5, 2026**

> **Superseded on December 18, 2026: English only.** Nick removed Spanish from the game. There is no language option, every caption and joke is English, and painted signs carry one English line. Where this document asks for English and Spanish or bilingual signs, write English only.

> **Superseded in part on December 7, 2026: power-ups and hazard warnings** (Nick's December 6 playtest: every level was too easy). Where this document says otherwise, these rules win:
> - **Coffee** gives **six seconds of extra speed** (210 px/s instead of 160) and **no protection**. It is the old Express Hall Pass effect on the Coffee mug. There is no invincibility pickup.
> - The **Express Hall Pass** and the **Dry-Ice Puff** are removed. There is no double jump. Every level clears with Left, Right and a single Jump.
> - A **protein bar** refills the life bar. It is taken only when the bar is not full and comes back after a wipeout.
> - **Safety Goggles**: two or three pairs per level, one worn at a time.
>   - **Superseded on December 18, 2026** (Nick: still too easy). Each of Levels 1 to 8 has exactly **one** pair of Safety Goggles, placed in the stretch with the most enemies. The Basement (Level 9) has none.
>   - Each level also has exactly **one Coffee**, placed where he runs through open space, and **one protein bar**, placed well away from the goggles.
>   - `tests/powerups.test.ts` enforces these counts.
> - **Vents, steam grilles and Bunsen burners give no warning.** They keep their timing; players learn each rhythm by watching.
> - **Ceiling Staticlings**: some Staticlings drop from the ceiling (or a portal where the ceiling is out of view) when Mr. Zorn comes near. A cracking tile or opening portal warns for 0.45 s, so a player who stops then is never hit.

> **Superseded in part on December 6, 2026: the level order after Level 4.** The campaign now has nine levels, in the order the sprite packs follow. Build from the outline for each level, not from the Level 5 to 8 rows and sections of this document. Levels 1 to 4, the story spine, the characters, scoring, the Coffee and everything else here still stand.
>
> | Level | Room | Build from | In this document |
> | --- | --- | --- | --- |
> | 5 | Staff Office | `LEVEL-5-OUTLINE.md` | Level 5, but its exit now leads to the gymnasium |
> | 6 | Gymnasium | `LEVEL-6-OUTLINE.md` | Was Level 7, "Final Exam". The exam scanner is not in the build |
> | 7 | Auditorium | `LEVEL-7-OUTLINE.md` | Was Level 6, "Cue the Chaos". The cued carts are not in the build; the tech-check finish stays |
> | 8 | Field House Atrium | `LEVEL-8-OUTLINE.md` | Not in this document |
> | 9 | The Basement Below, and the Brassman | `LEVEL-9-OUTLINE.md` | Was Level 8. Its three boss beats still stand |
> | Ending | | `ENDING-SCENE-OUTLINE.md` | The **Ending** paragraph still stands |
>
> The story handoffs between Levels 5 and 9 in the outlines are proposals until the designer confirms them. Sections below that this note overrides are marked **Superseded**.

## The game

It’s Friday at **Fair Verona High School**. Mr. Zorn digs through a dusty science closet and finds a **1958** demonstration box with a faded yellow radiation-warning label. He carries it to the lab and plugs it in. The demo foams to the ceiling, a portal opens, and the school’s brass mascot statue comes to life. It steals the box’s **sealed plutonium capsule** and disappears down the hall. Mr. Zorn follows it to get the capsule back and send the visitors home.

Build a short, side-scrolling pixel-art comedy game for a browser. The comedy comes from a teacher who is genuinely good with technology, genuinely enthusiastic about physics, and unapologetic about telling dad jokes while familiar school equipment takes its job much too seriously. Start with one complete level, **The Demo Went Fine**. Aim for a first clear of roughly two minutes and a voluntary replay to collect all 25 atoms or beat a personal time.

## Story spine

**Opening.** Mr. Zorn slips his lunch into his bag as he finishes setting up the lab. In the science closet, a bulb flickers over an old balance, wood equipment cases, and a brass-faced box with a big analog gauge. Give it a magenta radiation trefoil on faded yellow and a plate reading **ATOMIC SCIENCE DEMONSTRATOR · 1958**. A matching yellow-and-blue capsule marked **Pu** sits in a bay on the front. Mr. Zorn plugs it in to see whether the old demonstrator still lights up. The pointer jumps to **OUT**, and a grinning creature climbs out of a portal and disappears into the projector cart. More arrive and make familiar equipment misbehave. The portal’s pulse also animates the mascot statue on its galleria pedestal. The statue follows the signal to the lab, steals the sealed plutonium capsule, and fits it into a matching bay on its chest. Mr. Zorn unplugs the box. The lights fade for a beat, then the portal pulses and powers the box back up. “That usually works.”

**The chase.** The **1901** cornerstone marks the original school building. The **1958** box came from a fictional atomic-age exhibit installed decades later. An archived inventory card identifies its matching **RETURN STATION** below the regular basement. The portal now feeds power back into the portable box. Reconnecting the box and capsule at the return station lets Mr. Zorn switch the passage from **OUT** to **HOME**. He pockets the box, whose indicator points toward the capsule. Repeat the capsule’s silhouette and glint at major turns to make the chase followable without small text.

**The Brassmen and the Brassman.** Fair Verona’s team is the **Brassmen**. Its mascot statue, **the Brassman**, is a stocky cast-brass figure with circular rivets, a broad chest with a capsule bay, bell-shaped shoulders, and oversize foundry boots. Warm brass highlights and patches of green patina give it a distinct silhouette. Design a new pose and original emblem. When the portal animates the statue, it follows the pulse from the box and takes the capsule as the nearest matching part. The little creatures, nicknamed **Staticlings**, are curious and homesick. One tries to squeeze back through a fading tear and tumbles out again. The statue is the final obstacle between them and the return station.

**Objective and progress.** Follow the Brassman, discover the return station, recover the capsule, and bring the Staticlings home. Planetary atom models are optional coin-style pickups for points, extra lives, and stamps. The full story can be cleared with zero atoms collected. Use the opening cutscene, one short scene at each level handoff, and a closing cutscene to tell the story. Keep the next objective on the results or map card so a skip never leaves players guessing.

## Cutscenes

Use in-engine pixel-art scenes made from the game’s existing sprites, short animations, still panels, and captions. Keep the first release to a lab opening and one Level 1 exit scene. Add the other transitions with their levels.

| When | Scene |
| --- | --- |
| **Opening · about 22 seconds** | Mr. Zorn packs his lunch, finds the 1958 demonstrator in the science closet, and plugs it in. The foam reaches the ceiling and the portal comes alive. The Brassman snatches the plutonium capsule. End on the objective **Follow the Brassman** and give the player control in the lab. |
| **Between levels · typically 3–8 seconds** | Use one clear story handoff per exit. The lab projector goes to **SIGNAL OK ✓** as the Brassman disappears into the locker hall. The cafeteria’s tray returns the scrap marked **1958 · STAFF ARCHIVE**. In the auditorium, the projector reveals the second basement. The level-to-level story table gives the clue and destination for each handoff. |
| **Ending · about 25 seconds, six panels** | Mr. Zorn seats the capsule and turns the pointer to HOME. The Brassman freezes, and the reversed portal drags the Staticlings home against their will. Play the short school-recovery montage, then cut to the Brassman’s new plaque. Close on Mr. Zorn finally opening the lunch he packed at the start. |

**Playback and skip.** Use a visible, keyboard-focusable **Skip** control and accept a fresh Jump press for skip. A held jump or touch from gameplay cannot skip the scene or trigger a jump as play resumes. Caption dialogue and story clues in English (English only since December 18) so the scenes work muted. Let players advance static panels at their own pace. Keep the play timer, hazards, and active power-up countdowns frozen while gameplay is suspended. Record a level clear and its rewards once before the exit scene. Watching or skipping lands in the same state, with the same score, unlocks, and next objective. Check skip at the start, during a transition, and at the ending. A wipeout or checkpoint respawn returns directly to play.

## Design decisions

| Decision | Revised plan |
| --- | --- |
| Controls | Use **Left, Right, and Jump** on every device. A tap gives a short hop and a hold gives a higher jump. Drop dedicated crouching and the active Substitute Folder decoy. |
| First release | Build and test a short graybox before laying out the full opening lab. The research’s 10 screens and 300 tiles are a starting reference. Expand only where another beat improves the level. |
| Opening hazards and power | Use one timed hazard type, the Sputtering Floor Vent, and one enemy type, the Runaway Projector. Reuse them in different arrangements. Use Safety Goggles and the level’s single Coffee pickup. Dry-Ice Puff stays a later-level idea. |
| Coffee power-up | Place exactly one optional steaming mug per level, near a meaningful hazard stretch. Picking it up automatically grants eight seconds of invincibility. |
| Express Hall Pass | Introduce a separate optional speed pickup in Level 2. For six seconds, pressing Left or Right triggers faster movement and an exaggerated arms-back run. |
| Score and extra lives | Each atom model gives 100 points. Every 10 unique atoms in the current level attempt earns one extra life. A new game starts with three extra lives in reserve. |
| Checkpoints and retries | Activate a halfway checkpoint in every level. A wipeout spends one reserve and respawns Mr. Zorn at the level entrance or the checkpoint. With no reserves left, the next wipeout ends the attempt. |
| Story and demo scope | Use one skippable closet-to-lab opening and one skippable Level 1 exit scene. Represent them with simple panels or props during the end-to-end graybox. Keep the mascot boss and all later routes in the full-game roadmap. |
| Visuals and tone | Feature the demo mishap, bald joke, and tardy bell. Prioritize three research additions at the art and comedy gate: the projector’s chalk diagram, the input-switch payoff, and the rotating Joke of the Day. Use the classroom rituals to introduce, reinforce, and pay off jokes during play. |
| Technical scope | Use a small static browser build and test on the actual target devices before scaling up. Treat the proposed jump arcs, reaction timings, and clear times as playtest hypotheses. |

## Score, extra lives, and checkpoints

| Rule | Player-facing behavior |
| --- | --- |
| **Atom models** | Each unique pickup gives **100 points**. Collect **10** in the same level attempt to earn **+1 EXTRA LIFE**, then another at **20**, and so on. The count toward an extra life starts at zero in each level. In the opening lab, all 25 are worth 2,500 points, two extra lives, and the Gold Lab Stamp. |
| **Starting lives** | Begin with Mr. Zorn on screen and **3 extra lives** in reserve, for four total attempts before any bonuses. Show the reserve count, atom count, and score. A reserve count of zero means the current attempt is still active. Carry unused reserves to the next level on a clear. |
| **Halfway checkpoint** | Put one safe checkpoint around the midpoint of every level. For Level 1, the attendance station stamps **PRESENT** and marks the respawn point. Place its trigger across all required routes and keep earlier missed atoms reachable on foot. |
| **Wipeout** | If a reserve is available, spend exactly one and respawn at the entrance before the checkpoint or at the checkpoint after it. Keep atom IDs, points, and already-earned extra lives in the current level attempt. An atom cannot be collected twice after a respawn. A hit absorbed by Safety Goggles or ignored during Coffee invincibility costs no life. |
| **Game Over and Retry Level** | A wipeout with zero reserves opens Game Over. **Retry Level** restarts this level at its entrance with three reserves. Reset this level’s atoms, points, bonus progress, and midpoint flag. Keep earlier cleared levels and their banked score. Bank the current level’s points once on clear. A voluntary Replay of a cleared level is a fresh stand-alone run and adds nothing to the campaign score or reserves. |

Use a short **+1 EXTRA LIFE** pop-up and an optional sound when the bonus lands. Keep the life count readable when muted and put Game Over in reach of both keyboard and touch. For the movement-only test course, use quick repeatable retries to let the player practice the vent. Enable the life and checkpoint rules in the complete opening-level build.

## First level · The Demo Went Fine

**Loop.** Run and jump across stools, tables, and shelves. Read the warning, cross the hazard, pick up atoms, and reach the exit. Any atom count clears the level. Cyan single-ring atom models trace the easier route. Place them near the intended line so players can follow the hint or pass by the pickup. Amber double-ring models offer optional detours. A player who misses an upper ledge drops back to the main route wherever practical.

| Beat | What happens | Main / optional atoms |
| --- | --- | --- |
| 1. Lab entry | Pass the rotating Joke of the Day board and the Friday candy jar. A flask poster and an atom poster roll their eyes in unison while Mr. Zorn proudly gives a thumbs-up. Present the closet discovery in a brief opening, then use his nurse line to set up the foam and portal in the lab. He straightens his coat, says “Lock in,” and keeps moving. Safe stool and table jumps teach the controls. | 4 / 0 |
| 2. Floor vents | Show the first vent on clearly visible flat ground with room to stop. A second vent introduces a table-to-table crossing. An upper reagent shelf offers the first optional detour. | 3 / 2 |
| 3. Attendance and projector | The checkpoint stamps **PRESENT**. On safe ground, **NO SIGNAL** becomes **AUTOFOCUS → SCALP** as the projector finds Mr. Zorn’s shiny head. “No tengo pelo.” Find Safety Goggles and learn the charge warning. Its first bonk gets a chalk diagram and “Finally. A physics problem.” Use the recovery opening to reach an optional shelf. | 3 / 2 |
| 4. Reagent racks | Take the forgiving lower lane or jump between upper shelves for three amber atoms. Place the level’s Coffee on a safe shelf at the start of the combined vent-and-projector stretch. After the cart bonks, show **INPUT?** on its display. A short dashed chalk arc can hint at the upper route from a safe takeoff. Combine threats only after each has been introduced and keep a recovery route beneath the shelves. | 3 / 3 |
| 5. Bell-schedule sprint | Cross a short remix of known hazards. The tardy bell rings by the exit. Mr. Zorn calmly flips the wall panel to **HDMI 2**. The chasing cart skids to a stop just short of his shoes and displays **SIGNAL OK ✓** with a slide of the Friday candy jar. “Let’s go!” He raises his phone for a selfie. The results card signs off with “Make smart choices.” Beyond the exit, the Brassman’s metal boot and the outline of its stolen capsule disappear into the blue-locker hall. | 3 / 2 |
| **Total** | **Gold Lab Stamp for collecting all 25 in a single level run.** | **16 / 9** |

**Vent.** A flat, safe grate visibly rattles and gives off wisps before a short, clearly shaped plume becomes dangerous. Start with the report’s 1.40 s safe, 0.65 s warning, and 0.95 s active phases. The early encounter needs a safe place to see the full cue and wait for the opening.

**Projector.** Rolls between waypoints, stops and leans back, locks its travel direction with a visible focus cone, then charges and bonks into scenery or reaches its travel limit. Try a 0.60 s warning and a 0.90 s recovery first. Only the cart’s body during its charge deals damage. The spotlight indicates the lane. Stage the scalp gag on safe ground before any damage window. A small shine and momentary misfocus sell the gag. Keep the actual charge cue distinct and show it before the player enters a stretch with limited escape options.

**Comedy implementation.** Add these beats after the end-to-end graybox has working collisions and timing.

- **Chalk diagram (superseded Dec 18).** Nick asked for the chalk snapshot and the recovery pips to be removed: they drew over the two Staticlings riding the cart. A recovering cart now shows its dark recover pose with the riders dazed on top, the scalp/physics gag where it applies, and, after stopping on its own at its travel limit, braking marks on the floor. Do not add the diagram or pips back in later art passes. The original note follows for reference. A bonk briefly diagrams the contact force from the obstacle on the cart, with the arrow pointing away from the obstacle. For a cart stopping on its own at its travel limit, use a braking mark instead. Hold the impact pose as a chalk snapshot and clear it when the projector’s recovery state ends (initially 0.90 s). A short row of shrinking pips may clarify time left if the wobble is hard to read. Anchor any optional shelf hint to a real, measured jump from that takeoff point. Shorten or drop the hint if it looks like a landing surface or implies a jump a player cannot make.
- **AV payoff.** Use the same error-screen framing for **NO SIGNAL**, **INPUT?**, and **SIGNAL OK ✓** so players connect all three. The near miss uses a brief, non-damaging completion animation and cues the cut to results. The finish and rewards register on crossing the exit and survive an immediate skip. Use the rare “I’ve gotta post this!” line as an alternate selfie take.
- **Replay board.** Start with a small curated set of short science dad jokes in English (English only since December 18). Rotate on a new run via Replay and keep the same joke across checkpoint deaths. Give the eye-roll one quick reaction pose and keep the foam eruption clear of the jump route. If a caption helps the joke, display it in the safe entry area.

**Safety Goggles.** The optional pickup automatically absorbs one hit and grants a brief recovery window. Indicate that window with a steady outline or icon. The goggles snap on visibly and fly off on impact. Mr. Zorn’s normal sprite follows the glasses-free photo reference.

**Wipeout and results.** Apply the reserve-life and checkpoint rules above. On a respawn, aim to return control within 0.65 s. Reset enemy positions, vent phases, and the goggles pickup. Discard buffered jumps and continue reading currently held directions. Keep already-played PA lines, the wipeout count, and elapsed time within the current level attempt. The results card shows **Score**, **Atoms / 25**, **Time**, **Wipeouts**, and the Gold Lab Stamp when earned. Provide a clear **Replay** action. Pause and background-tab time do not count toward a clear. Wipeouts do. Store best time, best atom count, and best score on the device when available. Ring the bell once at the exit or at 1:50 of active play if the player is still in the lab. It carries no time penalty. Stop the clock at the exit. Let Jump skip the remaining animation straight to results. The selfie is an in-game sprite and the phone lowers into the results card.

## Character, setting, and comedy

- **Mr. Zorn.** Bald head, light goatee, no regular glasses, blue polo, white lab coat, black dress pants, and black dress shoes. Bring the photo likeness through in the head silhouette and goatee. Use a larger title portrait if the face needs more detail than a small gameplay sprite can carry.
- **The lab.** Give the room rectangular windows, beige tile, honey-oak cabinets, black-topped tables, metal stools, fluorescent fixtures, and a periodic table poster. Hang the red square pennant with its original geometric snowflake. Use pale stone arches outside the windows to tie the lab to the later parts of the fictional school. A fictional **BRASSMEN** poster in the locker hall previews the statue’s silhouette. At the galleria entrance, show its empty pedestal with fresh boot marks and a plaque depicting the original pose.
- **Readability.** Use four distinct areas on a narrow phone: a top caption lane outside the hazard sightline, low-contrast background wall art, a clear gameplay plane with bright standable edges, and a bottom touch-control deck outside the action. Keep a whiteboard, poster, or plaque visually distinct from a ledge. Character actions and reaction poses should read in silhouette, including the projector’s lean before charging. Check grayscale and muted portrait captures before approving the art.
- **Character voice.** Start class with the kind of joke that earns an eye roll. A sample board line is “Why can’t you trust atoms? They make up everything.” Use “Lock in” before a challenge, and save “Make smart choices” for the farewell. Give him one chance to get genuinely excited about the physics, such as saying “Finally. A physics problem.” after seeing where the cart stops. Use calm, deliberate troubleshooting when the tech fails and an unguarded “Let’s go!” when the fix works.
- **Lunch.** Mr. Zorn has celiac disease and is vegetarian. His packed lunch appears briefly at the start, in the cafeteria, and in the ending. The joke is the cafeteria’s automated menu and the school’s interruptions. Keep food preferences as character and story details.
- **Classroom rituals and personal props.** Keep the **Brain Break** sign and Friday candy jar in the lab. A framed black belt with a small “5th dan” label and a generic “Veteran” mug can sit in the background. If time and readability permit at the art gate, try three optional variants: a safe-ground stretch that becomes a one-foot balance and cancels instantly on input, a single thin glint when the Safety Goggles fly off, and a hop-triggered candy animation with alternate selfie frames for standard, zero-atom, and full-collection clears. Candy is cosmetic and leaves the atom count unchanged.
- **Delivery.** Stage foreground comedy during safe pauses, projector recovery, and the exit. If a gag competes with a warning, give the warning priority and defer or omit the gag. Keep flavor captions to roughly two short lines with a high-contrast backing. Let the visual punchline read before the caption explains it. Caption “No tengo pelo” as spoken in both languages, with “I don’t have hair” as an English gloss if space allows. Pair the original bell with a simple bell icon and **TARDY BELL** / **TIMBRE DE ENTRADA** in the caption lane. Start muted with sound easy to enable. Avoid rapid flashes and skip repeat dialogue after a wipeout.

## Fictional school environments

> **Superseded for Levels 5 to 8.** The level numbers, order and handoffs in the rows for Levels 5 to 8 below are replaced by the table at the top of this document and by `LEVEL-5-OUTLINE.md` to `LEVEL-9-OUTLINE.md`.

Use the school, auditorium, and cafeteria reference photos for materials, lighting, and silhouettes. Draw original, side-on pixel-art tiles for the seven spaces below. Repeat pale stone, dark metal, and warm flooring across the fictional campus. Redesign room shapes, stair runs, window divisions, and connections around the platforming routes.

| Space | Cues from the photos | How it works in the level |
| --- | --- | --- |
| **Locker hallway** · Level 2 | Repeating deep-blue lockers, low acoustic ceiling, rectangular fluorescent lights, pale polished floor, and recessed doors. Group the lockers in uneven runs to break up the long visual rhythm. | Begin the passing-period sprint here. Closed locker banks read as background. Selected doors swing into the route with a visible warning. Use clear floor-level lanes for the book carts and a few quiet door recesses where players can stop and judge timing. |
| **Galleria** · Level 3 | The atrium and galleria are one space. Combine pale masonry, white roof ribs, skylights, a large glazed arch, and dark balcony rails into a single tall room. Set a wide entry concourse beneath two offset stair runs and staggered landings. Use an original plan and window pattern. | Enter from the narrow locker hall. Begin with a wide lower concourse and a bench-and-planter atom detour, then climb via the linked lifts. The Brassman’s empty pedestal establishes where the statue came from. Put an optional landing above a safe catch floor and frame the generic **GYMNASIUM** entrance in the distance. |
| **Cafeteria** · Level 4 | Tall grid windows between pale stone piers, suspended strip lights, warm plank flooring, pale round tables, and alternating blue and wood-tone chairs. Add an original abstract wall mural with echoes of the photo’s bright colors. | Start on a wide aisle and hop onto selected table platforms. Cross a short tray-return conveyor near the serving counter. Use the table islands for optional amber-atom jumps while keeping window mullions, most chairs, and distant tables behind the action. |
| **Staff office** · Level 5 | A short fictional service spur leads to an office with staff mail slots, worktables, supply cabinets, records drawers, and a shared copier. Reuse pale stone at the entrance and fluorescent fixtures overhead. | The office is the level and the jammed copier is its centerpiece. Use worktables as approach platforms. Put an optional steaming Coffee mug on a safe desk just before the first paper critters. Locate the three existing latches on the copier and have the reset print the equipment record and tech-check pass. |
| **Auditorium** · Level 6 | Forest-green seats with wood armrests, dark wood wall panels, cream plaster and decorative grilles, warm pendant lights, a deep balcony, and a navy curtain framing a raised wood stage. Simplify the curved apron and redesign the balcony stairs and trim. | Run down the aisle and onto the stage, then take a short optional balcony loop. Cross moving scenery onstage using visible stage cues. Keep seating and the orchestra-pit rail in the background so the playable aisle and stage edge read clearly. |
| **Gymnasium** · Level 7 | Glossy maple, tall exposed roof trusses, dark suspended hoop supports, simple wall padding, and stacked bleachers. Use slate-teal padding, charcoal framing, and plain cream striping for a fictional color scheme. | Stage *Final Exam* across the main court. Put the scanner’s four answer bubbles on a temporary row of low exam platforms. Use a clearly marked bleacher landing for the elevated **GRADE TEST ✓** escape, with a measured route up before the sweep. Keep the other bleachers, rails, hoops, and trusses behind the collision plane. |
| **Basement beneath the basement** · Level 8 | Fictional stone foundation walls, old equipment shelves, shallow pipe alcoves, warm utility lamps, and a much older sealed arch below the ordinary basement. Use darkness in the background and pools of warm light along the route. | Descend past the first basement into the original return chamber. Put the final boss on a broad maintenance floor with two charge relays, clearly marked refuge ledges, and ample sightlines. Invent the entrances and floor plan. |

**Fictional signage and markings.** Use **FAIR VERONA HIGH SCHOOL** and **BRASSMEN** on invented signs and posters. Use generic English wayfinding, including **GYMNASIUM** and **STAFF OFFICE** (bilingual signs were superseded on December 18: English only). Give the gymnasium an original geometric center-court mark and leave the baselines free of lettering. Use a fictional scoreboard and generic wall panels. Keep real school and team names, initials, mascots, logos, uniforms, banners, room numbers, and photos of people out of game art, menus, captions, and promotional screenshots.

**Art and collision handoff.** Build small reusable tilesets for lockers and ceiling lights, galleria stone, skylight bays, landings and railings, cafeteria tables and tray-return pieces, staff office desks and mail slots, auditorium balcony and stage pieces, court and bleacher sections, and a small stone-and-lamp kit for the sub-basement. Keep polished-floor reflections soft so they never look like a lower route. At phone scale, every standable edge gets a clear top highlight, and foreground hazards take priority over architecture. Test one side-on blockout for each space on a narrow portrait viewport before drawing its final background. Include only the hallway glimpse in the opening demo’s asset payload.

## Browser build

- **Runtime.** Use TypeScript compiled to JavaScript and Canvas 2D with a 480 × 270 internal view, a 16 px tile grid, and 60 Hz fixed-step simulation. Use crisp pixel scaling and a simple camera dead zone with forward look-ahead. Keep level geometry, collectible IDs, hazards, and localization strings in editable data. Package the demo as a static folder suitable for ZornScience’s existing web hosting.
- **Input.** Arrow keys or A/D move, and Space, W, or Up jumps. Keep restart, pause, and mute available in the interface. Fit the portrait playfield above a dedicated thumb area. Support landscape too. Use separate touch pointers so a player can hold direction and jump simultaneously. Respect device safe areas, give each pad at least 48 CSS px, and clear inputs on canceled touches, focus loss, and tab changes. Prevent gesture interference within the game controls while preserving ordinary page navigation.
- **Jump tuning.** Start near 160 px/s top speed, a 68 px full-jump target, a 0.34 s rise target, about 100 ms of coyote time, and about 117 ms of jump buffering. A buffered jump should still be short if its button was released before landing. Measure actual jump traces in the engine from a standstill, at running speed, and between shelves of different heights. Lay out required jumps inside a forgiving envelope. The report’s maximum range uses sustained speed and a level landing, so it cannot certify a jump to a higher shelf. Consider apex hang and corner correction only when the basic controls and collisions are working.
- **Delivery budget.** Target at most 3 MB transferred before first play on an uncached load. Host sprites, UI, and audio with the game. Aim for smooth 60 fps on a representative school Chromebook and student Windows laptop, plus stable play on a lower-end Android phone and iPhone Safari. Test menus and restart with keyboard focus and touch. Keep progress on-device. The demo needs no account, external service, analytics, or public leaderboard. Keep UI and gag copy in English (Spanish was removed on December 18).

## Build and test gates

| Gate | Build | Advance when |
| --- | --- | --- |
| 1. Movement graybox | Build a short route with a safe stool and table, a low ceiling, a high shelf, and one vent. Use rectangles and include portrait touch from day one. Keep retries repeatable for control testing. | Players can clear the required jumps from a reasonable approach on a phone and school laptop. Simultaneous run/jump works. A canceled touch or app switch never leaves movement stuck. |
| 2. End-to-end graybox | Build all five beats, the two threats, goggles, one Coffee mug, halfway checkpoint, 25 atoms, score, reserves, and results/Game Over screens. | Demonstrate zero-atom and 25/25 clears, exactly 100 points per atom, and one bonus each at 10 and 20. Verify three starting respawns without pickups before Game Over on the next wipeout, entrance and midpoint spawns, no duplicate rewards, a clean full retry, backtracking, Coffee activation and expiry without a second mug on respawn, opening and exit cutscene skips with the same progression and score, and completion without local storage. |
| 3. Classroom art and comedy | Add the chalk diagram, AV error-to-fix sequence, and rotating joke board alongside the existing foam, scalp, and bell beats. Check optional variants after those work. | On a muted portrait phone, the bonk reads as a recovery, the input change reads as the fix, and the eye-roll reads as a response to the joke. No gag covers a hazard or a standable edge. Check both languages, grayscale, the skip, bell once on quick and slow runs, rotation on Replay, and the 3 MB cold-load budget. |
| 4. Uncoached playtest | Observe eight students, four on school computers and four on phones split across iOS and Android. Mute half of each group. Use anonymous notes for first jumps, hazard hits, restarts, time to clear, and spontaneous replay. | Fix reproducible input failures and route blockers before release. If two muted players miss the same cue, revise its visibility or timing. If multiple players confuse the same prop with a platform, revise the art. If fewer than three players choose Replay, inspect the results screen and optional route before adding levels. Retest the change. |

Aim for a typical first clear near two minutes, treating the small playtest as a way to find friction. Ask what players remember about Mr. Zorn and which moments felt familiar before prompting about individual gags. Then check whether muted players can tell when the cart recovered and what stopped it at the exit. Ask players who replayed whether they noticed the board change. Include someone unfamiliar with the school when checking visual jokes. Treat replay and comprehension results as playtest observations. Track where players hesitate and how often they die alongside clear times. During device verification, include narrow portrait, rotation, browser interruption, and one complete muted run. If players regularly stall at a single jump or hazard, fix that encounter before changing global movement.

## Level-to-level story

> **Superseded for Levels 5 to 8.** The level numbers, order and handoffs in the rows for Levels 5 to 8 below are replaced by the table at the top of this document and by `LEVEL-5-OUTLINE.md` to `LEVEL-9-OUTLINE.md`.

| Stage | What sends Mr. Zorn into the next level |
| --- | --- |
| **1 · The Demo Went Fine** | Mr. Zorn stabilizes the lab projector with **HDMI 2**. At the classroom door an enormous brass boot lands beside him. The stolen capsule glints, and its owner disappears into the locker hall. |
| **2 · Three-Minute Passing Period** | During the last-minute music, Staticlings ride the book carts. The figure from the school’s **BRASSMEN** poster disappears into the galleria. The route stays open after the tardy bell. |
| **3 · The Galleria Has a Second Floor?** | On the lower concourse, Mr. Zorn passes the Brassman’s empty pedestal. The linked lifts let him catch sight of the moving statue on the opposite gallery. It ducks through a **CAFETERIA** door as a smaller Staticling tries and fails to squeeze home through a fading tear. |
| **4 · Lunch Rush** | The tray return brings back a scrap of the demonstrator’s inventory tag stamped **1958 · STAFF ARCHIVE**. The service exit points to the staff office and its records. |
| **5 · The Staff Office** | Clearing the shared copier’s jam prints the archived equipment card. It shows the capsule and the **RETURN STATION**, with the lowest floor label cut off. An attached tech-check pass points to a building survey on the auditorium’s AV system. |
| **6 · Cue the Chaos** | Restoring the auditorium’s projector reveals a second room beneath the regular basement. The entry symbol matches a service panel behind the gymnasium bleachers. The Brassman’s capsule is interfering with the scoreboard as the statue heads for the opening. |
| **7 · Final Exam** | In the gymnasium, the scanner mistakes the Brassman’s capsule for an answer sheet and takes over the court. Use the marked lanes to clear it. The **GRADE TEST ✓** platform parks the scanner and clears access to the basement stair. The Brassman stomps down ahead of Mr. Zorn. **EXAM COMPLETE** looks like a finish until the box points down and Mr. Zorn says, “There’s a basement under the basement?” |
| **8 · The Basement Below** | Follow the original foundation walls to the return station. Use the Brassman’s momentum to recover the capsule, turn the passage homeward, and return the Staticlings. The statue goes still. |

## Where the game goes next

> **Superseded for Levels 5 to 8.** The level numbers, order and handoffs in the rows for Levels 5 to 8 below are replaced by the table at the top of this document and by `LEVEL-5-OUTLINE.md` to `LEVEL-9-OUTLINE.md`.

| Level | New idea after the first stage proves itself |
| --- | --- |
| 2. Three-Minute Passing Period | Run through the blue-locker hall to the galleria entrance. Start at 3:00 and announce “Two minutes to class” at 2:00. At 1:00, music and moving speaker-note icons cue the late rush. Put an Express Hall Pass in a side recess beside a long, clear straightaway. Keep the **On Time** stamp, allow late clears, and consider an optional Dry-Ice Puff jump. Introduce the Brassman with a poster reading **BUILT TO STAND STILL**. |
| 3. The Galleria Has a Second Floor? | Take a floor-level route through the concourse before climbing the staggered atrium landings. Use a visible rope to link the counterweight lifts, so riders see one rise as the other descends. Use a stationary maintenance landing for optional atoms. Warn players before a short steam-grille crossing near a lift. Keep missed jumps recoverable on the lower concourse. |
| 4. Lunch Rush | Cross the sunlit cafeteria by the main aisle or a short table-top detour. Use a wide return counter and a marked tray belt to get through a lunch system that keeps sending the same tray back. Leave through the service hall. |
| 5. The Staff Office | Enter past mail slots, counters, and archive drawers, then cross worktables to reach the shared copier. The copier prints paper critters and highlights three numbered latches in sequence. Pick up Coffee for a short invincibility window or use the safe gaps to reach the latches. Land on each active latch. The reset prints the archive card and an **AUDITORIUM TECH CHECK** pass. Try the passive Magnetic Stir Bar on optional atom clusters. |
| 6. Cue the Chaos | Cross the green-seat auditorium, learn the stage cue from a safe aisle, and use it to time jumps over low rolling scenery carts. Take an optional balcony route for amber atoms. Reach the stage-side control desk and finish the tech check. |
| 7. Final Exam | Turn the maple gymnasium floor into the exam arena. Make the rolling answer-sheet scanner sweep four oversized A–D bubbles. Hatch unsafe platforms and give the safe one a solid rim. Use silly quiz prompts as flavor. The final **ALL OF THE ABOVE** sweep marks the elevated **GRADE TEST ✓** escape platform in time to make the jump. Clearing the gymnasium arena opens the route to the basement stair. |
| 8. The Basement Below | Descend from a recognizable utility basement into an older stone chamber. Use the Brassman’s charges to wake the return station, recover the capsule, and send the visitors home. |

### Level 2 power-up · Express Hall Pass

> **Removed on December 7, 2026.** Its speed effect moved to the Coffee; see the note at the top.

Pick up the **Express Hall Pass** to unlock the fast run for **six seconds of active play**. Start at **210 px/s top speed** versus **160 px/s** normally, then tune against the actual route. Left and Right still steer the sprint and Jump still works. Jump timing, jump height, and the ability to stop and turn should feel familiar. Measure the boosted horizontal jump reach separately and keep all required jumps and the On Time stamp achievable at normal speed. The speed boost provides no invincibility. Coffee handles that separately, with its own timer if both are active.

Put the first pass in a safe side recess that opens onto a long, readable straightaway. Keep the Coffee mug near the later locker-and-book-cart crossing. The pass stays optional and returns on a fresh level attempt. Once used, it stays gone on checkpoint respawns. End the speed effect on a wipeout, level change, or expiry. Pause the timer during cutscenes and when play is paused or the tab is hidden. If later levels reuse the pass, place it before another readable stretch with enough room to slow down for hazards.

Draw an original Mr. Zorn sprint pose with his torso tilted forward, elbows and arms swept up behind him, and his lab coat trailing like a wind-up toy finally let loose. His expression stays serious. The first pickup can flash **AERODYNAMIC. PROBABLY.** briefly in the caption lane. Use a pass icon and countdown, and let the run pose carry the joke on a muted phone. Return to the regular pose when he stops or the effect expires. Check that the faster run still sees hazards in time, turns under control, and transitions cleanly back to normal speed, including if it expires midair.

### Level 4 · Lunch Rush

In the transition into Lunch Rush, Mr. Zorn arrives at the end of lunch. The cafeteria menu flips to **TODAY’S SPECIAL · BREAD WITH A SIDE OF BREAD**. He sets his lunch on a table and says, “Celiac. Vegetarian. I brought backup.” His box shows a label reading **GLUTEN-FREE · VEGETARIAN** and a glimpse of a rice, bean, and roasted vegetable bowl. The tray return rattles before he can take a bite. He closes the box, puts it back in his bag, and follows the noise. The cafeteria is quiet, but the tray return has one tray stuck on an endless loop. A scrap of the device’s inventory tag rides on it. Play the contradiction between the empty room and the machine still taking lunch service very seriously.

| Section | Playable beat |
| --- | --- |
| **Window aisle** | Start among long window shadows and rows of pale round tables. Follow tiled floor bands through the main aisle. Use a low bench to reach one safe practice tabletop with a bright, flat rim and a visible step down. |
| **Table islands** | Continue along the floor or take a side route across two or three clearly edged tables to reach amber atoms. Keep table legs and chair backs out of the landing space. Missed jumps return players to the aisle. |
| **Tray return** | Show a single tray drifting along the belt before the first crossing. Floor arrows and moving belt slats show its direction, and the belt carries Mr. Zorn only while he is standing on it. Introduce a short belt moving with the player, then a short one moving against the player. Keep a stationary landing between them and size both crossings to work from a normal jump. At the opposing belt, the returning tray becomes a low contact hazard with a readable approach. Keep a stationary gap where players can wait and jump. Preserve the tray’s silly return loop at the exit. |
| **Service exit** | Reaching the service doorway triggers the final gag. The tray pops out with a fresh **PLEASE RETURN YOUR TRAY** sticker. Mr. Zorn takes the scrap stamped **1958 · STAFF ARCHIVE** while the empty tray goes around again. The service exit points toward the staff office. |

Keep **Left, Right, and Jump** as the only gameplay controls. The tray belt is a movement surface with a predictable direction; the chapter carries no lunch timer. Check both belt directions on keyboard and touch. On a muted portrait phone, players should read the belt direction before stepping on it and distinguish standable tables from the seating behind them. Rework the real layout into a side-on fictional route and use empty chairs, invented menu boards, and an original mural.

## Coffee power-up and placement

> **Superseded on December 7, 2026.** Coffee is now six seconds of extra speed with no protection; see the note at the top.

> **Superseded for Levels 5 to 8.** The level numbers, order and handoffs in the rows for Levels 5 to 8 below are replaced by the table at the top of this document and by `LEVEL-5-OUTLINE.md` to `LEVEL-9-OUTLINE.md`.

Each level has one optional steaming mug across all routes. Touch the mug to activate **eight seconds of invincibility**. Mr. Zorn can pass through damaging enemy and hazard contacts without taking a hit, getting knocked back, losing a life, or spending a Safety Goggles shield. Movement speed, jump height, and terrain collisions stay the same.

Use a steady warm outline and a cup icon with a countdown. An optional sip sound can mark pickup. The timer runs during active play and pauses when the game is paused or the tab is hidden. Clear the effect on a level change or wipeout. Once collected, the mug stays gone through checkpoint respawns and backtracking. A fresh Retry Level or Replay resets it for that new attempt.

Set each mug on a safe, visible perch beside the main route. Players can leave it alone, wait for the right opening, or take it and reach the next danger with most of the eight seconds remaining. Keep required routes clearable without it. Test damaging contact during and after the effect, pause and resume, shield retention, and no second mug after respawn. Check that the icon and expiry read on a muted phone.

| Level | Single Coffee pickup |
| --- | --- |
| **1. The Demo Went Fine** | On a safe shelf at the entrance to the reagent racks, where the vents and the runaway projector overlap. Players have already learned both warnings. |
| **2. Three-Minute Passing Period** | In a door recess immediately before the final locker-and-book-cart crossing, where it can help during the one-minute rush. It stays available if the player arrives late. |
| **3. The Galleria Has a Second Floor?** | On a landing before a short maintenance steam-grille crossing onto a lift. Use the established vent warning, with a safe waiting spot and readable landing. |
| **4. Lunch Rush** | On the stationary counter between the two conveyor belts, before the opposing belt and its returning tray. |
| **5. The Staff Office** | On a safe desk before the first cluster of paper critters, with the copier approach visible from the mug. |
| **6. Cue the Chaos** | On a stage-wing prop table before the tightest pair of rolling scenery carts, after the rehearsal cues have been introduced. |
| **7. Final Exam** | On a protected sideline bench near the late answer-sheet sweeps. Leave it reachable from a marked safe lane before the finale. |
| **8. The Basement Below** | On a refuge ledge between the Brassman’s two relays. It gives players a chance to recover while setting up the second charge. The relays and capsule still have to be activated normally. |

### Level 6 · Cue the Chaos

> **Superseded.** The auditorium is now Level 7 and is built from `LEVEL-7-OUTLINE.md`. Of this section, only the tech-check finish is kept.

The copier prints a pass for a tech check, so Mr. Zorn heads into the empty auditorium. The auto-rehearsal is running anyway. He has to get from the back aisle to the stage-side control desk while the set changes rehearse themselves.

| Section | Playable beat |
| --- | --- |
| **House lights** | Start beneath the balcony. Follow aisle lights past the empty green seats and around the wood stage apron to a shallow set of stage steps. From a safe landing, see one low scenery cart roll across a taped lane before crossing it. |
| **Stand by** | A lit **STAND BY** sign and matching chevrons on the stage floor mark each lane before **GO** starts the low scenery cart rolling. Jump over the cart or wait for it to pass. Keep the tall painted backdrops behind the playable lane. Repeat the cue in two increasingly tight crossings. A steady spotlight can follow the scenery for the joke, while the sign and floor marks carry the timing with sound muted. |
| **Balcony detour** | Take a short side stair to a clearly edged landing for amber atoms, then drop back to the main aisle from a marked return ledge. Keep this route optional and place the actual climbing edges in front of the decorative balcony rail. |
| **Tech check** | Reach the desk with the existing movement controls to trigger a brief, skippable finish. Mr. Zorn selects the correct input, the scenery carts stop, and the projection screen asks, “Can everyone see my screen?” One empty seat flips up in reply. The screen switches to the archived building survey, revealing two basement levels and an entrance marked behind the gymnasium bleachers. A brief cut to the gymnasium shows the capsule glinting there as the answer-sheet scanner wakes up. The wing exit lights up. |

Keep **Left, Right, and Jump** as the only gameplay controls. Use a single repeatable scenery cycle, with a visible warning, a brief crossing, and a safe reset. Give each lane a standing area and verify on a muted portrait phone that the whole warning is visible before the player commits. Use stable house lighting with no blackouts or strobes. Draw empty seats, generic projection slides, and original decorative patterns. Keep the photographed audience, performers, event signage, and identifying marks out of the art.

### Level 8 · The Basement Below

> **Renumbered.** This is now Level 9, built from `LEVEL-9-OUTLINE.md`, which keeps these three boss beats and adds the rules for them.

Make the descent the quietest stretch of the game. Start with ordinary utility shelves and wide steps, then move into rougher stone, dust, and a copper-rimmed arch. Put a **1958** installation plate beside a recess shaped like the demonstrator. Mr. Zorn slides the box into the station. The Brassman plants its feet in front of the arch with the capsule lodged in its chest. A Staticling peers out from behind a pipe and points toward the homeward arrow.

| Boss beat | What the player does |
| --- | --- |
| **1. Read the charge** | From a safe entrance ledge, watch the Brassman plant one boot, pull the other back, and lean into a dash. An arrow on the floor shows its committed direction. Line up beyond the first floor relay, then jump onto a bright refuge ledge. The statue’s boot strikes the relay and the relay stays lit. |
| **2. Wake the other side** | Cross between dashes. The Brassman scrapes its boot like a runner, then uses the same clear warning before it commits. Dodge onto the second ledge and let its stomp activate the second relay. Both relays display the homeward arrow. The impact knocks the plutonium capsule out of its chest and onto a marked safe patch. |
| **3. Recover the capsule** | Move over the loose capsule, then reach the box to install it and turn the pointer to **HOME**. The Brassman begins one last stride and freezes mid-step as the portal switches direction. The portal pulls the Staticlings home against their will; by now they like it here, and they grab whatever they can before being dragged through. |

The boss encounter uses Left, Right, and Jump. Stage the relays as broad floor strips so players can solve the pattern without precise baiting. Put the halfway checkpoint at the chamber door. A wipeout with a reserve spends one and respawns Mr. Zorn there with the two relays reset. After Game Over, Retry Level starts at the top of the descent. Test that relays, dodge ledges, the capsule, and the socket are clear on a muted phone. Keep all required standing surfaces and warnings visible in the dark.

**Ending.** The smallest Staticling clings to the arch longest, and as its grip fails, a slip stamped **MAKE SMART CHOICES** flutters out of its hand to Mr. Zorn. The projector stays in focus, the staff copier prints one normal page, and the lunch tray finally stays put. In the galleria, a maintenance dolly brings the Brassman back to its pedestal, still frozen mid-stride. Someone adds a label underneath reading **PLEASE REMAIN STILL**. Back upstairs, Mr. Zorn puts the unplugged box on the shelf and closes the closet. He finally opens his packed lunch. The intercom announces, “The cafeteria will close in one minute.” He takes a bite anyway.

**Recurring intercom.** Let a wall speaker pulse and show a short **PA** caption in quieter stretches. Start with “The science wing remains open. Please step around the science.” Later, the school asks that the mascot remain on its pedestal, announces that “the tray return is now returning trays,” and asks everyone to limit the staff copier to one paper jam per period.

The next build is the **movement graybox**, with working keyboard and touch, a handful of test jumps, and one clearly telegraphed vent. Leave final sprites and the remaining stages until that route feels good on a phone and a school laptop.

## Sources and assumptions

- *ZornScience Web Platformer Design*, pp. 1–2 (design verdict), 7–16 (controls, movement, and hazard readability), 19–24 (opening level and resets), and 28–36 (runtime, playtest, and expansion). The level-length and timing estimates inform the starting design and need verification on the playable build.
- *Game Concept Art*, December 4, 2026. Earlier concept discussion, Mr. Zorn’s likeness and attire, lab reference, and five-level outline. The photos and concept art are the visual references for the art pass.
- *Mr. Zorn’s personalization questionnaire*, completed December 5, 2026. Source for character traits, classroom rituals, passing-period timing, and lines such as “Lock in” and “Make smart choices.”
- *ZornScience Visual Comedy Concepts*, pp. 1–8 (comedy staging and phone layout), 11–18 (concepts), and 19–22 (priority and playtest checks). The chalk snapshot, input sequence, and board rotation are the selected first-level additions. The research’s timing, readability, and replay estimates remain playtest hypotheses.
- Six user-supplied school reference photos from December 5, 2026 show two gymnasium views, a locker hall, a peaked concourse, a stair atrium, and a tall skylit interior. Four additional user-supplied auditorium views inform the green seating, balcony, cream plaster, wood apron, and curtain. The user-supplied cafeteria photo informs the high windows, stone piers, suspended lights, table and chair shapes, and wall-art placement. The level assignments, palette changes, and floor layouts are original adaptations. The portal device, Staticlings, Brassman, and sub-basement route are story proposals. The 1901 date and the old equipment closet and lower basement come from the user’s description. The fictional chamber, building survey, and level connections are original. No gameplay build or device tests have been run.
- Fair Verona High School takes its name from the prologue’s “In fair Verona” in Shakespeare’s play. [Folger Shakespeare Library](https://www.folger.edu/explore/shakespeares-works/romeo-and-juliet/read/PRO/)
- The radiation trefoil dates to 1946, and the magenta-on-yellow version was adopted at Oak Ridge in 1948. The fictional demonstration box is dated 1958 for its period styling. The school installation and portal fiction are original. [ORAU Museum of Radiation and Radioactivity](https://www.orau.org/health-physics-museum/collection/warning-signs/index.html)
