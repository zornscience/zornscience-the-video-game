// Deterministic 60 Hz simulation. No DOM, no timers, no randomness: the same
// inputs always produce the same run, so tests and measurements use this code
// directly. The state is plain data, so structuredClone gives an exact copy.
//
// Integrator: horizontal speed moves toward its target with a fixed
// acceleration; vertical motion uses the exact constant-acceleration update
// (y += v*dt + g*dt^2/2), so jump height and time to apex match the tunables
// at 60 Hz. Collision: axis-separated AABB against solid rectangles.

import type { BookCartDef, Level, LiftDef, PaperJetDef, ProjectorDef, Rect, RoamerDef, StaticlingDef, StaticlingThrow, TimedLedgeDef, VentDef } from './level';
import { BOOM_RIDER_PART, boomHurtRects, cartSize, cartSpeed, flatHurts, flatRect, type BoomDef, type DropFlatDef } from './level';
import { ballAge, ballLandings, ballRect, ballSpan, launcherWarning, trayRect, trayRiderDown, trayRiderRect, bookCartRect, coffeeRect, doorRect, flameRect, gogglesRect, ledgeRect, liftRect, plumeRect, proteinRect, riderRect, spillRect, crewRects, volleyBallRect } from './level';
import { RACE_WIPEOUT_COST, rewindRace, stepRace } from './race';
import { DT, SIM_HZ, VIEW, frames, gravity, jumpSpeed, type Tunables } from './tunables';
import { brassBodyHurts, brassRect, brassStart, fightIntro, fistRect, kickBrass, pickUpCapsule, stepBrass, type BrassState } from './brassfight';
import { stepSurgeList, surgeHurtRect, surgesLive, type SurgeState } from './surges';

export interface SimInput {
  dir: -1 | 0 | 1;
  jumpHeld: boolean;
  jumpPressed: boolean; // true only on the step that sees a fresh press
}

export const NO_INPUT: SimInput = { dir: 0, jumpHeld: false, jumpPressed: false };

export type VentPhase = 'safe' | 'warn' | 'active';
export type ProjectorPhase = 'idle' | 'roll' | 'wait' | 'warn' | 'charge' | 'recover';
export type SimMode = 'play' | 'hit' | 'cleared' | 'gameover' | 'tardy'; // tardy: a countdown level's bell rang, or the race was lost, before the exit
export type SimEvent =
  | 'jump'
  | 'land'
  | 'bonk'
  | 'ventActive'
  | 'projWarn'
  | 'projCharge'
  | 'projBonk'
  | 'atom'
  | 'extraLife'
  | 'lifeBonus' // an extra-life milestone reached with lives already at the cap: points instead
  | 'checkpoint'
  | 'goggles'
  | 'shield'
  | 'hurt'
  | 'stomp'
  | 'burnerActive'
  | 'doorWarn'
  | 'doorOpen'
  | 'protein' // a protein bar: the life bar is full again
  | 'dropCue' // a ceiling tile rattles: a Staticling is about to drop through it
  | 'dropLand' // a dropped Staticling lands
  | 'notice' // the two-minute announcement
  | 'rush' // one minute left: the late rush starts
  | 'coffee'
  | 'coffeeEnd'
  | 'jetWarn' // a copier's lamp turns amber: a paper burst is coming
  | 'jetActive' // the paper flies
  | 'cartCue' // a stopped file cart rattles: it is about to set off
  | 'jamHit' // landed on the jammed copier: it shudders and throws him off
  | 'jamCleared' // the last landing: the jam is cleared and the exit opens
  | 'taskStep' // touched one of the challenge's targets
  | 'taskReset' // the challenge's window ran out: its targets go dark again
  | 'taskDone' // the challenge is done and the exit unlocks
  | 'splat' // thrown food hit a wall, floor or table (sound only)
  | 'tardy' // the bell rang on a countdown level before he reached the exit: the level starts over
  | 'raceLost' // the Field House coach reached the far door first: the level starts over (mode 'tardy')
  | 'ballWarn' // a ball launcher shows its amber triangle: a shot is coming
  | 'ballLaunch' // a ball leaves the barrel
  | 'ballBounce' // a ball touches the floor
  | 'flatDrop' // a scenery flat lets go and drops to the stage (no sound before it: the rhythm is learned)
  | 'flatLand' // it hits the stage
  | 'brassWake' // he passed the chamber door for the first time this attempt: the awakening scene
  | 'fightChange' // he walked into the arena for the first time this attempt: the puff he changes into his dobok in
  | 'fightStart' // FIGHT! (after the change, or straight away when he is already in his dobok)
  | 'brassWindup' // the Brassman rears back for a rocket punch (no sound: the pose is its only tell)
  | 'surge' // a radiation surge shot out along the basement floor
  | 'brassPunch' // the rocket punch bursts forward
  | 'kick' // his kick landed during its recovery
  | 'brassCrash' // the rocket punch slammed it into a tier's stone face: stunned
  | 'capsuleDrop' // the third kick: out cold, the capsule flies out onto the floor
  | 'capsule' // he picked the capsule up: Level 9 is cleared
  | 'wipeout'
  | 'respawn'
  | 'gameover'
  | 'bell'
  | 'clear';

export interface Player {
  x: number; // left edge
  y: number; // top edge
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  grounded: boolean;
  facing: -1 | 1;
  coyote: number; // frames left
  buffer: number; // frames left
  jumping: boolean; // rising from a jump that can still be cut
  jumpSteps: number; // movement steps since the current jump launched
}

export interface VentState {
  phase: VentPhase;
  t: number; // frames into the phase
}

export interface ProjectorState {
  x: number; // left edge of the cart body
  prevX: number;
  dir: -1 | 1; // direction of the current or next charge
  phase: ProjectorPhase;
  t: number; // frames into the phase
  targetX: number; // locked stopping point during the warning and charge
  stop: 'wall' | 'limit' | null; // planned stop and its recovery effect
}

export interface StaticlingShot extends Rect {
  kind: StaticlingThrow;
  dir: -1 | 1;
  prevX: number;
  prevY: number;
  vy: number;
  ticks: number;
  /** A paper plane thrown high over a player who rushed in during the windup: it is seen to fly, and hurts nobody. */
  lofted?: boolean;
}

/** A ceiling Staticling: still up there, rattling its tile, falling, or down and walking (as every other Staticling is: 'none'). */
export type DropPhase = 'none' | 'wait' | 'cue' | 'fall';

export interface StaticlingState {
  x: number; // left edge
  drop: DropPhase;
  feet: number; // y of its feet: its surface, except while it falls
  vy: number; // px/s while it falls
  prevX: number;
  dir: -1 | 1;
  grounded: boolean; // landed on: discharged and harmless until the next respawn
  t: number; // frames since it was grounded
  windup: number;
  cooldown: number;
  shot: StaticlingShot | null;
  splat: StaticlingSplat | null; // where its last bit of food landed, for a moment: scenery only
}

/** Thrown food that has hit something: drawn squashed where it landed for a moment. It hurts nobody. */
export interface StaticlingSplat {
  x: number;
  y: number;
  kind: StaticlingThrow;
  t: number; // frames left
}

/** The Staticling on a cart: not there, gathering (a harmless warning), live, or landed on. */
export type RiderPhase = 'none' | 'gather' | 'live' | 'grounded';

export interface BookCartState {
  x: number; // left edge
  prevX: number;
  dir: -1 | 1; // the way it is rolling, or, while it is stopped, the way it will go
  rider: RiderPhase;
  riderT: number; // frames in the rider's current phase
  stopped: boolean; // a stop-start cart standing at one end of its patrol
  t: number; // frames into the stop or the roll
  parked: boolean; // the jam is cleared: it stopped for good
  crewDown: number[]; // the step each of an equipment cart's riders was stomped flat, -1 while it is up; same order as crewRects
}

/** A paper burst's cycle, and whether it has fired since the attempt started (the spent sheets are drawn only after a real burst). */
export interface JetState extends VentState {
  fired: boolean;
}

/** The jammed copier: where it is, where it is rolling to, and its own burst, fired out of one side or the other. */
export interface RoamerState {
  x: number; // left edge
  prevX: number;
  target: number; // the left edge it is rolling to
  wait: number; // frames left standing before it rolls on
  trip: number; // stops reached: after an even one it heads back within a jump of the platform
  rng: number; // its random number generator's state: plain data, so a copied state plays on exactly the same
  phase: VentPhase; // its burst
  t: number; // frames into the phase
  len: number; // frames this safe phase lasts
  dir: -1 | 1; // the side it fires out of (chosen when it warns)
  fired: boolean;
  shake: number; // frames left of the shudder after a landing
}

/** A lift waits at a stop, travels to the other, waits, and travels back. */
export type LiftPhase = 'bottom' | 'up' | 'top' | 'down';

export interface LiftState {
  y: number; // its surface
  prevY: number;
  phase: LiftPhase;
  t: number; // frames into a wait, or into a trip
}

/** Where a timed ledge is in its cycle: the index of the phase, and frames into it. */
export interface LedgeState {
  phase: number;
  t: number;
}

/** A drop flat's place in its cycle: phase is an index into FLAT_PHASES. */
export interface FlatState {
  phase: number;
  t: number; // frames into the phase
}

/** A lighting boom rolling along its catwalk. */
export interface BoomState {
  x: number; // left edge
  prevX: number;
  dir: -1 | 1;
  downAt: number; // the step its Staticling was stomped flat, -1 while it rides; it stays flat until the next respawn
  landedAt: number; // the step he came down on top of it and bounced off, -1 once he is on his feet again
}

export interface SimState {
  tick: number;
  mode: SimMode;
  player: Player;
  vents: VentState[];
  projectors: ProjectorState[];
  burners: VentState[];
  staticlings: StaticlingState[];
  doors: VentState[];
  carts: BookCartState[];
  riding: number; // index of the book cart under his feet, -1 when not on one
  lifts: LiftState[];
  lift: number; // index of the lift under his feet, -1 when not on one
  ledges: LedgeState[];
  ledge: number; // index of the timed ledge under his feet, -1 when not on one
  belt: number; // index of the tray belt under his feet, -1 when not on one
  tray: number; // index of the tray under his feet, -1 when not on one
  trayStomps: number[]; // the step each tray's rider was last stomped, -1 for never; same order as level.trays
  jets: JetState[]; // paper bursts, same order as level.jets
  flats: FlatState[]; // drop flats, same order as level.flats
  booms: BoomState[]; // lighting booms, same order as level.booms
  brass: BrassState | null; // the Brassman and its chamber (Level 9). Back to its first state after every wipeout
  brassWoke: boolean; // the awakening scene has played this attempt: a respawn does not play it again
  surges: SurgeState[]; // radiation surges along the basement floor (Level 9), right to left
  surgeT: number; // steps since the surges went live, -1 while they are not
  surgeLane: number; // the surface a new surge runs along, px: where his feet last stood, the floor while he rides a lift
  dobok: boolean; // he has changed into his taekwondo dobok this attempt: a respawn keeps it on
  latch: number; // landings on the jammed copier so far. Like atoms, they count after a wipeout.
  roamer: RoamerState | null; // the jammed copier (Level 5)
  knock: number; // frames his Left and Right still do nothing after a landing on the jammed copier threw him
  thrown: boolean; // thrown off the jammed copier: its lid does not catch him again until he has landed somewhere else
  /** The level's unlock challenge: which targets are done, how many, steps since the first (for its window) or since it was done. */
  task: { got: boolean[]; n: number; t: number; done: boolean };
  rush: boolean; // the late rush has started
  atoms: boolean[]; // collected flags, same order as level.atoms
  atomCount: number;
  /** The campaign's running atom counter when this level began; the HUD and the extra-life milestones count on from it. */
  atomBase: number;
  score: number;
  lives: number; // extra lives in reserve; zero means this is the last try
  hp: number; // segments left in the life bar
  wipeouts: number;
  checkpoint: boolean; // the attendance station has been stamped
  checkpointAt: number; // index of the last checkpoint stamped, -1 before any
  goggles: { available: boolean[]; worn: boolean }; // available: same order as level.goggles
  proteins: boolean[]; // still there, same order as level.proteins
  shieldTimer: number; // frames of protection left after a hit: one the goggles absorbed, or one that cost a segment
  flinch: number; // frames left of the hit pose after losing a segment
  coffee: { available: boolean; timer: number }; // timer = frames of extra speed left
  bellRung: boolean;
  hitTimer: number; // frames until respawn
  hitAt: { x: number; y: number }; // where the last wipeout happened (for drawing)
  camera: { x: number; prevX: number; look: number; y: number; prevY: number; aimY: number };
  run: { started: boolean; ticks: number };
  /** The Field House race's clock: steps since he crossed the start line, -1 before (see race.ts). */
  race: { t: number };
  events: SimEvent[];
}

