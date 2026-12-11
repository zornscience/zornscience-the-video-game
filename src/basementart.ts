// The basement below (Level 9): stone foundation walls, old equipment shelves,
// pipe runs, caged utility lamps, two service lifts, steam vents, service
// hatches, then rough stone and the Brassman's chamber: side tiers, the
// catwalk, the copper-rimmed arch, the 1958 box in its station by the door,
// and the Brassman. The stone, shelves, pipes, lamps,
// arch, tiers, catwalk, hatch, station, plate, capsule and the
// Brassman's poses are the Level 9 sprite pack's frames, cut at art density by
// scripts/cut-level9.py (stamp them with put). What the pack has no art for is
// drawn in code here, in the pack's colours: the steps, the lifts, the hatch's
// open door, the fuse-box check-ins, the chamber's walls, the Brassman's dazed
// stars and the way it lies once it is out cold (its standing pose, laid flat). All of it is
// original art for the fictional Fair Verona High School.
//
// No hazard gives a warning: a hatch does not rattle before it opens, a vent
// gives nothing away, and the Brassman's lean (its own pose) is its only tell:
// no floor arrow and no target mark.

import { BASEMENT_ANCHORS } from './basementpack';
import { BASEMENT_WORDS, PIPE, SHELF } from './basement';
import { brassDown, brassPose, type BrassPose } from './brass';
import { BRASS_TIME, capsuleRect, onChamberFloor } from './brassfight';
import { drawTextCentred } from './font';
import { doorRect, LOCKER, type Level, type LockerDoorDef, type TopDef } from './level';
import { pack } from './pack';
import { rect, type Ctx } from './palette';
import { ART, put } from './pix';
import type { Frame } from './render';
import type { SimState, VentState } from './sim';
import { VIEW, frames, type Tunables } from './tunables';

const W = VIEW.width;
const A = BASEMENT_ANCHORS;

/** The pack's colours, for the pieces drawn in code. */
export const K = {
  dark: '#0b0806', // under the floor, and the far dark
  wall: 'rgba(24, 14, 8, 0.48)', // laid over the stone wall: it is a dim cellar
  rough: 'rgba(12, 8, 6, 0.6)', // the older, rougher stone near the chamber
  stone: '#7d6c58',
  stoneHi: '#b39c7e',
  stoneLo: '#4a3e32',
  rim: '#f2c983', // the bright strip on every surface he can stand on
  iron: '#3d4048',
  ironHi: '#7b808c',
  ink: '#120d0a',
  copper: '#c27a3a',
  lamp: 'rgba(255, 196, 110, 0.16)',
  green: '#5fe08a',
  amber: '#f0b040',
  glow: 'rgba(255, 236, 140, 0.35)',
} as const;

function on(x: number, w: number): boolean {
  return x < W + 8 && x + w > -8;
}

function wrap(x: number, period: number): number {
  return ((x % period) + period) % period;
}

/** A block of stone with a bright rim along its top: the landing, the sill. */
function stoneBlock(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  const X = Math.round(x);
  const tile = pack('bs-stone');
  ctx.save();
  ctx.beginPath();
  ctx.rect(X, y, w, h);
  ctx.clip();
  for (let tx = 0; tx < w; tx += 64) for (let ty = 0; ty < h; ty += 64) put(ctx, tile, X + tx, y + ty);
  ctx.restore();
  rect(ctx, 'rgba(20, 12, 6, 0.25)', X, y, w, h);
  rect(ctx, K.ink, X - 1, y - 1, w + 2, 1);
  rect(ctx, K.ink, X - 1, y, 1, h);
  rect(ctx, K.ink, X + w, y, 1, h);
  rect(ctx, K.rim, X, y, w, 2);
}

// ---- Room ---------------------------------------------------------------------------------

