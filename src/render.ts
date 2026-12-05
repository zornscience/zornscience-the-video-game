// Canvas 2D drawing in geometric placeholder art at 480 x 270.
// No text is drawn here: captions and status live in the page so they stay
// legible when the playfield is scaled down on a phone.
//
// Readability rules from the polish brief:
//  - pale top lip only on surfaces you can stand on
//  - muted, low-contrast wall art
//  - vent states differ in shape, not just colour: flat grate (safe),
//    hollow rising chevrons (warning), solid filled plume (danger)
//  - the cart's states differ in pose: upright (rolling), leaning back with a
//    dashed beam (warning), leaning forward with speed lines (charge),
//    drooped with countdown pips (recovering)
//  - main-route atoms have one ring, detour atoms two

import { coffeeRect, gogglesRect, plumeRect, type Level, type Point, type ProjectorDef, type Solid, type VentDef } from './level';
import { projectorRect, ventFrames, type ProjectorState, type SimState, type VentState } from './sim';
import { GAG, thumbsUp, type GagState } from './gags';
import { cartOsdRect, drawCartOsd, drawDecor, drawWall, type ScreenWords } from './labart';
import { C, rect, type Ctx } from './palette';
import { VIEW, frames, type Tunables } from './tunables';
import { drawZorn, zornHead, type ZornPose } from './zorn';

export { C, rect, type Ctx } from './palette';

