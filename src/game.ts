// Game flow around the simulation: opening scene, play, exit scene, results,
// Game Over, and the step from one level to the next. No DOM here, so tests
// drive it directly.
//
// While a scene is showing, the simulation is not stepped at all: the clock,
// vents, carts and the Coffee and Hall Pass countdowns stay exactly where they were.

import { createGags, stepGags, type GagEvent, type GagState } from './gags';
import type { Level } from './level';
import type { LevelEntry, SceneId } from './levels';
import { OBJECTIVES } from './objectives';
import { atomCounter, bellTicks, createState, step as stepSim, type SimEvent, type SimInput, type SimState } from './sim';
import { BestStore, CAMPAIGN_ORDER, campaignRev, writeCampaign, type CampaignSave, type CampaignSnapshot, type RecordOutcome, type StorageLike } from './storage';
import { STRINGS, type StringKey } from './strings';
import { frames, type Tunables } from './tunables';

export type { SceneId } from './levels';
// tardy: the bell beat him on a countdown level; the level starts over.
// ended: the last level's ending has played out (or was skipped); the page goes back to the title screen.
export type Phase = 'intro' | 'stage' | 'play' | 'outro' | 'results' | 'gameover' | 'tardy' | 'ended';

export interface Panel {
  caption: StringKey;
  /** How long the panel's drawing takes to play out. The panel then holds its last frame until the player turns the page. */
  seconds: number;
}

// Panels with captions. A panel stays up until the player turns the page with
// a fresh Jump or Right press, so every caption can be read at the reader's own
// pace, except in AUTO_SCENES (the opening), which turn by themselves as each
// panel's animation ends and ignore presses. Only the Skip button ends a scene early.
export const SCENES: Record<SceneId, Panel[]> = {
  // The opening, before Level 1: an animated story in ten beats.
  intro: [
    { caption: 'intro1', seconds: 5.0 }, // the school from a distance
    { caption: 'intro2', seconds: 5.0 }, // Mr. Zorn teaching his class
    { caption: 'intro3', seconds: 2.6 }, // "Later that day..."
    { caption: 'intro4', seconds: 5.2 }, // the mysterious door in the hallway
    { caption: 'intro5', seconds: 4.4 }, // down the stairs
    { caption: 'intro6', seconds: 5.4 }, // the device under a dust sheet
    { caption: 'intro7', seconds: 5.4 }, // plugged in; the portal opens
    { caption: 'intro8', seconds: 5.0 }, // the Staticlings pour out
    { caption: 'intro9', seconds: 6.4 }, // the bounce, the capsule, the thief
    { caption: 'intro10', seconds: 6.6 }, // the capsule goes into the Brassman, who wakes
  ],
  outro: [
    { caption: 'outro1', seconds: 2.5 },
    { caption: 'outro2', seconds: 2.5 },
    { caption: 'outro3', seconds: 2.9 },
  ],
  hallOutro: [
    { caption: 'hallOutro1', seconds: 3.9 },
    { caption: 'hallOutro2', seconds: 4.1 },
  ],
  galleriaOutro: [
    { caption: 'galleriaOutro1', seconds: 4.0 },
    { caption: 'galleriaOutro2', seconds: 3.9 },
  ],
  lunchIntro: [
    { caption: 'lunchIntro1', seconds: 4.6 },
    { caption: 'lunchIntro2', seconds: 4.2 },
    { caption: 'lunchIntro3', seconds: 3.8 },
  ],
  lunchOutro: [
    { caption: 'lunchOutro1', seconds: 3.6 },
    { caption: 'lunchOutro2', seconds: 5.0 },
  ],
  officeIntro: [
    { caption: 'officeIntro1', seconds: 4.2 },
    { caption: 'officeIntro2', seconds: 4.8 },
  ],
  officeOutro: [
    { caption: 'officeOutro1', seconds: 5.0 },
    { caption: 'officeOutro2', seconds: 4.8 },
  ],
  gymIntro: [
    { caption: 'gymIntro1', seconds: 4.6 },
    { caption: 'gymIntro2', seconds: 4.4 },
  ],
  gymOutro: [
    { caption: 'gymOutro1', seconds: 4.4 },
    { caption: 'gymOutro2', seconds: 4.2 },
  ],
  auditoriumIntro: [
    { caption: 'auditoriumIntro1', seconds: 4.4 },
    { caption: 'auditoriumIntro2', seconds: 4.6 },
  ],
  auditoriumOutro: [
    { caption: 'auditoriumOutro1', seconds: 4.4 },
    { caption: 'auditoriumOutro2', seconds: 4.6 },
    { caption: 'auditoriumOutro3', seconds: 5.0 },
  ],
  fieldIntro: [
    { caption: 'fieldIntro1', seconds: 4.4 },
    { caption: 'fieldIntro2', seconds: 4.4 },
  ],
  fieldOutro: [
    { caption: 'fieldOutro1', seconds: 4.2 },
    { caption: 'fieldOutro2', seconds: 4.8 },
  ],
  basementIntro: [
    { caption: 'basementIntro1', seconds: 4.4 },
    { caption: 'basementIntro2', seconds: 4.4 },
  ],
  // The ending, after he takes the capsule (Nick, Dec 12): back in the classroom
  // the plutonium goes into the device, the portal pulls every Staticling home,
  // then he is back to teaching, tells a joke, the class laughs. The End, and the title screen.
  ending: [
    { caption: 'ending1', seconds: 5.6 }, // he runs in with the capsule and slots it into the device
    { caption: 'ending2', seconds: 6.4 }, // the portal reverses: the Staticlings are dragged in one by one
    { caption: 'ending3', seconds: 5.6 }, // the last one lets go, the portal shuts, he unplugs the device
    { caption: 'ending4', seconds: 5.0 }, // the next day: teaching, the joke's question
    { caption: 'ending5', seconds: 5.6 }, // the punchline; the whole class laughs
    { caption: 'ending6', seconds: 4.0 }, // THE END
  ],
};


