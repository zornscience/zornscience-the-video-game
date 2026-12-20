// The Brassman in its arena (Level 9): a kick battle (Nick, Dec 14). It
// replaces the Dec 11 bullfight completely.
//
// As he walks in, the fight opens: he changes into his taekwondo dobok in a
// puff (only the first time in an attempt), then a red FIGHT! fills the screen.
// He cannot move during that, and the Brassman waits. Then:
//
//   idle     at least 0.6 s. It faces him. While he is up on a side tier it
//            waits there.
//   stalk    he is on the arena floor but out of its reach: it walks at him.
//   windup   in reach, it rears back and picks the wall on his side of it.
//   punch    the rocket punch: it bursts forward, faster and faster, fist out,
//            all the way to that wall. Get up onto the side tier on that side:
//            it slams into the stone below him.
//   recover  it slams into the tier's stone face and is stunned for 2.5 s,
//            steaming, stars round its head (Nick, Dec 14 playtest): the
//            opening. Jump over it off the tier and kick it from behind.
//   reel     after a kick lands: knocked back, then idle again.
//   down     the third kick knocks it flat. The plutonium capsule flies out of
//            its chest onto the floor. Taking it ends the level (sim.ts); the
//            ending carries it back to the classroom.
//
// Touching it hurts him (Nick, Dec 18): its body at any time in the fight, the
// rocket fist, from the front even while it is stunned. The one safe touch is
// his kick: he kicks on his own when he comes up against its back while it is
// stunned, and that kick lands. Knocked flat, it hurts no one.
//
// No warning icon, floor arrow or target mark: the windup pose is its only
// tell (Nick, Dec 6 and Dec 14: no hazard warnings). A wipeout starts the fight
// over: no kicks, the capsule back in its chest, FIGHT! again as he walks in.

import type { BrassDef, Level, Rect } from './level';
import type { SimEvent, SimState } from './sim';
import { frames, type Tunables } from './tunables';

export type BrassPhase = 'idle' | 'stalk' | 'windup' | 'punch' | 'recover' | 'reel' | 'down';
export type CapsuleAt = 'chest' | 'loose' | 'carried';

export interface BrassState {
  phase: BrassPhase;
  t: number; // steps into the phase
  x: number; // left edge of its body
  prevX: number;
  dir: -1 | 1; // the way it faces: towards him, and the way it punches or is knocked
  from: number; // where a punch or a reel started
  targetX: number; // where a punch or a reel ends
  steps: number; // steps a punch or reel takes
  hits: number; // kicks that have landed this attempt
  capsule: CapsuleAt;
  capX: number; // centre of the loose capsule on the floor, px (meaningful once it is loose)
  intro: number; // steps of the opening (dobok change and FIGHT!) so far; -1 before he walks in
  introLen: number; // steps the opening takes this time
  fightAt: number; // step of the opening where FIGHT! appears (0 when he is already in his dobok)
  kick: number; // steps left of his kick pose
  kickHit: boolean; // the last kick landed (else it was blocked)
  cooldown: number; // steps before he can kick again
}

/** Times in seconds, speeds in px/s, distances in px. */
export const BRASS_TIME = {
  idle: 0.6,
  walk: 45, // stalking speed
  windup: [0.8, 0.7, 0.6, 0.5], // shorter after each kick that lands
  punch: 420, // px/s on average, wall to wall; it starts slow and bursts (ease-in)
  punchMin: 0.2, // s: the shortest punch, when it is already near the wall
  recover: 2.5, // stunned against the wall
  reel: 0.7,
  fall: 0.6, // the capsule's flight out of its chest
  change: 0.8, // the puff he changes in
  fight: 1.2, // FIGHT! on screen
  kickPose: 0.3,
  kickCooldown: 0.4,
} as const;
export const BRASS_REACH = {
  range: 120, // gap between their bodies at which it winds up
  reel: 40, // knocked back by a kick
  kick: 6, // he kicks when his body is this close to its body
} as const;
/** The rocket fist, out in front of its body: px from its front edge, and px above the floor. */
export const FIST = { w: 18, top: 46, bottom: 32 } as const;
/** Kicks that knock it out. Four since Dec 20 (Nick): the finale was over in about 17 s. */
export const BRASS_HITS = 4;
/** How far past its body's centre the capsule lands, the way it was knocked, px. */
export const CAPSULE_ROLL = 70;
/** His bounce off it after a kick lands: px/s, and how long his Left and Right do nothing. */
export const KICK_BOUNCE = { hit: { vx: 110, vy: 100 }, lock: 0.25 } as const;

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
    hits: 0,
    capsule: 'chest',
    capX: def.startX,
    intro: -1,
    introLen: 0,
    fightAt: 0,
    kick: 0,
    kickHit: false,
    cooldown: 0,
  };
}

/** Its body at left edge x: what he kicks, and (all but its back while it is stunned) what hurts him. */
export function brassRect(def: BrassDef, floorY: number, x: number): Rect {
  return { x, y: floorY - def.h, w: def.w, h: def.h };
}