export interface RenderOptions {
  boxes: boolean; // draw collision and hazard boxes
  gags: GagState; // jokes and small effects for this attempt
  words: ScreenWords; // equipment screen text in the player's language
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function hazardStripe(ctx: Ctx, x: number, y: number, w: number, h: number, phase = 0): void {
  rect(ctx, C.hazardB, x, y, w, h);
  ctx.fillStyle = C.hazardA;
  for (let i = -8 + phase; i < w; i += 8) {
    const x0 = Math.max(0, i);
    const x1 = Math.min(w, i + 4);
    if (x1 > x0) ctx.fillRect(x + x0, y, x1 - x0, h);
  }
}

export function drawFloor(ctx: Ctx, level: Level, camX: number): void {
  const y = level.floorY;
  rect(ctx, C.floor, 0, y, VIEW.width, VIEW.height - y);
  ctx.fillStyle = C.floorSeam;
  const start = -(((camX % 48) + 48) % 48);
  for (let x = start; x < VIEW.width; x += 48) {
    ctx.fillRect(x, y + 16, 24, 2);
    ctx.fillRect(x + 36, y + 3, 1, 10); // tile joints
  }
  rect(ctx, C.floorLip, 0, y, VIEW.width, 3);
}

export function drawSolid(ctx: Ctx, s: Solid, camX: number): void {
  const x = s.x - camX;
  if (x > VIEW.width || x + s.w < 0) return;
  const { y, w, h } = s;
  switch (s.kind) {
    case 'stool': {
      // Metal stool: seat slab and four visible legs with a rung.
      rect(ctx, C.metalDark, x + 3, y + 6, 3, h - 6);
      rect(ctx, C.metalDark, x + w - 6, y + 6, 3, h - 6);
      rect(ctx, C.metalDark, x + 3, y + 11, w - 6, 2);
      rect(ctx, C.metal, x, y + 3, w, 4);
      rect(ctx, C.lip, x, y, w, 3);
      break;
    }
    case 'table':
    case 'counter': {
      // Lab bench: black top over an oak cabinet base.
      rect(ctx, C.oak, x + 2, y + 7, w - 4, h - 7);
      ctx.fillStyle = C.oakLine;
      for (let dx = 2 + Math.floor((w - 4) / Math.round(w / 32)); dx < w - 8; dx += Math.floor((w - 4) / Math.round(w / 32))) {
        ctx.fillRect(x + dx, y + 9, 1, h - 11);
      }
      rect(ctx, C.oakDark, x + 2, y + h - 3, w - 4, 3);
      rect(ctx, C.benchTop, x, y + 3, w, 4);
      rect(ctx, C.lip, x, y, w, 3);
      break;
    }
    case 'ledge': {
      // Wall shelf: a thick plank with the pale lip on top and two brackets.
      rect(ctx, C.oakDark, x, y + 3, w, h - 3);
      rect(ctx, C.oakLine, x, y + h - 2, w, 2);
      rect(ctx, C.lip, x, y, w, 3);
      for (const bx of [x + 6, x + w - 9]) {
        rect(ctx, C.metalDark, bx, y + h, 3, 7);
        rect(ctx, C.metalDark, bx - 2, y + h, 7, 2);
      }
      break;
    }
    case 'floor':
    case 'wall':
      break;
  }
}

function chevron(ctx: Ctx, cx: number, y: number, half: number, color: string, edge: string): void {
  // A hollow "^" as wide as the plume: two thick diagonal strokes drawn as
  // stepped blocks, with a dark edge so it holds up against pale scenery.
  for (let pass = 0; pass < 2; pass++) {
    ctx.fillStyle = pass === 0 ? edge : color;
    const pad = pass === 0 ? 1 : 0;
    for (let i = 0; i < half; i += 2) {
      const yy = y + i / 2;
      ctx.fillRect(cx - i - 2 - pad, yy - pad, 2 + pad * 2, 4 + pad * 2);
      ctx.fillRect(cx + i - pad, yy - pad, 2 + pad * 2, 4 + pad * 2);
    }
  }
}

function drawVent(ctx: Ctx, v: VentDef, vs: VentState, level: Level, tune: Tunables, camX: number): void {
  const x = v.x - camX;
  if (x > VIEW.width + 80 || x + v.w < -80) return;
  const floorY = level.floorY;
  const plume = plumeRect(level, v);
  const px = plume.x - camX;
  const len = ventFrames(tune);
  const { phase, t } = vs;

  // Waiting area (first vent only) and hazard markings on the floor.
  const z = v.waitZone;
  if (z) {
    rect(ctx, C.wait, z.x - camX, floorY, z.w, 4);
    rect(ctx, C.wait, z.x - camX + z.w / 2 - 7, floorY + 8, 5, 8);
    rect(ctx, C.wait, z.x - camX + z.w / 2 + 2, floorY + 8, 5, 8);
  }
  hazardStripe(ctx, x - 16, floorY, 16, 4);
  hazardStripe(ctx, x + v.w, floorY, 16, 4);

  // Grate. It rattles during the warning.
  const rattle = phase === 'warn' ? (Math.floor(t / 3) % 2 === 0 ? -1 : 1) : 0;
  rect(ctx, C.grate, x + rattle, floorY - 2, v.w, 8);
  ctx.fillStyle = C.grateSlot;
  for (let sx = 3; sx < v.w - 3; sx += 6) ctx.fillRect(x + rattle + sx, floorY, 3, 4);

  const cx = Math.round(px + plume.w / 2);
  if (phase === 'warn') {
    // Chevrons stack up one by one until they span the plume's full height,
    // so the warning also shows how much time is left and where it will hit.
    const count = Math.max(4, Math.round(plume.h / 18));
    const shown = Math.min(count, 1 + Math.floor((t / len.warn) * count));
    const rise = Math.floor(t / 4) % 3;
    const spacing = (plume.h - 14) / (count - 1);
    for (let i = 0; i < shown; i++) {
      const y = Math.round(floorY - 11 - i * spacing) - rise;
      chevron(ctx, cx, y, 12, C.warn, C.warnEdge);
    }
    // Wisps.
    ctx.fillStyle = C.plumeStreak;
    for (let i = 0; i < 3; i++) {
      const wy = floorY - 6 - ((t * 2 + i * 13) % 34);
      ctx.fillRect(px + 4 + i * 9, wy, 2, 3);
    }
  } else if (phase === 'active') {
    // Solid plume. Its drawn footprint is exactly the damaging rectangle.
    rect(ctx, C.plumeEdge, px, plume.y, plume.w, plume.h);
    rect(ctx, C.plume, px + 2, plume.y + 2, plume.w - 4, plume.h - 2);
    ctx.fillStyle = C.plumeStreak;
    for (let i = 0; i < 3; i++) {
      const sy = plume.y + 6 + ((i * 23 + (len.active - t) * 3) % (plume.h - 18));
      ctx.fillRect(px + 5 + i * 8, sy, 3, 10);
    }
    rect(ctx, C.plumeEdge, px, plume.y, plume.w, 2);
  }
}

// ---- Atoms and pickups -------------------------------------------------------

/** A 2 px thick octagon outline: reads as a ring and stays crisp when scaled. */
function ring(ctx: Ctx, cx: number, cy: number, r: number, color: string): void {
  const k = Math.round(r * 0.45);
  ctx.fillStyle = color;
  ctx.fillRect(cx - k, cy - r, k * 2, 2);
  ctx.fillRect(cx - k, cy + r - 2, k * 2, 2);
  ctx.fillRect(cx - r, cy - k, 2, k * 2);
  ctx.fillRect(cx + r - 2, cy - k, 2, k * 2);
  for (let i = 1; i < r - k; i++) {
    ctx.fillRect(cx - k - i - 1, cy - r + i, 2, 2);
    ctx.fillRect(cx + k + i - 1, cy - r + i, 2, 2);
    ctx.fillRect(cx - k - i - 1, cy + r - i - 2, 2, 2);
    ctx.fillRect(cx + k + i - 1, cy + r - i - 2, 2, 2);
  }
}

function disc(ctx: Ctx, cx: number, cy: number, r: number, color: string): void {
  const k = Math.round(r * 0.45);
  ctx.fillStyle = color;
  ctx.fillRect(cx - k, cy - r, k * 2, r * 2);
  ctx.fillRect(cx - r, cy - k, r * 2, k * 2);
  for (let i = 1; i < r - k; i++) ctx.fillRect(cx - k - i, cy - r + i, (k + i) * 2, (r - i) * 2);
}

/** Main-route atom: one cyan ring. Detour atom: two amber rings. */
export function drawAtom(ctx: Ctx, cx: number, cy: number, kind: 'main' | 'bonus'): void {
  if (kind === 'main') {
    disc(ctx, cx, cy, 8, C.atomBack);
    ring(ctx, cx, cy, 7, C.atomMain);
    rect(ctx, C.white, cx - 2, cy - 2, 4, 4);
  } else {
    disc(ctx, cx, cy, 10, C.atomBack);
    ring(ctx, cx, cy, 9, C.atomBonus);
    ring(ctx, cx, cy, 5, C.atomBonus);
    rect(ctx, C.white, cx - 1, cy - 1, 2, 2);
  }
}

export function drawGoggles(ctx: Ctx, cx: number, cy: number): void {
  rect(ctx, C.outline, cx - 9, cy - 5, 18, 10);
  rect(ctx, C.silver, cx - 8, cy - 4, 16, 8);
  rect(ctx, C.lens, cx - 6, cy - 2, 5, 4);
  rect(ctx, C.lens, cx + 1, cy - 2, 5, 4);
  rect(ctx, C.white, cx - 6, cy - 2, 2, 1);
  rect(ctx, C.white, cx + 1, cy - 2, 2, 1);
}

/** Mug with a handle. `level` is how full it is drawn, 0 to 1. */
export function drawMug(ctx: Ctx, cx: number, cy: number, level: number, steamTick: number | null): void {
  rect(ctx, C.outline, cx - 6, cy - 5, 11, 12);
  rect(ctx, C.outline, cx + 4, cy - 3, 4, 8);
  rect(ctx, C.mug, cx + 5, cy - 2, 2, 6);
  rect(ctx, C.outline, cx + 5, cy, 1, 2);
  rect(ctx, C.mug, cx - 5, cy - 4, 9, 10);
  const fill = Math.round(8 * Math.max(0, Math.min(1, level)));
  if (fill > 0) rect(ctx, C.coffee, cx - 4, cy + 5 - fill, 7, fill);
  if (steamTick !== null) {
    ctx.fillStyle = C.plumeStreak;
    const a = Math.floor(steamTick / 12) % 2;
    ctx.fillRect(cx - 3 + a, cy - 9, 2, 3);
    ctx.fillRect(cx + 1 - a, cy - 11, 2, 3);
  }
}

function drawCheckpoint(ctx: Ctx, level: Level, stamped: boolean, camX: number): void {
  const x = Math.round(level.checkpoint.x - camX);
  if (x > VIEW.width + 30 || x < -30) return;
  const floorY = level.floorY;
  // Attendance station: a post with a clipboard. The stamp is a big tick.
  rect(ctx, C.metalDark, x - 1, floorY - 44, 3, 44);
  rect(ctx, C.metalDark, x - 6, floorY - 2, 13, 2);
  rect(ctx, C.outline, x - 12, floorY - 62, 25, 22);
  rect(ctx, C.board, x - 11, floorY - 61, 23, 20);
  rect(ctx, C.metal, x - 4, floorY - 64, 9, 4);
  ctx.fillStyle = C.boardLine;
  for (let i = 0; i < 4; i++) ctx.fillRect(x - 8, floorY - 56 + i * 4, 17, 1);
  // Lamp on top: dark until stamped.
  rect(ctx, C.outline, x - 3, floorY - 70, 7, 6);
  rect(ctx, stamped ? C.stamp : C.metalDark, x - 2, floorY - 69, 5, 4);
  if (stamped) {
    ctx.fillStyle = C.stamp;
    for (let i = 0; i < 4; i++) ctx.fillRect(x - 8 + i * 2, floorY - 53 + i * 2, 3, 3);
    for (let i = 0; i < 7; i++) ctx.fillRect(x - 1 + i * 2, floorY - 47 - i * 2, 3, 3);
    // Floor marker so the respawn spot is obvious.
    rect(ctx, C.stamp, level.checkpoint.spawnX - camX - 4, floorY, 22, 4);
  }
}

// ---- Runaway Projector -------------------------------------------------------

/** The cart at body position x (left edge), standing on floorY. */
export function drawProjector(
  ctx: Ctx,
  x: number,
  floorY: number,
  tune: Tunables,
  pr: Pick<ProjectorState, 'dir' | 'phase' | 't' | 'stop'>,
  tick: number,
  screenText: string | null = null, // shown above a recovering cart
  screenLeft: number | null = null, // left edge of that screen, when furniture pushes it off centre
): void {
  const w = tune.projectorWidth;
  const top = floorY - tune.projectorHeight;
  const d = pr.dir;
  const lean = pr.phase === 'warn' ? -d * 3 : pr.phase === 'charge' ? d * 2 : 0;
  const droop = pr.phase === 'recover' ? 2 : 0;
  const frontLift = pr.phase === 'warn' ? 2 : 0;

  // Wheels: the front one lifts while it leans back.
  const frontX = d === 1 ? x + w - 8 : x + 3;
  const backX = d === 1 ? x + 3 : x + w - 8;
  const spin = pr.phase === 'roll' || pr.phase === 'charge' ? Math.floor(tick / (pr.phase === 'charge' ? 2 : 6)) % 2 : 0;
  rect(ctx, C.outline, backX, floorY - 5, 5, 5);
  rect(ctx, C.outline, frontX, floorY - 5 - frontLift, 5, 5);
  rect(ctx, C.metal, backX + 1 + spin, floorY - 4, 2, 2);
  rect(ctx, C.metal, frontX + 1 + spin, floorY - 4 - frontLift, 2, 2);

  // Frame: two legs and two shelves.
  rect(ctx, C.outline, x, top + 8, w, 14);
  rect(ctx, C.cartDark, x + 1, top + 9, w - 2, 12);
  rect(ctx, C.cart, x + 1, top + 9, w - 2, 3);
  rect(ctx, C.cart, x + 1, top + 18, w - 2, 3);
  rect(ctx, C.outline, x + 5, top + 12, w - 10, 6);

  // Projector unit on top, with its lens on the travel side.
  const ux = x + 4 + lean;
  const uy = top + droop;
  rect(ctx, C.outline, ux - 1, uy - 1, 22, 10);
  rect(ctx, C.cartUnit, ux, uy, 20, 8);
  rect(ctx, C.cartDark, ux + 2, uy + 5, 16, 1);
  const lit = pr.phase === 'warn' || pr.phase === 'charge';
  const lx = d === 1 ? ux + 20 : ux - 4;
  rect(ctx, C.outline, lx - 1, uy + 1, 6, 6);
  rect(ctx, pr.phase === 'recover' ? C.cartDark : lit ? C.white : C.beam, lx, uy + 2, 4, 4);

  if (pr.phase === 'charge') {
    // Speed lines trailing behind.
    ctx.fillStyle = C.chalk;
    const bx = d === 1 ? x - 14 : x + w + 2;
    for (let i = 0; i < 3; i++) ctx.fillRect(bx + ((tick + i * 3) % 4), top + 4 + i * 8, 12 - i * 3, 2);
  }
  if (pr.phase === 'recover') {
    // Countdown pips: one disappears per quarter of the recovery.
    const total = frames(tune.projectorRecover);
    const left = Math.max(1, Math.ceil(((total - pr.t) / total) * 4));
    if (screenText) {
      drawCartOsd(ctx, screenLeft ?? cartOsdRect([], x, w, top, screenText).x, top - 2, screenText, left);
    } else {
      for (let i = 0; i < left; i++) {
        rect(ctx, C.outline, x + 3 + i * 6 - 1, top - 9, 6, 6);
        rect(ctx, C.chalk, x + 3 + i * 6, top - 8, 4, 4);
      }
    }
    // Chalk snapshot of the stop, cleared when the recovery ends.
    ctx.fillStyle = C.chalk;
    if (pr.stop === 'wall') {
      // Contact force from the obstacle on the cart: a burst at the contact
      // point and an arrow pointing away from the obstacle.
      const ex = d === 1 ? x + w + 1 : x - 3;
      ctx.fillRect(ex, top + 8, 2, 2);
      ctx.fillRect(ex - d * 3, top + 3, 2, 2);
      ctx.fillRect(ex - d * 3, top + 13, 2, 2);
      ctx.fillRect(ex, top + 17, 2, 2);
      const ay = screenText ? top - 27 : top - 19;
      const tail = d === 1 ? x + w - 2 : x + 2; // starts over the contact side
      const tip = tail - d * 20;
      rect(ctx, C.outline, Math.min(tail, tip) - 1, ay - 1, 22, 4);
      rect(ctx, C.chalk, Math.min(tail, tip), ay, 20, 2);
      for (let i = 0; i < 4; i++) {
        rect(ctx, C.outline, tip + d * i * 2 - 1, ay - i * 2 - 1, 4, 4);
        rect(ctx, C.outline, tip + d * i * 2 - 1, ay + i * 2 - 1, 4, 4);
      }
      for (let i = 0; i < 4; i++) {
        rect(ctx, C.chalk, tip + d * i * 2, ay - i * 2, 2, 2);
        rect(ctx, C.chalk, tip + d * i * 2, ay + i * 2, 2, 2);
      }
      // Dashed drop line from the arrow to the contact point.
      if (!screenText) for (let dy = 12; dy < 24; dy += 4) rect(ctx, C.chalk, tail, ay + dy, 1, 2);
    } else {
      // Stopped by itself at the end of its lane: braking marks behind the wheels.
      const sx = d === 1 ? x - 18 : x + w + 2;
      ctx.fillRect(sx, floorY - 2, 16, 1);
      ctx.fillRect(sx + (d === 1 ? 0 : 4), floorY - 5, 12, 1);
      for (let i = 0; i < 3; i++) ctx.fillRect(sx + i * 6, floorY - 8, 3, 1);
    }
  }
}

/** The focus cone: where the cart is about to go. Dashed edges so it reads without colour. */
function drawBeam(ctx: Ctx, def: ProjectorDef, pr: ProjectorState, level: Level, tune: Tunables, camX: number): void {
  if (pr.phase !== 'warn' && pr.phase !== 'charge') return;
  const floorY = level.floorY;
  const top = floorY - tune.projectorHeight;
  const from = pr.dir === 1 ? pr.x + tune.projectorWidth : pr.x;
  const to = pr.dir === 1 ? def.xMax : def.xMin;
  const length = Math.abs(to - from);
  if (length < 2) return;
  const x0 = Math.round(Math.min(from, to) - camX);
  ctx.globalAlpha = 0.2;
  rect(ctx, C.beam, x0, top + 2, length, tune.projectorHeight - 2);
  ctx.globalAlpha = 1;
  ctx.fillStyle = C.beam;
  for (let dx = 0; dx < length; dx += 12) {
    const seg = Math.min(6, length - dx);
    ctx.fillRect(x0 + dx, top + 1, seg, 2);
    ctx.fillRect(x0 + dx, floorY - 1, seg, 1);
  }
  // Arrowheads along the lane, pointing the way it will go.
  for (let dx = 20; dx < length - 8; dx += 40) {
    const ax = pr.dir === 1 ? x0 + dx : x0 + length - dx;
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(ax - pr.dir * i * 2, top + 11 - i * 2, 2, 2);
      ctx.fillRect(ax - pr.dir * i * 2, top + 13 + i * 2, 2, 2);
    }
  }
}