/**
 * Scenes that play through on their own (Nick, Dec 11; the ending joined the opening Dec 12): each panel turns by
 * itself a moment after its animation ends. Presses do not turn the page; only
 * Skip ends the scene, all of it at once. Every other scene waits for the reader.
 */
export const AUTO_SCENES: ReadonlySet<SceneId> = new Set<SceneId>(['intro', 'ending']);
/** The last frame of a self-playing panel stays up this long before the next one comes on. */
export const AUTO_TAIL = 0.8;
/**
 * A caption is on screen from the panel's first frame. A long one keeps its
 * panel up for at least this much reading time, per character, plus READ_LEAD
 * to find it.
 */
export const READ_PER_CHAR = 0.05;
export const READ_LEAD = 1.0;

/** How long a panel of a self-playing scene stays up, in seconds: its animation and a short beat, or its caption's reading time if that is longer. */
export function autoPanelSeconds(panel: Panel): number {
  const chars = STRINGS.en[panel.caption].length;
  return Math.max(panel.seconds + AUTO_TAIL, READ_LEAD + chars * READ_PER_CHAR);
}

/** After the exit, presses are ignored this long so a jump through the door cannot skip the scene by accident. */
export const OUTRO_LOCKOUT = 0.25;
/** A new panel ignores page turns this long, so a double press or a mashed key cannot flip past a caption unread. */
export const PANEL_HOLD = 0.8;
export const STAGE_CARD_SECONDS = 2.5;

export interface SceneState {
  id: SceneId;
  t: number; // steps since the scene started
  panel: number;
  panelT: number; // steps on the current panel
}

