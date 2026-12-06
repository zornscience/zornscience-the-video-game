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
}

// Records belong to one course. When the course changes so that an old time,
// score or atom count could not be earned on it, the key gets a new number and
// the old record stays where it is, unread and unchanged.
//   level1 v1  the 276-tile lab with 25 atoms (first published build)
//   level1 v2  the 503-tile lab with 40 atoms
//   level2 v1  the 446-tile hall with 35 atoms, as first published: 9 lockers, 2 Staticlings, 3 wet floors
//   level2 v2  the same hall after the first playtest: 13 lockers, 8 Staticlings, 8 wet floors
export const BEST_KEY = 'zornscience.level1.best.v2';
export const HALL_BEST_KEY = 'zornscience.level2.best.v2';
export const GALLERIA_BEST_KEY = 'zornscience.level3.best.v1';
export const LUNCH_BEST_KEY = 'zornscience.level4.best.v1';
export const OLD_BEST_KEYS = ['zornscience.level1.best.v1', 'zornscience.level2.best.v1'] as const;
export const LANG_KEY = 'zornscience.lang';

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

  /**
   * The saved bests combined with this visit's. When a save fails, the device
   * still holds an older record while this visit's copy holds the better one,
   * so neither is allowed to hide the other.
   */
  load(): Bests | null {
    let saved: Bests | null = null;
    if (this.storage) {
      try {
        saved = parseBests(this.storage.getItem(this.key));
      } catch {
        // Unreadable: this visit's copy is all there is.
      }
    }
    return mergeBests(saved, this.memory);
  }

  /** Count one cleared run. Each of the three bests is kept on its own. */
  record(run: RunNumbers): RecordOutcome {
    const old = this.load();
    const bests: Bests = {
      score: old ? Math.max(old.score, run.score) : run.score,
      atoms: old ? Math.max(old.atoms, run.atoms) : run.atoms,
      timeTicks: old ? Math.min(old.timeTicks, run.timeTicks) : run.timeTicks,
    };
    const isNew = {
      score: !old || run.score > old.score,
      atoms: !old || run.atoms > old.atoms,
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
