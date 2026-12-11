// The auditorium (Level 7): the stage seen from the wings, the fly loft above
// it, the grand curtain on the upstage wall, wing steps, risers, catwalks hung
// on cables, the drop flats, the lighting booms, the three spotlights of the
// challenge, the stage manager's booth (the check-in) and the loading dock.
// The flats, boom, catwalk, riser, steps, spotlight, booth, dock door, stage
// floor and curtain are the Level 7 sprite pack's frames, cut for the game at
// art density by scripts/cut-level7.py (stamp them with put). What the pack has
// no art for is drawn in code here, in the pack's colours: the walls and loft,
// the cables, the battens and their dark lamps, the fly rail, the signs and the
// light beams. The curtain hangs the full height of the wall: its plain drape is
// stretched between the pack's swags and hem. All of it is original art for the
// fictional Fair Verona High School.
//
// House and stage lighting never change during play: no flashes. A spotlight
// that is switched on stays on, with a steady beam.

import { AUDITORIUM_WORDS, CATWALK, STEPS } from './auditorium';
import { AUDITORIUM_ANCHORS } from './auditoriumpack';
import { drawTextCentred, textWidth } from './font';
import { BOOM_RIDER, boomRect, type Level, type TaskDef, type TopDef } from './level';
import { pack } from './pack';
import { C, rect, type Ctx } from './palette';
import { blank, put, sprite, type Sprite } from './pix';
import type { Frame } from './render';
import { flatNow, type SimState } from './sim';
import { drawStaticArt, staticWalk } from './staticart';
import { VIEW, type Tunables } from './tunables';

const W = VIEW.width;
const A = AUDITORIUM_ANCHORS;

/** The flat's warning frame (amber triangle) is in the pack but not shown: the game has no hazard warnings (Nick, Dec 6). Set true to show it during the cue. */
export const SHOW_FLAT_CUE = false;

/** The pack's colours, for the pieces drawn in code. */
export const K = {
  loft: '#0f0b16', // the fly loft, up in the dark
  wall: '#231a2e', // the upstage wall
  wallHi: '#2e2340',
  wallLo: '#1a1322',
  brick: '#2a2036',
  ink: '#0a0710',
  steel: '#4a3e5c',
  steelHi: '#6d5d86',
  cable: '#3a3046',
  gold: '#f2b84a',
  goldHi: '#ffe08a',
  rope: '#b49a6a',
  sand: '#6a5a46',
  beam: 'rgba(255, 228, 150, 0.16)',
  pool: 'rgba(255, 228, 150, 0.22)',
  red: '#d8433a',
  green: '#5fe08a',
  sign: '#3a2c4e',
} as const;

/** How far below the top of the stage-floor frame its lit gold edge is, logical px: that edge is the stage. */
const STAGE_EDGE = 7;

function on(x: number, w: number): boolean {
  return x < W + 8 && x + w > -8;
}

function wrap(x: number, period: number): number {
  return ((x % period) + period) % period;
}

/** A sign board with one line in each language. */
function board(words: readonly [string, string]): Sprite {
  return sprite(`aud:board:${words[0]}`, () => {
    const one = words[0] === words[1];
    const w = Math.max(textWidth(words[0]), textWidth(words[1])) + 10;
    const h = one ? 14 : 23;
    const g = blank(w, h);
    rect(g, K.ink, 0, 0, w, h);
    rect(g, K.sign, 1, 1, w - 2, h - 2);
    rect(g, K.steelHi, 1, 1, w - 2, 1);
    drawTextCentred(g, words[0], w / 2, 4, C.signText);
    if (!one) drawTextCentred(g, words[1], w / 2, 13, C.signTextLo);
    return g;
  });
}

// ---- Room ---------------------------------------------------------------------------------

/** The loft, the upstage wall, the curtain, the battens, the fly rail and the signs: all scenery. */
/** The top of the upstage wall, where the grand curtain's rod hangs. */
const WALL_TOP = 60;