export interface RunResult {
  score: number; // this level, this run
  atoms: number;
  total: number;
  timeTicks: number;
  wipeouts: number;
  gold: boolean; // every atom in this one run
  livesLeft: number;
  /** On a countdown level: reached the exit before the bell. Null where there is no countdown. */
  onTime: boolean | null;
  /** Ticks to spare before the bell, or how long after it (negative). Null where there is no countdown. */
  spareTicks: number | null;
  /** Score across the levels cleared so far, this one included. Null for a stand-alone replay. */
  campaignScore: number | null;
}

export type GameEvent = SimEvent | GagEvent | 'sceneStart' | 'panel' | 'sceneEnd';

export interface GameOptions {
  intro: boolean; // play a level's arrival scene: before the first attempt of the visit, and on Next level
  start?: number; // index of the level to begin on
  stageCards?: boolean; // present a timed title before each new stage visit
  /** Pick the campaign up where a save left it: overrides `start`. */
  resume?: CampaignSave | null;
  /** Save the campaign on each clear, for Continue. Off for a tester's direct ?level= launch. */
  saveCampaign?: boolean;
  /**
   * Play the scenes between levels: every arrival scene but the first level's
   * opening, and every exit scene but the last level's. Default true; the
   * game itself passes BETWEEN_LEVEL_SCENES (src/levels.ts).
   */
  betweenScenes?: boolean;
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
  /** Which level is in play: an index into `levels`. */
  levelIndex: number;
  /**
   * The run across levels. `banked` is the score of the levels cleared so far
   * and `carry` the extra lives the next level starts with. Both change only
   * when a level is cleared as part of the run, never on a replay.
   */
  campaign: { banked: number; carry: number; atoms: number };
  /** A voluntary replay of a cleared level: a stand-alone run that adds nothing to the campaign. */
  standalone = false;
  /** Ids of later levels this campaign has already cleared (only after a save moved across a reorder): skipped going on. */
  private cleared: ReadonlySet<string> = new Set();
  /** Extra lives this level was entered with. Restart goes back to these; Retry after Game Over gives the starting three. */
  entryLives: number;
  /**
   * Set at Game Over: the save now holds this level, so the title's Continue starts it again.
   * False on Level 1, a stand-alone replay, a run that does not save, or when the save could not be written.
   */
  continueAfterGameOver = false;
  /**
   * Where Continue picks up after a Game Over that could not be saved because storage is
   * unavailable: kept for this visit only, so the title can still offer the level again.
   * Never set when another tab's newer save stopped this run from saving.
   */
  sessionCheckpoint: CampaignSave | null = null;
  /**
   * Set at Game Over (Nick, Dec 20): the player has already seen the opening this visit, so a
   * New Game from the title goes straight to Level 1's stage card instead of 59 s of story again.
   */
  openingSeen = false;
  /** The campaign score when this level was entered. */
  bankedAtEntry = 0;
  private prevDir: -1 | 0 | 1 = 0;
  /** The scene showing is one in the middle of a level (the Brassman waking): it ends back in play, with no stage card. */
  private midScene = false;
  /** Whether arrival scenes are played at all. */
  private readonly intros: boolean;
  private readonly betweenScenes: boolean;
  private readonly stageCards: boolean;
  private stageCardSteps = 0;
  private readonly stores: BestStore[];
  /** Scenes that play before a level, read from the levels' own entries. Every other scene is an exit scene and ends on the results card. */
  private readonly arrivals: ReadonlySet<SceneId>;
  private saves: boolean;
  /** A title-menu replay ends at its results and never changes the campaign. */
  practice = false;
  /**
   * The save revision this run continues from or last wrote, or null for a
   * New Game, which replaces whatever is stored on its first write. A run whose
   * revision is no longer the stored one stops saving: another tab has moved on.
   */
  private saveRev: number | null = null;

