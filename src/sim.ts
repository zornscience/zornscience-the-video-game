// Deterministic 60 Hz simulation. No DOM, no timers, no randomness: the same
// inputs always produce the same run, so tests and measurements use this code
// directly. The state is plain data, so structuredClone gives an exact copy.
//
// Integrator: horizontal speed moves toward its target with a fixed
// acceleration; vertical motion uses the exact constant-acceleration update
// (y += v*dt + g*dt^2/2), so jump height and time to apex match the tunables
// at 60 Hz. Collision: axis-separated AABB against solid rectangles.

import type { Level, ProjectorDef, Rect, StaticlingDef, VentDef } from './level';
import { coffeeRect, flameRect, gogglesRect, plumeRect, spillRect } from './level';
import { DT, VIEW, frames, gravity, jumpSpeed, type Tunables } from './tunables';

export interface SimInput {
  dir: -1 | 0 | 1;
  jumpHeld: boolean;
  jumpPressed: boolean; // true only on the step that sees a fresh press
}

export const NO_INPUT: SimInput = { dir: 0, jumpHeld: false, jumpPressed: false };

export type VentPhase = 'safe' | 'warn' | 'active';
export type ProjectorPhase = 'idle' | 'roll' | 'warn' | 'charge' | 'recover';
export type SimMode = 'play' | 'hit' | 'cleared' | 'gameover';
export type SimEvent =
  | 'jump'
  | 'land'
  | 'bonk'
  | 'ventWarn'
  | 'ventActive'
  | 'projWarn'
  | 'projCharge'
  | 'projBonk'
  | 'atom'
  | 'extraLife'
  | 'checkpoint'
  | 'goggles'
  | 'shield'
  | 'hurt'
  | 'stomp'
  | 'burnerWarn'
  | 'burnerActive'
  | 'coffee'
  | 'coffeeEnd'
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
  stop: 'wall' | 'limit' | null; // what ended the last charge
}

export interface StaticlingState {
  x: number; // left edge
  prevX: number;
  dir: -1 | 1;
  grounded: boolean; // landed on: discharged and harmless until the next respawn
  t: number; // frames since it was grounded
}

export interface SimState {
  tick: number;
  mode: SimMode;
  player: Player;
  vents: VentState[];
  projectors: ProjectorState[];
  burners: VentState[];
  staticlings: StaticlingState[];
  atoms: boolean[]; // collected flags, same order as level.atoms
  atomCount: number;
  score: number;
  lives: number; // extra lives in reserve; zero means this is the last try
  hp: number; // segments left in the life bar
  wipeouts: number;
  checkpoint: boolean; // the attendance station has been stamped
  checkpointAt: number; // index of the last checkpoint stamped, -1 before any
  goggles: { available: boolean; worn: boolean };
  shieldTimer: number; // frames of protection left after a hit: one the goggles absorbed, or one that cost a segment
  flinch: number; // frames left of the hit pose after losing a segment
  coffee: { available: boolean; timer: number }; // timer = frames of invincibility left
  bellRung: boolean;
  hitTimer: number; // frames until respawn
  hitAt: { x: number; y: number }; // where the last wipeout happened (for drawing)
  camera: { x: number; prevX: number; look: number };
  run: { started: boolean; ticks: number };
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
  return { x: def.startX, prevX: def.startX, dir: def.dir, grounded: false, t: 0 };
}

/** Vents, carts, burners and Staticlings as they are at the start of an attempt and after every respawn. */
function resetThreats(state: SimState, level: Level, tune: Tunables): void {
  state.vents = level.vents.map((v) => ventStart(v, tune));
  state.projectors = level.projectors.map(projectorStart);
  state.burners = level.burners.map((b) => cycleStart(b.offset, burnerFrames(tune)));
  state.staticlings = level.staticlings.map(staticlingStart);
}

function projectorStart(def: ProjectorDef): ProjectorState {
  return { x: def.startX, prevX: def.startX, dir: def.dir, phase: 'idle', t: 0, stop: null };
}

