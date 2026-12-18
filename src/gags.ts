// The lab's running jokes and small effects. None of this changes play: it
// watches the simulation and remembers what has already been shown, so a
// line is said once per attempt and not again after a wipeout.

import { chaseOver, chaseTrigger, chaseWaiting, type ChaseRun } from './chase';
import { guardsFor, stepGuards, type GuardRun } from './guard';
import type { AtomKind, Level } from './level';
import type { SimEvent, SimState } from './sim';
import { frames, TUNE, type Tunables } from './tunables';

export type GagEvent = 'gagEyeRoll' | 'gagScalp' | 'gagPhysics' | 'gagInput' | 'gagHurt' | 'gagGrounded' | 'gagRide' | 'gagLift' | 'gagBrass' | 'gagBelt' | 'gagBurst' | 'gagCart' | 'gagBall' | 'gagDrop';

export const JOKE_COUNT = 6;

/** Seconds. */
export const GAG = {
  jokeDwell: 3.0, // the joke stays in the caption lane at least this long, even for a player who keeps walking
  eyeRollDelay: 1.6, // after reaching the board, so there is time to read and the roll answers the joke
  eyeRollTime: 1.4, // over before the joke leaves the caption lane
  thumbTime: 3.2, // how long standing by the board earns the thumbs-up
  focusTime: 0.7, // AUTOFOCUS hunting before it finds the scalp
  scalpTime: 2.6, // SCALP held on the screen
  shineTime: 1.0,
  popTime: 0.25, // atom ring collapsing
  flyTime: 0.5, // goggles flying off
  bubbleTime: 1.8, // the pendulum thought after a lift-to-lift hop
} as const;

export interface Pop {
  x: number;
  y: number;
  kind: AtomKind;
  t: number;
}

export interface GagState {
  joke: number; // which Joke of the Day this attempt shows
  jokeT: number; // frames since the player first reached the board, -1 before
  scalp: 'waiting' | 'focus' | 'found' | 'done';
  scalpT: number;
  physicsSaid: boolean;
  inputSaid: boolean;
  hurtSaid: boolean; // the life bar has been explained
  groundedSaid: boolean;
  rideSaid: boolean; // the first ride on a book cart has been confirmed
  liftSaid: boolean; // the first ride on a lift has been confirmed
  beltSaid: boolean; // the first ride on a tray belt has been confirmed
  burstSaid: boolean; // the first copier warning on screen has been explained
  cartSaid: boolean; // the first file cart cue on screen has been explained
  ballSaid: boolean; // the first launcher warning on screen has been explained
  dropSaid: boolean; // the first ceiling Staticling has been explained
  chase: ChaseRun | null; // the Brassman waiting at the exit, then dashing out through it as he comes near (Levels 1 to 8); null in Level 9
  guards: GuardRun[]; // Derrick chasing the cafeteria's Staticlings (Level 4); empty elsewhere
  fromLift: number; // the lift he last stood on and has not touched other ground since, -1 otherwise
  bubble: number; // frames left of the pendulum thought
  pops: Pop[];
  fly: { x: number; y: number; dir: -1 | 1; t: number } | null;
  seenAtoms: boolean[];
}

export function createGags(level: Level, attempt: number, tune: Tunables = TUNE): GagState {
  return {
    joke: (((attempt - 1) % JOKE_COUNT) + JOKE_COUNT) % JOKE_COUNT,
    jokeT: -1,
    scalp: 'waiting',
    scalpT: 0,
    physicsSaid: false,
    inputSaid: false,
    hurtSaid: false,
    groundedSaid: false,
    rideSaid: false,
    liftSaid: false,
    beltSaid: false,
    burstSaid: false,
    cartSaid: false,
    ballSaid: false,
    dropSaid: false,
    chase: chaseWaiting(level),
    guards: guardsFor(level, tune),
    fromLift: -1,
    bubble: 0,
    pops: [],
    fly: null,
    seenAtoms: level.atoms.map(() => false),
  };
}

/** True while the posters are rolling their eyes at the joke. */
export function eyesRolling(g: GagState): boolean {
  const from = frames(GAG.eyeRollDelay);
  return g.jokeT >= from && g.jokeT < from + frames(GAG.eyeRollTime);
}

/** 0 to 1 through the eye-roll, for drawing. */
export function eyeRollProgress(g: GagState): number {
  return Math.min(1, Math.max(0, (g.jokeT - frames(GAG.eyeRollDelay)) / frames(GAG.eyeRollTime)));
}

/**
 * True while the joke keeps the caption lane after he has walked on past the
 * board: a player who never stops still gets the minimum time to read it and
 * sees the posters answer. It ends with the safe entry area, and the hint for
 * the spot he is in (the jump hint, if the first stool stopped him) follows.
 */
export function jokeHeld(g: GagState, state: SimState, level: Level, tune: Tunables): boolean {
  const zone = level.decor?.jokeZone;
  if (!zone) return false;
  const centre = state.player.x + tune.playerWidth / 2;
  return g.jokeT >= 0 && g.jokeT < frames(GAG.jokeDwell) && centre >= zone.to && centre < zone.hold;
}

/** Standing still by the board just after reading it: the proud thumbs-up. Any movement cancels it. */
export function thumbsUp(g: GagState, state: SimState, level: Level, tune: Tunables): boolean {
  const p = state.player;
  const centre = p.x + tune.playerWidth / 2;
  const zone = level.decor?.jokeZone;
  return (
    zone !== undefined &&
    state.mode === 'play' &&
    g.jokeT >= 12 &&
    g.jokeT < frames(GAG.thumbTime) &&
    p.grounded &&
    Math.abs(p.vx) < 1 &&
    centre >= zone.from &&
    centre < zone.to
  );
}

