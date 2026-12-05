// A scripted player for tests and for the browser check. It plays through
// the same step() as a person does and only ever produces Left/Right/Jump.
//
// It walks right, jumps onto whatever blocks it, jumps a spill or a
// Staticling in its way, and hops for the atoms its route wants. At each "gate" (a spot that is always safe to stand on) it
// copies the game state, plays ahead to the next gate, and only sets off when
// that rehearsal takes no hit. Because the simulation is deterministic, the
// real run then matches the rehearsal step for step.

import type { Level } from './level';
import { createState, staticlingRect, step, type SimInput, type SimState } from './sim';
import { VIEW, type Tunables } from './tunables';

export interface BotRoute {
  name: string;
  atoms: 'none' | 'main' | 'all';
  coffee: boolean; // hop for the mug
  lipJumps: Record<string, number>; // solid id -> frames to hold Jump when leaving its right edge
  gates: number[]; // px, player centre, in route order
}

export interface BotMemory {
  gate: number; // index of the next gate to stop at
  hold: number; // frames left to keep Jump down
  prevJump: boolean;
}

export interface BotInput {
  dir: -1 | 0 | 1;
  jump: boolean;
}

const T = VIEW.tile;
const FULL = 30; // frames; longer than the rise, so a full jump
const tiles = (list: number[]): number[] => list.map((x) => x * T);

// Gates stand clear of every plume, cart lane, flame, spill and Staticling beat.
const LOWER_GATES = tiles([
  62.5, 80.5, 130.5, 156.5, 167, 199.5, 221, 244.5, 269, 287.5, 300, 309.5, 323, 329, 357.5, 371.25, 374.75, 381.5, 404.5, 414, 433.5, 454, 464.5, 487.5,
]);
const BENCH_ROW = { T11: 10, T12: 10, T15: 10 }; // table to table, over a spill or a vent

/** Ground route. Minimal jumps, no atoms; takes the Coffee through the vent-and-cart lane. */
export const ROUTE_ZERO: BotRoute = {
  name: 'zero atoms, with Coffee',
  atoms: 'none',
  coffee: true,
  lipJumps: { T3: 10, ...BENCH_ROW },
  gates: LOWER_GATES,
};

/** Ground route collecting the 25 main atoms, without the Coffee. */
export const ROUTE_MAIN: BotRoute = {
  name: 'main route, no Coffee',
  atoms: 'main',
  coffee: false,
  lipJumps: { T3: 10, ...BENCH_ROW },
  gates: LOWER_GATES,
};

/** Every detour: all 40 atoms, upper shelves, without the Coffee. */
export const ROUTE_ALL: BotRoute = {
  name: 'all 40 atoms, upper shelves',
  atoms: 'all',
  coffee: false,
  lipJumps: { T3: 10, T4: FULL, T5: FULL, C1: FULL, SH3: 1, SH4: 1, T9: FULL, ...BENCH_ROW, C3: FULL, C4: FULL, T8: FULL },
  gates: tiles([
    62.5, 80.5, 130.5, 138, 156.5, 167, 199.5, 221, 244.5, 269, 287.5, 300, 309.5, 323, 329, 357.5, 371.25, 374.75, 381.5, 404.5, 414, 433.5, 454, 464.5, 472.5, 487.5,
  ]),
};

export function newBotMemory(): BotMemory {
  return { gate: 0, hold: 0, prevJump: false };
}

function holdForRise(rise: number): number {
  if (rise <= 16) return 1; // a tap clears a stool
  if (rise <= 32) return 7; // about 45 px
  return FULL;
}