export function ventFrames(tune: Tunables): Record<VentPhase, number> {
  return {
    safe: frames(tune.ventSafe),
    warn: frames(tune.ventWarn),
    active: frames(tune.ventActive),
  };
}

export function burnerFrames(tune: Tunables): Record<VentPhase, number> {
  return {
    safe: frames(tune.burnerSafe),
    warn: frames(tune.burnerWarn),
    active: frames(tune.burnerActive),
  };
}

export function doorFrames(tune: Tunables): Record<VentPhase, number> {
  return {
    safe: frames(tune.doorSafe),
    warn: frames(tune.doorWarn),
    active: frames(tune.doorOpen),
  };
}

export function jetFrames(tune: Tunables): Record<VentPhase, number> {
  return {
    safe: frames(tune.jetSafe),
    warn: frames(tune.jetWarn),
    active: frames(tune.jetActive),
  };
}

/** Steps of play before this level's bell rings on its own. */
export function bellTicks(level: Level, tune: Tunables): number {
  return frames(level.bellTime ?? tune.bellTime);
}

/** True once the jammed copier has been landed on enough times. A level without a jam has nothing to clear. */
export function jamCleared(state: SimState, level: Level): boolean {
  return !!level.jam && state.latch >= level.jam.hits;
}

/** The exit is locked while the shared copier still has a latch open, or the level's challenge is not done. */
export function exitLocked(state: SimState, level: Level): boolean {
  if (level.brass) return state.brass?.capsule !== 'carried'; // no door: the level ends as he takes the capsule
  if (level.task && !state.task.done) return true;
  return !!level.jam && state.latch < level.jam.hits;
}

/** The challenge's next target: the lit one when they go in order, or null when none is left. */
export function taskNext(state: SimState, level: Level): number {
  const task = level.task;
  if (!task || state.task.done) return -1;
  if (task.ordered) return state.task.n < task.targets.length ? state.task.n : -1;
  return state.task.got.findIndex((g) => !g);
}

/** Seconds left in the challenge's window, or null when it has none or it has not started. */
export function taskWindowLeft(state: SimState, level: Level): number | null {
  const w = level.task?.window;
  if (w === undefined || state.task.done || state.task.n === 0) return null;
  return Math.max(0, w - state.task.t / SIM_HZ);
}

/** The galleria's beam, once it is down: a floor from above. */
export function taskBridge(state: SimState, level: Level): Rect | null {
  const task = level.task;
  if (!task?.bridge || !state.task.done || state.task.t < frames(task.bridgeAfter ?? 0)) return null;
  return task.bridge;
}

function stepTask(state: SimState, level: Level, body: Rect): void {
  const task = level.task;
  if (!task) return;
  const ts = state.task;
  if (ts.done) {
    ts.t += 1;
    return;
  }
  if (task.window !== undefined && ts.n > 0) {
    ts.t += 1;
    if (ts.t >= frames(task.window)) {
      ts.got = ts.got.map(() => false);
      ts.n = 0;
      ts.t = 0;
      state.events.push('taskReset');
      return;
    }
  }
  if (state.mode !== 'play') return;
  for (let i = 0; i < task.targets.length; i++) {
    if (ts.got[i] || (task.ordered && i !== ts.n) || !overlaps(body, task.targets[i]!)) continue;
    ts.got[i] = true;
    ts.n += 1;
    if (ts.n === 1) ts.t = 0;
    state.events.push('taskStep');
    break;
  }
  const all = ts.n >= task.targets.length;
  if (all && (!task.finish || overlaps(body, task.finish))) {
    ts.done = true;
    ts.t = 0;
    state.events.push('taskDone');
  }
}

// ---- The jammed copier ---------------------------------------------------------------

