// The basement below (Level 9): stone foundation walls, old equipment shelves,
// pipe runs, caged utility lamps, two service lifts, steam vents, service
// hatches, then rough stone and the Brassman's chamber: side tiers, the
// catwalk, the copper-rimmed arch and the Brassman. (The 1958 device is not
// down here: it stays in the classroom, Nick, Dec 12.) The stone, shelves, pipes, lamps,
// arch, tiers, catwalk, hatch, capsule and the
// Brassman's poses are the Level 9 sprite pack's frames, cut at art density by
// scripts/cut-level9.py (stamp them with put). What the pack has no art for is
// drawn in code here, in the pack's colours: the steps, the lifts, the hatch's
// open door, the fuse-box check-ins, the chamber's walls, and (Dec 14, CODE
// STAND-INS until ChatGPT's art for prompts #38-#42 arrives) the arena dressing
// (stands, crowd, banners, spotlights, the ring mat), the rocket fist, the
// kick sparks, the dobok-change puff, FIGHT! and the two life bars. All of it
// is original art for the fictional Fair Verona High School.
//
// No hazard gives a warning: a hatch does not rattle before it opens, a vent
// gives nothing away, and the Brassman's windup (its own lean pose) is its only
// tell: no warning icon, floor arrow or target mark.

import { BASEMENT_ANCHORS } from './basementpack';
import { PIPE, SHELF } from './basement';
import { brassDown, brassPose, type BrassPose } from './brass';
import { BRASS_HITS, BRASS_TIME, FIST, capsuleRect, fightIntro, onChamberFloor } from './brassfight';
import { drawText, textWidth } from './font';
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
  // The chamber: its back wall, the arena's stands and lights, the arch, and the wall with the doorway in it.
  const room = d.chamber - camX;
  if (room < W) {
    drawArena(ctx, room, level.width - d.chamber, floorY, state);
    const arch = pack(state.brassWoke ? 'bs-arch-lit' : 'bs-arch-dark');
    const ax = d.arch - camX - arch.width / ART / 2;
    if (on(ax, arch.width / ART)) put(ctx, arch, ax, floorY - arch.height / ART + 2);
    // The chamber door: a stone jamb from the ceiling to the top of the doorway over the sill.
    const doorTop = floorY - 52 - 78;
    stoneBlock(ctx, room - 10, 0, 26, doorTop);
    rect(ctx, K.copper, Math.round(room - 10), doorTop - 3, 26, 3);
  }
  // The far wall of the chamber, at the level's right edge.
  const end = level.width - camX;
  if (end < W + 20) stoneBlock(ctx, end - 12, 0, 12, floorY);
}

/** The stone floor: the pack's ledge stone along the line he walks on, the dark below. In the arena, the ring mat. */
export function drawBsFloor(ctx: Ctx, level: Level, camX: number): void {
  const floorY = level.floorY;
  rect(ctx, K.dark, 0, floorY, W, VIEW.height - floorY);
  const strip = pack('bs-tier');
  const step = strip.width / ART;
  for (let x = -wrap(camX, step); x < W; x += step) put(ctx, strip, x, floorY);
  rect(ctx, 'rgba(0, 0, 0, 0.3)', 0, floorY + 2, W, VIEW.height - floorY);
  const brass = level.brass;
  if (brass) {
    // The ring mat between the side tiers: deep red, a white boundary line, a gold centre circle seen edge-on.
    const x = Math.round(brass.room.from + brass.floor.from - camX);
    const w = brass.floor.to - brass.floor.from;
    if (on(x, w)) {
      rect(ctx, ARENA.mat, x, floorY + 1, w, 14);
      rect(ctx, ARENA.matLo, x, floorY + 15, w, 3);
      rect(ctx, ARENA.line, x + 6, floorY + 3, w - 12, 1);
      rect(ctx, ARENA.line, x + 6, floorY + 12, w - 12, 1);
      const mid = x + Math.round(w / 2);
      rect(ctx, ARENA.gold, mid - 24, floorY + 6, 48, 1);
      rect(ctx, ARENA.gold, mid - 30, floorY + 8, 60, 1);
      rect(ctx, ARENA.gold, mid - 24, floorY + 10, 48, 1);
    }
  }
  rect(ctx, K.rim, 0, floorY, W, 1);
}