function drawExit(ctx: Ctx, level: Level, camX: number, tick: number): void {
  const e = level.exit;
  const x = e.x - camX;
  if (x > VIEW.width + 16 || x + e.w < -16) return;
  rect(ctx, C.exitFrame, x - 4, e.y - 4, e.w + 8, e.h + 4);
  rect(ctx, C.exitDark, x, e.y, e.w, e.h);
  rect(ctx, C.exitHall, x + e.w - 10, e.y + 6, 6, e.h - 6);
  // Lit sign with a moving arrow.
  rect(ctx, C.outline, x - 2, e.y - 20, e.w + 4, 13);
  rect(ctx, C.exitSign, x - 1, e.y - 19, e.w + 2, 11);
  const slide = Math.floor(tick / 10) % 3;
  ctx.fillStyle = C.white;
  for (let i = 0; i < 2; i++) {
    const ax = x + 5 + i * 11 + slide * 2;
    ctx.fillRect(ax, e.y - 17, 2, 2);
    ctx.fillRect(ax + 2, e.y - 15, 2, 3);
    ctx.fillRect(ax, e.y - 12, 2, 2);
  }
}

function drawStart(ctx: Ctx, level: Level, camX: number): void {
  const m = level.startMat;
  rect(ctx, C.exitSign, m.x - camX, m.y, m.w, 4);
  // Three chevrons on the wall pointing along the route.
  ctx.fillStyle = C.rail;
  for (let i = 0; i < 3; i++) {
    const ax = m.x - camX + 58 + i * 12;
    const ay = level.floorY - 30;
    ctx.fillRect(ax, ay, 3, 3);
    ctx.fillRect(ax + 3, ay + 3, 3, 4);
    ctx.fillRect(ax, ay + 7, 3, 3);
  }
}

