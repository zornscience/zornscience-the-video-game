// Personal bests, kept on the device when the browser allows it. Every access
// is guarded: with storage blocked the game plays the same and simply keeps
// the bests for this page visit.

export interface Bests {
  score: number;
  atoms: number;
  timeTicks: number;
}

export interface RunNumbers {
  score: number;
  atoms: number;
  timeTicks: number;
}

export interface RecordOutcome {
  bests: Bests; // after this run is counted
  isNew: { score: boolean; atoms: boolean; time: boolean };
  persistent: boolean; // false when nothing could be saved on the device
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

// Records belong to one course. Changing a layout starts a fresh time record.
// Earlier scores and atom counts carry forward only when the scoring is comparable.
//   level1 v1  the 276-tile lab with 25 atoms (first published build)
//   level1 v2  the 503-tile lab with 40 atoms
//   level2 v1  the 446-tile hall with 35 atoms, as first published: 9 lockers, 2 Staticlings, 3 wet floors
//   level2 v2  the same hall after the first playtest: 13 lockers, 8 Staticlings, 8 wet floors
//   level1 v4, level3 v3, level4 v2  the same rooms with their mandatory challenges
//              (HDMI cable, hoist, soup), which make a clear take longer
export const BEST_KEY = 'zornscience.level1.best.v4';
export const HALL_BEST_KEY = 'zornscience.level2.best.v3';
export const LUNCH_BEST_KEY = 'zornscience.level4.best.v2';
export const GALLERIA_BEST_KEY = 'zornscience.level3.best.v3';
const PRIOR_SCORE_KEYS = new Map<string, string>([
  [BEST_KEY, 'zornscience.level1.best.v3'],
  [HALL_BEST_KEY, 'zornscience.level2.best.v2'],
  [GALLERIA_BEST_KEY, 'zornscience.level3.best.v2'],
  [LUNCH_BEST_KEY, 'zornscience.level4.best.v1'],
]);
export const OFFICE_BEST_KEY = 'zornscience.level5.best.v1';
export const GYM_BEST_KEY = 'zornscience.level6.best.v1';
export const AUDITORIUM_BEST_KEY = 'zornscience.level7.best.v1';
export const FIELDHOUSE_BEST_KEY = 'zornscience.level8.best.v1';
export const BASEMENT_BEST_KEY = 'zornscience.level9.best.v1';
export const OLD_BEST_KEYS = ['zornscience.level1.best.v1', 'zornscience.level2.best.v1'] as const;
export const LANG_KEY = 'zornscience.lang';
/** 'on' once the player turns the sound on, 'off' once they turn it off. With neither, the game starts muted. */
export const SOUND_KEY = 'zornscience.sound';

function parseBests(raw: string | null): Bests | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<Bests> | null;
    if (!v || typeof v !== 'object') return null;
    const { score, atoms, timeTicks } = v;
    if (
      typeof score !== 'number' ||
      typeof atoms !== 'number' ||
      typeof timeTicks !== 'number' ||
      !Number.isFinite(score) ||
      !Number.isFinite(atoms) ||
      !Number.isFinite(timeTicks) ||
      score < 0 ||
      atoms < 0 ||
      timeTicks <= 0
    ) {
      return null;
    }
    return { score, atoms, timeTicks };
  } catch {
    return null;
  }
}

/** The better of two records, metric by metric. */
function mergeBests(a: Bests | null, b: Bests | null): Bests | null {
  if (!a || !b) return a ?? b;
  return {
    score: Math.max(a.score, b.score),
    atoms: Math.max(a.atoms, b.atoms),
    timeTicks: Math.min(a.timeTicks, b.timeTicks),
  };
}

export class BestStore {
  private memory: Bests | null = null;

  constructor(
    private readonly storage: StorageLike | null,
    private readonly key: string = BEST_KEY,
  ) {}

  private read(key: string): Bests | null {
    try {
      return parseBests(this.storage?.getItem(key) ?? null);
    } catch {
      // Unreadable: this visit's copy is all there is.
      return null;
    }
  }

  /**
   * The saved bests combined with this visit's. When a save fails, the device
   * still holds an older record while this visit's copy holds the better one,
   * so neither is allowed to hide the other.
   */
  load(): Bests | null {
    return mergeBests(this.read(this.key), this.memory);
  }

  /** Count one cleared run. Each of the three bests is kept on its own. */
  record(run: RunNumbers): RecordOutcome {
    const old = this.load();
    const priorKey = PRIOR_SCORE_KEYS.get(this.key);
    const scores = old ?? (priorKey ? this.read(priorKey) : null);
    const bests: Bests = {
      score: scores ? Math.max(scores.score, run.score) : run.score,
      atoms: scores ? Math.max(scores.atoms, run.atoms) : run.atoms,
      timeTicks: old ? Math.min(old.timeTicks, run.timeTicks) : run.timeTicks,
    };
    const isNew = {
      score: !scores || run.score > scores.score,
      atoms: !scores || run.atoms > scores.atoms,
      time: !old || run.timeTicks < old.timeTicks,
    };
    this.memory = bests;
    let persistent = false;
    if (this.storage) {
      try {
        // Read it back: some browsers accept a write and quietly drop it.
        const text = JSON.stringify(bests);
        this.storage.setItem(this.key, text);
        persistent = this.storage.getItem(this.key) === text;
      } catch {
        persistent = false;
      }
    }
    return { bests, isNew, persistent };
  }
}