  constructor(
    readonly levels: readonly LevelEntry[],
    readonly tune: Tunables,
    private readonly storage: StorageLike | null,
    options: GameOptions,
  ) {
    this.stores = levels.map((entry) => new BestStore(storage, entry.bestKey));
    this.arrivals = new Set(levels.flatMap((entry) => (entry.intro ? [entry.intro] : [])));
    this.saves = options.saveCampaign ?? false;
    const resume = options.resume;
    const requested = resume ? resume.level : (options.start ?? 0);
    this.levelIndex = Number.isInteger(requested) ? Math.max(0, Math.min(levels.length - 1, requested)) : 0;
    this.cleared = new Set(resume?.cleared ?? []);
    const carry = resume ? Math.min(resume.carry, tune.maxLives) : tune.startLives;
    this.campaign = { banked: resume ? resume.banked : 0, carry, atoms: resume?.atoms ?? 0 };
    this.entryLives = carry;
    this.bankedAtEntry = this.campaign.banked;
    this.sim = createState(this.level, tune, this.entryLives, this.campaign.atoms);
    this.gags = createGags(this.level, this.attempt, this.tune);
    this.phase = 'play';
    this.intros = options.intro;
    this.betweenScenes = options.betweenScenes ?? true;
    this.stageCards = options.stageCards ?? false;
    this.arrive();
  }

  get entry(): LevelEntry {
    return this.levels[this.levelIndex]!;
  }

  get level(): Level {
    return this.entry.level;
  }

  /** The records for the level in play. */
  get store(): BestStore {
    return this.stores[this.levelIndex]!;
  }

  /** The index of the level Next level goes on to: the one after this, past any this campaign already cleared. */
  get nextIndex(): number {
    let i = this.levelIndex + 1;
    while (i < this.levels.length && this.cleared.has(this.levels[i]!.level.id)) i += 1;
    return i;
  }

  /** True when there is a level after this one. */
  get hasNext(): boolean {
    return !this.practice && this.nextIndex < this.levels.length;
  }

  /** The score to show while playing: the campaign's, or this run's alone on a replay. */
  get shownScore(): number {
    return this.standalone ? this.sim.score : this.bankedAtEntry + this.sim.score;
  }