/** The stone walls, lamps, the stairs he came down, the shelves behind play, and the chamber's back wall and arch. */
export function drawBsWall(f: Frame): void {
  const { ctx, level, camX, state } = f;
  const d = level.basement;
  if (!d) return;
  const floorY = level.floorY;
  const tile = pack('bs-stone');
  for (let x = -wrap(camX, 64); x < W; x += 64) for (let y = -16; y < floorY; y += 64) put(ctx, tile, x, y);
  rect(ctx, K.wall, 0, 0, W, floorY);
  // Further in, the stone is older and darker.
  const rough = d.roughFrom - camX;
  if (rough < W) rect(ctx, K.rough, Math.max(0, rough), 0, W - Math.max(0, rough), floorY);
  // The wide stone steps he came down, at the very start.
  const sx = d.steps - camX;
  if (on(sx - 40, 120)) {
    for (let i = 0; i < 6; i++) {
      const y = floorY - 16 - i * 22;
      rect(ctx, K.ink, Math.round(sx - 31), y - 1, 97 - i * 14, 23);
      rect(ctx, K.stoneLo, Math.round(sx - 30), y, 95 - i * 14, 22);
      rect(ctx, K.stoneHi, Math.round(sx - 30), y, 95 - i * 14, 2);
    }
  }
  // Caged lamps, and their warm pool on the wall.
  const lamp = pack('bs-lamp');
  for (const lx of d.lamps) {
    const x = lx - camX;
    if (!on(x - 40, 80)) continue;
    rect(ctx, K.lamp, Math.round(x - 30), 30, 60, 70);
    rect(ctx, K.lamp, Math.round(x - 18), 40, 36, 50);
    put(ctx, lamp, x - lamp.width / ART / 2, 44);
  }
  // The chamber: its back wall, the arch, and the wall with the doorway in it.
  const room = d.chamber - camX;
  if (room < W) {
    const arch = pack(state.brassWoke ? 'bs-arch-lit' : 'bs-arch-dark');
    const ax = d.arch - camX - arch.width / ART / 2;
    if (on(ax, arch.width / ART)) put(ctx, arch, ax, floorY - arch.height / ART + 2);
    // The chamber door: a stone jamb from the ceiling to the top of the doorway over the sill.
    const doorTop = floorY - 52 - 78;
    stoneBlock(ctx, room - 10, 0, 26, doorTop);
    rect(ctx, K.copper, Math.round(room - 10), doorTop - 3, 26, 3);
    // The plate beside the station.
    const plate = pack('bs-plate');
    const px = d.plate.x - camX - plate.width / ART / 2;
    const py = d.plate.y - plate.height / ART / 2;
    if (on(px, 40)) {
      put(ctx, plate, px, py);
      drawTextCentred(ctx, BASEMENT_WORDS.year[0], d.plate.x - camX, py + 4, K.ink);
    }
  }
  // The far wall of the chamber, at the level's right edge.
  const end = level.width - camX;
  if (end < W + 20) stoneBlock(ctx, end - 12, 0, 12, floorY);
}

/** The stone floor: the pack's ledge stone along the line he walks on, the dark below. */
export function drawBsFloor(ctx: Ctx, level: Level, camX: number): void {
  const floorY = level.floorY;
  rect(ctx, K.dark, 0, floorY, W, VIEW.height - floorY);
  const strip = pack('bs-tier');
  const step = strip.width / ART;
  for (let x = -wrap(camX, step); x < W; x += step) put(ctx, strip, x, floorY);
  rect(ctx, 'rgba(0, 0, 0, 0.3)', 0, floorY + 2, W, VIEW.height - floorY);
  rect(ctx, K.rim, 0, floorY, W, 1);
}