/**
 * One bay of the grand curtain, its rod at y = top and its hem on the stage at `bottom`: the pack's
 * swags and tails, then its plain drape stretched as far down as the wall needs (the folds run straight
 * down, so it has no seam), then the fringed hem.
 */
function drawCurtain(ctx: Ctx, x: number, top: number, bottom: number): void {
  const c = A.curtain;
  const drape = pack('curtain-drape');
  const from = top + c.top;
  const to = bottom - c.hem;
  // The plain drape, stretched down the wall: its folds run straight down, so it stays seamless.
  ctx.drawImage(drape, Math.round(x * 2) / 2, from, drape.width / 2, to - from);
  put(ctx, pack('curtain-top'), x, top);
  put(ctx, pack('curtain-hem'), x, to);
}

/** Where ropes and cables start: above the top of the view's reach, so they never end in midair when the view climbs. */
const HUNG_FROM = -80;

export function drawAudWall(ctx: Ctx, level: Level, camX: number): void {
  const d = level.auditorium;
  if (!d) return;
  const floorY = level.floorY;
  const roof = level.top;
  rect(ctx, K.loft, 0, roof, W, floorY - roof);
  // The upstage wall: dark brick below the loft.
  rect(ctx, K.wall, 0, 60, W, floorY - 60);
  rect(ctx, K.wallHi, 0, 60, W, 1);
  const brick = 24;
  for (let y = 68; y < floorY; y += 8) {
    rect(ctx, K.wallLo, 0, y, W, 1);
    const off = ((y - 68) / 8) % 2 === 0 ? 0 : brick / 2;
    for (let x = -wrap(camX * 0.9 + off, brick); x < W; x += brick) rect(ctx, K.wallLo, Math.round(x), y - 7, 1, 7);
  }
  // Loft beams, slower than the stage so the depth reads.
  for (let x = -wrap(camX * 0.6, 120); x < W; x += 120) {
    rect(ctx, K.ink, Math.round(x), roof, 6, 60 - roof);
    rect(ctx, '#1a1424', Math.round(x) + 1, roof, 4, 60 - roof);
  }
  rect(ctx, '#1a1424', 0, 30, W, 3);

  // The grand curtain, one bay at each decor point, hung from the top of the wall down to the stage.
  for (const cx of d.curtains) {
    const x = cx - camX;
    if (on(x, A.curtain.w)) drawCurtain(ctx, x, WALL_TOP, floorY);
  }
  // Battens: a pipe across the loft with a row of dark lamps. They are not the challenge's spotlights.
  for (const b of d.battens) {
    const x = b.x - camX;
    if (!on(x, b.w)) continue;
    rect(ctx, K.ink, Math.round(x), 41, b.w, 4);
    rect(ctx, K.steelHi, Math.round(x), 42, b.w, 1);
    for (let lx = 12; lx < b.w - 8; lx += 28) {
      const px = Math.round(x + lx);
      rect(ctx, K.ink, px - 1, 45, 2, 3);
      rect(ctx, K.ink, px - 5, 48, 10, 8);
      rect(ctx, K.steel, px - 4, 49, 8, 6);
      rect(ctx, '#2a2433', px - 3, 54, 6, 2);
    }
  }
  // The fly rail: a row of ropes tied off on a pin rail, with sandbags.
  for (const r of d.ropes) {
    const x = r - camX;
    if (!on(x, 64)) continue;
    for (let i = 0; i < 8; i++) {
      const rx = Math.round(x + 4 + i * 7);
      rect(ctx, K.rope, rx, HUNG_FROM, 1, floorY - 50 - HUNG_FROM);
      if (i % 2 === 0) rect(ctx, K.sand, rx - 3, floorY - 74 - (i % 4) * 6, 7, 9);
    }
    rect(ctx, K.ink, Math.round(x), floorY - 52, 62, 5);
    rect(ctx, K.steelHi, Math.round(x), floorY - 52, 62, 1);
  }
  for (const s of d.signs) {
    const b = board(AUDITORIUM_WORDS[s.words]);
    const x = s.x - camX - b.width / 2;
    if (on(x, b.width)) ctx.drawImage(b, Math.round(x), 128);
  }
}

