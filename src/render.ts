// Canvas 2D drawing in geometric placeholder art at 480 x 270.
// No text is drawn here: captions and status live in the page so they stay
// legible when the playfield is scaled down on a phone.
//
// Readability rules from the polish brief:
//  - pale top lip only on surfaces you can stand on
//  - muted, low-contrast wall art
//  - vent states differ in shape, not just colour: flat grate (safe),
//    hollow rising chevrons (warning), solid filled plume (danger)

import { plumeRect, type Level, type Solid } from './level';
import { ventFrames, type SimState } from './sim';
import { VIEW, frames, type Tunables } from './tunables';

const C = {
  wallTop: '#2f3a47',
  wall: '#3a4553',
  wainscot: '#414c5a',
  rail: '#4b5766',
  window: '#465a6d',
  windowBar: '#394655',
  poster: '#4a4f66',
  posterCell: '#5d6480',
  floor: '#223044',
  floorSeam: '#1a2636',
  floorLip: '#d3dce2',
  lip: '#f3e4b4',
  oak: '#a97a40',
  oakDark: '#8a6233',
  oakLine: '#6f4e28',
  benchTop: '#1a2028',
  metal: '#8b98a4',
  metalDark: '#5c6873',
  crate: '#9a7446',
  crateLine: '#6b4f2e',
  bulk: '#222b35',
  bulkLine: '#2f3a47',
  hazardA: '#f2b632',
  hazardB: '#1a1d22',
  grate: '#11161c',
  grateSlot: '#9aa7b3',
  warn: '#ffc94d',
  warnEdge: '#3a2a00',
  plume: '#f5f9fc',
  plumeEdge: '#ff7a45',
  plumeStreak: '#c9d8e4',
  wait: '#69d2e7',
  exitFrame: '#ddd6c0',
  exitDark: '#0f141a',
  exitHall: '#2c4a7c',
  exitSign: '#3ecf7c',
  outline: '#0b0e12',
  coat: '#f4f6f8',
  coatShade: '#cfd6dc',
  polo: '#3d7bd6',
  skin: '#e2ad84',
  skinLight: '#f1c9a6',
  goatee: '#cfc8bf',
  pants: '#20242c',
  shoe: '#0d0f12',
  white: '#ffffff',
} as const;

type Ctx = CanvasRenderingContext2D;