/** The rocket fist while a punch is under way: what hurts. Null at any other time. */
export function fistRect(def: BrassDef, b: BrassState, floorY: number): Rect | null {
  if (b.phase !== 'punch') return null;
  return { x: b.dir === 1 ? b.x + def.w : b.x - FIST.w, y: floorY - FIST.top, w: FIST.w, h: FIST.top - FIST.bottom };
}

/** True while it can hurt him: only mid-punch. */
export function brassHurts(b: BrassState): boolean {
  return b.phase === 'punch';
}

/**
 * True while touching its body hurts him: the whole fight, except while it lies
 * knocked out and for the moment of a kick that has just landed (his heel is on
 * it; he is already bouncing clear).
 */
export function brassBodyHurts(b: BrassState): boolean {
  return fightOn(b) && b.phase !== 'down' && !(b.kick > 0 && b.kickHit);
}

/** True once the opening is over and the fight is on. */
export function fightOn(b: BrassState): boolean {
  return b.intro >= 0 && b.intro >= b.introLen;
}

/** True while the opening holds him still: the dobok change, then FIGHT!. */
export function fightIntro(b: BrassState | null): boolean {
  return !!b && b.intro >= 0 && b.intro < b.introLen;
}

/** True while he stands on the arena's floor: grounded, feet on the floor, between its walls. */
export function onChamberFloor(state: SimState, level: Level, tune: Tunables): boolean {
  const def = level.brass;
  if (!def) return false;
  const p = state.player;
  const centre = p.x + tune.playerWidth / 2;
  return p.grounded && Math.abs(p.y + tune.playerHeight - level.floorY) < 0.01 && centre >= def.room.from && centre < def.room.to;
}

/** The gap between his body and its body, px: negative when they overlap. */
export function bodyGap(def: BrassDef, b: BrassState, px: number, tune: Tunables): number {
  return Math.max(px - (b.x + def.w), b.x - (px + tune.playerWidth));
}

/** Where a punch from its body at x aimed at his body (left edge px) stops: the wall on his side (its left edge there). */
export function punchEnd(def: BrassDef, x: number, px: number, tune: Tunables): number {
  return px + tune.playerWidth / 2 > x + def.w / 2 ? def.track.max : def.track.min;
}

/** Steps a punch from `from` to `to` takes. */
export function punchSteps(from: number, to: number): number {
  return Math.max(frames(BRASS_TIME.punchMin), Math.round((Math.abs(to - from) / BRASS_TIME.punch) * 60));
}

/** The loose capsule on the floor: walking into it picks it up. */
export function capsuleRect(def: BrassDef, b: BrassState, floorY: number): Rect {
  return { x: b.capX - def.capsule.w / 2, y: floorY - def.capsule.h, w: def.capsule.w, h: def.capsule.h };
}

/** True once the knocked-out capsule has come to rest on the floor. */
export function capsuleLanded(b: BrassState): boolean {
  return b.capsule === 'loose' && b.phase === 'down' && b.t >= frames(BRASS_TIME.fall);
}

function enter(b: BrassState, phase: BrassPhase): void {
  b.phase = phase;
  b.t = 0;
}

/** Steps of its windup after `hits` kicks. */
export function windupSteps(hits: number): number {
  return frames(BRASS_TIME.windup[Math.min(hits, BRASS_TIME.windup.length - 1)]!);
}

function startWindup(b: BrassState, def: BrassDef, px: number, tune: Tunables, events: SimEvent[]): void {
  b.from = b.x;
  b.targetX = punchEnd(def, b.x, px, tune);
  b.dir = px + tune.playerWidth / 2 < b.x + def.w / 2 ? -1 : 1;
  enter(b, 'windup');
  events.push('brassWindup');
}

/** Ease-in: it starts slow and bursts forward. */
function easeIn(k: number): number {
  return k * k;
}

/** Ease-out: knocked back hard, then it slides to a stop. */
function easeOut(k: number): number {
  return 1 - (1 - k) * (1 - k);
}