/** The stage floor: the pack's strip, repeated, its lit edge on the line he walks on. */
export function drawAudFloor(ctx: Ctx, level: Level, camX: number): void {
  const floor = pack('stage');
  const step = floor.width / 2;
  rect(ctx, K.ink, 0, level.floorY, W, VIEW.height - level.floorY);
  for (let x = -wrap(camX, step); x < W; x += step) put(ctx, floor, x, level.floorY - STAGE_EDGE);
}

/** Wing steps, risers and catwalks. Each lit gold edge is the surface he stands on. */
export function drawAudFurniture(ctx: Ctx, level: Level, camX: number): void {
  const steps = pack('steps');
  const seen = new Set<string>();
  for (const s of level.solids) {
    if (s.kind !== 'steps') continue;
    const id = s.id.replace(/-\d+$/, '');
    if (seen.has(id)) continue;
    seen.add(id);
    const left = s.x - STEPS.treads[0]!.x; // the frame's left edge
    const x = left - camX;
    if (on(x, STEPS.w)) put(ctx, steps, x, level.floorY - A.steps.h);
  }
  for (const t of level.tops ?? []) {
    const x = t.x - camX;
    if (!on(x, t.w)) continue;
    if (t.kind === 'riser') put(ctx, pack('riser'), x, t.y - A.riser.surface);
    else if (t.kind === 'catwalk') drawCatwalk(ctx, t, x);
  }
}

function drawCatwalk(ctx: Ctx, t: TopDef, x: number): void {
  const seg = pack('catwalk');
  // Hung from the loft: two cables to each section.
  for (let sx = 0; sx < t.w; sx += CATWALK.section) {
    for (const cx of [8, CATWALK.section - 9]) {
      rect(ctx, K.cable, Math.round(x + sx + cx), HUNG_FROM, 1, t.y - HUNG_FROM);
    }
  }
  for (let sx = 0; sx < t.w; sx += CATWALK.section) put(ctx, seg, x + sx, t.y - A.catwalk.surface);
}

// ---- Flats and booms -------------------------------------------------------------------------

/** The drop flats, each where flatNow says it is, on its two cables from the loft. */
export function drawFlats(ctx: Ctx, level: Level, state: SimState, tune: Tunables, camX: number): void {
  for (let i = 0; i < (level.flats ?? []).length; i++) {
    const r = flatNow(state, level, tune, i);
    const x = r.x - camX;
    if (!on(x, r.w)) continue;
    const top = r.y - A.flat.hooks;
    // The cables, from the loft down to each hook.
    for (const hx of [0.17, 0.83]) rect(ctx, K.cable, Math.round(x + r.w * hx), HUNG_FROM, 1, Math.max(0, Math.round(top) + 2 - HUNG_FROM));
    const cue = SHOW_FLAT_CUE && state.flats[i]!.phase === 1;
    put(ctx, pack(cue ? 'flat-warning' : 'flat-idle'), x, top);
  }
}

/** The lighting booms, lamp leading the way they roll, each with a Staticling riding it. */
export function drawBooms(ctx: Ctx, level: Level, state: SimState, tune: Tunables, camX: number, alpha: number): void {
  const tick = state.tick;
  const art = pack('boom');
  for (let i = 0; i < (level.booms ?? []).length; i++) {
    const def = level.booms![i]!;
    const b = state.booms[i]!;
    const bx = b.prevX + (b.x - b.prevX) * alpha;
    const x = bx - camX;
    if (!on(x, tune.boomWidth)) continue;
    // Drawn from the same box that hurts, grown back by the outline it leaves out.
    const r = boomRect(def, tune, bx);
    put(ctx, art, r.x - 3 - camX, r.y - 2, b.dir < 0);
    // A Staticling rides the base behind the mast, facing the way it rolls, bobbing as it goes.
    const rx = b.dir < 0 ? tune.boomWidth - BOOM_RIDER.x : BOOM_RIDER.x;
    const hop = Math.floor((tick + i * 5) / 8) % 2;
    drawStaticArt(ctx, staticWalk(tick + i * 5), Math.round(x + rx), def.y - tune.boomHeight + BOOM_RIDER.feet - hop, b.dir < 0, BOOM_RIDER.scale);
  }
}