export function createState(level: Level, tune: Tunables): SimState {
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
    atoms: level.atoms.map(() => false),
    atomCount: 0,
    score: 0,
    lives: tune.startLives,
    hp: tune.health,
    wipeouts: 0,
    checkpoint: false,
    checkpointAt: -1,
    goggles: { available: level.goggles !== null, worn: false },
    shieldTimer: 0,
    flinch: 0,
    coffee: { available: level.coffee !== null, timer: 0 },
    bellRung: false,
    hitTimer: 0,
    hitAt: { x: 0, y: 0 },
    camera: { x: 0, prevX: 0, look: 0 },
    run: { started: false, ticks: 0 },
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
  if (snapCamera) {
    state.camera.look = tune.cameraLookAhead;
    state.camera.x = clampCamera(p.x + tune.playerWidth / 2 + state.camera.look - VIEW.width / 2, level);
    state.camera.prevX = state.camera.x;
  }
}

function clampCamera(x: number, level: Level): number {
  return Math.max(0, Math.min(level.width - VIEW.width, x));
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

/** A cart keeps cycling once woken; its sounds are only for a cart near the view. */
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
    const entered = stepCycle(state.vents[i]!, len);
    if (!entered || entered === 'safe' || !inEarshot(state, level.vents[i]!.x)) continue;
    state.events.push(entered === 'warn' ? 'ventWarn' : 'ventActive');
  }
}

function stepBurners(state: SimState, level: Level, tune: Tunables): void {
  const len = burnerFrames(tune);
  for (let i = 0; i < state.burners.length; i++) {
    const entered = stepCycle(state.burners[i]!, len);
    if (!entered || entered === 'safe' || !inEarshot(state, level.burners[i]!.x)) continue;
    state.events.push(entered === 'warn' ? 'burnerWarn' : 'burnerActive');
  }
}

/** Body of a Staticling at left edge x. */
export function staticlingRect(def: StaticlingDef, tune: Tunables, x: number): Rect {
  return { x, y: def.y - tune.staticHeight, w: tune.staticWidth, h: tune.staticHeight };
}