/** The browser's local storage, or null when it is blocked or missing. */
export function browserStorage(): StorageLike | null {
  try {
    const s = window.localStorage;
    const probe = 'zornscience.probe';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

export function readSetting(storage: StorageLike | null, key: string): string | null {
  try {
    return storage ? storage.getItem(key) : null;
  } catch {
    return null;
  }
}

export function writeSetting(storage: StorageLike | null, key: string, value: string): void {
  try {
    storage?.setItem(key, value);
  } catch {
    // Not saved; the choice still holds for this visit.
  }
}

// ---- Campaign progress --------------------------------------------------------
// The run across levels, saved each time a level is cleared as part of it: the
// level to go on to, the score banked so far, and the extra lives carried. The
// title screen offers Continue from here. A save past the last level, or one
// that does not parse, is ignored.

export const CAMPAIGN_KEY = 'zornscience.campaign.v1';

/**
 * The level order a save's indices refer to. 1 (or absent): the order before Dec 17, with the auditorium at
 * index 6 and the Field House at 7. 2: the Field House at 6 and the auditorium at 7. Older saves are moved
 * onto the current order as they are read (see migrateOrder).
 */
export const CAMPAIGN_ORDER = 2;

export interface CampaignSave {
  level: number; // index of the next level to play
  /** The level order `level` counts in. Always CAMPAIGN_ORDER once read. */
  order?: number;
  /**
   * Ids of levels later in the order that this campaign has already cleared: going on, it skips them. Only a save
   * moved across a reorder has any (an old save past the auditorium has the Field House, now before it, still to play).
   */
  cleared?: string[];
  banked: number;
  carry: number;
  /** The running atom counter toward the next extra life (0 to atomsPerLife - 1). Absent in older saves: read as 0. */
  atoms?: number;
  /**
   * Counts every write. A tab writes only over the revision it last read or
   * wrote, so an older tab cannot roll back progress made in another one.
   * Absent in a save from before revisions: read as 0.
   */
  rev?: number;
}

/** What is stored once the last level is cleared: nothing to continue, but the revision goes on. */
interface CampaignDone {
  done: true;
  rev: number;
}

function parseStored(storage: StorageLike | null): Partial<CampaignSave & CampaignDone> | null {
  const raw = readSetting(storage, CAMPAIGN_KEY);
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Partial<CampaignSave & CampaignDone>) : null;
  } catch {
    return null;
  }
}

function savedRevision(rev: number | undefined): number {
  return typeof rev === 'number' && Number.isInteger(rev) && rev > 0 ? rev : 0;
}

/** The revision of whatever is stored, finished campaigns included. 0 when there is nothing. */
export function campaignRev(storage: StorageLike | null): number {
  return savedRevision(parseStored(storage)?.rev);
}

export interface CampaignSnapshot {
  rev: number;
  save: CampaignSave | null;
}

/** Read the checkpoint and its revision from the same storage entry. */
export function readCampaignState(storage: StorageLike | null, levels: number): CampaignSnapshot {
  const v = parseStored(storage);
  const rev = savedRevision(v?.rev);
  if (!v || v.done) return { rev, save: null };
  const { level, banked, carry } = v;
  const atoms = Number.isInteger(v.atoms) && v.atoms! >= 0 ? v.atoms! : 0;
  if (!Number.isInteger(level) || !Number.isFinite(banked) || !Number.isInteger(carry)) return { rev, save: null };
  if (level! < 1 || level! >= levels || banked! < 0 || carry! < 0) return { rev, save: null };
  const cleared = Array.isArray(v.cleared) ? v.cleared.filter((id): id is string => typeof id === 'string') : [];
  const placed = migrateOrder(level!, v.order, cleared);
  return { rev, save: { level: placed.level, banked: banked!, carry: carry!, atoms, rev, order: CAMPAIGN_ORDER, ...(placed.cleared.length ? { cleared: placed.cleared } : {}) } };
}

/**
 * Move a save's next level onto the current order. Before Dec 17 the order ran gym (5), auditorium (6),
 * Field House (7), basement (8); now the Field House comes before the auditorium. An old save at 6 had cleared
 * the gym, so it goes on to 6, now the Field House, and plays both. An old save at 7 had cleared the auditorium
 * too: it goes back to the Field House (6), which it has not played, and then skips the auditorium.
 */
function migrateOrder(level: number, order: unknown, cleared: string[]): { level: number; cleared: string[] } {
  if (order === CAMPAIGN_ORDER) return { level, cleared };
  if (level === 7) return { level: 6, cleared: [...new Set([...cleared, 'auditorium'])] };
  return { level, cleared };
}

export function readCampaign(storage: StorageLike | null, levels: number): CampaignSave | null {
  return readCampaignState(storage, levels).save;
}

/**
 * Write the campaign, or mark it finished (null). `rev` is the revision being
 * replaced. Returns the new revision, or null when nothing was saved.
 */
export function writeCampaign(storage: StorageLike | null, save: Omit<CampaignSave, 'rev'> | null, rev = campaignRev(storage)): number | null {
  try {
    if (!storage) return null;
    const next = rev + 1;
    storage.setItem(CAMPAIGN_KEY, JSON.stringify(save ? { ...save, rev: next } : { done: true, rev: next }));
    return next;
  } catch {
    // Not saved: Continue simply will not be offered next visit.
    return null;
  }
}