/** A service lift: a steel platform with its guard rail, hung from two chains up to the ceiling. */
function drawLift(ctx: Ctx, x: number, y: number, w: number): void {
  const X = Math.round(x);
  const Y = Math.round(y);
  rect(ctx, K.ink, X + 3, 0, 3, Y);
  rect(ctx, K.ink, X + w - 6, 0, 3, Y);
  for (let cy = (Y % 6) - 6; cy < Y; cy += 6) {
    rect(ctx, K.ironHi, X + 4, cy, 1, 3);
    rect(ctx, K.ironHi, X + w - 5, cy + 3, 1, 3);
  }
  rect(ctx, K.ink, X - 1, Y - 1, w + 2, 8);
  rect(ctx, K.iron, X, Y, w, 6);
  rect(ctx, K.rim, X, Y, w, 1);
  rect(ctx, K.ironHi, X, Y + 3, w, 1);
}

/** Shelves, pipes, the landing, the sill, the lifts, the chamber's tiers, catwalk and the station. */
export function drawBsFurniture(f: Frame): void {
  const { ctx, level, camX, state, alpha } = f;
  const floorY = level.floorY;
  for (const s of level.solids) {
    if (s.kind !== 'stone') continue;
    const x = s.x - camX;
    if (on(x, s.w)) stoneBlock(ctx, x, s.y, s.w, s.h);
  }
  for (const t of level.tops ?? []) {
    const x = t.x - camX;
    if (!on(x - 10, t.w + 20)) continue;
    drawTop(ctx, t, x, floorY);
  }
  for (let i = 0; i < level.lifts.length; i++) {
    const def = level.lifts[i]!;
    const ls = state.lifts[i]!;
    const x = def.x - camX;
    if (!on(x, def.w)) continue;
    const y = ls.prevY + (ls.y - ls.prevY) * alpha;
    // The shaft: a darker slot in the wall.
    rect(ctx, 'rgba(0, 0, 0, 0.3)', Math.round(x), def.top - 40, def.w, floorY - def.top + 40);
    drawLift(ctx, x, y, def.w);
  }
  const def = level.brass;
  const b = state.brass;
  if (def && b) {
    // The station on the wall by the door: empty until the awakening, then the box, then HOME.
    const st = def.station;
    const sx = st.x - camX;
    if (on(sx, st.w)) {
      const id = b.capsule === 'home' ? 'bs-station-home' : state.brassWoke ? 'bs-station-box' : 'bs-station-empty';
      const art = pack(id);
      put(ctx, art, sx, st.y + st.h - art.height / ART);
      const word = b.capsule === 'home' ? f.words.basement.home : state.brassWoke ? f.words.basement.away : '';
      if (word) {
        rect(ctx, K.ink, Math.round(sx + 2), st.y - 9, st.w - 4, 9);
        drawTextCentred(ctx, word, sx + st.w / 2, st.y - 7, b.capsule === 'home' ? K.green : K.amber);
      }
    }
  }
}

/** One standing surface: a shelf unit, a pipe ledge, a side tier, the catwalk. Each has its bright rim. */
function drawTop(ctx: Ctx, t: TopDef, x: number, floorY: number): void {
  if (t.kind === 'shelf') {
    const art = pack(t.w >= SHELF.tall.w ? 'bs-shelf-tall' : 'bs-shelf-low');
    put(ctx, art, x, floorY - art.height / ART);
    rect(ctx, K.rim, Math.round(x), t.y, t.w, 1);
  } else if (t.kind === 'pipe') {
    put(ctx, pack('bs-pipe'), x, t.y - PIPE.art.top);
  } else if (t.kind === 'tier') {
    // The tier's ledge on its stone base (a solid, drawn with the other stone).
    put(ctx, pack('bs-tier'), x, t.y);
    rect(ctx, K.rim, Math.round(x), t.y, t.w, 1);
  } else if (t.kind === 'catwalk') {
    put(ctx, pack('bs-catwalk'), x, t.y - A.catwalk.deck);
    rect(ctx, K.rim, Math.round(x), t.y, t.w, 1);
  }
}

// ---- Hazards and the Brassman ----------------------------------------------------------------