/** A number in [0, 1) from the copier's own generator (mulberry32), which moves on one step. */
function roll(r: RoamerState): number {
  r.rng = (r.rng + 0x6d2b79f5) | 0;
  let t = r.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function between(r: RoamerState, range: readonly [number, number]): number {
  return range[0] + (range[1] - range[0]) * roll(r);
}

/** Where it rolls next: after an even stop somewhere within a jump of the platform, otherwise anywhere along its floor. */
function roamTarget(def: RoamerDef, r: RoamerState): number {
  const near = r.trip % 2 === 0;
  const to = near ? def.xMin + def.near : def.xMax;
  return Math.round(def.xMin + (to - def.xMin) * roll(r));
}

/** The jammed copier as an attempt starts. Each attempt (wipeouts counted) plays a different, but repeatable, pattern. */
function roamerStart(def: RoamerDef, tune: Tunables, attempt: number): RoamerState {
  const r: RoamerState = { x: def.startX, prevX: def.startX, target: def.startX, wait: 0, trip: 1, rng: (def.seed + attempt * 7919) | 0, phase: 'safe', t: 0, len: frames(tune.roamFirstSafe), dir: -1, fired: false, shake: 0 };
  r.wait = frames(between(r, tune.roamWait));
  r.target = roamTarget(def, r);
  return r;
}

/** The band its burst covers right now, out of the side it fires from. */
export function roamerJet(def: RoamerDef, floorY: number, x: number, dir: -1 | 1): Rect {
  return { x: dir < 0 ? x - def.band.len : x + def.w, y: floorY - def.band.high, w: def.band.len, h: def.band.high - def.band.low };
}

/** Its lid: the top he lands on. */
export function roamerLid(def: RoamerDef, floorY: number, x: number): Rect {
  return { x, y: floorY - def.h, w: def.w, h: 6 };
}

function stepRoamer(state: SimState, level: Level, tune: Tunables): void {
  const def = level.roamer;
  const r = state.roamer;
  if (!def || !r) return;
  r.prevX = r.x;
  if (jamCleared(state, level)) {
    // The jam is cleared: it stands where it is for good, and a burst under way turns to spent paper drifting down.
    if (r.phase !== 'safe') {
      r.phase = 'safe';
      r.t = 0;
    } else r.t += 1;
    return;
  }
  if (r.shake > 0) r.shake -= 1;
  r.t += 1;
  if (r.phase === 'safe' && r.t >= r.len && r.shake === 0) {
    r.phase = 'warn';
    r.t = 0;
    r.dir = roll(r) < 0.5 ? -1 : 1;
    state.events.push('jetWarn');
  } else if (r.phase === 'warn' && r.t >= frames(tune.jetWarn)) {
    r.phase = 'active';
    r.t = 0;
    r.fired = true;
    state.events.push('jetActive');
  } else if (r.phase === 'active' && r.t >= frames(tune.jetActive)) {
    r.phase = 'safe';
    r.t = 0;
    r.len = frames(between(r, tune.roamSafe));
  }
  // It stands still to fire, and while it shudders.
  if (r.phase !== 'safe' || r.shake > 0) return;
  if (r.wait > 0) {
    r.wait -= 1;
    return;
  }
  r.x = approach(r.x, r.target, tune.roamSpeed * DT);
  if (r.x === r.target) {
    r.trip += 1;
    r.wait = frames(between(r, tune.roamWait));
    r.target = roamTarget(def, r);
  }
}

/** A burst the cleared jam has switched off for good. */
function jetHeld(state: SimState, level: Level, def: PaperJetDef): boolean {
  return jamCleared(state, level) && !!level.jam?.jets.includes(def.id);
}

function cycleStart(offset: number, len: Record<VentPhase, number>): VentState {
  let t = Math.round(offset * 60) % (len.safe + len.warn + len.active);
  if (t < len.safe) return { phase: 'safe', t };
  t -= len.safe;
  if (t < len.warn) return { phase: 'warn', t };
  return { phase: 'active', t: t - len.warn };
}

function ventStart(def: VentDef, tune: Tunables): VentState {
  return cycleStart(def.offset, ventFrames(tune));
}

function staticlingStart(def: StaticlingDef): StaticlingState {
  return {
    x: def.startX,
    prevX: def.startX,
    drop: def.drop ? 'wait' : 'none',
    feet: def.drop ? def.drop.from : def.y,
    vy: 0,
    dir: def.dir,
    grounded: false,
    t: 0,
    windup: 0,
    cooldown: 0,
    shot: null,
    splat: null,
  };
}

/** True while a Staticling is in the room and can be touched: not still up in the ceiling. */
export function staticlingPresent(st: StaticlingState): boolean {
  return st.drop === 'none' || st.drop === 'fall';
}

/** Vents, carts, burners and Staticlings as they are at the start of an attempt and after every respawn. */
function resetThreats(state: SimState, level: Level, tune: Tunables): void {
  state.vents = level.vents.map((v) => ventStart(v, tune));
  state.projectors = level.projectors.map(projectorStart);
  state.burners = level.burners.map((b) => cycleStart(b.offset, burnerFrames(tune)));
  state.staticlings = level.staticlings.map(staticlingStart);
  state.doors = level.doors.map((d) => cycleStart(d.offset, doorFrames(tune)));
  // Once the rush has started, the riders are already aboard after a respawn.
  // A cart parked by the cleared jam stays where it parked, through any number of wipeouts.
  const before = state.carts as BookCartState[] | undefined;
  state.carts = level.bookCarts.map((c, i) => {
    const old = before?.[i];
    return old?.parked ? { ...old, prevX: old.x, t: 0 } : cartStart(c, state.rush, tune, state, level);
  });
  state.riding = -1;
  state.jets = (level.jets ?? []).map((j) => (jetHeld(state, level, j) ? { phase: 'safe', t: 0, fired: false } : { ...cycleStart(j.offset, jetFrames(tune)), fired: false }));
  state.lifts = level.lifts.map(liftStart);
  state.lift = -1;
  state.ledges = level.ledges.map((d) => ledgeStart(d, tune));
  state.ledge = -1;
  state.belt = -1;
  state.tray = -1;
  // A tray's rider stomped flat is back on its tray after a respawn, like every other Staticling.
  state.trayStomps = (level.trays ?? []).map(() => -1);
  state.flats = (level.flats ?? []).map((d) => flatStart(d, tune));
  // A boom's rider stomped flat is back aboard after a respawn, like every other Staticling.
  state.booms = (level.booms ?? []).map((b) => ({ x: b.startX, prevX: b.startX, dir: b.dir, downAt: -1, landedAt: -1 }));
  state.brass = level.brass ? brassStart(level.brass) : null;
  state.surges = [];
  state.surgeT = -1;
  state.surgeLane = level.floorY;
  state.roamer = level.roamer ? roamerStart(level.roamer, tune, state.wipeouts) : null;
}

/** Frames in each phase of a drop flat's cycle. */
export function flatFrames(tune: Tunables): number[] {
  return tune.flatCycle.map(frames);
}

function flatStart(def: DropFlatDef, tune: Tunables): FlatState {
  const len = flatFrames(tune);
  let t = Math.round(def.offset * SIM_HZ) % len.reduce((a, b) => a + b, 0);
  let phase = 0;
  while (t >= len[phase]!) {
    t -= len[phase]!;
    phase += 1;
  }
  return { phase, t };
}

// A flat gives nothing away before it drops: its cue part of the cycle looks
// just like the rest of its wait, as with the vents. Only the drop and the
// landing make a sound.
function stepFlats(state: SimState, level: Level, tune: Tunables): void {
  const len = flatFrames(tune);
  for (let i = 0; i < state.flats.length; i++) {
    const f = state.flats[i]!;
    f.t += 1;
    if (f.t < len[f.phase]!) continue;
    f.t = 0;
    f.phase = (f.phase + 1) % len.length;
    const def = level.flats![i]!;
    if (!inEarshot(state, def.x + tune.flatWidth / 2)) continue;
    if (f.phase === 2) state.events.push('flatDrop');
    else if (f.phase === 3) state.events.push('flatLand');
  }
}

/** The flat's panel where it is drawn this step. */
export function flatNow(state: SimState, level: Level, tune: Tunables, i: number): Rect {
  const f = state.flats[i]!;
  return flatRect(level.flats![i]!, tune, level.floorY, f.phase, f.t);
}

// A lighting boom rolls its run of catwalk at a steady pace and turns at each end. It never reacts to him.
function stepBooms(state: SimState, level: Level, tune: Tunables): void {
  for (let i = 0; i < state.booms.length; i++) {
    const b = state.booms[i]!;
    const def: BoomDef = level.booms![i]!;
    b.prevX = b.x;
    const hi = def.xMax - tune.boomWidth;
    let next = b.x + b.dir * tune.boomSpeed * DT;
    if (next <= def.xMin) {
      next = def.xMin;
      b.dir = 1;
    } else if (next >= hi) {
      next = hi;
      b.dir = -1;
    }
    b.x = next;
  }
}

/** Frames in each phase of a timed ledge's cycle. */
export function ledgeFrames(def: TimedLedgeDef, tune: Tunables): number[] {
  return (def.kind === 'bleacher' ? tune.bleacherCycle : tune.championCycle).map(frames);
}

function ledgeStart(def: TimedLedgeDef, tune: Tunables): LedgeState {
  const len = ledgeFrames(def, tune);
  let t = Math.round(def.offset * SIM_HZ) % len.reduce((a, b) => a + b, 0);
  let phase = 0;
  while (t >= len[phase]!) {
    t -= len[phase]!;
    phase += 1;
  }
  return { phase, t };
}

function stepLedges(state: SimState, level: Level, tune: Tunables): void {
  for (let i = 0; i < state.ledges.length; i++) {
    const l = state.ledges[i]!;
    const len = ledgeFrames(level.ledges[i]!, tune);
    l.t += 1;
    if (l.t < len[l.phase]!) continue;
    l.t = 0;
    l.phase = (l.phase + 1) % len.length;
  }
}

function liftStart(def: LiftDef): LiftState {
  const y = def.startsUp ? def.top : def.bottom;
  return { y, prevY: y, phase: def.startsUp ? 'top' : 'bottom', t: 0 };
}

function cartStart(def: BookCartDef, rush: boolean, tune: Tunables, state: SimState, level: Level): BookCartState {
  const c: BookCartState = { x: def.startX, prevX: def.startX, dir: def.dir, rider: rush && def.rider ? 'live' : 'none', riderT: 0, stopped: !!def.stops, t: 0, parked: false, crewDown: Array.from({ length: def.crew ?? 0 }, () => -1) };
  if (!def.stops) return c;
  // Where its loop has got to after `offset` seconds, played out step by step so it is exactly where the stepping would put it.
  const parked = jamCleared(state, level) && !!level.jam?.carts.includes(def.id);
  if (parked) {
    // The jam is cleared: it stands at the end it was heading for, for good.
    c.x = c.dir === 1 ? def.xMax - cartSize(def, tune).w : def.xMin;
    c.prevX = c.x;
    c.parked = true;
    return c;
  }
  const n = Math.round(def.stops.offset * SIM_HZ) % cartLoop(def, tune);
  for (let i = 0; i < n; i++) stepStopStart(c, def, tune);
  c.prevX = c.x;
  return c;
}

/** Steps in a stop-start cart's whole loop: stop, roll, stop, roll back. */
export function cartLoop(def: BookCartDef, tune: Tunables): number {
  const roll = Math.round((def.xMax - cartSize(def, tune).w - def.xMin) / (cartSpeed(def, tune) * DT));
  return 2 * (frames(cartDwell(def, tune)) + roll);
}

/** True while a stopped cart shows that it is about to set off: the last `cartCue` of its stop. */
export function cartCueing(c: BookCartState, tune: Tunables, def?: BookCartDef): boolean {
  if (def?.stops?.quiet) return false;
  return c.stopped && !c.parked && c.t >= frames(cartDwell(def, tune)) - frames(tune.cartCue);
}

/** Seconds a stop-start cart stands at each end. */
export function cartDwell(def: BookCartDef | undefined, tune: Tunables): number {
  return def?.stops?.dwell ?? tune.cartDwell;
}

/**
 * One step of a stop-start cart. It stands at an end for the dwell, then rolls
 * to the other end at the cart speed, and stops there. Each trip takes a whole
 * number of steps, so its loop never drifts against the paper bursts' clock.
 */
function stepStopStart(c: BookCartState, def: BookCartDef, tune: Tunables): boolean {
  const hi = def.xMax - cartSize(def, tune).w;
  c.t += 1;
  if (c.stopped) {
    if (c.parked) return false;
    const dwell = frames(cartDwell(def, tune));
    const cueAt = dwell - frames(tune.cartCue);
    if (c.t >= dwell) {
      c.stopped = false;
      c.t = 0;
    }
    return !def.stops?.quiet && c.t === cueAt;
  }
  const roll = Math.round((hi - def.xMin) / (cartSpeed(def, tune) * DT));
  const from = c.dir === 1 ? def.xMin : hi;
  const to = c.dir === 1 ? hi : def.xMin;
  if (c.t >= roll) {
    c.x = to;
    c.stopped = true;
    c.t = 0;
    c.dir = c.dir === 1 ? -1 : 1; // standing here, it faces the way it will go
  } else c.x = from + ((to - from) * c.t) / roll;
  return false;
}

function projectorStart(def: ProjectorDef): ProjectorState {
  return { x: def.startX, prevX: def.startX, dir: def.dir, phase: 'idle', t: 0, targetX: def.startX, stop: null };
}

export function createState(level: Level, tune: Tunables, lives: number = tune.startLives, atomBase = 0): SimState {
  lives = Math.min(lives, tune.maxLives);
  const state: SimState = {
    tick: 0,
    mode: 'play',
    player: {
      x: 0,
      y: 0,
      prevX: 0,
      prevY: 0,
      vx: 0,
      vy: 0,
      grounded: true,
      facing: 1,
      coyote: 0,
      buffer: 0,
      jumping: false,
      jumpSteps: 0,
    },
    vents: [],
    projectors: [],
    burners: [],
    staticlings: [],
    doors: [],
    carts: [],
    riding: -1,
    lifts: [],
    lift: -1,
    ledges: [],
    ledge: -1,
    belt: -1,
    tray: -1,
    trayStomps: [],
    jets: [],
    flats: [],
    booms: [],
    brass: null,
    brassWoke: false,
    surges: [],
    surgeT: -1,
    surgeLane: level.floorY,
    dobok: false,
    latch: 0,
    roamer: null,
    knock: 0,
    thrown: false,
    task: { got: (level.task?.targets ?? []).map(() => false), n: 0, t: 0, done: false },
    rush: false,
    atoms: level.atoms.map(() => false),
    atomCount: 0,
    atomBase: Math.max(0, Math.floor(atomBase)) % tune.atomsPerLife,
    score: 0,
    lives,
    hp: tune.health,
    wipeouts: 0,
    checkpoint: false,
    checkpointAt: -1,
    goggles: { available: level.goggles.map(() => true), worn: false },
    proteins: level.proteins.map(() => true),
    shieldTimer: 0,
    flinch: 0,
    coffee: { available: level.coffee !== null, timer: 0 },
    bellRung: false,
    hitTimer: 0,
    hitAt: { x: 0, y: 0 },
    camera: { x: 0, prevX: 0, look: 0, y: 0, prevY: 0, aimY: 0 },
    run: { started: false, ticks: 0 },
    race: { t: -1 },
    events: [],
  };
  resetThreats(state, level, tune);
  placePlayer(state, level, tune, level.spawn.x, level.spawn.y);
  return state;
}

/** Put the player down standing still with feet at (x, feetY). */
export function placePlayer(
  state: SimState,
  level: Level,
  tune: Tunables,
  x: number,
  feetY: number,
  snapCamera = true,
): void {
  const p = state.player;
  p.x = x;
  p.y = feetY - tune.playerHeight;
  p.prevX = p.x;
  p.prevY = p.y;
  p.vx = 0;
  p.vy = 0;
  p.grounded = true;
  p.coyote = frames(tune.coyoteTime);
  p.buffer = 0;
  p.jumping = false;
  p.facing = 1;
  state.knock = 0;
  state.thrown = false;
  if (snapCamera) {
    state.camera.look = tune.cameraLookAhead;
    state.camera.x = clampCamera(inChamberView(state, level, tune) ? level.brass!.room.from : p.x + tune.playerWidth / 2 + state.camera.look - VIEW.width / 2, level);
    state.camera.prevX = state.camera.x;
    state.camera.aimY = clampCameraY(Math.min(0, feetY - level.floorY + (level.cameraLift ?? 0)), level);
    state.camera.y = state.camera.aimY;
    state.camera.prevY = state.camera.y;
  }
}

/** He is through the chamber door: the camera keeps to the chamber. */
function inChamberView(state: SimState, level: Level, tune: Tunables): boolean {
  return !!level.brass && state.player.x + tune.playerWidth / 2 >= level.brass.door;
}

function clampCamera(x: number, level: Level): number {
  return Math.max(0, Math.min(level.width - VIEW.width, x));
}

/** The view never shows above the ceiling or below the floor's own strip. */
function clampCameraY(y: number, level: Level): number {
  return Math.max(level.top, Math.min(0, y));
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function approach(value: number, target: number, maxDelta: number): number {
  if (value < target) return Math.min(target, value + maxDelta);
  if (value > target) return Math.max(target, value - maxDelta);
  return value;
}

/** True when x is close enough to the view to be worth a sound. */
function inEarshot(state: SimState, x: number): boolean {
  return x > state.camera.x - 64 && x < state.camera.x + VIEW.width + 64;
}

/** Skip the stopping sound when the cart is too far from the view. */
function cartInEarshot(state: SimState, tune: Tunables, pr: ProjectorState): boolean {
  return inEarshot(state, pr.x + tune.projectorWidth / 2);
}

/** One step of a safe-warn-active cycle. Returns the phase it just entered, if it changed. */
function stepCycle(v: VentState, len: Record<VentPhase, number>): VentPhase | null {
  v.t += 1;
  if (v.t < len[v.phase]) return null;
  v.t = 0;
  v.phase = v.phase === 'safe' ? 'warn' : v.phase === 'warn' ? 'active' : 'safe';
  return v.phase;
}

function stepVents(state: SimState, level: Level, tune: Tunables): void {
  const len = ventFrames(tune);
  for (let i = 0; i < state.vents.length; i++) {
    const vent = level.vents[i]!;
    if (level.projectors.some((def, j) => {
      if (!def.pairedVents?.includes(vent.id)) return false;
      const cart = state.projectors[j]!;
      // Finish any warning or plume already underway. Once safe, hold
      // this grille until the cart finishes its turn.
      return (cart.phase === 'wait' && state.vents[i]!.phase === 'safe') ||
        cart.phase === 'warn' || cart.phase === 'charge' ||
        (cart.phase === 'recover' && cart.t < frames(tune.projectorVentDelay));
    })) continue;
    const entered = stepCycle(state.vents[i]!, len);
    if (!entered || entered === 'safe' || !inEarshot(state, level.vents[i]!.x)) continue;
    // No sound for the warning: the grille gives nothing away. He learns the rhythm.
    if (entered === 'active') state.events.push('ventActive');
  }
}

function stepBurners(state: SimState, level: Level, tune: Tunables): void {
  const len = burnerFrames(tune);
  for (let i = 0; i < state.burners.length; i++) {
    const entered = stepCycle(state.burners[i]!, len);
    if (!entered || entered === 'safe' || !inEarshot(state, level.burners[i]!.x)) continue;
    if (entered === 'active') state.events.push('burnerActive'); // the warning is silent too
  }
}

function stepDoors(state: SimState, level: Level, tune: Tunables): void {
  const len = doorFrames(tune);
  for (let i = 0; i < state.doors.length; i++) {
    const entered = stepCycle(state.doors[i]!, len);
    if (!entered || entered === 'safe' || !inEarshot(state, level.doors[i]!.x)) continue;
    state.events.push(entered === 'warn' ? 'doorWarn' : 'doorOpen');
  }
}

// A ball launcher keeps no state: its ball is where the clock says. Only its
// sounds are decided here, on the step each cue or landing begins, and only
// when it is near enough to hear.
function stepLaunchers(state: SimState, level: Level, tune: Tunables): void {
  for (const def of level.launchers ?? []) {
    const was = state.tick - 1;
    // The warning is for anyone who can see the span: its rings light at the same time, even with the launcher itself out of view.
    const net = def.x + def.dir * ballSpan(tune);
    const spanHeard = inEarshot(state, def.x) || inEarshot(state, net) || (Math.min(def.x, net) < state.camera.x && Math.max(def.x, net) > state.camera.x + VIEW.width);
    if (launcherWarning(def, tune, state.tick) && !launcherWarning(def, tune, was) && spanHeard) state.events.push('ballWarn');
    const now = ballAge(def, tune, state.tick);
    const before = ballAge(def, tune, was);
    if (now < before && inEarshot(state, def.x)) state.events.push('ballLaunch');
    // The floor landings, and the drop into the bin, which sounds the same.
    for (const land of [...ballLandings(tune), { at: ballSpan(tune), t: tune.ballFlight }]) {
      if (before < land.t && now >= land.t && inEarshot(state, def.x + def.dir * land.at)) state.events.push('ballBounce');
    }
  }
}

function stepJets(state: SimState, level: Level, tune: Tunables): void {
  const len = jetFrames(tune);
  for (let i = 0; i < state.jets.length; i++) {
    const def = level.jets![i]!;
    const j = state.jets[i]!;
    if (jetHeld(state, level, def)) {
      // The jam is cleared: it is safe from that step on. A burst under way turns to spent paper drifting down.
      if (j.phase === 'safe') {
        j.t += 1;
        continue;
      }
      if (j.phase === 'active') j.fired = true;
      j.phase = 'safe';
      j.t = 0;
      continue;
    }
    const was = j.phase;
    const entered = stepCycle(j, len);
    if (entered === 'safe' && was === 'active') j.fired = true;
    if (!entered || entered === 'safe' || !inEarshot(state, def.x + def.w / 2)) continue;
    state.events.push(entered === 'warn' ? 'jetWarn' : 'jetActive');
  }
}

// A book cart rolls its lane at a steady pace and turns at each end. Like a
// Staticling it never reacts to the player. A rider that boards during the
// rush first gathers for a moment, harmless, so nobody standing on the cart is
// hit without warning.
function stepCarts(state: SimState, level: Level, tune: Tunables): void {
  for (let i = 0; i < state.carts.length; i++) {
    const c = state.carts[i]!;
    const def = level.bookCarts[i]!;
    c.prevX = c.x;
    if (def.stops) {
      // Once the jam is cleared, a cart in that room finishes its trip and stays put.
      if (!c.parked && c.stopped && jamCleared(state, level) && level.jam?.carts.includes(def.id)) c.parked = true;
      if (stepStopStart(c, def, tune) && inEarshot(state, c.x)) state.events.push('cartCue');
      continue;
    }
    // A rider boards in the rush, but never a cart he is standing on: it waits until he is off.
    // One that was still gathering when he climbed aboard gives up and tries again once he leaves.
    if (state.riding === i && c.rider === 'gather') {
      c.rider = 'none';
      c.riderT = 0;
    }
    if (state.rush && def.rider && c.rider === 'none' && state.riding !== i) {
      c.rider = 'gather';
      c.riderT = 0;
    }
    const hi = def.xMax - cartSize(def, tune).w;
    // A ferry stands at its left end until he is aboard.
    const waiting = def.waits && c.dir === 1 && c.x <= def.xMin && state.riding !== i;
    let next = waiting ? def.xMin : c.x + c.dir * cartSpeed(def, tune) * DT;
    if (next <= def.xMin) {
      next = def.xMin;
      c.dir = 1;
    } else if (next >= hi) {
      next = hi;
      c.dir = -1;
    }
    c.x = next;
    if (c.rider !== 'none') c.riderT += 1;
    if (c.rider === 'gather' && c.riderT >= frames(tune.riderGather)) {
      c.rider = 'live';
      c.riderT = 0;
    }
  }
}

// A lift never reacts to the player. Both lifts of a pair travel the same
// distance at the same speed and wait the same time, and they start at
// opposite stops, so they stay exactly out of step: one rises as the other sinks.
function stepLifts(state: SimState, level: Level, tune: Tunables): void {
  const wait = frames(tune.liftDwell);
  for (let i = 0; i < state.lifts.length; i++) {
    const l = state.lifts[i]!;
    const def = level.lifts[i]!;
    l.prevY = l.y;
    if (l.phase === 'bottom' || l.phase === 'top') {
      l.t += 1;
      if (l.t >= wait) {
        l.phase = l.phase === 'bottom' ? 'up' : 'down';
        l.t = 0;
      }
    } else {
      // A trip takes a whole number of steps and its height comes from the step
      // count. Adding the speed up step by step let rounding give one lift of a
      // pair an extra step now and then, and the two drifted out of time.
      const span = def.bottom - def.top;
      const steps = Math.max(1, Math.round(span / (tune.liftSpeed * DT)));
      const up = l.phase === 'up';
      l.t += 1;
      if (l.t >= steps) {
        l.y = up ? def.top : def.bottom;
        l.phase = up ? 'top' : 'bottom';
        l.t = 0;
      } else {
        const done = (span * l.t) / steps;
        l.y = up ? def.bottom - done : def.top + done;
      }
    }
  }
}

/** Body of a Staticling at left edge x. */
export function staticlingRect(def: StaticlingDef, tune: Tunables, x: number, feet: number = def.y): Rect {
  return { x, y: feet - tune.staticHeight, w: tune.staticWidth, h: tune.staticHeight };
}

const STATIC_THROW_COOLDOWN = 2.25;
const STATIC_THROW_TAUNT = 0.28;
/** A player this close (centre to centre) when the windup ends has rushed in: the throw is dropped. */
const STATIC_THROW_CANCEL = 64;
/** A rushed paper plane's climb, px/s: over 0.9 s it rises well clear of his head. */
const STATIC_THROW_LOFT = -150;
const STATIC_THROW = {
  stopper: { w: 10, h: 8, vx: 152, vy: -86, gravity: 250 },
  'paper-plane': { w: 16, h: 8, vx: 164, vy: -18, gravity: 88 },
  // The cafeteria's food fight: a meatball lobbed high, a cube of jello flung flatter.
  meatball: { w: 8, h: 8, vx: 138, vy: -120, gravity: 300 },
  jello: { w: 10, h: 8, vx: 150, vy: -50, gravity: 200 },
} as const;
const SPLAT_FRAMES = 36;

function stepStaticlingShot(st: StaticlingState, level: Level, state: SimState): void {
  if (st.splat) {
    st.splat.t -= 1;
    if (st.splat.t <= 0) st.splat = null;
  }
  const shot = st.shot;
  if (!shot) return;
  const motion = STATIC_THROW[shot.kind];
  shot.prevX = shot.x;
  shot.prevY = shot.y;
  shot.x += shot.dir * motion.vx * DT;
  shot.vy += motion.gravity * DT;
  shot.y += shot.vy * DT;
  shot.ticks -= 1;
  const hit = level.solids.find((solid) => overlaps(shot, solid));
  if (hit && (shot.kind === 'meatball' || shot.kind === 'jello')) {
    // Food lands with a splat on whatever it hit, flat on its top or against its side.
    const top = shot.prevY + shot.h <= hit.y + 1;
    st.splat = { x: shot.x + shot.w / 2, y: top ? hit.y : shot.y + shot.h / 2, kind: shot.kind, t: SPLAT_FRAMES };
    if (inEarshot(state, shot.x)) state.events.push('splat');
  }
  if (shot.ticks <= 0 || hit) st.shot = null;
}

// Throwers pause, show the prop and lock direction before releasing it. Bare
// patrols and already airborne props continue on their fixed paths.
function stepStaticlings(state: SimState, level: Level, tune: Tunables): void {
  for (let i = 0; i < state.staticlings.length; i++) {
    const st = state.staticlings[i]!;
    const def = level.staticlings[i]!;
    st.prevX = st.x;
    stepStaticlingShot(st, level, state);
    if (def.drop && st.drop !== 'none') {
      stepDrop(state, st, def, def.drop, tune);
      continue;
    }
    if (st.grounded) {
      st.t += 1;
      continue;
    }
    // Frames since a dropped one landed, for its landing look; it walks meanwhile.
    if (def.drop && st.t < DROP_SETTLE) st.t += 1;
    if (def.throws) {
      const dx = state.player.x + tune.playerWidth / 2 - (st.x + tune.staticWidth / 2);
      if (st.windup > 0) {
        st.windup -= 1;
        if (st.windup === 0) {
          const { w, h, vy } = STATIC_THROW[def.throws];
          const x = st.dir === 1 ? st.x + tune.staticWidth : st.x - w;
          const y = def.y - tune.staticHeight - 2;
          const shot: StaticlingShot = { x, y, prevX: x, prevY: y, w, h, kind: def.throws, dir: st.dir, vy, ticks: frames(def.throws === 'meatball' || def.throws === 'jello' ? 1.3 : 0.9) };
          // A player who rushes in during the windup interrupts the throw: at
          // full speed from the edge of the range he is always inside this
          // distance when it ends. Crossing behind it interrupts it too.
          // A paper plane still flies (Nick, Dec 14: every windup in the hall should end in a plane),
          // but high over his head and harmless, so the rush stays safe.
          const rushed = dx * st.dir < STATIC_THROW_CANCEL;
          if (rushed && def.throws === 'paper-plane') {
            shot.vy = STATIC_THROW_LOFT;
            shot.lofted = true;
          }
          if ((!rushed || shot.lofted) && !level.solids.some((solid) => overlaps(shot, solid))) st.shot = shot;
          st.cooldown = frames(STATIC_THROW_COOLDOWN);
        }
        continue;
      }
      st.cooldown = Math.max(0, st.cooldown - 1);
      const dy = state.player.y + tune.playerHeight - def.y;
      // Only at a player still to come, on its left: once he is past it, it
      // never turns round to throw at his back while he waits for the next thing.
      if (state.mode === 'play' && st.cooldown === 0 && dx <= -88 && dx >= -148 && dy >= -48 && dy <= 84) {
        st.dir = -1;
        st.windup = frames(0.55);
        continue;
      }
      // Give the throw a short follow-through before the patrol resumes.
      if (staticlingTaunting(st)) continue;
    }
    const hi = def.xMax - tune.staticWidth;
    let next = st.x + st.dir * (def.speed ?? tune.staticSpeed) * DT;
    if (next <= def.xMin) {
      next = def.xMin;
      st.dir = 1;
    } else if (next >= hi) {
      next = hi;
      st.dir = -1;
    }
    st.x = next;
  }
}

// A ceiling Staticling waits until he reaches its trigger, rattles its tile,
// drops, and from the step it lands walks its beat like any other.
function stepDrop(state: SimState, st: StaticlingState, def: StaticlingDef, drop: { from: number; trigger: number }, tune: Tunables): void {
  if (st.drop === 'wait') {
    const centre = state.player.x + tune.playerWidth / 2;
    if (state.mode !== 'play' || centre < drop.trigger) return;
    st.drop = 'cue';
    st.t = 0;
    if (inEarshot(state, st.x)) state.events.push('dropCue');
    return;
  }
  if (st.drop === 'cue') {
    st.t += 1;
    if (st.t < frames(tune.dropCue)) return;
    st.drop = 'fall';
    st.t = 0;
    st.vy = 0;
    return;
  }
  // Falling, with the same exact constant-acceleration step as his own.
  st.t += 1;
  st.feet += st.vy * DT + 0.5 * tune.dropGravity * DT * DT;
  st.vy += tune.dropGravity * DT;
  if (st.feet < def.y) return;
  st.feet = def.y;
  st.vy = 0;
  st.drop = 'none';
  st.t = 0;
  if (inEarshot(state, st.x)) state.events.push('dropLand');
}

/** Frames a dropped Staticling spends squashed and then smug after it lands (it walks meanwhile). */
export const DROP_SETTLE = 30;

export function staticlingTaunting(st: StaticlingState): boolean {
  return st.cooldown > frames(STATIC_THROW_COOLDOWN - STATIC_THROW_TAUNT);
}

/** Body of a cart. Only this rectangle, and only during a charge, does damage. */
export function projectorRect(level: Level, tune: Tunables, x: number): Rect {
  return { x, y: level.floorY - tune.projectorHeight, w: tune.projectorWidth, h: tune.projectorHeight };
}

/** Limit a horizontal move to the lane, the first wall, or the end of supporting floor. */
function projectorTravel(level: Level, tune: Tunables, def: ProjectorDef, x: number, dir: -1 | 1, distance: number) {
  const body = projectorRect(level, tune, x);
  const front = x + (dir === 1 ? body.w : 0);
  let edge = dir === 1 ? Math.min(front + distance, def.xMax) : Math.max(front - distance, def.xMin);
  let stop: 'wall' | 'limit' = 'limit';
  for (const solid of level.solids) {
    if (solid.y >= level.floorY || solid.y + solid.h <= body.y) continue;
    const face = dir === 1 ? solid.x : solid.x + solid.w;
    if ((face - front) * dir >= 0 && (edge - face) * dir >= 0) {
      edge = face;
      stop = 'wall';
    }
  }

  // Extend from the leading wheel through every adjoining floor segment,
  // stopping if there is a gap between the cart and its intended destination.
  let supported = front;
  while ((edge - supported) * dir > 0) {
    let farthest = supported;
    for (const solid of level.solids) {
      if (solid.y !== level.floorY) continue;
      const left = solid.x;
      const right = solid.x + solid.w;
      if (left <= supported && right >= supported) {
        farthest = dir === 1 ? Math.max(farthest, right) : Math.min(farthest, left);
      }
    }
    if (farthest === supported) return { x: supported - (front - x), stop: 'limit' as const };
    supported = farthest;
  }
  return { x: edge - (front - x), stop };
}

function projectorInView(state: SimState, level: Level, tune: Tunables, x: number): boolean {
  const body = projectorRect(level, tune, x);
  const cam = state.camera;
  return body.x >= cam.x + 8 && body.x + body.w <= cam.x + VIEW.width - 8 &&
    body.y >= cam.y && body.y + body.h <= cam.y + VIEW.height;
}

// The player can bait a charge from the aisle or a low perch. Lock the
// direction and destination as the lamp comes on, so the cue stays true.
function stepProjectors(state: SimState, level: Level, tune: Tunables): void {
  const p = state.player;
  const centre = p.x + tune.playerWidth / 2;
  const rise = level.floorY - (p.y + tune.playerHeight);
  for (let i = 0; i < state.projectors.length; i++) {
    const pr = state.projectors[i]!;
    const def = level.projectors[i]!;
    pr.prevX = pr.x;
    switch (pr.phase) {
      case 'idle':
        if (centre >= def.wakeX) pr.phase = 'roll';
        break;
      case 'roll':
      case 'wait': {
        const dx = centre - (pr.x + tune.projectorWidth / 2);
        const dir = dx === 0 ? pr.dir : dx > 0 ? 1 : -1;
        const range = pr.phase === 'wait' || dir === pr.dir ? tune.projectorRange : tune.projectorRearRange;
        const inReach = Math.abs(dx) <= range && projectorInView(state, level, tune, pr.x);
        const atHeight = rise >= -2 && rise <= tune.projectorRise;
        pr.t = Math.min(pr.t + 1, frames(tune.projectorRoll));
        if (pr.t >= frames(tune.projectorRoll) && inReach && (atHeight || pr.phase === 'wait')) {
          const target = projectorTravel(level, tune, def, pr.x, dir, tune.projectorChargeReach);
          if (Math.abs(target.x - pr.x) >= tune.projectorWidth) {
            const grillesReady = level.vents.every((vent, j) =>
              !def.pairedVents?.includes(vent.id) || state.vents[j]!.phase === 'safe');
            if (!grillesReady) {
              pr.phase = 'wait';
              break;
            }
            if (atHeight) {
              pr.dir = dir;
              pr.targetX = target.x;
              pr.stop = target.stop;
              pr.phase = 'warn';
              pr.t = 0;
              state.events.push('projWarn');
              break;
            }
          }
        }
        if (pr.phase === 'wait') {
          pr.phase = 'roll';
          pr.t = 0;
        }
        const stride = tune.projectorRollSpeed * DT;
        const next = projectorTravel(level, tune, def, pr.x, pr.dir, stride).x;
        if (Math.abs(next - pr.x) < stride - 1e-6) pr.dir = pr.dir === 1 ? -1 : 1;
        pr.x = next;
        break;
      }
      case 'warn':
        if (!projectorInView(state, level, tune, pr.x)) {
          pr.phase = 'roll';
          pr.t = 0;
          pr.stop = null;
          break;
        }
        if (++pr.t >= frames(tune.projectorWarn)) {
          pr.phase = 'charge';
          pr.t = 0;
          state.events.push('projCharge');
        }
        break;
      case 'charge':
        pr.x = approach(pr.x, pr.targetX, tune.projectorChargeSpeed * DT);
        if (pr.x === pr.targetX) {
          pr.phase = 'recover';
          pr.t = 0;
          if (cartInEarshot(state, tune, pr)) state.events.push('projBonk');
        }
        break;
      case 'recover':
        if (++pr.t >= frames(tune.projectorRecover)) {
          pr.phase = 'roll';
          pr.t = 0;
          pr.dir = pr.dir === 1 ? -1 : 1;
          pr.stop = null;
        }
        break;
    }
  }
}

function stepCamera(state: SimState, level: Level, tune: Tunables): void {
  const cam = state.camera;
  const p = state.player;
  cam.prevX = cam.x;
  cam.prevY = cam.y;
  if (state.mode === 'hit') return; // hold the view on the wipeout until the respawn
  // In a tall room the view settles with his feet on the usual floor line
  // whenever he stands on something. In the air it holds, unless he is about
  // to leave it: falling, it keeps his feet on the line; rising, it keeps
  // clear space over his head.
  // A level with a camera lift keeps the floor line until his feet are that far up.
  const feet = p.y + tune.playerHeight;
  const settle = Math.min(0, feet - level.floorY + (level.cameraLift ?? 0));
  if (p.grounded || settle > cam.aimY) cam.aimY = settle;
  else if (p.y - tune.cameraHeadroom < cam.aimY) cam.aimY = p.y - tune.cameraHeadroom;
  cam.aimY = clampCameraY(cam.aimY, level);
  // Going down it never lags behind a fall; going up it pans.
  const rate = cam.aimY > cam.y ? Math.max(tune.cameraRiseSpeed, p.vy) : tune.cameraRiseSpeed;
  cam.y = approach(cam.y, cam.aimY, rate * DT);
  cam.look = approach(cam.look, p.facing * tune.cameraLookAhead, tune.cameraLookSpeed * DT);
  const target = p.x + tune.playerWidth / 2 + cam.look;
  const centre = cam.x + VIEW.width / 2;
  let next = cam.x;
  if (target > centre + tune.cameraDeadZone) next = target - tune.cameraDeadZone - VIEW.width / 2;
  else if (target < centre - tune.cameraDeadZone) next = target + tune.cameraDeadZone - VIEW.width / 2;
  // Inside the Brassman's chamber the view holds the whole room: tiers, catwalk, the Brassman and the station.
  if (inChamberView(state, level, tune)) next = level.brass!.room.from;
  cam.x = clampCamera(approach(cam.x, next, tune.cameraMaxSpeed * DT), level);
}

/** Advance the simulation by exactly one 1/60 s step. */
export function step(state: SimState, input: SimInput, level: Level, tune: Tunables): void {
  state.events.length = 0;
  if (state.mode === 'cleared' || state.mode === 'gameover' || state.mode === 'tardy') return;

  state.tick += 1;
  const p = state.player;
  p.prevX = p.x;
  p.prevY = p.y;

  // The clock starts with the first input and then counts every simulated
  // step, wipeout pauses included. Paused and hidden time is never simulated.
  if (!state.run.started && (input.dir !== 0 || input.jumpPressed)) state.run.started = true;
  if (state.run.started) {
    state.run.ticks += 1;
    if (level.countdown) stepCountdown(state, level, tune);
  }
  if (level.bell && !state.bellRung && state.run.ticks >= bellTicks(level, tune)) {
    state.bellRung = true;
    state.events.push('bell');
    if (level.countdown) {
      // Late is not good enough: the passing period starts over from the lab door.
      state.mode = 'tardy';
      state.events.push('tardy');
      return;
    }
  }

  // While a wipeout's respawn is pending the race is not decided: the respawn winds the coach back
  // (rewindRace), and the finish is checked on the next step against that clock.
  if (level.race && stepRace(level.race, state.race, p.x + tune.playerWidth / 2) && state.mode !== 'hit') {
    // The coach got to the far door first: the race starts over from the start line.
    state.mode = 'tardy';
    state.events.push('raceLost');
    return;
  }

  stepProjectors(state, level, tune);
  stepVents(state, level, tune);
  stepBurners(state, level, tune);
  stepStaticlings(state, level, tune);
  stepDoors(state, level, tune);
  stepCarts(state, level, tune);
  stepJets(state, level, tune);
  stepLaunchers(state, level, tune);
  stepLifts(state, level, tune);
  stepLedges(state, level, tune);
  stepFlats(state, level, tune);
  stepBooms(state, level, tune);
  const held = fightIntro(state.brass); // read before the Brassman steps: the opening's last step still holds him
  stepBrass(state, level, tune);
  stepSurges(state, level, tune);
  stepRoamer(state, level, tune);

  if (state.mode === 'hit') {
    state.hitTimer -= 1;
    if (state.hitTimer <= 0) respawn(state, level, tune);
    stepCamera(state, level, tune);
    return;
  }

  // The fight's opening (the dobok change, then FIGHT!) holds him exactly where he is, even in mid-air: no input,
  // momentum or gravity until FIGHT! is gone. He picks up again with the speed he had.
  if (held) {
    stepCamera(state, level, tune);
    return;
  }

  const g = gravity(tune);
  const v0 = jumpSpeed(tune);

  // A cart carries whoever stood on it at the end of the last step.
  if (state.riding >= 0) {
    const c = state.carts[state.riding]!;
    const dx = c.x - c.prevX;
    const carried: Rect = { x: p.x + dx, y: p.y, w: tune.playerWidth, h: tune.playerHeight };
    for (const s of level.solids) {
      if (!overlaps(carried, s)) continue;
      carried.x = dx > 0 ? s.x - carried.w : s.x + s.w; // furniture in the way: he is pushed along the cart's top
    }
    p.x = carried.x;
  }

  // A tray belt carries whoever stood on it at the end of the last step, and only then.
  // So does a tray on it: the tray goes the belt's way at the belt's speed.
  const carrier = state.belt >= 0 ? state.belt : state.tray >= 0 ? level.trays![state.tray]!.belt : -1;
  if (carrier >= 0) {
    const dx = level.belts![carrier]!.dir * tune.beltSpeed * DT;
    const carried: Rect = { x: p.x + dx, y: p.y, w: tune.playerWidth, h: tune.playerHeight };
    for (const s of level.solids) {
      if (!overlaps(carried, s)) continue;
      carried.x = dx > 0 ? s.x - carried.w : s.x + s.w;
    }
    p.x = carried.x;
  }

  // A lift carries whoever stood on it at the end of the last step. Going up,
  // the edge of a deck beside the shaft nudges him back onto the platform.
  // Going down, anything solid under him keeps him and the lift goes on alone.
  if (state.lift >= 0) {
    const l = state.lifts[state.lift]!;
    const def = level.lifts[state.lift]!;
    const carried: Rect = { x: p.x, y: l.y - tune.playerHeight, w: tune.playerWidth, h: tune.playerHeight };
    if (l.y < l.prevY) {
      for (const s of level.solids) {
        if (overlaps(carried, s)) carried.x = s.x + s.w / 2 > def.x + def.w / 2 ? s.x - carried.w : s.x + s.w;
      }
      if (!level.solids.some((s) => overlaps(carried, s))) {
        p.x = carried.x;
        p.y = carried.y;
      }
    } else if (l.y > l.prevY) {
      for (const s of level.solids) {
        if (overlaps(carried, s)) carried.y = Math.min(carried.y, s.y - carried.h);
      }
      p.y = carried.y;
    }
  }

  // --- Jump buffer, coyote time, variable height ---------------------------
  if (input.jumpPressed) p.buffer = frames(tune.jumpBuffer);

  // An early release caps upward speed. The cap waits until the jump has
  // risen at full speed for minJumpTime, so the shortest tap and a buffered
  // press that was released before landing both give the same short hop.
  if (
    p.jumping &&
    p.jumpSteps >= frames(tune.minJumpTime) &&
    !input.jumpHeld &&
    p.vy < -tune.jumpCutSpeed
  ) {
    p.vy = -tune.jumpCutSpeed;
    p.jumping = false;
  }

  if (p.buffer > 0 && (p.grounded || p.coyote > 0)) {
    launch(state, v0);
  } else if (!p.grounded && p.coyote > 0) {
    p.coyote -= 1;
  }

  // --- Horizontal ----------------------------------------------------------
  if (input.dir !== 0) p.facing = input.dir;
  const accel = p.grounded
    ? input.dir !== 0
      ? tune.groundAccel
      : tune.groundDecel
    : input.dir !== 0
      ? tune.airAccel
      : tune.airDecel;
  // Coffee raises the top speed and nothing else.
  const top = state.coffee.timer > 0 ? tune.coffeeSpeed : tune.maxSpeed;
  // Thrown off the jammed copier, he flies the way it threw him for a moment, whatever is held.
  if (state.knock > 0) state.knock -= 1;
  else p.vx = approach(p.vx, input.dir * top, accel * DT);

  const box: Rect = { x: p.x + p.vx * DT, y: p.y, w: tune.playerWidth, h: tune.playerHeight };
  for (const s of level.solids) {
    if (!overlaps(box, s)) continue;
    if (p.vx > 0) box.x = s.x - box.w;
    else if (p.vx < 0) box.x = s.x + s.w;
    p.vx = 0;
  }
  p.x = box.x;

  // --- Vertical ------------------------------------------------------------
  const wasGrounded = p.grounded;
  let dy = p.vy * DT + 0.5 * g * DT * DT;
  p.vy = Math.min(p.vy + g * DT, tune.maxFallSpeed);
  dy = Math.min(dy, tune.maxFallSpeed * DT);
  box.y = p.y + dy;
  p.grounded = false;
  for (const s of level.solids) {
    if (!overlaps(box, s)) continue;
    if (dy > 0) {
      box.y = s.y - box.h;
      p.grounded = true;
    } else {
      box.y = s.y + s.h;
      state.events.push('bonk');
    }
    p.vy = 0;
    p.jumping = false;
  }
  // The top of the room is a ceiling. In a room one screen high, only a jump from a high shelf with the Dry-Ice Puff reaches it.
  const ceiling = level.ceiling ?? level.top;
  if (box.y < ceiling && dy < 0) {
    box.y = ceiling;
    p.vy = 0;
    p.jumping = false;
    state.events.push('bonk');
  }
  // Coming down onto a book cart or an open locker door: its top holds him, like any furniture.
  state.riding = -1;
  state.tray = -1;
  if (dy >= 0 && !p.grounded) {
    const prevFeet = p.y + box.h;
    const lands = (r: Rect): boolean => {
      if (box.x >= r.x + r.w || box.x + box.w <= r.x) return false;
      if (prevFeet > r.y + CART_STEP_UP || box.y + box.h < r.y) return false;
      box.y = r.y - box.h;
      p.grounded = true;
      p.vy = 0;
      p.jumping = false;
      return true;
    };
    for (let i = 0; i < state.carts.length; i++) {
      if (level.bookCarts[i]!.equipment) continue; // an equipment cart is never ridden: its top hurts like the rest of it
      if (!lands(bookCartRect(level, tune, state.carts[i]!.x))) continue;
      state.riding = i;
      // A rider still gathering on this cart gives up the moment he lands; it tries again once he is off.
      if (state.carts[i]!.rider === 'gather') {
        state.carts[i]!.rider = 'none';
        state.carts[i]!.riderT = 0;
      }
      break;
    }
    for (let i = 0; i < state.doors.length && !p.grounded; i++) {
      if (state.doors[i]!.phase === 'active') lands(doorRect(level, tune, level.doors[i]!));
    }
    // A table top holds him from above and lets him walk past in front of it.
    for (const top of level.tops ?? []) {
      if (p.grounded) break;
      lands(top);
    }
    const bridge = taskBridge(state, level);
    if (bridge && !p.grounded) lands(bridge);
  }
  // A tray on its belt holds him from above, as a book cart does, and he rides it. Its sides still hurt.
  // A fall fast enough to cross both the tray's top and the belt's in one step lands on the tray, the higher of the two.
  if (dy >= 0) {
    const prevFeet = p.y + box.h;
    for (let i = 0; i < (level.trays ?? []).length; i++) {
      const def = level.trays![i]!;
      const r = trayRect(level.belts![def.belt]!, tune, def, state.tick);
      if (!r || box.x >= r.x + r.w || box.x + box.w <= r.x) continue;
      if (prevFeet > r.y + CART_STEP_UP || box.y + box.h < r.y) continue;
      if (p.grounded && box.y + box.h <= r.y) continue; // already on something at or above it
      box.y = r.y - box.h;
      p.grounded = true;
      p.vy = 0;
      p.jumping = false;
      state.riding = -1;
      state.tray = i;
      break;
    }
  }
  // The jammed copier's lid. Each landing knocks the jam loose a little, and the copier throws him off,
  // away from the platform: he has to climb back up and make the jump again. Once the jam is cleared it holds him like any lid.
  let onRoamer = false;
  if (level.roamer && state.roamer && dy >= 0 && !p.grounded && !state.thrown) {
    const def = level.roamer;
    const lid = roamerLid(def, level.floorY, state.roamer.x);
    const prevFeet = p.y + box.h;
    if (box.x < lid.x + lid.w && box.x + box.w > lid.x && prevFeet <= lid.y + CART_STEP_UP && box.y + box.h >= lid.y) {
      box.y = lid.y - box.h;
      p.vy = 0;
      p.jumping = false;
      if (jamCleared(state, level)) p.grounded = true;
      else {
        onRoamer = true;
        state.latch += 1;
        state.events.push('jamHit');
        if (jamCleared(state, level)) state.events.push('jamCleared');
        p.vy = -tune.knockUp;
        p.vx = def.away * tune.knockSpeed;
        p.facing = def.away;
        p.buffer = 0;
        p.coyote = 0;
        state.knock = frames(tune.knockLock);
        state.thrown = true;
        const r = state.roamer;
        r.shake = frames(tune.roamShake);
        if (r.phase !== 'safe') {
          // A landing spoils the shot: the burst stops, and the next waits its full rest.
          r.phase = 'safe';
          r.t = 0;
        }
        r.len = Math.max(r.len - r.t, frames(tune.roamSafe[0])) + r.t;
      }
    }
  }
  // A lift is a floor from above only. Its surface holds him when it is at
  // his feet, or up to a small step above them: so a platform flush with the
  // floor is boarded by walking onto it, and a rising one picks up whoever
  // stands across its shaft as it passes. Of two in reach, the higher wins.
  state.lift = -1;
  if (dy >= 0) {
    const prevFeet = p.y + box.h;
    let best = Infinity;
    for (let i = 0; i < state.lifts.length; i++) {
      const r = liftRect(level.lifts[i]!, state.lifts[i]!.y);
      if (box.x >= r.x + r.w || box.x + box.w <= r.x) continue;
      if (prevFeet > r.y + CART_STEP_UP || box.y + box.h < r.y || r.y >= best) continue;
      best = r.y;
      state.lift = i;
    }
    // A timed ledge is the same kind of floor for as long as it is out.
    state.ledge = -1;
    for (let i = 0; i < state.ledges.length; i++) {
      const r = ledgeRect(level.ledges[i]!, state.ledges[i]!.phase);
      if (!r || box.x >= r.x + r.w || box.x + box.w <= r.x) continue;
      if (prevFeet > r.y + CART_STEP_UP || box.y + box.h < r.y || r.y >= best) continue;
      best = r.y;
      state.lift = -1;
      state.ledge = i;
    }
    if (state.lift >= 0 || state.ledge >= 0) {
      // The small step up onto a rising platform must not lift his head into a deck:
      // there the platform passes and he stays where he is.
      const stepped: Rect = { x: box.x, y: best - box.h, w: box.w, h: box.h };
      if (stepped.y < box.y && level.solids.some((s) => overlaps(stepped, s))) {
        state.lift = -1;
        state.ledge = -1;
      } else {
        box.y = stepped.y;
        p.grounded = true;
        p.vy = 0;
        p.jumping = false;
      }
    }
  } else state.ledge = -1;
  p.y = box.y;
  if (p.grounded) state.thrown = false;
  if (onRoamer) {
    p.grounded = false;
    p.coyote = 0;
  }
  // Standing on a tray belt: more of him over the belt than off it.
  state.belt = -1;
  if (p.grounded && level.belts) {
    const mid = box.x + box.w / 2;
    state.belt = level.belts.findIndex((b) => Math.abs(box.y + box.h - b.y) < 0.01 && mid >= b.x && mid < b.x + b.w);
  }
  if (p.jumping) p.jumpSteps += 1;
  if (p.vy >= 0) p.jumping = false;
  if (p.grounded) {
    p.coyote = frames(tune.coyoteTime);
    if (!wasGrounded) {
      state.events.push('land');
      // A press remembered from just before touchdown starts the next jump on
      // the landing step itself.
      if (p.buffer > 0) launch(state, v0);
    }
  }
  if (p.buffer > 0) p.buffer -= 1;

  // --- Pickups, checkpoint, exit, hazards ----------------------------------
  const body: Rect = { x: p.x, y: p.y, w: tune.playerWidth, h: tune.playerHeight };
  const centre = p.x + tune.playerWidth / 2;

  collectAtoms(state, level, tune, body);
  stepTask(state, level, body);
  pickUpCapsule(state, level, body);
  if (level.brass && !state.brassWoke && centre >= level.brass.door) {
    state.brassWoke = true;
    state.events.push('brassWake');
  }

  // A spare pair of goggles is left where it is while he already wears one, and so is a protein bar while his bar is full.
  for (let i = 0; i < level.goggles.length; i++) {
    if (state.goggles.worn || !state.goggles.available[i] || !overlaps(body, gogglesRect(level.goggles[i]!))) continue;
    state.goggles.available[i] = false;
    state.goggles.worn = true;
    state.events.push('goggles');
  }
  for (let i = 0; i < level.proteins.length; i++) {
    if (state.hp >= tune.health || !state.proteins[i] || !overlaps(body, proteinRect(level.proteins[i]!))) continue;
    state.proteins[i] = false;
    state.hp = tune.health;
    state.events.push('protein');
  }
  if (level.coffee && state.coffee.available && overlaps(body, coffeeRect(level.coffee))) {
    state.coffee.available = false;
    state.coffee.timer = frames(tune.coffeeTime);
    state.events.push('coffee');
  }
  // Checkpoints are stamped in order, each once. A stamp does not touch the life bar (Nick, Dec 14): the bar
  // refills only from a protein bar or when a wipeout starts him again here.
  // One on an upper floor is stamped only from that floor or above it: walking under it does not count,
  // but it does not hold back the ones after it either.
  for (let k = state.checkpointAt + 1; k < level.checkpoints.length; k++) {
    const stop = level.checkpoints[k]!;
    if (centre < stop.x) break;
    if (stop.surfaceY !== undefined && (p.y + tune.playerHeight > stop.surfaceY + 1 || (stop.surfaceTo !== undefined && centre > stop.surfaceTo))) continue;
    state.checkpointAt = k;
    state.checkpoint = true;
    state.events.push('checkpoint');
    break;
  }

  // Level 9 has no door: taking the capsule off the floor ends it (Nick, Dec 12), and the ending takes it home.
  const out = level.brass ? state.brass?.capsule === 'carried' : overlaps(body, level.exit) && centre >= level.exit.x + level.exit.w / 2 && !exitLocked(state, level);
  if (out) {
    // The exit works at any atom count. In the lab the bell rings here unless
    // the clock already rang it. On a countdown level an early arrival is on
    // time, and the bell has not rung.
    state.mode = 'cleared';
    if (level.bell && !state.bellRung && !level.countdown) {
      state.bellRung = true;
      state.events.push('bell');
    }
    state.events.push('clear');
  } else if (level.task?.pits?.some((r) => overlaps(body, r))) {
    // A fall into the construction pit: no life bar, goggles or Coffee saves him from that.
    state.hp = 0;
    wipeout(state, tune);
  } else {
    stompStaticlings(state, level, tune, body);
    stompRiders(state, level, tune, body);
    stompTrayRiders(state, level, tune, body);
    stompCrews(state, level, tune, body);
    stompBoomRiders(state, level, tune, body);
    kickBrass(state, level, tune, body);
    const hazard = hazardTouched(state, level, tune, body);
    if (!hazard || state.shieldTimer > 0) {
      // Nothing touched, or protected: the contact is ignored and nothing is spent.
    } else if (state.goggles.worn) {
      state.goggles.worn = false;
      state.shieldTimer = frames(tune.goggleRecovery);
      state.events.push('shield');
    } else if (state.hp > 1) {
      // A segment of the life bar. He is knocked a little away from whatever
      // hit him and is protected while he gets his feet back.
      state.hp -= 1;
      state.shieldTimer = frames(tune.hurtRecovery);
      state.flinch = frames(tune.hurtFlinch);
      p.vx = (centre < hazard.x + hazard.w / 2 ? -1 : 1) * tune.hurtPush;
      p.vy = -tune.hurtPop;
      p.grounded = false;
      p.jumping = false;
      p.buffer = 0;
      p.coyote = 0;
      state.events.push('hurt');
    } else {
      state.hp = 0;
      wipeout(state, tune);
    }
  }

  // Protection timers count this step, then run out.
  if (state.mode === 'play') {
    if (state.coffee.timer > 0 && !state.events.includes('coffee')) {
      state.coffee.timer -= 1;
      if (state.coffee.timer === 0) state.events.push('coffeeEnd');
    }
    if (state.shieldTimer > 0 && !state.events.includes('shield') && !state.events.includes('hurt')) state.shieldTimer -= 1;
    if (state.flinch > 0 && !state.events.includes('hurt')) state.flinch -= 1;
  }

  stepCamera(state, level, tune);
}

/** Radiation surges (Level 9): right to left at the height he is moving at, until he reaches the chamber door. */
function stepSurges(state: SimState, level: Level, tune: Tunables): void {
  const def = level.surges;
  if (!def) return;
  const p = state.player;
  // A new one runs along whatever he last stood on: the floor, a shelf, the landing, the catwalk, the pipes.
  // On a lift it would cross his path as he rises, so then it keeps to the floor under him.
  if (p.grounded) state.surgeLane = state.lift >= 0 ? level.floorY : p.y + tune.playerHeight;
  const live = state.mode === 'play' && surgesLive(def, p.x + tune.playerWidth / 2, state.brassWoke);
  state.surgeT = stepSurgeList(def, state.surges, state.surgeT, live, p.x + tune.playerWidth, state.camera.x, state.surgeLane, level.solids);
  if (state.surges.some((sg) => sg.age === 0)) state.events.push('surge');
  // Through the chamber door: they are over, the ones still in flight too.
  if (state.brassWoke) state.surges.length = 0;
}

/** How far below a cart's or an open door's top his feet may have been, the step before, and still count as landing on it. */
const CART_STEP_UP = 4;

// The announcement and the late rush, counted back from the bell.
function stepCountdown(state: SimState, level: Level, tune: Tunables): void {
  const left = bellTicks(level, tune) - state.run.ticks;
  if (left === frames(level.noticeTime ?? tune.noticeTime)) state.events.push('notice');
  if (!state.rush && left <= frames(level.rushTime ?? tune.rushTime)) {
    state.rush = true;
    state.events.push('rush');
    // The riders board in stepCarts, each as soon as he is not on its cart.
  }
}

/** The running atom counter as the HUD shows it: carried in from earlier levels, back to 0 after each milestone. */
export function atomCounter(state: SimState, tune: Tunables): number {
  return (state.atomBase + state.atomCount) % tune.atomsPerLife;
}

function collectAtoms(state: SimState, level: Level, tune: Tunables, body: Rect): void {
  const half = tune.atomHalf;
  for (let i = 0; i < level.atoms.length; i++) {
    if (state.atoms[i]) continue;
    const a = level.atoms[i]!;
    if (!overlaps(body, { x: a.x - half, y: a.y - half, w: half * 2, h: half * 2 })) continue;
    // Each atom has its own flag, so it can only ever pay out once, and the
    // extra life is tied to the count of unique atoms.
    state.atoms[i] = true;
    state.atomCount += 1;
    state.score += tune.atomPoints;
    state.events.push('atom');
    // The counter runs across the campaign: every atomsPerLife atoms is a milestone, and the counter starts again from 0.
    if ((state.atomBase + state.atomCount) % tune.atomsPerLife === 0) {
      // Lives are capped so they keep their worth across the campaign. At the cap the milestone pays points instead.
      if (state.lives < tune.maxLives) {
        state.lives += 1;
        state.events.push('extraLife');
      } else {
        state.score += tune.lifeBonus;
        state.events.push('lifeBonus');
      }
    }
  }
}

/**
 * Coming down onto a Staticling grounds it: it is harmless from then on, and
 * he bounces off. Touching one any other way is a hit (see hazardTouched).
 */
function stompStaticlings(state: SimState, level: Level, tune: Tunables, body: Rect): void {
  const p = state.player;
  if (p.vy <= 0) return;
  const prevFeet = p.prevY + tune.playerHeight;
  for (let i = 0; i < state.staticlings.length; i++) {
    const st = state.staticlings[i]!;
    if (st.grounded || !staticlingPresent(st)) continue;
    const r = staticlingRect(level.staticlings[i]!, tune, st.x, st.feet);
    if (!overlaps(body, r) || prevFeet > r.y + 4) continue;
    st.grounded = true;
    st.drop = 'none';
    st.feet = level.staticlings[i]!.y; // one landed on in midair comes down flat on its surface
    st.windup = 0;
    st.t = 0;
    p.vy = -tune.stompBounce;
    p.jumping = false;
    state.events.push('stomp');
  }
}

/** The same for a Staticling riding a book cart. */
function stompRiders(state: SimState, level: Level, tune: Tunables, body: Rect): void {
  const p = state.player;
  if (p.vy <= 0) return;
  const prevFeet = p.prevY + tune.playerHeight;
  for (const c of state.carts) {
    if (c.rider !== 'live') continue;
    const r = riderRect(level, tune, c.x);
    if (!overlaps(body, r) || prevFeet > r.y + 4) continue;
    c.rider = 'grounded';
    c.riderT = 0;
    p.vy = -tune.stompBounce;
    p.jumping = false;
    state.events.push('stomp');
  }
}

/** The same for a Staticling riding a cafeteria tray. It lies flat on its tray until the tray goes back in through the hatch. */
function stompTrayRiders(state: SimState, level: Level, tune: Tunables, body: Rect): void {
  const p = state.player;
  if (p.vy <= 0) return;
  const prevFeet = p.prevY + tune.playerHeight;
  for (let i = 0; i < (level.trays ?? []).length; i++) {
    const r = trayRiderLive(state, level, tune, i);
    if (!r || !overlaps(body, r) || prevFeet > r.y + 4) continue;
    state.trayStomps[i] = state.tick;
    p.vy = -tune.stompBounce;
    p.jumping = false;
    state.events.push('stomp');
  }
}

/** The same for the Staticlings riding an equipment cart (Level 8). Each lies flat in the cart until the next respawn. */
function stompCrews(state: SimState, level: Level, tune: Tunables, body: Rect): void {
  const p = state.player;
  if (p.vy <= 0) return;
  const prevFeet = p.prevY + tune.playerHeight;
  let stomped = false;
  for (let ci = 0; ci < state.carts.length; ci++) {
    const c = state.carts[ci]!;
    const crew = crewRects(level, tune, c.x, level.bookCarts[ci]!);
    for (let k = 0; k < crew.length; k++) {
      const r = crew[k]!;
      if ((c.crewDown[k] ?? -1) >= 0 || !overlaps(body, r) || prevFeet > r.y + 4) continue;
      c.crewDown[k] = state.tick;
      stomped = true;
    }
  }
  if (!stomped) return;
  p.vy = -tune.stompBounce;
  p.jumping = false;
  state.events.push('stomp');
}

/**
 * Coming down on top of a lighting boom (Level 8). Landing on its Staticling stomps it flat: it turns grey and lies
 * on the base until the next respawn. Landing on any other part of the boom (or on the flat Staticling) is a bounce
 * too, never a hit: only running into the boom hurts (Nick, Dec 18).
 */
function stompBoomRiders(state: SimState, level: Level, tune: Tunables, body: Rect): void {
  const p = state.player;
  // The bounce off a boom lasts until he is on his feet again: while he is in the air from it, the boom does not
  // hurt him, even when it turns round under him and its lamp swings across. Only running into it hurts (Nick, Dec 18).
  if (p.grounded) for (const b of state.booms) b.landedAt = -1;
  if (p.vy <= 0) return;
  const prevFeet = p.prevY + tune.playerHeight;
  for (let i = 0; i < state.booms.length; i++) {
    const b = state.booms[i]!;
    const def = level.booms![i]!;
    // A flattened rider lies on the base: its standing box is empty space he falls through, down to the base.
    const parts = boomHurtRects(def, tune, b.x, b.dir, b.downAt >= 0);
    if (!parts.some((r) => overlaps(body, r) && prevFeet <= r.y + 4)) continue;
    if (b.downAt < 0 && overlaps(body, parts[BOOM_RIDER_PART]!)) b.downAt = state.tick;
    b.landedAt = state.tick;
    p.vy = -tune.stompBounce;
    p.jumping = false;
    state.events.push('stomp');
    return;
  }
}

/** The body of a tray's rider while it can hurt: out over the belt and not stomped flat this trip. */
export function trayRiderLive(state: SimState, level: Level, tune: Tunables, i: number): Rect | null {
  const def = level.trays![i]!;
  if (!def.rider) return null;
  const belt = level.belts![def.belt]!;
  const tray = trayRect(belt, tune, def, state.tick);
  if (!tray || trayRiderDown(belt, tune, def, state.trayStomps[i] ?? -1, state.tick)) return null;
  return trayRiderRect(belt, tray, tune);
}

/**
 * The damaging thing the body overlaps, if any: an active plume, a charging
 * cart, a lit burner, a live Staticling, a spill, an open locker door, or the
 * side of a book cart. Standing on a book cart or on an open door is not a
 * touch: his feet rest on its top edge and do not overlap it.
 */
export function hazardTouched(state: SimState, level: Level, tune: Tunables, body: Rect): Rect | null {
  for (let i = 0; i < state.vents.length; i++) {
    const v = level.vents[i]!;
    const vs = state.vents[i]!;
    if (vs.phase !== 'active') continue;
    const r = v.volley ? volleyBallRect(level, v, vs.t / ventFrames(tune).active) : plumeRect(level, v);
    if (overlaps(body, r)) return r;
  }
  for (const pr of state.projectors) {
    const r = projectorRect(level, tune, pr.x);
    if (pr.phase === 'charge' && overlaps(body, { x: r.x + 2, y: r.y + 2, w: r.w - 4, h: r.h - 2 })) return r;
  }
  for (let i = 0; i < state.burners.length; i++) {
    const r = flameRect(tune, level.burners[i]!);
    if (state.burners[i]!.phase === 'active' && overlaps(body, r)) return r;
  }
  for (let i = 0; i < state.staticlings.length; i++) {
    const st = state.staticlings[i]!;
    const r = staticlingRect(level.staticlings[i]!, tune, st.x, st.feet);
    if (!st.grounded && staticlingPresent(st) && overlaps(body, r)) return r;
    if (st.shot && !st.shot.lofted && overlaps(body, st.shot)) return st.shot;
  }
  for (const spill of level.spills) {
    const r = spillRect(level, tune, spill);
    if (overlaps(body, r)) return r;
  }
  for (let i = 0; i < state.doors.length; i++) {
    const r = doorRect(level, tune, level.doors[i]!);
    if (state.doors[i]!.phase === 'active' && overlaps(body, r)) return r;
  }
  for (let i = 0; i < state.jets.length; i++) {
    const r = level.jets![i]!;
    // A cleared jam's bursts hurt nobody, even on the step the last latch closes.
    if (state.jets[i]!.phase === 'active' && !jetHeld(state, level, r) && overlaps(body, r)) return { x: r.x, y: r.y, w: r.w, h: r.h };
  }
  if (level.roamer && state.roamer?.phase === 'active' && !jamCleared(state, level)) {
    const r = roamerJet(level.roamer, level.floorY, state.roamer.x, state.roamer.dir);
    if (overlaps(body, r)) return r;
  }
  for (const def of level.launchers ?? []) {
    const r = ballRect(def, tune, level.floorY, state.tick);
    if (r && overlaps(body, r)) return r;
  }
  for (let i = 0; i < state.flats.length; i++) {
    if (!flatHurts(state.flats[i]!.phase)) continue;
    const r = flatNow(state, level, tune, i);
    if (overlaps(body, r)) return r;
  }
  if (level.brass && state.brass) {
    const r = fistRect(level.brass, state.brass, level.floorY);
    if (r && overlaps(body, r)) return r;
    // Any other touch of its body hurts too (Nick, Dec 18). The only safe touch is his kick to its back while it is stunned (kickBrass).
    if (brassBodyHurts(state.brass)) {
      const b = brassRect(level.brass, level.floorY, state.brass.x);
      const core = { x: b.x + 3, y: b.y + 4, w: b.w - 6, h: b.h - 4 };
      if (overlaps(body, core)) return core;
    }
  }
  for (const sg of state.surges) {
    const r = surgeHurtRect(sg.y, sg.x);
    if (overlaps(body, r)) return r;
  }
  for (let i = 0; i < state.booms.length; i++) {
    const b = state.booms[i]!;
    if (b.landedAt >= 0) continue; // still in the air from bouncing off its top
    for (const r of boomHurtRects(level.booms![i]!, tune, b.x, b.dir, b.downAt >= 0)) if (overlaps(body, r)) return r;
  }
  for (let i = 0; i < (level.trays ?? []).length; i++) {
    const def = level.trays![i]!;
    const tray = trayRect(level.belts![def.belt]!, tune, def, state.tick);
    if (!tray) continue;
    const rider = trayRiderLive(state, level, tune, i);
    if (rider && overlaps(body, rider)) return rider;
    if (overlaps(body, tray)) return tray;
  }
  for (let ci = 0; ci < state.carts.length; ci++) {
    const c = state.carts[ci]!;
    if (c.rider === 'live') {
      const rider = riderRect(level, tune, c.x);
      if (overlaps(body, rider)) return rider;
    }
    // A cart the cleared jam has parked is switched off: its lamp is blue-grey and it hurts nobody.
    if (c.parked) continue;
    const r = bookCartRect(level, tune, c.x, level.bookCarts[ci]);
    if (overlaps(body, r)) return r;
    const crew = crewRects(level, tune, c.x, level.bookCarts[ci]!);
    for (let k = 0; k < crew.length; k++) if ((c.crewDown[k] ?? -1) < 0 && overlaps(body, crew[k]!)) return crew[k]!;
  }
  return null;
}

export function touchingHazard(state: SimState, level: Level, tune: Tunables, body: Rect): boolean {
  return hazardTouched(state, level, tune, body) !== null;
}

function wipeout(state: SimState, tune: Tunables): void {
  const p = state.player;
  state.wipeouts += 1;
  state.hitAt = { x: p.x, y: p.y };
  state.coffee.timer = 0; // the Coffee ends with the wipeout
  p.vx = 0;
  p.vy = 0;
  p.jumping = false;
  p.buffer = 0;
  state.events.push('wipeout');
  if (state.lives > 0) {
    state.lives -= 1;
    state.mode = 'hit';
    state.hitTimer = frames(tune.respawnDelay);
  } else {
    state.mode = 'gameover';
    state.events.push('gameover');
  }
}

function launch(state: SimState, v0: number): void {
  const p = state.player;
  p.vy = -v0;
  p.jumping = true;
  p.jumpSteps = 0;
  p.grounded = false;
  p.buffer = 0;
  p.coyote = 0;
  state.lift = -1; // he has left whatever lift he stood on
  state.belt = -1; // and whatever belt: it carries him only while he stands on it
  state.tray = -1; // and whatever tray
  state.events.push('jump');
}

/** Where a wipeout puts the player back: the entrance, or the checkpoint once reached. */
export function respawnX(state: SimState, level: Level): number {
  return level.checkpoints[state.checkpointAt]?.spawnX ?? level.spawn.x;
}

function respawn(state: SimState, level: Level, tune: Tunables): void {
  if (level.race) {
    const half = tune.playerWidth / 2;
    rewindRace(level.race, state.race, state.hitAt.x + half, respawnX(state, level) + half, frames(tune.respawnDelay), RACE_WIPEOUT_COST);
  }
  placePlayer(state, level, tune, respawnX(state, level), level.checkpoints[state.checkpointAt]?.surfaceY ?? level.floorY);
  // Hazards, the goggles and the protein bars go back to their starting state
  // and the life bar is full again. Atoms, score, extra lives already earned,
  // the checkpoints and the coffee mug (once drunk, it stays gone) do not change.
  resetThreats(state, level, tune);
  state.hp = tune.health;
  state.goggles = { available: level.goggles.map(() => true), worn: false };
  state.proteins = level.proteins.map(() => true);
  state.shieldTimer = 0;
  state.flinch = 0;
  state.coffee.timer = 0;
  state.mode = 'play';
  state.events.push('respawn');
}

/** Height of the player's feet above the level floor, in pixels. */
export function feetAboveFloor(state: SimState, level: Level, tune: Tunables): number {
  return level.floorY - (state.player.y + tune.playerHeight);
}