/** Hollow frame around the figure: steady, never flashing. */
function outlineFrame(ctx: Ctx, x: number, y: number, color: string, dashed: boolean): void {
  ctx.fillStyle = color;
  const x0 = x - 3;
  const y0 = y - 3;
  const w = 20;
  const h = 35;
  if (!dashed) {
    ctx.fillRect(x0, y0, w, 2);
    ctx.fillRect(x0, y0 + h - 2, w, 2);
    ctx.fillRect(x0, y0, 2, h);
    ctx.fillRect(x0 + w - 2, y0, 2, h);
    return;
  }
  for (let i = 0; i < w; i += 6) {
    ctx.fillRect(x0 + i, y0, 3, 2);
    ctx.fillRect(x0 + i, y0 + h - 2, 3, 2);
  }
  for (let i = 0; i < h; i += 6) {
    ctx.fillRect(x0, y0 + i, 2, 3);
    ctx.fillRect(x0 + w - 2, y0 + i, 2, 3);
  }
}

function drawWornGoggles(ctx: Ctx, x: number, y: number, facing: -1 | 1, pose: ZornPose): void {
  const h = zornHead(facing, pose);
  rect(ctx, C.outline, x + h.x - 1, y + 2, 11, 4);
  rect(ctx, C.silver, x + h.x, y + 2, 9, 3);
  rect(ctx, C.lens, facing === 1 ? x + h.x + 5 : x + h.x, y + 2, 4, 3);
}