/** Advance one step, after the simulation's step. Returns what just happened, for captions and sound. */
export function stepGags(g: GagState, state: SimState, level: Level, tune: Tunables, simEvents: readonly SimEvent[]): GagEvent[] {
  const out: GagEvent[] = [];
  const p = state.player;
  const centre = p.x + tune.playerWidth / 2;
  const playing = state.mode === 'play';
  const inZone = (zone: { from: number; to: number } | undefined): boolean => zone !== undefined && playing && centre >= zone.from && centre < zone.to;

  // Joke board: the clock starts the first time he reaches it. (Only the lab has one.)
  if (g.jokeT < 0) {
    if (inZone(level.decor?.jokeZone)) g.jokeT = 0;
  } else {
    g.jokeT += 1;
    if (g.jokeT === frames(GAG.eyeRollDelay)) out.push('gagEyeRoll');
  }

  // The wall screen: NO SIGNAL until he walks under it, then the autofocus finds his head.
  if (g.scalp === 'waiting') {
    if (inZone(level.decor?.scalpZone)) {
      g.scalp = 'focus';
      g.scalpT = 0;
    }
  } else if (g.scalp !== 'done') {
    g.scalpT += 1;
    if (g.scalp === 'focus' && g.scalpT >= frames(GAG.focusTime)) {
      g.scalp = 'found';
      g.scalpT = 0;
      out.push('gagScalp');
    } else if (g.scalp === 'found' && g.scalpT >= frames(GAG.scalpTime)) {
      g.scalp = 'done';
    }
  }

  // The first bonk gets the physics line; the first one in the racks or later, the INPUT? line.
  if (simEvents.includes('projBonk')) {
    for (let i = 0; i < state.projectors.length; i++) {
      const pr = state.projectors[i]!;
      if (pr.phase !== 'recover' || pr.t > 0) continue;
      if (!g.physicsSaid && pr.stop === 'wall') {
        g.physicsSaid = true;
        out.push('gagPhysics');
      } else if (!g.inputSaid && i >= 1) {
        g.inputSaid = true;
        out.push('gagInput');
      }
    }
  }

  // The first hit of an attempt explains the life bar; the first Staticling landed on gets its line.
  if (!g.hurtSaid && simEvents.includes('hurt')) {
    g.hurtSaid = true;
    out.push('gagHurt');
  }
  if (!g.groundedSaid && simEvents.includes('stomp')) {
    g.groundedSaid = true;
    out.push('gagGrounded');
  }

  // The first time he stands on a book cart, the caption lane confirms that it is allowed.
  if (!g.rideSaid && playing && state.riding >= 0) {
    g.rideSaid = true;
    out.push('gagRide');
  }

  // The galleria: the first lift ride is confirmed, the statue is seen once across the first well,
  // and a hop from one lift straight onto its partner earns a thought about pendulums.
  if (!g.liftSaid && playing && state.lift >= 0) {
    g.liftSaid = true;
    out.push('gagLift');
  }
  // The cafeteria: the first time a tray belt carries him, the caption lane says what it does.
  if (!g.beltSaid && playing && state.belt >= 0) {
    g.beltSaid = true;
    out.push('gagBelt');
  }
  // The office: the first copier warning and the first file-cart cue each get their line.
  if (!g.burstSaid && playing && simEvents.includes('jetWarn')) {
    g.burstSaid = true;
    out.push('gagBurst');
  }
  if (!g.cartSaid && playing && simEvents.includes('cartCue')) {
    g.cartSaid = true;
    out.push('gagCart');
  }
  // The gymnasium: the first launcher warning on screen gets its line.
  if (!g.ballSaid && playing && simEvents.includes('ballWarn')) {
    g.ballSaid = true;
    out.push('gagBall');
  }
  // Any level: the first Staticling to come through the ceiling gets its line.
  if (!g.dropSaid && playing && simEvents.includes('dropCue')) {
    g.dropSaid = true;
    out.push('gagDrop');
  }
  // Levels 1 to 8: the Brassman waits at the exit until he comes near (with the exit open), then dashes out through it.
  if (g.chase) {
    if (g.chase.t >= 0) {
      if (!chaseOver(g.chase)) g.chase.t += 1;
    } else if (playing && chaseTrigger(g.chase, state, level, tune)) out.push('gagBrass');
  }
  stepGuards(g.guards, state, level, tune);
  if (g.bubble > 0) g.bubble -= 1;
  if (state.lift >= 0) {
    if (g.fromLift >= 0 && g.fromLift !== state.lift) g.bubble = frames(GAG.bubbleTime);
    g.fromLift = state.lift;
  } else if (p.grounded || !playing) g.fromLift = -1;

  // Atom rings collapse where they were picked up.
  for (const pop of g.pops) pop.t += 1;
  g.pops = g.pops.filter((pop) => pop.t < frames(GAG.popTime));
  for (let i = 0; i < state.atoms.length; i++) {
    if (state.atoms[i] && !g.seenAtoms[i]) {
      g.seenAtoms[i] = true;
      const a = level.atoms[i]!;
      g.pops.push({ x: a.x, y: a.y, kind: a.kind, t: 0 });
    }
  }

  // Goggles fly off when they take a hit.
  if (g.fly) {
    g.fly.t += 1;
    if (g.fly.t >= frames(GAG.flyTime)) g.fly = null;
  }
  if (simEvents.includes('shield')) g.fly = { x: p.x + tune.playerWidth / 2, y: p.y + 8, dir: p.facing === 1 ? -1 : 1, t: 0 };


  return out;
}