/**
 * A service hatch in a stone pillar: the hall's locker with the pack's hatch. Shut, it is part of the wall.
 * Open, its iron door stands out to the right, exactly where it hurts. It does not rattle first.
 */
export function drawBsHatch(ctx: Ctx, d: LockerDoorDef, ds: VentState, level: Level, tune: Tunables, camX: number): void {
  const x = d.x - camX;
  if (!on(x, LOCKER.w + 20)) return;
  const floorY = level.floorY;
  stoneBlock(ctx, x, floorY - LOCKER.h, LOCKER.w, LOCKER.h);
  const open = ds.phase === 'active';
  const art = pack(open ? 'bs-hatch-open' : 'bs-hatch-shut');
  put(ctx, art, x, floorY - LOCKER.h + 6);
  if (!open) return;
  const r = doorRect(level, tune, d);
  const dx = Math.round(r.x - camX);
  rect(ctx, K.ink, dx - 1, r.y - 1, r.w + 2, r.h + 1);
  rect(ctx, K.iron, dx, r.y, r.w, r.h);
  rect(ctx, K.ironHi, dx, r.y, r.w, 1);
  rect(ctx, K.ironHi, dx + 1, r.y + 2, 1, r.h - 3);
  for (const ry of [4, r.h - 6]) rect(ctx, '#c9a04a', dx + r.w - 4, r.y + ry, 2, 2);
}

/** Which pose the Brassman shows while it is on its feet. Waiting while he is up off the floor, it scrapes a boot now and then. */
export function brassPoseNow(state: SimState, level: Level, tune: Tunables): BrassPose {
  const b = state.brass;
  if (!b) return 'stand';
  switch (b.phase) {
    case 'cue':
      return 'lean';
    case 'dash':
      return Math.floor(b.t / 6) % 2 === 0 ? 'dash0' : 'dash1';
    case 'dazed':
      // The crash, then it reels.
      return b.t < BRASS_DAZED_SLAM ? 'strike' : 'recover';
    case 'down':
      return 'recover'; // drawn laid flat (drawBsFront): this is for tests and the hurt box only
    case 'idle': {
      if (!state.brassWoke) return 'stand';
      const waiting = b.t >= frames(BRASS_TIME.idle) && !onChamberFloor(state, level, tune);
      return waiting && Math.floor(b.t / 50) % 3 === 2 ? 'scrape' : 'turn';
    }
  }
}

/** Steps of the slam pose at the start of a daze. */
export const BRASS_DAZED_SLAM = 12;

/** A little four-point star. */
function star(ctx: Ctx, x: number, y: number, colour: string): void {
  const X = Math.round(x);
  const Y = Math.round(y);
  rect(ctx, colour, X - 1, Y, 3, 1);
  rect(ctx, colour, X, Y - 1, 1, 3);
}

/** Stars circling over its head while it is dazed. */
function dazedStars(ctx: Ctx, cx: number, topY: number, tick: number): void {
  for (let i = 0; i < 3; i++) {
    const a = tick * 0.12 + (i * Math.PI * 2) / 3;
    const x = cx + Math.cos(a) * 13;
    const y = topY - 5 + Math.sin(a) * 3;
    star(ctx, x, y, Math.sin(a) > 0 ? K.amber : '#fff3c4');
  }
}