export interface RenderOptions {
  boxes: boolean; // draw collision and hazard boxes
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function rect(ctx: Ctx, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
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

function drawBackground(ctx: Ctx, level: Level, camX: number): void {
  const floorY = level.floorY;
  rect(ctx, C.wallTop, 0, 0, VIEW.width, 24);
  rect(ctx, C.wall, 0, 24, VIEW.width, floorY - 24);
  rect(ctx, C.wainscot, 0, floorY - 52, VIEW.width, 52);
  rect(ctx, C.rail, 0, floorY - 54, VIEW.width, 2);

  // Windows and one poster, repeated. Kept dim so they never read as ledges.
  const spacing = 176;
  const first = Math.floor(camX / spacing) - 1;
  for (let i = first; i <= first + 5; i++) {
    const x = i * spacing + 48 - camX;
    if (((i % 3) + 3) % 3 === 2) {
      rect(ctx, C.poster, x + 8, 60, 56, 44);
      ctx.fillStyle = C.posterCell;
      for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) ctx.fillRect(x + 13 + c * 8, 65 + r * 9, 5, 6);
    } else {
      rect(ctx, C.window, x, 40, 72, 80);
      rect(ctx, C.windowBar, x + 35, 40, 2, 80);
      rect(ctx, C.windowBar, x, 79, 72, 2);
    }
  }
}

function drawFloor(ctx: Ctx, level: Level, camX: number): void {
  const y = level.floorY;
  rect(ctx, C.floor, 0, y, VIEW.width, VIEW.height - y);
  ctx.fillStyle = C.floorSeam;
  const start = -(((camX % 48) + 48) % 48);
  for (let x = start; x < VIEW.width; x += 48) ctx.fillRect(x, y + 16, 24, 2);
  rect(ctx, C.floorLip, 0, y, VIEW.width, 3);
}

function drawSolid(ctx: Ctx, s: Solid, camX: number): void {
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
    case 'crate': {
      rect(ctx, C.crate, x, y + 3, w, h - 3);
      rect(ctx, C.crateLine, x, y + 3, 2, h - 3);
      rect(ctx, C.crateLine, x + w - 2, y + 3, 2, h - 3);
      rect(ctx, C.crateLine, x + w / 2 - 1, y + 3, 2, h - 3);
      rect(ctx, C.crateLine, x, y + h - 2, w, 2);
      rect(ctx, C.lip, x, y, w, 3);
      break;
    }
    case 'shelf': {
      // Tall reagent cabinet with shelf lines and a few dim bottles.
      rect(ctx, C.oakDark, x, y + 3, w, h - 3);
      rect(ctx, C.oak, x + 3, y + 7, w - 6, h - 10);
      ctx.fillStyle = C.oakLine;
      for (let dy = 30; dy < h - 8; dy += 24) ctx.fillRect(x + 3, y + dy, w - 6, 2);
      ctx.fillRect(x + w / 2 - 1, y + 7, 2, h - 10);
      const bottles = ['#6f8fa8', '#8a7f5a', '#6e9a82'];
      for (let row = 0; row * 24 + 30 < h - 8; row++) {
        for (let b = 0; b < 3; b++) {
          ctx.fillStyle = bottles[(row + b) % 3]!;
          ctx.fillRect(x + 9 + b * 22 + (row % 2) * 6, y + 30 + row * 24 - 9, 5, 9);
        }
      }
      rect(ctx, C.lip, x, y, w, 3);
      break;
    }
    case 'bulkhead': {
      // Hanging cabinet. Dark, no pale lip, with a striped underside so the
      // low clearance reads at a glance.
      rect(ctx, C.bulk, x, y, w, h);
      ctx.fillStyle = C.bulkLine;
      for (let dx = 24; dx < w; dx += 24) ctx.fillRect(x + dx, y + 2, 1, h - 8);
      ctx.fillRect(x, y, w, 2);
      hazardStripe(ctx, x, y + h - 5, w, 5);
      // Hangers up to the ceiling.
      rect(ctx, C.bulk, x + 10, 0, 3, y);
      rect(ctx, C.bulk, x + w - 13, 0, 3, y);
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

function drawVent(ctx: Ctx, state: SimState, level: Level, tune: Tunables, camX: number): void {
  const v = level.vent;
  const x = v.x - camX;
  if (x > VIEW.width + 40 || x + v.w < -40) return;
  const floorY = level.floorY;
  const plume = plumeRect(level);
  const px = plume.x - camX;
  const len = ventFrames(tune);
  const { phase, t } = state.vent;

  // Waiting area and hazard markings on the floor.
  const z = v.waitZone;
  rect(ctx, C.wait, z.x - camX, floorY, z.w, 4);
  rect(ctx, C.wait, z.x - camX + z.w / 2 - 7, floorY + 8, 5, 8);
  rect(ctx, C.wait, z.x - camX + z.w / 2 + 2, floorY + 8, 5, 8);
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
    const count = 4;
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
    // Notched top so the shape reads as a burst, not a pillar.
    rect(ctx, C.plumeEdge, px, plume.y, plume.w, 2);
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

function drawPlayer(
  ctx: Ctx,
  x: number,
  y: number,
  facing: -1 | 1,
  pose: 'stand' | 'run' | 'rise' | 'fall',
  stride: number,
): void {
  // Collision box is 14 x 30; the figure fills it with a 1 px dark outline so
  // it stays visible against windows and pale surfaces.
  const headX = x + 2 + (facing === 1 ? 1 : -1);
  rect(ctx, C.outline, x - 1, y + 8, 16, 23);
  rect(ctx, C.outline, headX - 1, y - 1, 12, 10);

  // Legs and shoes.
  const tuck = pose === 'rise' ? 3 : pose === 'fall' ? 1 : 0;
  const a = pose === 'run' ? (stride === 0 ? 2 : -1) : 0;
  const b = pose === 'run' ? (stride === 0 ? -1 : 2) : 0;
  rect(ctx, C.pants, x + 1, y + 20, 5, 7 - tuck);
  rect(ctx, C.pants, x + 8, y + 20, 5, 7 - tuck);
  rect(ctx, C.shoe, x + 1 + a, y + 27 - tuck, 5, 3);
  rect(ctx, C.shoe, x + 8 + b, y + 27 - tuck, 5, 3);
  if (tuck > 0) rect(ctx, C.outline, x, y + 30 - tuck, 14, tuck);

  // Lab coat with the blue polo showing down the middle.
  rect(ctx, C.coat, x, y + 9, 14, 12);
  rect(ctx, C.coatShade, facing === 1 ? x : x + 11, y + 9, 3, 12);
  rect(ctx, C.polo, x + 5, y + 9, 4, 8);

  // Bald head with a light goatee on the facing side.
  rect(ctx, C.skin, headX, y, 10, 9);
  rect(ctx, C.skinLight, headX + 1, y, 8, 2);
  rect(ctx, C.goatee, facing === 1 ? headX + 6 : headX + 1, y + 7, 3, 2);
  rect(ctx, C.outline, facing === 1 ? headX + 7 : headX + 2, y + 3, 1, 2);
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

  drawBackground(ctx, level, camX);
  drawExit(ctx, level, camX, state.tick);
  drawFloor(ctx, level, camX);
  drawStart(ctx, level, camX);
  for (const s of level.solids) drawSolid(ctx, s, camX);
  drawVent(ctx, state, level, tune, camX);

  if (state.mode === 'hit') {
    // Non-flashing feedback: the figure lifts and fades with the plume, and a
    // dashed outline marks where control returns.
    const total = frames(tune.respawnDelay);
    const k = 1 - state.hitTimer / total;
    ctx.globalAlpha = Math.max(0.15, 1 - k);
    drawPlayer(ctx, Math.round(state.hitAt.x - camX), Math.round(state.hitAt.y - k * 26), p.facing, 'rise', 0);
    ctx.globalAlpha = 1;
    const rx = Math.round(level.vent.respawnX - camX);
    const ry = level.floorY - tune.playerHeight;
    ctx.fillStyle = C.wait;
    for (let i = 0; i < 30; i += 6) {
      ctx.fillRect(rx - 1, ry + i, 1, 3);
      ctx.fillRect(rx + 14, ry + i, 1, 3);
    }
    for (let i = 0; i < 14; i += 6) ctx.fillRect(rx + i, ry - 1, 3, 1);
  } else {
    const x = Math.round(lerp(p.prevX, p.x, alpha) - camX);
    const y = Math.round(lerp(p.prevY, p.y, alpha));
    const pose = !p.grounded ? (p.vy < 0 ? 'rise' : 'fall') : Math.abs(p.vx) > 20 ? 'run' : 'stand';
    drawPlayer(ctx, x, y, p.facing, pose, Math.floor(p.x / 10) & 1);
  }

  if (options.boxes) {
    ctx.strokeStyle = '#ff3bd4';
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(p.x - camX) + 0.5, Math.round(p.y) + 0.5, tune.playerWidth - 1, tune.playerHeight - 1);
    const pr = plumeRect(level);
    ctx.strokeRect(pr.x - camX + 0.5, pr.y + 0.5, pr.w - 1, pr.h - 1);
    ctx.strokeStyle = '#3bff8a';
    ctx.strokeRect(level.exit.x - camX + 0.5, level.exit.y + 0.5, level.exit.w - 1, level.exit.h - 1);
    ctx.strokeStyle = '#ffffff';
    for (const s of level.solids) ctx.strokeRect(s.x - camX + 0.5, s.y + 0.5, s.w - 1, s.h - 1);
  }
}
