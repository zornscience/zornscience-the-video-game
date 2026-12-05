// Deterministic 60 Hz simulation. No DOM, no timers, no randomness: the same
// inputs always produce the same run, so tests and measurements use this code
// directly.
//
// Integrator: horizontal speed moves toward its target with a fixed
// acceleration; vertical motion uses the exact constant-acceleration update
// (y += v*dt + g*dt^2/2), so jump height and time to apex match the tunables
// at 60 Hz. Collision: axis-separated AABB against solid rectangles.

import type { Level, Rect } from './level';
import { plumeRect } from './level';
import { DT, VIEW, frames, gravity, jumpSpeed, type Tunables } from './tunables';

export interface SimInput {
  dir: -1 | 0 | 1;
  jumpHeld: boolean;
  jumpPressed: boolean; // true only on the step that sees a fresh press
}

export const NO_INPUT: SimInput = { dir: 0, jumpHeld: false, jumpPressed: false };

export type VentPhase = 'safe' | 'warn' | 'active';
export type SimMode = 'play' | 'hit' | 'cleared';
export type SimEvent = 'jump' | 'land' | 'bonk' | 'ventWarn' | 'ventActive' | 'hit' | 'respawn' | 'clear';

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

export interface SimState {
  tick: number;
  mode: SimMode;
  player: Player;
  vent: { phase: VentPhase; t: number }; // t = frames into the phase
  hitTimer: number; // frames until respawn
  hitAt: { x: number; y: number }; // where the last hit happened (for drawing)
  camera: { x: number; prevX: number; look: number };
  run: { started: boolean; ticks: number; hits: number };
  events: SimEvent[];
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
    vent: { phase: 'safe', t: 0 },
    hitTimer: 0,
    hitAt: { x: 0, y: 0 },
    camera: { x: 0, prevX: 0, look: 0 },
    run: { started: false, ticks: 0, hits: 0 },
    events: [],
  };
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

export function ventFrames(tune: Tunables): Record<VentPhase, number> {
  return {
    safe: frames(tune.ventSafe),
    warn: frames(tune.ventWarn),
    active: frames(tune.ventActive),
  };
}

function stepVent(state: SimState, tune: Tunables): void {
  const len = ventFrames(tune);
  const v = state.vent;
  v.t += 1;
  if (v.t >= len[v.phase]) {
    v.t = 0;
    if (v.phase === 'safe') {
      v.phase = 'warn';
      state.events.push('ventWarn');
    } else if (v.phase === 'warn') {
      v.phase = 'active';
      state.events.push('ventActive');
    } else {
      v.phase = 'safe';
    }
  }
}

function stepCamera(state: SimState, level: Level, tune: Tunables): void {
  const cam = state.camera;
  const p = state.player;
  cam.prevX = cam.x;
  // After a vent hit the camera eases back to the retry spot during the pause,
  // so the view is already settled when control returns.
  const focusX = state.mode === 'hit' ? level.vent.respawnX : p.x;
  const facing = state.mode === 'hit' ? 1 : p.facing;
  cam.look = approach(cam.look, facing * tune.cameraLookAhead, tune.cameraLookSpeed * DT);
  const target = focusX + tune.playerWidth / 2 + cam.look;
  const centre = cam.x + VIEW.width / 2;
  let next = cam.x;
  if (target > centre + tune.cameraDeadZone) next = target - tune.cameraDeadZone - VIEW.width / 2;
  else if (target < centre - tune.cameraDeadZone) next = target + tune.cameraDeadZone - VIEW.width / 2;
  cam.x = clampCamera(approach(cam.x, next, tune.cameraMaxSpeed * DT), level);
}

/** Advance the simulation by exactly one 1/60 s step. */
export function step(state: SimState, input: SimInput, level: Level, tune: Tunables): void {
  state.events.length = 0;
  if (state.mode === 'cleared') return;

  state.tick += 1;
  const p = state.player;
  p.prevX = p.x;
  p.prevY = p.y;

  if (!state.run.started && (input.dir !== 0 || input.jumpPressed)) state.run.started = true;
  if (state.run.started) state.run.ticks += 1;

  stepVent(state, tune);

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

  // --- Vent and exit -------------------------------------------------------
  const body: Rect = { x: p.x, y: p.y, w: tune.playerWidth, h: tune.playerHeight };
  if (state.vent.phase === 'active' && overlaps(body, plumeRect(level))) {
    state.mode = 'hit';
    state.hitTimer = frames(tune.respawnDelay);
    state.hitAt = { x: p.x, y: p.y };
    state.run.hits += 1;
    p.vx = 0;
    p.vy = 0;
    p.jumping = false;
    p.buffer = 0;
    state.events.push('hit');
  } else if (overlaps(body, level.exit) && p.x + tune.playerWidth / 2 >= level.exit.x + level.exit.w / 2) {
    state.mode = 'cleared';
    state.events.push('clear');
  }

  stepCamera(state, level, tune);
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

function respawn(state: SimState, level: Level, tune: Tunables): void {
  placePlayer(state, level, tune, level.vent.respawnX, level.floorY, false);
  // Fresh cycle: the full safe phase and the full warning play before danger.
  state.vent.phase = 'safe';
  state.vent.t = 0;
  state.mode = 'play';
  state.events.push('respawn');
}

/** Height of the player's feet above the level floor, in pixels. */
export function feetAboveFloor(state: SimState, level: Level, tune: Tunables): number {
  return level.floorY - (state.player.y + tune.playerHeight);
}