/** The Brassman (on its feet, dazed with its stars, or flat out), and the capsule flying loose and lying on the floor. */
export function drawBsFront(f: Frame): void {
  const { ctx, level, camX, state, alpha, tune } = f;
  const def = level.brass;
  const b = state.brass;
  if (!def || !b) return;
  const x = b.prevX + (b.x - b.prevX) * alpha;
  const cx = x + def.w / 2 - camX;
  const floorY = level.floorY;
  if (b.phase === 'down') {
    // Knocked flat on its back, its boots to the wall it hit.
    if (on(cx - 90, 180)) {
      const feet = b.dir === -1 ? x - camX + 4 : x - camX + def.w - 4;
      brassDown(ctx, feet, floorY, (-b.dir) as -1 | 1, b.capsule === 'chest');
    }
  } else if (on(cx - 40, 80)) {
    // Dazed, it sways a pixel each way.
    const sway = b.phase === 'dazed' && b.t >= BRASS_DAZED_SLAM ? Math.round(Math.sin(b.t * 0.25)) : 0;
    brassPose(ctx, brassPoseNow(state, level, tune), cx + sway, floorY, b.dir, b.capsule === 'chest');
    if (b.phase === 'dazed') dazedStars(ctx, cx + sway, floorY - def.h, b.t);
  }
  if (b.capsule === 'loose') {
    const r = capsuleRect(def, b, floorY);
    const cap = pack('bs-capsule');
    const fall = frames(BRASS_TIME.fall);
    let px = r.x - camX;
    let py = r.y;
    if (b.phase === 'down' && b.t < fall) {
      // Out of its chest in a short arc to the floor.
      const k = b.t / fall;
      const fromX = x + def.w / 2 - camX - def.capsule.w / 2;
      const fromY = floorY - 44;
      px = fromX + (px - fromX) * k;
      py = fromY + (py - fromY) * k - Math.sin(k * Math.PI) * 30;
    } else rect(ctx, K.glow, Math.round(px - 4), r.y - 4, r.w + 8, r.h + 6);
    put(ctx, cap, px, py);
  }
}

/** The capsule he carries, held up over his head. */
export function drawBsOver(f: Frame): void {
  const { ctx, state, camX, alpha, tune } = f;
  if (state.brass?.capsule !== 'carried' || state.mode !== 'play') return;
  const p = state.player;
  const x = p.prevX + (p.x - p.prevX) * alpha - camX + tune.playerWidth / 2;
  const y = p.prevY + (p.y - p.prevY) * alpha;
  const cap = pack('bs-capsule');
  put(ctx, cap, x - cap.width / ART / 2, y - cap.height / ART - 2);
}

// ---- Check-ins ----------------------------------------------------------------------------

/** A check-in: an old fuse box on the wall with a lever, its lamp green once he has checked in. */
export function drawBsCheckpoint(ctx: Ctx, x: number, floorY: number, stamped: boolean): void {
  const X = Math.round(x);
  const top = floorY - 92;
  rect(ctx, K.ink, X - 2, top + 30, 4, floorY - top - 30); // conduit down to the floor
  rect(ctx, K.ink, X - 11, top - 1, 22, 32);
  rect(ctx, K.iron, X - 10, top, 20, 30);
  rect(ctx, K.ironHi, X - 10, top, 20, 1);
  rect(ctx, K.ink, X - 6, top + 8, 12, 14);
  rect(ctx, stamped ? '#7d7f86' : '#5b5d64', X - 5, top + 9, 10, 12);
  // The lever: down until he checks in, then up.
  rect(ctx, '#c9a04a', X + 5, stamped ? top + 4 : top + 16, 6, 3);
  rect(ctx, K.ink, X - 3, top - 6, 6, 5);
  rect(ctx, stamped ? K.green : '#3a3f48', X - 2, top - 5, 4, 3);
}

/** The cellar behind a scene, with the floor at floorY. */
export function drawBsBackdrop(ctx: Ctx, floorY: number, rough = false): void {
  const tile = pack('bs-stone');
  for (let x = 0; x < W; x += 64) for (let y = -16; y < floorY; y += 64) put(ctx, tile, x, y);
  rect(ctx, rough ? K.rough : K.wall, 0, 0, W, floorY);
  rect(ctx, K.dark, 0, floorY, W, VIEW.height - floorY);
  const strip = pack('bs-tier');
  for (let x = 0; x < W; x += strip.width / ART) put(ctx, strip, x, floorY);
  rect(ctx, K.rim, 0, floorY, W, 1);
}