/** The arena's colours (code stand-ins). */
const ARENA = {
  back: 'rgba(6, 4, 10, 0.55)',
  bench: '#3b2a22',
  benchHi: '#6a4c38',
  benchLo: '#1d140f',
  banner: '#b3121b',
  bannerHi: '#e43a2c',
  gold: '#e8b947',
  mat: '#7d1016',
  matLo: '#4a080c',
  line: '#f1e6d8',
  beam: 'rgba(255, 236, 190, 0.09)',
  crowd: ['#7fd8ff', '#9ee7ff', '#5fc2f0'] as const,
} as const;

/**
 * The arena's back: three rows of stands packed with cheering Staticlings, two red banners, two spotlights.
 * `left` is the chamber's left wall on screen, `wide` its width. The crowd jumps when a kick lands.
 */
function drawArena(ctx: Ctx, left: number, wide: number, floorY: number, state: SimState): void {
  const L = Math.round(left);
  rect(ctx, ARENA.back, L, 0, wide, floorY);
  const b = state.brass;
  const cheer = !!b && b.kick > 0 && b.kickHit;
  const fight = !!b && b.intro >= 0;
  // Stands: three stepped rows, the lowest just over the side tiers.
  for (let row = 0; row < 3; row++) {
    const y = floorY - 64 - row * 26;
    rect(ctx, ARENA.benchLo, L + 8, y, wide - 16, 26);
    rect(ctx, ARENA.bench, L + 8, y + 18, wide - 16, 6);
    rect(ctx, ARENA.benchHi, L + 8, y + 18, wide - 16, 1);
    // The crowd: a Staticling every 18 px, staggered by row; they bounce in time, and leap on a kick.
    for (let cx = 20 + (row % 2) * 9; cx < wide - 20; cx += 18) {
      if (Math.abs(cx - 240) < 46) continue; // the arch stands in front of the middle
      const k = (cx * 7 + row * 13) % 3;
      const bounce = fight ? (cheer ? 4 + ((cx + row) % 3) : Math.round(Math.abs(Math.sin(state.tick * 0.12 + cx * 0.3 + row)) * 2)) : 0;
      const sx = L + cx;
      const sy = y + 8 - bounce;
      rect(ctx, K.ink, sx - 5, sy - 1, 11, 11);
      rect(ctx, ARENA.crowd[k]!, sx - 4, sy, 9, 9);
      rect(ctx, '#e8fbff', sx - 3, sy + 1, 3, 1);
      rect(ctx, K.ink, sx - 2, sy + 4, 1, 2);
      rect(ctx, K.ink, sx + 2, sy + 4, 1, 2);
      if (fight && (cheer || (cx + row * 5) % 4 === 0)) {
        // Arms up.
        rect(ctx, ARENA.crowd[k]!, sx - 6, sy - 4 + (state.tick >> 3) % 2, 1, 4);
        rect(ctx, ARENA.crowd[k]!, sx + 6, sy - 4 + ((state.tick >> 3) + 1) % 2, 1, 4);
      }
    }
  }
  // Two red banners hung on cords from the ceiling, gold-trimmed, below the life bars.
  for (const bx of [44, wide - 76]) {
    const X = L + bx;
    const T = 30;
    rect(ctx, K.ink, X + 4, 0, 1, T);
    rect(ctx, K.ink, X + 27, 0, 1, T);
    rect(ctx, K.ink, X - 1, T - 1, 34, 41);
    rect(ctx, ARENA.banner, X, T, 32, 38);
    rect(ctx, ARENA.bannerHi, X, T, 32, 3);
    rect(ctx, ARENA.gold, X, T + 34, 32, 2);
    rect(ctx, ARENA.gold, X + 10, T + 12, 12, 12);
    rect(ctx, ARENA.banner, X + 13, T + 15, 6, 6);
    // A swallowtail.
    rect(ctx, K.ink, X + 14, T + 38, 4, 3);
  }
  // Spotlights from the top corners, crossing over the ring.
  ctx.fillStyle = ARENA.beam;
  for (const [from, to] of [[40, 300], [wide - 40, 180]] as const) {
    ctx.beginPath();
    ctx.moveTo(L + from - 6, 0);
    ctx.lineTo(L + from + 6, 0);
    ctx.lineTo(L + to + 50, floorY);
    ctx.lineTo(L + to - 50, floorY);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * A service lift (art 37): a steel platform with a low guard rail, 64 x 8, its deck 4 px below the top of the art,
 * hung from two chains (a 4 x 16 link repeated) up past the top of the view.
 */
function drawLift(ctx: Ctx, x: number, y: number, w: number): void {
  const X = Math.round(x);
  const Y = Math.round(y);
  const chain = pack('bs-kit-lift-chain');
  for (const cx of [X + 1, X + w - 5]) for (let cy = Y - 4 - 16; cy > -16; cy -= 16) put(ctx, chain, cx, cy);
  put(ctx, pack('bs-kit-lift-platform'), X, Y - LIFT_DECK);
}
const LIFT_DECK = 4;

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
    case 'windup':
      return 'lean';
    case 'punch':
      return Math.floor(b.t / 6) % 2 === 0 ? 'dash0' : 'dash1';
    case 'recover':
    case 'reel':
    case 'down': // drawn laid flat (drawBsFront): this is for tests only
      return 'recover';
    case 'stalk':
      // Stomping at him: the scrape and the stand, in turn.
      return Math.floor(b.t / 14) % 2 === 0 ? 'turn' : 'stand';
    case 'idle': {
      if (!state.brassWoke) return 'stand';
      const waiting = b.t >= frames(BRASS_TIME.idle) && !onChamberFloor(state, level, tune);
      return waiting && Math.floor(b.t / 50) % 3 === 2 ? 'scrape' : 'turn';
    }
  }
}

