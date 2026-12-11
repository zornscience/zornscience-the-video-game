import type { AtomDef, Level, Point, ProjectorDef, Solid, VentDef } from '../src/level';
import { testLevel } from '../src/measure';
import { AUTO_SCENES, PANEL_HOLD, type Game } from '../src/game';
import { NO_INPUT, step, type SimEvent, type SimInput, type SimState } from '../src/sim';
import type { StorageLike } from '../src/storage';
import { TUNE, frames, type Tunables } from '../src/tunables';

export type InputFn = (frame: number, state: SimState) => Partial<SimInput>;

/** Run `count` steps. Returns the frame index (1-based) where `until` first held, or -1. */
export function run(
  state: SimState,
  level: Level,
  tune: Tunables,
  count: number,
  inputFn: InputFn = () => ({}),
  until?: (state: SimState) => boolean,
): number {
  for (let i = 0; i < count; i++) {
    const partial = inputFn(i, state);
    step(
      state,
      { dir: partial.dir ?? 0, jumpHeld: partial.jumpHeld ?? false, jumpPressed: partial.jumpPressed ?? false },
      level,
      tune,
    );
    if (until && until(state)) return i + 1;
  }
  return -1;
}

/** Run `count` steps and return every event with the tick it happened on. */
export function record(
  state: SimState,
  level: Level,
  tune: Tunables,
  count: number,
  inputFn: InputFn = () => ({}),
  until?: (state: SimState) => boolean,
): { tick: number; event: SimEvent }[] {
  const log: { tick: number; event: SimEvent }[] = [];
  run(state, level, tune, count, inputFn, (s) => {
    for (const event of s.events) log.push({ tick: s.tick, event });
    return until ? until(s) : false;
  });
  return log;
}

export function feet(state: SimState, tune: Tunables): number {
  return state.player.y + tune.playerHeight;
}

export interface RigParts {
  solids?: Solid[];
  vents?: VentDef[];
  projectors?: ProjectorDef[];
  atoms?: AtomDef[];
  goggles?: Point | Point[] | null;
  proteins?: Point[];
  coffee?: Point | null;
  checkpointX?: number;
  exitX?: number;
}

export const FLOOR = 224;

/** A flat test floor (spawn at x = 64) with only the listed parts on it. */
export function rig(parts: RigParts = {}): Level {
  const level = testLevel(parts.solids ?? [], FLOOR);
  level.vents = parts.vents ?? [];
  level.projectors = parts.projectors ?? [];
  level.atoms = parts.atoms ?? [];
  level.goggles = parts.goggles == null ? [] : Array.isArray(parts.goggles) ? parts.goggles : [parts.goggles];
  level.proteins = parts.proteins ?? [];
  level.coffee = parts.coffee ?? null;
  if (parts.checkpointX !== undefined) {
    level.checkpoint = { x: parts.checkpointX, spawnX: parts.checkpointX + 16 };
    level.checkpoints = [level.checkpoint];
  }
  if (parts.exitX !== undefined) level.exit = { x: parts.exitX, y: FLOOR - 48, w: 32, h: 48 };
  return level;
}

export function vent(x: number, offset = 0, plumeHeight = 72): VentDef {
  return { id: `vent-${x}`, x, w: 32, plumeHeight, offset, waitZone: null };
}

/** Atoms at body height, so walking through one collects it. */
export function floorAtoms(xs: number[]): AtomDef[] {
  return xs.map((x, i) => ({ id: `t${i + 1}`, kind: 'main' as const, beat: 1, x, y: FLOOR - 15 }));
}

/** A point at body height above the floor. */
export function atBody(x: number): Point {
  return { x, y: FLOOR - 15 };
}

export function tuned(changes: Partial<Tunables>): Tunables {
  return { ...TUNE, ...changes };
}

export function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

export function blockedStorage(): StorageLike {
  return {
    getItem: () => {
      throw new Error('storage is blocked');
    },
    setItem: () => {
      throw new Error('storage is blocked');
    },
  };
}

/**
 * Read a scene to its end the way a player does: wait on each panel for
 * `wait` steps, then turn the page with a fresh Jump press. A self-playing
 * scene (the opening) ignores presses, so it is watched to its end instead.
 * Returns the number of steps taken.
 */
export function readScene(game: Game, wait = frames(PANEL_HOLD) + 1): number {
  let steps = 0;
  const auto = game.scene && AUTO_SCENES.has(game.scene.id) ? game.scene : null;
  for (let guard = 0; auto && game.scene === auto && guard < 60 * 300; guard++, steps++) game.step(NO_INPUT);
  for (let guard = 0; guard < 50 && game.scene; guard++) {
    for (let i = 0; i < wait && game.scene; i++, steps++) game.step(NO_INPUT);
    if (!game.scene) break;
    game.step({ dir: 0, jumpHeld: true, jumpPressed: true });
    steps++;
    if (game.scene) {
      game.step(NO_INPUT); // let go
      steps++;
    }
  }
  return steps;
}