function decide(
  state: SimState,
  mem: BotMemory,
  level: Level,
  tune: Tunables,
  route: BotRoute,
  gated: boolean,
): BotInput {
  if (state.mode !== 'play') {
    mem.hold = 0;
    return { dir: 0, jump: false };
  }
  const p = state.player;
  const centre = p.x + tune.playerWidth / 2;
  const right = p.x + tune.playerWidth;
  const feet = p.y + tune.playerHeight;

  if (mem.hold > 0) {
    mem.hold -= 1;
    return { dir: 1, jump: true };
  }

  const gateX = route.gates[mem.gate];
  if (gateX !== undefined && p.grounded && centre >= gateX - 4) {
    if (gated && !rehearse(state, mem, level, tune, route)) return { dir: 0, jump: false };
    mem.gate += 1;
  }

  // Jump needs a released frame between presses.
  if (!p.grounded || mem.prevJump) return { dir: 1, jump: false };

  let hold = 0;

  // Something solid directly ahead: jump onto it.
  for (const s of level.solids) {
    if (s.kind === 'floor' || s.kind === 'wall') continue;
    if (s.x >= right - 0.01 && s.x <= right + 2 && s.y < feet && s.y + s.h > p.y) {
      hold = Math.max(hold, holdForRise(feet - s.y));
    }
  }

  // A spill or a live Staticling just ahead on this surface: jump it.
  if (hold === 0) {
    if (feet === level.floorY) {
      for (const sp of level.spills) {
        if (sp.x >= right - 2 && sp.x <= right + 4) hold = FULL;
      }
    }
    for (let i = 0; i < level.staticlings.length; i++) {
      const st = state.staticlings[i]!;
      const def = level.staticlings[i]!;
      if (st.grounded || def.y !== feet) continue;
      const r = staticlingRect(def, tune, st.x);
      if (r.x + r.w > p.x && r.x <= right + 14) hold = FULL;
    }
  }

  // Leaving the right edge of a surface this route jumps from.
  if (hold === 0) {
    for (const s of level.solids) {
      const wanted = route.lipJumps[s.id];
      if (wanted === undefined || s.y !== feet) continue;
      if (centre > s.x && p.x < s.x + s.w && right >= s.x + s.w - 1) hold = wanted;
    }
  }

  // A wanted pickup a short hop overhead.
  if (hold === 0) {
    const overhead = (x: number, y: number): boolean => {
      const dx = x - centre;
      const up = feet - y;
      return dx >= -4 && dx <= 26 && up > tune.playerHeight && up <= tune.playerHeight + 30;
    };
    if (route.atoms !== 'none') {
      for (let i = 0; i < level.atoms.length; i++) {
        const a = level.atoms[i]!;
        if (state.atoms[i] || (route.atoms === 'main' && a.kind !== 'main')) continue;
        if (overhead(a.x, a.y)) hold = 1;
      }
    }
    if (route.coffee && level.coffee && state.coffee.available && overhead(level.coffee.x, level.coffee.y)) hold = 1;
  }

  if (hold > 0) {
    mem.hold = hold - 1;
    return { dir: 1, jump: true };
  }
  return { dir: 1, jump: false };
}

/** Play a copy of the game ahead to the next gate. True if nothing touched the bot unprotected. */
function rehearse(state: SimState, mem: BotMemory, level: Level, tune: Tunables, route: BotRoute): boolean {
  const s = structuredClone(state);
  const m: BotMemory = { gate: mem.gate + 1, hold: 0, prevJump: mem.prevJump };
  const target = route.gates[mem.gate + 1] ?? Infinity;
  for (let i = 0; i < 1800; i++) {
    step(s, toSimInput(decide(s, m, level, tune, route, false), m), level, tune);
    for (const e of s.events) if (e === 'shield' || e === 'hurt' || e === 'wipeout' || e === 'gameover') return false;
    if (s.mode === 'cleared') return true;
    if (s.player.grounded && s.player.x + tune.playerWidth / 2 >= target - 4) return true;
  }
  return false;
}

function toSimInput(input: BotInput, mem: BotMemory): SimInput {
  const pressed = input.jump && !mem.prevJump;
  mem.prevJump = input.jump;
  return { dir: input.dir, jumpHeld: input.jump, jumpPressed: pressed };
}

/** What the bot holds down for the coming step. */
export function botInput(state: SimState, mem: BotMemory, level: Level, tune: Tunables, route: BotRoute): BotInput {
  const input = decide(state, mem, level, tune, route, true);
  mem.prevJump = input.jump;
  return input;
}

/** The same decision, already turned into simulation input. For tests that drive step() directly. */
export function botStep(state: SimState, mem: BotMemory, level: Level, tune: Tunables, route: BotRoute): SimInput {
  const before = mem.prevJump;
  const input = decide(state, mem, level, tune, route, true);
  const pressed = input.jump && !before;
  mem.prevJump = input.jump;
  return { dir: input.dir, jumpHeld: input.jump, jumpPressed: pressed };
}

export interface DryRun {
  cleared: boolean;
  timeTicks: number;
  atoms: number;
  score: number;
  lives: number;
  wipeouts: number;
}

/** Play a route start to finish with no page involved. The browser check compares a real run against this. */
export function botDryRun(level: Level, tune: Tunables, route: BotRoute): DryRun {
  const s = createState(level, tune);
  const mem = newBotMemory();
  for (let i = 0; i < 60 * 180 && s.mode !== 'cleared' && s.mode !== 'gameover'; i++) {
    step(s, botStep(s, mem, level, tune, route), level, tune);
  }
  return {
    cleared: s.mode === 'cleared',
    timeTicks: s.run.ticks,
    atoms: s.atomCount,
    score: s.score,
    lives: s.lives,
    wipeouts: s.wipeouts,
  };
}