/** A little four-point star. */
function star(ctx: Ctx, x: number, y: number, colour: string): void {
  const X = Math.round(x);
  const Y = Math.round(y);
  rect(ctx, colour, X - 1, Y, 3, 1);
  rect(ctx, colour, X, Y - 1, 1, 3);
}

/** Stars circling over its head while it reels from a kick. */
function dazedStars(ctx: Ctx, cx: number, topY: number, tick: number): void {
  for (let i = 0; i < 3; i++) {
    const a = tick * 0.12 + (i * Math.PI * 2) / 3;
    const x = cx + Math.cos(a) * 13;
    const y = topY - 5 + Math.sin(a) * 3;
    star(ctx, x, y, Math.sin(a) > 0 ? K.amber : '#fff3c4');
  }
}

const FIST_ART = { brass: '#c9a04a', hi: '#ecd08a', lo: '#8a6a2c', flame: '#ff8a1e', flameHi: '#ffe066' } as const;

/**
 * The rocket fist (CODE STAND-IN, prompt #40): its forearm out straight from the shoulder to a big brass fist in
 * the hurt box, a flame jetting back from the wrist while it flies; still out, smoking, while it recovers.
 */
function drawFist(ctx: Ctx, def: { w: number }, bx: number, floorY: number, dir: -1 | 1, flying: boolean, t: number): void {
  const front = dir === 1 ? bx + def.w : bx;
  const fx = dir === 1 ? front + FIST.w : front - FIST.w; // the fist's far edge
  const cy = floorY - (FIST.top + FIST.bottom) / 2;
  const armFrom = dir === 1 ? front - 10 : front + 10;
  const ax = Math.min(armFrom, fx);
  // Forearm.
  rect(ctx, K.ink, Math.round(ax), Math.round(cy - 4), Math.round(Math.abs(fx - armFrom)), 8);
  rect(ctx, FIST_ART.lo, Math.round(ax), Math.round(cy - 3), Math.round(Math.abs(fx - armFrom)), 6);
  rect(ctx, FIST_ART.brass, Math.round(ax), Math.round(cy - 3), Math.round(Math.abs(fx - armFrom)), 3);
  // The fist: knuckles forward.
  const kx = dir === 1 ? fx - 12 : fx;
  rect(ctx, K.ink, Math.round(kx) - 1, Math.round(cy - 7), 14, 14);
  rect(ctx, FIST_ART.brass, Math.round(kx), Math.round(cy - 6), 12, 12);
  rect(ctx, FIST_ART.hi, Math.round(kx) + 1, Math.round(cy - 6), 10, 2);
  rect(ctx, FIST_ART.lo, Math.round(kx), Math.round(cy + 4), 12, 2);
  for (let i = 0; i < 3; i++) rect(ctx, K.ink, Math.round(dir === 1 ? kx + 9 : kx + 2), Math.round(cy - 4 + i * 3), 1, 2);
  if (flying) {
    // The rocket: a flame from the wrist, back past its body.
    const len = 14 + (t % 4) * 2;
    const wx = dir === 1 ? kx - 2 : kx + 14;
    const tip = wx - dir * len;
    const fx0 = Math.min(wx, tip);
    rect(ctx, FIST_ART.flame, Math.round(fx0), Math.round(cy - 3), len, 6);
    rect(ctx, FIST_ART.flameHi, Math.round(dir === 1 ? wx - len / 2 : wx), Math.round(cy - 1), Math.round(len / 2), 2);
  } else if (t % 20 < 12) {
    // A wisp of smoke off the knuckles.
    rect(ctx, 'rgba(230, 230, 230, 0.5)', Math.round(kx + 3), Math.round(cy - 12 - (t % 20) / 3), 5, 4);
  }
}

