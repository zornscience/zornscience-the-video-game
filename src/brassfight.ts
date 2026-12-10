// The Brassman in its chamber (Level 9): a body that picks a spot, charges to
// it and stamps, modelled on the lab's runaway projector. It is not solid and
// it cannot be jumped (76 px tall, over his 68 px jump): touching it costs a
// segment in every phase. Its refuges are the side tiers and the catwalk.
//
//   idle     at least 1.0 s. It faces him. It leaves idle only on a step when he
//            stands on the chamber floor: while he is up on a tier or the
//            catwalk it waits.
//   cue      1.5 s. It leans: the target is locked on the first step, his
//            centre at that moment, kept to the track.
//   dash     distance / 260 px/s, straight to the target, and it stops there.
//   strike   0.3 s. The boot comes down: a relay under its centre lights and stays lit.
//   recover  1.5 s, or 2.5 s after the strike that lit the second relay.
//   frozen   the capsule is home: it stops mid-stride, wherever it was.
//
// No floor arrow and no target mark: the lean is its only tell (Nick, Dec 6:
// no hazard warnings). Relays reset with a wipeout, as everything in the
// chamber does: the fight starts over from its first state.

import type { BrassDef, Level, Rect } from './level';
import type { SimEvent, SimState } from './sim';
import { DT, frames, type Tunables } from './tunables';

export type BrassPhase = 'idle' | 'cue' | 'dash' | 'strike' | 'recover' | 'frozen';
export type CapsuleAt = 'chest' | 'loose' | 'carried' | 'home';

export interface BrassState {
  phase: BrassPhase;
  t: number; // steps into the phase
  x: number; // left edge of its body
  prevX: number;
  dir: -1 | 1; // the way it faces: towards him while idle, the way it charges after
  from: number; // where the dash started
  targetX: number; // where the dash ends: locked on the first step of the cue
  steps: number; // steps the dash takes
  long: boolean; // this recovery follows the strike that lit the second relay
  relays: boolean[];
  capsule: CapsuleAt;
  /** The phase it was in when it froze, for drawing the moment: kept for tests. */
  frozeFrom: BrassPhase | null;
}

/** Times in seconds, speed in px/s (outline section 4.2). */
export const BRASS_TIME = { idle: 1.0, cue: 1.5, strike: 0.3, recover: 1.5, recoverLast: 2.5, speed: 260 } as const;

export function brassStart(def: BrassDef): BrassState {
  return {
    phase: 'idle',
    t: 0,
    x: def.startX,
    prevX: def.startX,
    dir: -1,
    from: def.startX,
    targetX: def.startX,
    steps: 0,
    long: false,
    relays: def.relays.map(() => false),
    capsule: 'chest',
    frozeFrom: null,
  };
}

/** Its body at left edge x: what hurts. */
export function brassRect(def: BrassDef, floorY: number, x: number): Rect {
  return { x, y: floorY - def.h, w: def.w, h: def.h };
}

/** True while he stands on the chamber's floor: grounded, feet on the floor, between its walls. */
export function onChamberFloor(state: SimState, level: Level, tune: Tunables): boolean {
  const def = level.brass;
  if (!def) return false;
  const p = state.player;
  const centre = p.x + tune.playerWidth / 2;
  return p.grounded && Math.abs(p.y + tune.playerHeight - level.floorY) < 0.01 && centre >= def.room.from && centre < def.room.to;
}

/** Where a dash aimed at his centre `centre` stops: its body centred there, kept to the track. */
export function brassTarget(def: BrassDef, centre: number): number {
  return Math.max(def.track.min, Math.min(def.track.max, Math.round(centre - def.w / 2)));
}

/** Index of the relay a strike with its body at x lights, or -1. */
export function relayUnder(def: BrassDef, x: number): number {
  const mid = x + def.w / 2;
  return def.relays.findIndex((r) => mid >= r.x && mid < r.x + r.w);
}

/** True once both relays are lit. */
export function relaysLit(b: BrassState): boolean {
  return b.relays.every(Boolean);
}

function enter(b: BrassState, phase: BrassPhase): void {
  b.phase = phase;
  b.t = 0;
}

/** One step of the Brassman. Runs with the other threats, before he moves. */
export function stepBrass(state: SimState, level: Level, tune: Tunables): void {
  const def = level.brass;
  const b = state.brass;
  if (!def || !b) return;
  b.prevX = b.x;
  if (b.phase === 'frozen') return;
  const events: SimEvent[] = state.events;
  const centre = state.player.x + tune.playerWidth / 2;
  b.t += 1;
  switch (b.phase) {
    case 'idle': {
      b.dir = centre < b.x + def.w / 2 ? -1 : 1;
      if (b.t >= frames(BRASS_TIME.idle) && state.mode === 'play' && onChamberFloor(state, level, tune)) {
        b.targetX = brassTarget(def, centre);
        b.from = b.x;
        if (b.targetX !== b.x) b.dir = b.targetX < b.x ? -1 : 1;
        enter(b, 'cue');
        events.push('brassCue');
      }
      break;
    }
    case 'cue': {
      if (b.t >= frames(BRASS_TIME.cue)) {
        b.steps = Math.max(1, Math.round((Math.abs(b.targetX - b.from) / BRASS_TIME.speed) / DT));
        enter(b, 'dash');
        events.push('brassDash');
      }
      break;
    }
    case 'dash': {
      if (b.t >= b.steps) {
        b.x = b.targetX;
        enter(b, 'strike');
        events.push('brassStrike');
        b.long = false;
        const i = relayUnder(def, b.x);
        if (i >= 0 && !b.relays[i]) {
          b.relays[i] = true;
          events.push('relay');
          if (relaysLit(b)) {
            b.capsule = 'loose';
            b.long = true;
            events.push('capsuleDrop');
          }
        }
      } else b.x = b.from + ((b.targetX - b.from) * b.t) / b.steps;
      break;
    }
    case 'strike': {
      if (b.t >= frames(BRASS_TIME.strike)) enter(b, 'recover');
      break;
    }
    case 'recover': {
      // The strike that dropped the capsule is followed by a longer rest.
      if (b.t >= frames(b.long ? BRASS_TIME.recoverLast : BRASS_TIME.recover)) enter(b, 'idle');
      break;
    }
  }
}

/** The capsule, once loose on the catwalk, is his when he walks into it. */
export function pickUpCapsule(state: SimState, level: Level, body: Rect): void {
  const def = level.brass;
  const b = state.brass;
  if (!def || !b || b.capsule !== 'loose' || state.mode !== 'play') return;
  const r = def.patch;
  if (body.x < r.x + r.w && body.x + body.w > r.x && body.y < r.y + r.h && body.y + body.h > r.y) {
    b.capsule = 'carried';
    state.events.push('capsule');
  }
}

/** The capsule is home: the Brassman stops on this step, wherever it is and whatever it was doing. */
export function sendHome(state: SimState): void {
  const b = state.brass;
  if (!b) return;
  b.capsule = 'home';
  b.frozeFrom = b.phase;
  b.phase = 'frozen';
  b.t = 0;
  b.prevX = b.x;
  state.events.push('home');
}