  /** Advance one 1/60 s step. */
  step(input: SimInput): void {
    this.events = [];
    if (this.phase === 'intro' || this.phase === 'outro') {
      this.stepScene(input);
    } else if (this.phase === 'stage') {
      if (this.goal) {
        // An objective waits to be read: a fresh Jump or Right after a short hold starts the stage, and is used up here.
        this.stageCardSteps += 1;
        if (input.jumpPressed || (input.dir === 1 && this.prevDir !== 1)) this.dismissStageCard();
      } else {
        this.stageCardSteps -= 1;
        if (this.stageCardSteps === 0) this.phase = 'play';
      }
    } else if (this.phase === 'play') {
      stepSim(this.sim, input, this.level, this.tune);
      this.events = [...this.sim.events, ...stepGags(this.gags, this.sim, this.level, this.tune, this.sim.events)];
      if (this.sim.mode === 'cleared') this.onClear();
      else if (this.sim.mode === 'gameover') this.onGameOver();
      else if (this.sim.mode === 'tardy') this.phase = 'tardy';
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
      bell: this.phase === 'outro' && sc.panel === 0 && this.bellAtExit,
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
    if (this.phase === 'outro' && sc.t <= frames(OUTRO_LOCKOUT)) return false;
    this.events = []; // the last step's events were already handled
    this.endScene();
    return true;
  }

  /**
   * Restart, Retry Level and Replay: a fresh attempt at this level from its
   * entrance. What it starts with depends on where it was asked for:
   *   after a clear    a stand-alone replay with the starting extra lives
   *   after Game Over  the same place in the campaign, with the starting extra lives
   *   during play      the same place in the campaign, with the lives the level was entered with
   *   after Tardy      the same, with the lives the level was entered with
   * This level's atoms and points start over in every case. Levels already
   * cleared keep their banked score.
   */
  newAttempt(): void {
    if (this.result) {
      this.standalone = true;
      this.entryLives = this.tune.startLives;
    } else if (this.phase === 'gameover') {
      this.entryLives = this.tune.startLives;
    }
    this.begin();
  }

  /**
   * Go on to the next level after a clear. It starts with the extra lives the
   * campaign carried out of the last level cleared, and the campaign's score.
   * A level with an arrival scene plays it first.
   * Returns false when there is no next level or this one is not cleared.
   */
  nextLevel(): boolean {
    if (this.phase !== 'results' || !this.hasNext) return false;
    this.levelIndex = this.nextIndex;
    this.standalone = false;
    this.entryLives = this.campaign.carry;
    this.bankedAtEntry = this.campaign.banked;
    this.begin();
    this.arrive();
    return true;
  }

  /** Start over from the first level: a new campaign with nothing banked. The opening scene is not replayed. */
  restartCampaign(): void {
    this.saveRev = null; // a new campaign, chosen by the player
    this.cleared = new Set();
    this.levelIndex = 0;
    this.standalone = false;
    this.campaign = { banked: 0, carry: this.tune.startLives, atoms: 0 };
    this.entryLives = this.tune.startLives;
    this.bankedAtEntry = 0;
    this.begin();
    this.startStageCard();
  }

  /**
   * After the ending, back on the title screen: the game as a fresh page has it,
   * at Level 1 with its opening, ready for New Game (or Continue, which replaces it).
   */
  resetForTitle(): void {
    this.saveRev = null;
    this.practice = false;
    this.cleared = new Set();
    this.levelIndex = 0;
    this.standalone = false;
    this.campaign = { banked: 0, carry: this.tune.startLives, atoms: 0 };
    this.entryLives = this.tune.startLives;
    this.bankedAtEntry = 0;
    this.begin();
    this.arrive();
  }

  /** Save the campaign, unless another tab has saved over the revision this run holds. Returns true when it was written. */
  private saveProgress(save: Omit<CampaignSave, 'rev'> | null): 'saved' | 'stale' | 'failed' {
    const stored = campaignRev(this.storage);
    if (this.saveRev === -1 || (this.saveRev !== null && stored !== this.saveRev)) {
      this.saveRev = -1; // stale for good: this run never saves again
      return 'stale';
    }
    const rev = writeCampaign(this.storage, save, stored);
    if (rev !== null) this.saveRev = rev;
    return rev !== null ? 'saved' : 'failed';
  }

  /**
   * Out of lives (Nick, Dec 20): the Game Over screen, then the title. The save is pointed at
   * the start of this level, as it was entered, with at least the starting extra lives, so
   * Continue keeps the promise Retry Level used to make. Level 1 is never saved: New Game is
   * the same thing there.
   */
  private onGameOver(): void {
    this.phase = 'gameover';
    this.continueAfterGameOver = false;
    this.openingSeen = true;
    if (this.standalone || !this.saves || this.levelIndex === 0) return;
    const cleared = this.levels.slice(this.levelIndex + 1).map((e) => e.level.id).filter((id) => this.cleared.has(id));
    const save = {
      level: this.levelIndex,
      order: CAMPAIGN_ORDER,
      ...(cleared.length ? { cleared } : {}),
      banked: this.bankedAtEntry,
      carry: Math.max(this.entryLives, this.tune.startLives),
      atoms: this.campaign.atoms,
    };
    const saved = this.saveProgress(save);
    // Storage blocked or full: keep the retry for this visit, so Game Over never costs more than the level.
    if (saved === 'failed') this.sessionCheckpoint = { ...save, rev: 0 };
    this.continueAfterGameOver = saved !== 'stale';
  }

  /**
   * Start from the title screen using the revision the player saw. Only an
   * explicit New Game can set aside an existing checkpoint.
   */
  newCampaign({ rev, save }: CampaignSnapshot): boolean {
    if (campaignRev(this.storage) !== rev) return false;
    this.saves = true; // an explicit title-screen choice starts a real campaign, even after a direct launch
    this.practice = false;
    this.sessionCheckpoint = null;
    this.saveRev = save ? (writeCampaign(this.storage, null, rev) ?? rev) : rev;
    return true;
  }

  /** Continue from the title screen: the campaign as a save left it, at the start of its next level. */
  resumeCampaign(save: CampaignSave): void {
    this.saves = true;
    this.practice = false;
    this.sessionCheckpoint = null; // used up; a later Game Over sets it again if storage still fails
    this.saveRev = save.rev ?? 0;
    this.levelIndex = Math.max(0, Math.min(this.levels.length - 1, save.level));
    this.cleared = new Set(save.cleared ?? []);
    this.standalone = false;
    this.campaign = { banked: save.banked, carry: Math.min(save.carry, this.tune.maxLives), atoms: save.atoms ?? 0 };
    this.entryLives = this.campaign.carry;
    this.bankedAtEntry = this.campaign.banked;
    this.begin();
    this.arrive();
  }

  /** A completed course can be replayed without touching the campaign checkpoint. */
  completedLevels(): number[] {
    return this.stores.flatMap((store, i) => store.load() ? [i] : []);
  }

  startPractice(index: number): boolean {
    if (!this.completedLevels().includes(index)) return false;
    this.practice = true;
    this.saves = false;
    this.levelIndex = index;
    this.standalone = true;
    this.bankedAtEntry = 0;
    this.entryLives = this.tune.startLives;
    this.begin();
    this.startStageCard();
    return true;
  }

  /** The opening before the first level, and the arrival scenes between levels when those are switched on. */
  private get arrivalScene(): SceneId | null {
    if (this.levelIndex === 0) return this.openingSeen ? null : this.entry.intro;
    return this.betweenScenes ? this.entry.intro : null;
  }

  /** The last level's exit scene (the ending), and the exit scenes between levels when those are switched on. */
  private get exitScene(): SceneId | null {
    return !this.practice && (!this.hasNext || this.betweenScenes) ? this.entry.outro : null;
  }

  private arrive(): void {
    const intro = this.arrivalScene;
    if (this.intros && intro) this.startScene(intro);
    else this.startStageCard();
  }

  private startStageCard(): void {
    if (!this.stageCards) return;
    this.stageCardSteps = this.goal ? 0 : frames(STAGE_CARD_SECONDS);
    this.phase = 'stage';
  }

  /** What this stage asks of the player, shown on its stage card; null when it asks only for the door. */
  get goal(): StringKey | null {
    return OBJECTIVES[this.level.id] ?? null;
  }

  /**
   * A stage card with an objective stays up until the player is ready: a press
   * (or a tap on the card) after a short hold. Returns false when there is no
   * such card, or it went up too recently to have been read.
   */
  get stageReady(): boolean {
    return this.phase === 'stage' && !!this.goal && this.stageCardSteps > frames(PANEL_HOLD);
  }

  dismissStageCard(): boolean {
    if (!this.stageReady) return false;
    this.phase = 'play';
    return true;
  }

  private begin(): void {
    this.continueAfterGameOver = false;
    // A replay of a cleared level counts its atoms from 0 and adds nothing to the campaign's counter.
    this.sim = createState(this.level, this.tune, this.entryLives, this.standalone ? 0 : this.campaign.atoms);
    this.phase = 'play';
    this.scene = null;
    this.midScene = false;
    this.result = null;
    this.outcome = null;
    this.bellAtExit = false;
    this.attempt += 1;
    this.gags = createGags(this.level, this.attempt, this.tune);
    this.events = [];
  }

  private onClear(): void {
    // Everything the run earned is fixed and saved here, before the exit
    // scene starts. Watching, skipping, or leaving during the scene cannot
    // change it or count it twice.
    const s = this.sim;
    const countdown = this.level.countdown;
    if (!this.standalone) {
      this.sessionCheckpoint = null; // the campaign has moved past it
      // The level's points are banked once, here, and its unused extra lives go on to the next level.
      this.campaign.banked = this.bankedAtEntry + s.score;
      this.campaign.carry = s.lives;
      this.campaign.atoms = atomCounter(s, this.tune);
      // Continue picks up at the next level. Past the last one there is nothing to continue.
      if (this.saves) {
        const next = this.nextIndex;
        // Still to skip: what was cleared out of order and lies past the next level.
        const cleared = this.levels.slice(next + 1).map((e) => e.level.id).filter((id) => this.cleared.has(id));
        this.saveProgress(this.hasNext ? { level: next, order: CAMPAIGN_ORDER, ...(cleared.length ? { cleared } : {}), ...this.campaign } : null);
      }
    }
    this.result = {
      score: s.score,
      atoms: s.atomCount,
      total: this.level.atoms.length,
      timeTicks: s.run.ticks,
      wipeouts: s.wipeouts,
      gold: s.atomCount === this.level.atoms.length,
      livesLeft: s.lives,
      onTime: countdown ? !s.bellRung : null,
      spareTicks: countdown ? bellTicks(this.level, this.tune) - s.run.ticks : null,
      campaignScore: this.standalone ? null : this.campaign.banked,
    };
    this.outcome = this.store.record(this.result);
    this.clearsRecorded += 1;
    this.bellAtExit = this.events.includes('bell');
    const exit = this.exitScene;
    if (exit) this.startScene(exit);
    else this.phase = 'results';
  }

  private startScene(id: SceneId, midLevel = false): void {
    this.scene = { id, t: 0, panel: 0, panelT: 0 };
    this.midScene = midLevel;
    // A scene in the middle of a level is played like an arrival scene, and play picks up where it stopped.
    this.phase = midLevel || this.arrivals.has(id) ? 'intro' : 'outro';
    this.events.push('sceneStart');
  }

  private endScene(): void {
    const wasOutro = this.phase === 'outro';
    const mid = this.midScene;
    this.scene = null;
    this.midScene = false;
    // The last level has no results card: its ending ends the game, and the page goes back to the title.
    this.phase = wasOutro ? (this.hasNext ? 'results' : 'ended') : 'play';
    if (!wasOutro && !mid) this.startStageCard();
    this.events.push('sceneEnd');
  }

  private stepScene(input: SimInput): void {
    const sc = this.scene;
    if (!sc) return;
    sc.t += 1;
    sc.panelT += 1;
    const open = (this.phase === 'intro' || sc.t > frames(OUTRO_LOCKOUT)) && sc.panelT > frames(PANEL_HOLD);
    // Only a press that starts during the scene counts. A Jump or direction
    // still held from play does nothing, and a press that turns the page is
    // used up here, so it cannot also start a jump. Outside AUTO_SCENES nothing advances by itself.
    // A self-playing scene ignores presses altogether: it turns on its own clock.
    const auto = AUTO_SCENES.has(sc.id);
    const wantNext = !auto && open && (input.jumpPressed || (input.dir === 1 && this.prevDir !== 1));
    const panel = SCENES[sc.id][sc.panel]!;
    const timeUp = auto && sc.panelT >= frames(autoPanelSeconds(panel));
    if (!wantNext && !timeUp) return;
    if (sc.panel + 1 >= SCENES[sc.id].length) {
      this.endScene();
    } else {
      sc.panel += 1;
      sc.panelT = 0;
      this.events.push('panel');
    }
  }
}

export function formatTime(ticks: number): string {
  const tenths = Math.floor(ticks / 6);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor((tenths % 600) / 10);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths % 10}`;
}

/** A countdown to the second: 3:00 down to 0:00. A part second still shows as the whole one it is in. */
export function formatCountdown(ticks: number): string {
  const seconds = Math.max(0, Math.ceil(ticks / 60));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