// ---- The challenge: three spotlights -------------------------------------------------------------

/** Where a spotlight's frame goes so its lens is on the middle of its target box. */
function spotAt(r: { x: number; y: number; w: number; h: number }): { x: number; y: number; lx: number; ly: number } {
  const lx = r.x + r.w / 2;
  const ly = r.y + r.h / 2;
  return { x: lx - A.spot.lensX, y: ly - A.spot.lensY, lx, ly };
}

/** The three spotlights: dark until he jumps into one, then lit for good, with a steady beam on the stage. */
export function drawSpots({ ctx, level, state, camX }: Frame, task: TaskDef): void {
  const floorY = level.floorY;
  for (let i = 0; i < task.targets.length; i++) {
    const r = task.targets[i]!;
    const s = spotAt(r);
    const x = s.x - camX;
    const lit = state.task.got[i]!;
    if (!on(x - 80, A.spot.w + 160)) continue;
    if (lit) {
      // The beam: a soft wedge from the lens to a pool on the stage, angled toward the audience side.
      const lx = s.lx - camX;
      ctx.fillStyle = K.beam;
      ctx.beginPath();
      ctx.moveTo(lx - 4, s.ly);
      ctx.lineTo(lx + 6, s.ly);
      ctx.lineTo(lx + 70, floorY);
      ctx.lineTo(lx - 10, floorY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = K.pool;
      ctx.beginPath();
      ctx.ellipse(lx + 30, floorY, 42, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // The clamp's pipe, out to the frame.
    rect(ctx, K.ink, Math.round(x - 6), Math.round(s.y), A.spot.w + 12, 2);
    put(ctx, pack(lit ? 'spot-on' : 'spot-off'), x, s.y);
  }
}

// ---- Check-ins and the door ----------------------------------------------------------------------

/** A check-in: the stage manager's booth on the stage, its top lamp green once he has checked in. */
export function drawAudCheckpoint(ctx: Ctx, x: number, floorY: number, stamped: boolean): void {
  const booth = pack('booth');
  const w = booth.width / 2;
  const h = booth.height / 2;
  put(ctx, booth, x - w / 2, floorY - h);
  rect(ctx, K.ink, x - 6, floorY - h - 6, 12, 6);
  rect(ctx, stamped ? K.green : '#3a3f48', x - 5, floorY - h - 5, 10, 4);
}

/** The loading dock door, centred on cx, standing on the stage. Its lamp is red while the stage is dark. */
export function drawAudDoor(ctx: Ctx, cx: number, floorY: number, locked: boolean): void {
  const door = pack('dock');
  const w = door.width / 2;
  const h = door.height / 2;
  put(ctx, door, cx - w / 2, floorY - h);
  rect(ctx, K.ink, cx - 8, floorY - h - 8, 16, 7);
  rect(ctx, locked ? K.red : K.green, cx - 7, floorY - h - 7, 14, 5);
}

/** The stage behind a scene, with the floor at floorY. */
export function drawAudBackdrop(ctx: Ctx, floorY: number): void {
  rect(ctx, K.loft, 0, 0, W, floorY);
  rect(ctx, K.wall, 0, 40, W, floorY - 40);
  for (let y = 48; y < floorY; y += 8) rect(ctx, K.wallLo, 0, y, W, 1);
  for (let x = -20; x < W; x += A.curtain.w - 4) drawCurtain(ctx, x, 44, floorY);
  const floor = pack('stage');
  rect(ctx, K.ink, 0, floorY, W, VIEW.height - floorY);
  for (let x = 0; x < W; x += floor.width / 2) put(ctx, floor, x, floorY - STAGE_EDGE);
}