/** One step of the Brassman. Runs with the other threats, before he moves. */
export function stepBrass(state: SimState, level: Level, tune: Tunables): void {
  const def = level.brass;
  const b = state.brass;
  if (!def || !b) return;
  b.prevX = b.x;
  const events: SimEvent[] = state.events;
  const p = state.player;
  const centre = p.x + tune.playerWidth / 2;
  if (b.kick > 0) b.kick -= 1;
  if (b.cooldown > 0) b.cooldown -= 1;

  // The opening: he walks in, changes (once an attempt), FIGHT!.
  if (b.intro < 0) {
    if (state.mode === 'play' && centre >= def.room.from + 40) {
      b.intro = 0;
      b.fightAt = state.dobok ? 0 : frames(BRASS_TIME.change);
      b.introLen = b.fightAt + frames(BRASS_TIME.fight);
      if (b.fightAt > 0) events.push('fightChange');
      else events.push('fightStart');
    }
    b.dir = centre < b.x + def.w / 2 ? -1 : 1;
    return;
  }
  if (b.intro < b.introLen) {
    if (state.mode !== 'play') return;
    b.intro += 1;
    if (b.fightAt > 0 && b.intro === Math.floor(b.fightAt / 2)) state.dobok = true; // inside the puff
    if (b.fightAt > 0 && b.intro === b.fightAt) events.push('fightStart');
    b.dir = centre < b.x + def.w / 2 ? -1 : 1;
    return;
  }

  b.t += 1;
  const floor = state.mode === 'play' && onChamberFloor(state, level, tune);
  switch (b.phase) {
    case 'idle':
    case 'stalk': {
      b.dir = centre < b.x + def.w / 2 ? -1 : 1;
      if (!floor) {
        if (b.phase === 'stalk') enter(b, 'idle');
        break;
      }
      const gap = bodyGap(def, b, p.x, tune);
      if (gap <= BRASS_REACH.range) {
        if (b.phase === 'stalk' || b.t >= frames(BRASS_TIME.idle)) startWindup(b, def, p.x, tune, events);
        break;
      }
      if (b.phase === 'idle' && b.t < frames(BRASS_TIME.idle)) break;
      if (b.phase === 'idle') enter(b, 'stalk');
      const next = b.x + b.dir * BRASS_TIME.walk * (1 / 60);
      b.x = Math.min(def.track.max, Math.max(def.track.min, next));
      break;
    }
    case 'windup': {
      if (b.t >= windupSteps(b.hits)) {
        b.steps = punchSteps(b.from, b.targetX);
        enter(b, 'punch');
        events.push('brassPunch');
      }
      break;
    }
    case 'punch': {
      if (b.t >= b.steps) {
        // Into the stone: stunned.
        b.x = b.targetX;
        enter(b, 'recover');
        events.push('brassCrash');
      } else b.x = b.from + (b.targetX - b.from) * easeIn(b.t / b.steps);
      break;
    }
    case 'recover': {
      if (b.t >= frames(BRASS_TIME.recover)) enter(b, 'idle');
      break;
    }
    case 'reel': {
      if (b.t >= b.steps) {
        b.x = b.targetX;
        if (b.hits >= BRASS_HITS) {
          // Out cold: it falls flat, and the capsule flies out of its chest the way it was knocked.
          enter(b, 'down');
          b.capsule = 'loose';
          const lo = def.room.from + def.floor.from + def.capsule.w;
          const hi = def.room.from + def.floor.to - def.capsule.w;
          b.capX = Math.min(hi, Math.max(lo, b.x + def.w / 2 + b.dir * CAPSULE_ROLL));
          events.push('capsuleDrop');
        } else enter(b, 'idle');
      } else b.x = b.from + (b.targetX - b.from) * easeOut(b.t / b.steps);
      break;
    }
    case 'down':
      break;
  }
}

/**
 * His automatic kick: once he comes up against its back while it is stunned,
 * he kicks, the kick lands and he bounces back. Its back is the side away from
 * the wall it slammed into. Coming at it any other way is a touch that hurts him
 * (hazardTouched in sim.ts). Runs after he moves, before anything can hurt him.
 */
export function kickBrass(state: SimState, level: Level, tune: Tunables, body: Rect): void {
  const def = level.brass;
  const b = state.brass;
  if (!def || !b || state.mode !== 'play' || !fightOn(b) || b.cooldown > 0) return;
  if (b.phase !== 'recover') return;
  const r = brassRect(def, level.floorY, b.x);
  if (body.y >= r.y + r.h || body.y + body.h <= r.y) return;
  if (bodyGap(def, b, body.x, tune) > BRASS_REACH.kick) return;
  const away: -1 | 1 = body.x + body.w / 2 < r.x + r.w / 2 ? -1 : 1; // from it to him
  if (away === b.dir) return; // in front of it, between it and the stone: no kick
  const p = state.player;
  p.facing = (-away) as -1 | 1;
  b.kick = frames(BRASS_TIME.kickPose);
  b.cooldown = frames(BRASS_TIME.kickCooldown);
  b.kickHit = true;
  const bounce = KICK_BOUNCE.hit;
  p.vx = away * bounce.vx;
  p.vy = Math.min(p.vy, -bounce.vy);
  p.grounded = false;
  p.jumping = false;
  p.buffer = 0;
  p.coyote = 0;
  state.lift = -1;
  state.knock = frames(KICK_BOUNCE.lock);
  b.hits += 1;
  b.dir = (-away) as -1 | 1; // knocked away from him
  b.from = b.x;
  b.targetX = Math.min(def.track.max, Math.max(def.track.min, b.x - away * BRASS_REACH.reel));
  b.steps = frames(BRASS_TIME.reel);
  enter(b, 'reel');
  state.events.push('kick');
}

/** The capsule, once it has landed on the floor, is his when he walks into it. That ends the level (sim.ts). */
export function pickUpCapsule(state: SimState, level: Level, body: Rect): void {
  const def = level.brass;
  const b = state.brass;
  if (!def || !b || !capsuleLanded(b) || state.mode !== 'play') return;
  const r = capsuleRect(def, b, level.floorY);
  if (body.x < r.x + r.w && body.x + body.w > r.x && body.y < r.y + r.h && body.y + body.h > r.y) {
    b.capsule = 'carried';
    state.events.push('capsule');
  }
}
