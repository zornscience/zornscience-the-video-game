// Game flow around the simulation: opening scene, play, exit scene, results,
// Game Over. No DOM here, so tests drive it directly.
//
// While a scene is showing, the simulation is not stepped at all: the clock,
// vents, carts and the Coffee countdown stay exactly where they were.

import { createGags, stepGags, type GagEvent, type GagState } from './gags';
import type { Level } from './level';
import { createState, step as stepSim, type SimEvent, type SimInput, type SimState } from './sim';
import type { BestStore, RecordOutcome } from './storage';
import type { StringKey } from './strings';
import { frames, type Tunables } from './tunables';

export type Phase = 'intro' | 'play' | 'outro' | 'results' | 'gameover';
export type SceneId = 'intro' | 'outro';

export interface Panel {
  caption: StringKey;
  seconds: number;
}

// Still panels with captions. Each shows for its time, or until the player
// asks for the next one.
export const SCENES: Record<SceneId, Panel[]> = {
  intro: [
    { caption: 'intro1', seconds: 3.2 },
    { caption: 'intro2', seconds: 3.4 },
    { caption: 'intro3', seconds: 3.2 },
    { caption: 'intro4', seconds: 3.4 },
  ],
  outro: [
    { caption: 'outro1', seconds: 2.4 },
    { caption: 'outro2', seconds: 2.4 },
    { caption: 'outro3', seconds: 2.6 },
  ],
};

/** After the exit, presses are ignored this long so a jump through the door cannot skip the scene by accident. */
export const OUTRO_LOCKOUT = 0.25;

export interface SceneState {
  id: SceneId;
  t: number; // steps since the scene started
  panel: number;
  panelT: number; // steps on the current panel
}

export interface RunResult {
  score: number;
  atoms: number;
  total: number;
  timeTicks: number;
  wipeouts: number;
  gold: boolean; // every atom in this one run
  livesLeft: number;
}

export type GameEvent = SimEvent | GagEvent | 'sceneStart' | 'panel' | 'sceneEnd';

export interface GameOptions {
  intro: boolean; // play the opening scene before the first attempt
}

export class Game {
  sim: SimState;
  /** Jokes and small effects for this attempt. They survive a respawn and start over with a new attempt. */
  gags: GagState;
  phase: Phase;
  scene: SceneState | null = null;
  result: RunResult | null = null;
  outcome: RecordOutcome | null = null;
  attempt = 1;
  /** How many times a clear has been recorded. One per cleared attempt, whatever happens to its scene. */
  clearsRecorded = 0;
  /** True when the tardy bell rang on the step the exit was crossed, not earlier at its time limit. */
  bellAtExit = false;
  events: GameEvent[] = [];
  private prevDir: -1 | 0 | 1 = 0;

  constructor(
    readonly level: Level,
    readonly tune: Tunables,
    private readonly store: BestStore,
    options: GameOptions,
  ) {
    this.sim = createState(level, tune);
    this.gags = createGags(level, this.attempt);
    this.phase = 'play';
    if (options.intro) this.startScene('intro');
  }

  /** Advance one 1/60 s step. */
  step(input: SimInput): void {
    this.events = [];
    if (this.phase === 'intro' || this.phase === 'outro') {
      this.stepScene(input);
    } else if (this.phase === 'play') {
      stepSim(this.sim, input, this.level, this.tune);
      this.events = [...this.sim.events, ...stepGags(this.gags, this.sim, this.level, this.tune, this.sim.events)];
      if (this.sim.mode === 'cleared') this.onClear();
      else if (this.sim.mode === 'gameover') this.phase = 'gameover';
    }
    this.prevDir = input.dir;
  }

  /**
   * The caption for the panel on screen. `bell` asks for the bell cue beside
   * it: only on the first exit panel, and only if the bell rang at the exit.
   * A bell that already rang at its time limit is not announced again.
   */
  sceneCaption(): { key: StringKey; bell: boolean } | null {
    const sc = this.scene;
    if (!sc) return null;
    return {
      key: SCENES[sc.id][sc.panel]!.caption,
      bell: sc.id === 'outro' && sc.panel === 0 && this.bellAtExit,
    };
  }

  /**
   * The Skip button. Same result as letting the scene play out. Returns
   * false when nothing was skipped: no scene is showing, or the exit scene is
   * still inside its lockout. The button takes keyboard focus as the scene
   * starts, so without this a Space or Enter meant for the game would skip it.
   */
  skipScene(): boolean {
    const sc = this.scene;
    if (!sc) return false;
    if (sc.id === 'outro' && sc.t <= frames(OUTRO_LOCKOUT)) return false;
    this.events = []; // the last step's events were already handled
    this.endScene();
    return true;
  }

  /** Retry Level, Replay and Restart: a fresh attempt from the entrance. */
  newAttempt(): void {
    this.sim = createState(this.level, this.tune);
    this.phase = 'play';
    this.scene = null;
    this.result = null;
    this.outcome = null;
    this.bellAtExit = false;
    this.attempt += 1;
    this.gags = createGags(this.level, this.attempt);
    this.events = [];
  }

  private onClear(): void {
    // Everything the run earned is fixed and saved here, before the exit
    // scene starts. Watching, skipping, or leaving during the scene cannot
    // change it or count it twice.
    const s = this.sim;
    this.result = {
      score: s.score,
      atoms: s.atomCount,
      total: this.level.atoms.length,
      timeTicks: s.run.ticks,
      wipeouts: s.wipeouts,
      gold: s.atomCount === this.level.atoms.length,
      livesLeft: s.lives,
    };
    this.outcome = this.store.record(this.result);
    this.clearsRecorded += 1;
    this.bellAtExit = this.events.includes('bell');
    this.startScene('outro');
  }

  private startScene(id: SceneId): void {
    this.scene = { id, t: 0, panel: 0, panelT: 0 };
    this.phase = id;
    this.events.push('sceneStart');
  }

  private endScene(): void {
    const id = this.scene?.id;
    this.scene = null;
    this.phase = id === 'outro' ? 'results' : 'play';
    this.events.push('sceneEnd');
  }

  private stepScene(input: SimInput): void {
    const sc = this.scene;
    if (!sc) return;
    sc.t += 1;
    sc.panelT += 1;
    const open = sc.id === 'intro' || sc.t > frames(OUTRO_LOCKOUT);
    // Only a press that starts during the scene counts. A Jump or direction
    // still held from play does nothing, and the press that skips is used up
    // here, so it cannot also start a jump.
    if (open && input.jumpPressed) {
      this.endScene();
      return;
    }
    const panels = SCENES[sc.id];
    const wantNext = open && input.dir === 1 && this.prevDir !== 1;
    if (wantNext || sc.panelT >= frames(panels[sc.panel]!.seconds)) {
      if (sc.panel + 1 >= panels.length) {
        this.endScene();
      } else {
        sc.panel += 1;
        sc.panelT = 0;
        this.events.push('panel');
      }
    }
  }
}

export function formatTime(ticks: number): string {
  const tenths = Math.floor(ticks / 6);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor((tenths % 600) / 10);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths % 10}`;
}