// A Staticling walks its beat at a steady pace and turns at each end. It never
// reacts to the player, so its position at any moment is the same on every
// attempt. Once grounded it stays where it is.
function stepStaticlings(state: SimState, level: Level, tune: Tunables): void {
  for (let i = 0; i < state.staticlings.length; i++) {
    const st = state.staticlings[i]!;
    const def = level.staticlings[i]!;
    st.prevX = st.x;
    if (st.grounded) {
      st.t += 1;
      continue;
    }
    const hi = def.xMax - tune.staticWidth;
    let next = st.x + st.dir * tune.staticSpeed * DT;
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

/** Body of a cart. Only this rectangle, and only during a charge, does damage. */
export function projectorRect(level: Level, tune: Tunables, x: number): Rect {
  return { x, y: level.floorY - tune.projectorHeight, w: tune.projectorWidth, h: tune.projectorHeight };
}

// A cart parks until the player first comes near, then repeats one cycle:
// roll slowly, stop and lean back (the warning), charge to the end of its
// lane, sit still to recover, turn round. The direction is fixed from the
// moment the warning starts, and never depends on where the player is.
function stepProjectors(state: SimState, level: Level, tune: Tunables): void {
  const centre = state.player.x + tune.playerWidth / 2;
  for (let i = 0; i < state.projectors.length; i++) {
    const pr = state.projectors[i]!;
    const def = level.projectors[i]!;
    const lo = def.xMin;
    const hi = def.xMax - tune.projectorWidth;
    pr.prevX = pr.x;
    switch (pr.phase) {
      case 'idle':
        if (centre >= def.wakeX) {
          pr.phase = 'roll';
          pr.t = 0;
        }
        break;
      case 'roll':
        pr.x = Math.max(lo, Math.min(hi, pr.x + pr.dir * tune.projectorRollSpeed * DT));
        pr.t += 1;
        if (pr.t >= frames(tune.projectorRoll)) {
          pr.phase = 'warn';
          pr.t = 0;
          pr.stop = null;
          if (cartInEarshot(state, tune, pr)) state.events.push('projWarn');
        }
        break;
      case 'warn':
        pr.t += 1;
        if (pr.t >= frames(tune.projectorWarn)) {
          pr.phase = 'charge';
          pr.t = 0;
          if (cartInEarshot(state, tune, pr)) state.events.push('projCharge');
        }
        break;
      case 'charge': {
        pr.t += 1;
        let next = pr.x + pr.dir * tune.projectorChargeSpeed * DT;
        let stop: 'wall' | 'limit' | null = null;
        if (next <= lo) {
          next = lo;
          stop = 'limit';
        } else if (next >= hi) {
          next = hi;
          stop = 'limit';
        }
        const body = projectorRect(level, tune, next);
        for (const s of level.solids) {
          if (s.kind === 'floor' || !overlaps(body, s)) continue;
          next = pr.dir > 0 ? s.x - tune.projectorWidth : s.x + s.w;
          body.x = next;
          stop = 'wall';
        }
        if (stop === 'limit') {
          // Stopping flush against furniture counts as a bonk, not a brake.
          const probe = projectorRect(level, tune, next + pr.dir);
          if (level.solids.some((s) => s.kind !== 'floor' && overlaps(probe, s))) stop = 'wall';
        }
        pr.x = next;
        if (stop) {
          pr.phase = 'recover';
          pr.t = 0;
          pr.stop = stop;
          if (cartInEarshot(state, tune, pr)) state.events.push('projBonk');
        }
        break;
      }
      case 'recover':
        pr.t += 1;
        if (pr.t >= frames(tune.projectorRecover)) {
          pr.phase = 'roll';
          pr.t = 0;
          pr.dir = pr.dir === 1 ? -1 : 1;
        }
        break;
    }
  }
}

function stepCamera(state: SimState, level: Level, tune: Tunables): void {
  const cam = state.camera;
  const p = state.player;
  cam.prevX = cam.x;
  if (state.mode === 'hit') return; // hold the view on the wipeout until the respawn
  cam.look = approach(cam.look, p.facing * tune.cameraLookAhead, tune.cameraLookSpeed * DT);
  const target = p.x + tune.playerWidth / 2 + cam.look;
  const centre = cam.x + VIEW.width / 2;
  let next = cam.x;
  if (target > centre + tune.cameraDeadZone) next = target - tune.cameraDeadZone - VIEW.width / 2;
  else if (target < centre - tune.cameraDeadZone) next = target + tune.cameraDeadZone - VIEW.width / 2;
  cam.x = clampCamera(approach(cam.x, next, tune.cameraMaxSpeed * DT), level);
}

/** Advance the simulation by exactly one 1/60 s step. */
export function step(state: SimState, input: SimInput, level: Level, tune: Tunables): void {
  state.events.length = 0;
  if (state.mode === 'cleared' || state.mode === 'gameover') return;

  state.tick += 1;
  const p = state.player;
  p.prevX = p.x;
  p.prevY = p.y;

  // The clock starts with the first input and then counts every simulated
  // step, wipeout pauses included. Paused and hidden time is never simulated.
  if (!state.run.started && (input.dir !== 0 || input.jumpPressed)) state.run.started = true;
  if (state.run.started) state.run.ticks += 1;
  if (!state.bellRung && state.run.ticks >= frames(tune.bellTime)) {
    state.bellRung = true;
    state.events.push('bell');
  }

  stepVents(state, level, tune);
  stepProjectors(state, level, tune);
  stepBurners(state, level, tune);
  stepStaticlings(state, level, tune);

  if (state.mode === 'hit') {
    state.hitTimer -= 1;
    if (state.hitTimer <= 0) respawn(state, level, tune);
    stepCamera(state, level, tune);
    return;
  }

  const g = gravity(tune);
  const v0 = jumpSpeed(tune);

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
  p.vx = approach(p.vx, input.dir * tune.maxSpeed, accel * DT);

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
  p.y = box.y;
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

  if (level.goggles && state.goggles.available && !state.goggles.worn && overlaps(body, gogglesRect(level.goggles))) {
    state.goggles.available = false;
    state.goggles.worn = true;
    state.events.push('goggles');
  }
  if (level.coffee && state.coffee.available && overlaps(body, coffeeRect(level.coffee))) {
    state.coffee.available = false;
    state.coffee.timer = frames(tune.coffeeTime);
    state.events.push('coffee');
  }
  // Checkpoints are stamped in order, each once. A stamp also refills the life bar.
  const nextStop = level.checkpoints[state.checkpointAt + 1];
  if (nextStop && centre >= nextStop.x) {
    state.checkpointAt += 1;
    state.checkpoint = true;
    state.hp = tune.health;
    state.events.push('checkpoint');
  }

  if (overlaps(body, level.exit) && centre >= level.exit.x + level.exit.w / 2) {
    // The exit works at any atom count. The bell rings here unless the clock
    // already rang it.
    state.mode = 'cleared';
    if (!state.bellRung) {
      state.bellRung = true;
      state.events.push('bell');
    }
    state.events.push('clear');
  } else {
    stompStaticlings(state, level, tune, body);
    const hazard = hazardTouched(state, level, tune, body);
    if (!hazard || state.coffee.timer > 0 || state.shieldTimer > 0) {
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
    if (state.coffee.timer > 0) {
      state.coffee.timer -= 1;
      if (state.coffee.timer === 0) state.events.push('coffeeEnd');
    }
    if (state.shieldTimer > 0 && !state.events.includes('shield') && !state.events.includes('hurt')) state.shieldTimer -= 1;
    if (state.flinch > 0 && !state.events.includes('hurt')) state.flinch -= 1;
  }

  stepCamera(state, level, tune);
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
    if (state.atomCount % tune.atomsPerLife === 0) {
      state.lives += 1;
      state.events.push('extraLife');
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
    if (st.grounded) continue;
    const r = staticlingRect(level.staticlings[i]!, tune, st.x);
    if (!overlaps(body, r) || prevFeet > r.y + 4) continue;
    st.grounded = true;
    st.t = 0;
    p.vy = -tune.stompBounce;
    p.jumping = false;
    state.events.push('stomp');
  }
}

/** The damaging thing the body overlaps, if any: an active plume, a charging cart, a lit burner, a live Staticling or a spill. */
export function hazardTouched(state: SimState, level: Level, tune: Tunables, body: Rect): Rect | null {
  for (let i = 0; i < state.vents.length; i++) {
    const r = plumeRect(level, level.vents[i]!);
    if (state.vents[i]!.phase === 'active' && overlaps(body, r)) return r;
  }
  for (const pr of state.projectors) {
    const r = projectorRect(level, tune, pr.x);
    if (pr.phase === 'charge' && overlaps(body, r)) return r;
  }
  for (let i = 0; i < state.burners.length; i++) {
    const r = flameRect(tune, level.burners[i]!);
    if (state.burners[i]!.phase === 'active' && overlaps(body, r)) return r;
  }
  for (let i = 0; i < state.staticlings.length; i++) {
    const r = staticlingRect(level.staticlings[i]!, tune, state.staticlings[i]!.x);
    if (!state.staticlings[i]!.grounded && overlaps(body, r)) return r;
  }
  for (const spill of level.spills) {
    const r = spillRect(level, tune, spill);
    if (overlaps(body, r)) return r;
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
  state.coffee.timer = 0;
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
  state.events.push('jump');
}

/** Where a wipeout puts the player back: the entrance, or the checkpoint once reached. */
export function respawnX(state: SimState, level: Level): number {
  return level.checkpoints[state.checkpointAt]?.spawnX ?? level.spawn.x;
}

function respawn(state: SimState, level: Level, tune: Tunables): void {
  placePlayer(state, level, tune, respawnX(state, level), level.floorY);
  // Hazards and the goggles go back to their starting state and the life bar
  // is full again. Atoms, score, extra lives already earned, the checkpoints
  // and the coffee mug do not change.
  resetThreats(state, level, tune);
  state.hp = tune.health;
  state.goggles = { available: level.goggles !== null, worn: false };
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