/** Where his heel meets brass: a starburst when the kick lands, a small grey spark when it is blocked. */
function drawKickSpark(ctx: Ctx, x: number, y: number, hit: boolean, t: number): void {
  const X = Math.round(x);
  const Y = Math.round(y);
  if (!hit) {
    for (const [dx, dy] of [[-4, -3], [4, -3], [0, -5], [-3, 3], [3, 3]] as const) rect(ctx, '#d8dde4', X + dx * (1 + t / 8), Y + dy * (1 + t / 8), 2, 2);
    return;
  }
  const r = 6 + t;
  rect(ctx, K.ink, X - r - 1, Y - 2, r * 2 + 2, 5);
  rect(ctx, K.ink, X - 2, Y - r - 1, 5, r * 2 + 2);
  rect(ctx, '#fff3c4', X - r, Y - 1, r * 2, 3);
  rect(ctx, '#fff3c4', X - 1, Y - r, 3, r * 2);
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    for (let i = 2; i < r - 2; i++) rect(ctx, K.amber, X + dx * i, Y + dy * i, 2, 2);
  }
  rect(ctx, '#ffffff', X - 3, Y - 3, 7, 7);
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
    // Knocked flat on its back, its head the way the last kick sent it.
    if (on(cx - 90, 180)) {
      const feet = b.dir === 1 ? x - camX + 4 : x - camX + def.w - 4;
      // Now and then an arm twitches up.
      brassDown(ctx, feet, floorY, b.dir, b.capsule === 'chest', b.t > frames(BRASS_TIME.fall) && Math.floor(b.t / 20) % 6 === 5);
    }
  } else if (on(cx - 60, 120)) {
    // Kicked, it shudders a pixel each way. It faces him even as it is knocked back.
    const shake = b.phase === 'reel' ? (b.t % 4 < 2 ? 1 : -1) : 0;
    const facing = b.phase === 'reel' ? ((-b.dir) as -1 | 1) : b.dir;
    brassPose(ctx, brassPoseNow(state, level, tune), cx + shake, floorY, facing, b.capsule === 'chest');
    if (b.phase === 'punch' || b.phase === 'recover') drawFist(ctx, def, x - camX, floorY, b.dir, b.phase === 'punch', b.t);
    if (b.phase === 'reel') dazedStars(ctx, cx + shake, floorY - def.h, b.t);
  }
  // His heel on its brass.
  if (b.kick > 0) {
    const p = state.player;
    const px = p.prevX + (p.x - p.prevX) * alpha;
    const toward = px + tune.playerWidth / 2 < x + def.w / 2 ? 1 : -1;
    const sx = toward === 1 ? x - camX : x + def.w - camX;
    // At his hip's height: the kicking leg is out straight from it.
    const hipY = Math.min(floorY - 20, p.prevY + (p.y - p.prevY) * alpha + 30);
    drawKickSpark(ctx, sx, hipY, b.kickHit, frames(BRASS_TIME.kickPose) - b.kick);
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

/** The fight's overlay (the change puff, FIGHT!, the life bars), and the capsule he carries, held up over his head. */
export function drawBsOver(f: Frame): void {
  drawFightOverlay(f);
  const { ctx, state, camX, alpha, tune } = f;
  if (state.brass?.capsule !== 'carried' || state.mode !== 'play') return;
  const p = state.player;
  const x = p.prevX + (p.x - p.prevX) * alpha - camX + tune.playerWidth / 2;
  const y = p.prevY + (p.y - p.prevY) * alpha;
  const cap = pack('bs-capsule');
  put(ctx, cap, x - cap.width / ART / 2, y - cap.height / ART - 2);
}

// ---- Check-ins ----------------------------------------------------------------------------

/**
 * A check-in: an old fuse box on the wall (art 37), 24 x 40, its lever down and lamp dark until he checks in, then
 * the lever up and the lamp green. Its conduit carries on down to the floor in code.
 */
export function drawBsCheckpoint(ctx: Ctx, x: number, floorY: number, stamped: boolean): void {
  const X = Math.round(x);
  const top = floorY - 98;
  rect(ctx, K.ink, X - 7, top + 39, 5, floorY - top - 39);
  rect(ctx, K.iron, X - 6, top + 39, 3, floorY - top - 39);
  put(ctx, pack(stamped ? 'bs-kit-fuse-box-on' : 'bs-kit-fuse-box-off'), X - 12, top);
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

// ---- The fight's overlay (CODE STAND-INS until prompts #38 and #42 are drawn) ------------------------------------

const BAR = { y: 13, h: 8, w: 170, edge: 12 } as const;
const BAR_ART = { frame: '#120d0a', empty: '#5a0d12', fill: '#f6d743', fillHi: '#fff4a8', fillLo: '#c79a1c', lost: '#d5352b', armor: '#5fb8ff', label: '#fff3e0' } as const;

/** A fighting-game life bar `segs` long with `full` left, filling from the outside in. `right` mirrors it. */
function lifeBar(ctx: Ctx, x: number, label: string, segs: number, full: number, right: boolean, armor: boolean): void {
  const y = BAR.y;
  const lx = right ? x + BAR.w - textWidth(label) : x;
  drawText(ctx, label, lx + 1, y - 10, BAR_ART.frame);
  drawText(ctx, label, lx, y - 11, BAR_ART.label);
  rect(ctx, BAR_ART.frame, x - 2, y - 2, BAR.w + 4, BAR.h + 4);
  rect(ctx, BAR_ART.empty, x, y, BAR.w, BAR.h);
  const segW = BAR.w / segs;
  for (let i = 0; i < segs; i++) {
    // Segment i counts from the outer end: the bar drains towards the outside.
    const sx = right ? x + BAR.w - (i + 1) * segW : x + i * segW;
    const X = Math.round(sx);
    const w = Math.round(sx + segW) - X;
    if (i < full) {
      rect(ctx, BAR_ART.fill, X, y, w, BAR.h);
      rect(ctx, BAR_ART.fillHi, X, y, w, 2);
      rect(ctx, BAR_ART.fillLo, X, y + BAR.h - 2, w, 2);
    }
    if (i > 0) rect(ctx, BAR_ART.frame, right ? X + w - 1 : X, y, 1, BAR.h);
  }
  if (armor) {
    // The Safety Goggles: a blue pip beside the bar.
    const ax = right ? x - 10 : x + BAR.w + 4;
    rect(ctx, BAR_ART.frame, ax - 1, y - 1, 8, BAR.h + 2);
    rect(ctx, BAR_ART.armor, ax, y, 6, BAR.h);
  }
}

/** FIGHT!, slammed in big and red with a dark outline and a hot top edge, leaning forward. `k` runs 0 to 1 while it shows. */
function fightTitle(ctx: Ctx, text: string, k: number): void {
  const slam = Math.min(1, k / 0.12);
  const scale = 6 + (1 - slam) * 6;
  const w = textWidth(text, scale);
  const h = 7 * scale;
  const x = Math.round(W / 2 - w / 2);
  const y = Math.round(92 - h / 2);
  const was = ctx.globalAlpha;
  ctx.globalAlpha = was * (k > 0.85 ? Math.max(0, (1 - k) / 0.15) : 1);
  ctx.save();
  // Lean it forward: an italic slant about its baseline.
  ctx.translate(W / 2, y + h);
  ctx.transform(1, 0, -0.18, 1, 0, 0);
  ctx.translate(-W / 2, -(y + h));
  const o = Math.max(2, Math.round(scale / 3));
  drawText(ctx, text, x + o, y + o + 2, 'rgba(0, 0, 0, 0.6)', scale);
  for (const [dx, dy] of [[-o, 0], [o, 0], [0, -o], [0, o], [-o, -o], [o, -o], [-o, o], [o, o]] as const) drawText(ctx, text, x + dx, y + dy, '#1a0303', scale);
  drawText(ctx, text, x, y, '#c8141a', scale);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, y, W, Math.round(h * 0.38));
  ctx.clip();
  drawText(ctx, text, x, y, '#ff5a2a', scale);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, y + Math.round(h * 0.78), W, h);
  ctx.clip();
  drawText(ctx, text, x, y, '#7a080c', scale);
  ctx.restore();
  ctx.restore();
  ctx.globalAlpha = was;
}