/** A four-point glint, growing then shrinking. k runs 0 to 1. */
function sparkle(ctx: Ctx, cx: number, cy: number, k: number): void {
  const r = Math.max(1, Math.round(Math.sin(Math.min(1, k) * Math.PI) * 4));
  rect(ctx, C.white, cx - r, cy, r * 2 + 1, 1);
  rect(ctx, C.white, cx, cy - r, 1, r * 2 + 1);
  if (r > 2) rect(ctx, C.white, cx - 1, cy - 1, 3, 3);
}

function pickupVisible(p: Point, camX: number): boolean {
  return p.x - camX > -20 && p.x - camX < VIEW.width + 20;
}

export function render(
  ctx: Ctx,
  state: SimState,
  level: Level,
  tune: Tunables,
  alpha: number,
  options: RenderOptions,
): void {
  const camX = Math.round(lerp(state.camera.prevX, state.camera.x, alpha));
  const p = state.player;
  const bob = Math.floor(state.tick / 20) % 2;

  const gags = options.gags;
  drawWall(ctx, level, camX);
  drawDecor(ctx, level, gags, options.words, camX);
  drawExit(ctx, level, camX, state.tick);
  drawFloor(ctx, level, camX);
  drawStart(ctx, level, camX);
  drawCheckpoint(ctx, level, state.checkpoint, camX);
  for (const s of level.solids) drawSolid(ctx, s, camX);
  for (let i = 0; i < level.vents.length; i++) drawVent(ctx, level.vents[i]!, state.vents[i]!, level, tune, camX);

  // Beams go under the carts and the player; carts go under the pickups.
  for (let i = 0; i < level.projectors.length; i++) drawBeam(ctx, level.projectors[i]!, state.projectors[i]!, level, tune, camX);
  for (let i = 0; i < level.projectors.length; i++) {
    const pr = state.projectors[i]!;
    const x = Math.round(lerp(pr.prevX, pr.x, alpha) - camX);
    if (x > VIEW.width + 20 || x + tune.projectorWidth < -20) continue;
    // From the racks on, a stopped cart's screen asks for its input. It keeps off the furniture beside the cart.
    const word = i >= 1 ? options.words.input : null;
    const screenLeft = word ? cartOsdRect(level.solids, pr.x, tune.projectorWidth, level.floorY - tune.projectorHeight, word).x - Math.round(pr.x) + x : null;
    drawProjector(ctx, x, level.floorY, tune, pr, state.tick, word, screenLeft);
  }

  for (let i = 0; i < level.atoms.length; i++) {
    if (state.atoms[i]) continue;
    const a = level.atoms[i]!;
    const x = a.x - camX;
    if (x < -12 || x > VIEW.width + 12) continue;
    drawAtom(ctx, Math.round(x), a.y + ((i + bob) % 2), a.kind);
  }
  // A collected atom's ring collapses inward once.
  for (const pop of gags.pops) {
    const k = pop.t / frames(GAG.popTime);
    ring(ctx, Math.round(pop.x - camX), pop.y, Math.max(1, Math.round(9 * (1 - k))), pop.kind === 'main' ? C.atomMain : C.atomBonus);
  }
  if (level.goggles && state.goggles.available && pickupVisible(level.goggles, camX)) {
    drawGoggles(ctx, Math.round(level.goggles.x - camX), level.goggles.y + bob);
  }
  if (level.coffee && state.coffee.available && pickupVisible(level.coffee, camX)) {
    drawMug(ctx, Math.round(level.coffee.x - camX), level.coffee.y + bob, 1, state.tick);
  }

  if (state.mode === 'hit' || state.mode === 'gameover') {
    // Non-flashing feedback: the figure lifts and fades where the wipeout happened.
    const total = frames(tune.respawnDelay);
    const k = state.mode === 'hit' ? 1 - state.hitTimer / total : 1;
    ctx.globalAlpha = Math.max(0.25, 1 - k);
    drawZorn(ctx, Math.round(state.hitAt.x - camX), Math.round(state.hitAt.y - k * 26), p.facing, 'hit');
    ctx.globalAlpha = 1;
  } else {
    const x = Math.round(lerp(p.prevX, p.x, alpha) - camX);
    const y = Math.round(lerp(p.prevY, p.y, alpha));
    const pose: ZornPose = !p.grounded
      ? p.vy < 0
        ? 'rise'
        : 'fall'
      : Math.abs(p.vx) > 20
        ? 'run'
        : thumbsUp(gags, state, level, tune)
          ? 'thumb'
          : 'idle';
    // Run frames follow distance covered, so the feet match the ground speed.
    const frame = pose === 'run' ? Math.floor(Math.abs(p.x) / 11) & 3 : pose === 'idle' ? Math.floor(state.tick / 36) & 1 : 0;
    drawZorn(ctx, x, y, p.facing, pose, frame);
    if (state.goggles.worn) drawWornGoggles(ctx, x, y, p.facing, pose);
    if (gags.scalp === 'found' && gags.scalpT < frames(GAG.shineTime)) {
      // The autofocus has found the shiniest thing in the room.
      const h = zornHead(p.facing, pose);
      sparkle(ctx, x + h.x + 4, y - 2, gags.scalpT / frames(GAG.shineTime));
    }
    if (state.coffee.timer > 0) {
      // Warm frame for the whole effect; it turns dashed for the last two
      // seconds and is gone on the exact step protection ends.
      const total = frames(tune.coffeeTime);
      outlineFrame(ctx, x, y, C.warm, state.coffee.timer <= 120);
      drawMug(ctx, x + 6, y - 14, Math.ceil((state.coffee.timer / total) * 4) / 4, null);
    } else if (state.shieldTimer > 0) {
      outlineFrame(ctx, x, y, C.shield, false);
    }
  }

  if (gags.fly) {
    // The goggles fly off, with one thin glint.
    const k = gags.fly.t / frames(GAG.flyTime);
    const fx = Math.round(gags.fly.x - camX + gags.fly.dir * k * 26) - 5;
    const fy = Math.round(gags.fly.y - Math.sin(k * Math.PI) * 18 + k * 10);
    rect(ctx, C.outline, fx - 1, fy - 1, 11, 5);
    rect(ctx, C.silver, fx, fy, 9, 3);
    rect(ctx, C.lens, fx + 5, fy, 4, 3);
    if (k > 0.3 && k < 0.6) rect(ctx, C.white, fx + 2, fy - 4, 1, 4);
  }

  if (options.boxes) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#ff3bd4';
    ctx.strokeRect(Math.round(p.x - camX) + 0.5, Math.round(p.y) + 0.5, tune.playerWidth - 1, tune.playerHeight - 1);
    for (const v of level.vents) {
      const pr = plumeRect(level, v);
      ctx.strokeRect(pr.x - camX + 0.5, pr.y + 0.5, pr.w - 1, pr.h - 1);
    }
    for (const pr of state.projectors) {
      const b = projectorRect(level, tune, pr.x);
      ctx.strokeRect(Math.round(b.x - camX) + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
    }
    ctx.strokeStyle = '#3bff8a';
    ctx.strokeRect(level.exit.x - camX + 0.5, level.exit.y + 0.5, level.exit.w - 1, level.exit.h - 1);
    ctx.strokeRect(level.checkpoint.x - camX + 0.5, 0.5, 0, level.floorY);
    ctx.strokeStyle = '#ffe14d';
    const half = tune.atomHalf;
    for (let i = 0; i < level.atoms.length; i++) {
      if (state.atoms[i]) continue;
      const a = level.atoms[i]!;
      ctx.strokeRect(a.x - half - camX + 0.5, a.y - half + 0.5, half * 2 - 1, half * 2 - 1);
    }
    for (const r of [level.goggles && gogglesRect(level.goggles), level.coffee && coffeeRect(level.coffee)]) {
      if (r) ctx.strokeRect(r.x - camX + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    }
    ctx.strokeStyle = '#ffffff';
    for (const s of level.solids) ctx.strokeRect(s.x - camX + 0.5, s.y + 0.5, s.w - 1, s.h - 1);
  }
}