/** The puff he changes into his dobok in: grey-white clouds billowing round him, and the lab coat flying off. */
function changePuff(ctx: Ctx, cx: number, feetY: number, k: number): void {
  const grow = Math.sin(Math.min(1, k) * Math.PI);
  ctx.fillStyle = `rgba(236, 236, 240, ${0.92 * grow})`;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + k * 3;
    const r = 8 + grow * 10;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r * 1.1, feetY - 30 + Math.sin(a) * r * 1.4, 7 + grow * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = `rgba(255, 255, 255, ${grow})`;
  ctx.beginPath();
  ctx.arc(cx, feetY - 30, 12 + grow * 8, 0, Math.PI * 2);
  ctx.fill();
  if (k > 0.45) {
    // The lab coat sails up and away.
    const c = (k - 0.45) / 0.55;
    const X = Math.round(cx + 6 + c * 40);
    const Y = Math.round(feetY - 48 - c * 50);
    rect(ctx, K.ink, X - 1, Y - 1, 14, 18);
    rect(ctx, '#f4f1f6', X, Y, 12, 16);
    rect(ctx, '#c9c4d0', X + 5, Y, 2, 16);
  }
}

function drawFightOverlay(f: Frame): void {
  const { ctx, state, level, camX, tune, words, alpha } = f;
  const def = level.brass;
  const b = state.brass;
  if (!def || !b || b.intro < 0) return;
  const p = state.player;
  if (fightIntro(b) && b.intro < b.fightAt) {
    const px = p.prevX + (p.x - p.prevX) * alpha;
    changePuff(ctx, px + tune.playerWidth / 2 - camX, p.y + tune.playerHeight, b.intro / b.fightAt);
  }
  if (b.capsule === 'carried') return;
  // The life bars: his on the left, the Brassman's on the right.
  const armor = state.goggles.worn;
  lifeBar(ctx, BAR.edge, words.fight.zorn, tune.health, state.mode === 'play' ? state.hp : 0, false, armor);
  lifeBar(ctx, W - BAR.edge - BAR.w, words.fight.brass, BRASS_HITS, BRASS_HITS - b.hits, true, false);
  if (b.intro >= b.fightAt && b.intro < b.introLen) fightTitle(ctx, words.fight.fight, (b.intro - b.fightAt) / (b.introLen - b.fightAt));
}
