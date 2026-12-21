// The basement below (Level 9): stone foundation walls, old equipment shelves,
// pipe runs, caged utility lamps, two service lifts, steam vents, service
// hatches, then rough stone and the Brassman's chamber: side tiers, the
// catwalk, the copper-rimmed arch and the Brassman. (The 1958 device is not
// down here: it stays in the classroom, Nick, Dec 12.) The stone, shelves, pipes, lamps,
// arch, tiers, catwalk, hatch, capsule and the
// Brassman's poses are the Level 9 sprite pack's frames, cut at art density by
// scripts/cut-level9.py (stamp them with put). What the pack has no art for is
// drawn in code here, in the pack's colours: the steps, the lifts, the hatch's
// open door, the fuse-box check-ins, and the chamber's walls. The fight atlas
// supplies the arena, rocket punch, flying coat and localized title. The
// kick sparks, change puff, crowd movement and life bars are drawn here.
//
// No hazard gives a warning: a hatch does not rattle before it opens, a vent
// gives nothing away, and the Brassman's windup is its only
// tell: no warning icon, floor arrow or target mark.

import { BASEMENT_ANCHORS } from './basementpack';
import { PIPE, SHELF } from './basement';
import { brassDown, brassFightPose, brassPose, type BrassFightPose } from './brass';
import { BRASS_HITS, BRASS_TIME, capsuleRect, fightIntro, onChamberFloor } from './brassfight';
import { SURGE, surgeRect } from './surges';
import { drawText, textWidth } from './font';
import { doorRect, LOCKER, type Level, type LockerDoorDef, type TopDef } from './level';
import { pack } from './pack';
import { rect, type Ctx } from './palette';
import { ART, blank, put, put1, sprite, poly } from './pix';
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
  green: '#5fe08a',
  amber: '#f0b040',
} as const;

function on(x: number, w: number): boolean {
  return x < W + 8 && x + w > -8;
}

function wrap(x: number, period: number): number {
  return ((x % period) + period) % period;
}

// One large wall texture at art density. The stones wrap across both sides of the
// image, and staggered courses avoid the black square seams in the old 64px atlas.
const WALL_ART = 512;
const WALL_STEP = WALL_ART / ART;
function cellarWall(): ReturnType<typeof pack> {
  return sprite('basement:seamless-wall-v1', () => {
    const g = blank(WALL_ART, WALL_ART);
    rect(g, '#332b25', 0, 0, WALL_ART, WALL_ART);
    let seed = 9327;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const shades = ['#746555', '#7f7060', '#8a7965', '#716457', '#887862', '#766c60'];
    const heights = [39, 29, 42, 35, 37, 23, 42, 31, 38, 33, 42, 31, 38, 52];
    let y = 0;
    for (const height of heights) {
      const start = -Math.floor(random() * 46 + 15);
      let x = start;
      while (x < start + WALL_ART) {
        const width = Math.min(start + WALL_ART - x, 34 + Math.floor(random() * 65));
        const h = height - 3;
        const cut = Math.min(8, Math.max(2, Math.floor(width / 6)));
        const color = shades[Math.floor(random() * shades.length)]!;
        const top = 2 + Math.round(random() * 4);
        for (const dx of [-WALL_ART, 0, WALL_ART]) {
          const l = x + dx + 2, rr = x + dx + width - 2, t = y + top, b = y + h;
          if (rr <= l + 4 || b <= t + 4) continue;
          const c = Math.min(cut, Math.floor((rr - l) / 3));
          poly(g, '#4a4036', [[l,t+c],[l+c,t],[rr-c,t+1],[rr,t+c],[rr-1,b-c],[rr-c,b],[l+c,b-1],[l,b-c]]);
          poly(g, color, [[l+2,t+c],[l+c,t+2],[rr-c,t+3],[rr-2,t+c],[rr-3,b-c-1],[rr-c,b-4],[l+c,b-4],[l+2,b-c]]);
          poly(g, '#998676', [[l+c,t+3],[rr-c,t+4],[rr-c-3,t+6],[l+c+2,t+6],[l+3,t+c+3]]);
          poly(g, '#605247', [[l+3,b-c-1],[l+c,b-5],[rr-c,b-4],[rr-3,b-c-1],[rr-c,b-2],[l+c,b-2]]);
          rect(g, 'rgba(42, 32, 25, .19)', l+c+2, t+Math.floor(h/2), Math.max(2, Math.floor((rr-l)/3)), 1);
        }
        x += width;
      }
      y += height;
    }
    return g;
  });
}

function drawStoneWall(ctx: Ctx, camX: number, floorY: number): void {
  const tile = cellarWall();
  for (let x = -wrap(camX, WALL_STEP); x < W; x += WALL_STEP)
    for (let y = -16; y < floorY; y += WALL_STEP) put(ctx, tile, x, y);
}

/** A block of stone with a bright rim along its top: the landing, the sill. */
function stoneBlock(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  const X = Math.round(x);
  const tile = cellarWall();
  ctx.save();
  ctx.beginPath();
  ctx.rect(X, y, w, h);
  ctx.clip();
  for (let tx = 0; tx < w; tx += WALL_STEP) for (let ty = 0; ty < h; ty += WALL_STEP) put(ctx, tile, X + tx, y + ty);
  ctx.restore();
  rect(ctx, 'rgba(20, 12, 6, 0.25)', X, y, w, h);
  rect(ctx, K.ink, X - 1, y - 1, w + 2, 1);
  rect(ctx, K.ink, X - 1, y, 1, h);
  rect(ctx, K.ink, X + w, y, 1, h);
  rect(ctx, K.rim, X, y, w, 2);
}

/** A cached, pixel-stepped elliptical light pool. Its alpha tapers to zero
 * at the edge rather than lighting a rectangular patch of the wall or hazard.
 * The same bitmap is reused at every fixture and on every frame. */
function lightPool(ctx: Ctx, x: number, y: number, rx: number, ry: number, rgb: string, peak: number): void {
  const art = sprite(`basement:glow:${rx}:${ry}:${rgb}:${peak}`, () => {
    const g = blank(rx * 2 + 1, ry * 2 + 1);
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        const d = Math.hypot(dx / rx, dy / ry);
        if (d >= 1) continue;
        // Eight discrete levels, with a broad centre and a transparent outer ring.
        const band = Math.round(8 * (1 - d) ** 1.35);
        if (band > 0) rect(g, `rgba(${rgb}, ${(peak * band / 8).toFixed(3)})`, dx + rx, dy + ry, 1, 1);
      }
    }
    return g;
  });
  put1(ctx, art, Math.round(x) - rx, Math.round(y) - ry);
}

/** Warm pool for both the game wall and the cellar cutscene. */
export function drawCellarGlow(ctx: Ctx, x: number, y: number, scale = 1): void {
  lightPool(ctx, x, y, Math.round(40 * scale), Math.round(45 * scale), '255, 196, 110', 0.34);
}

// ---- Room ---------------------------------------------------------------------------------

/** The stone walls, lamps, the stairs he came down, the shelves behind play, and the chamber's back wall and arch. */
export function drawBsWall(f: Frame): void {
  const { ctx, level, camX, state } = f;
  const d = level.basement;
  if (!d) return;
  const floorY = level.floorY;
  drawStoneWall(ctx, camX, floorY);
  rect(ctx, K.wall, 0, 0, W, floorY);
  // Further in, the stone is older and darker.
  const rough = d.roughFrom - camX;
  if (rough < W) rect(ctx, K.rough, Math.max(0, rough), 0, W - Math.max(0, rough), floorY);
  // The old stairs he came down, at the very start: the opening's staircase, coming down from past the left edge.
  drawBsStairs(ctx, d.steps - camX, floorY);
  // Caged lamps, and their warm pool on the wall.
  const lamp = pack('bs-lamp');
  for (const lx of d.lamps) {
    const x = lx - camX;
    if (!on(x - 40, 80)) continue;
    drawCellarGlow(ctx, x, 64);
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

/** The basement stairs: the opening cutscene's look (stone treads with a pale nosing, a turned-post balustrade). */
const STAIR = { steps: 11, tread: 18, drop: 12, foot: 116, rail: 15 } as const;
const STAIR_K = { under: '#2b2421', riser: '#6b5a4d', riserLo: '#52473f', tread: '#95755a', nose: '#c9ac87', post: '#38323a', postHi: '#8b786b', rail: '#6b584d' } as const;

/**
 * The flight he came down, top left to bottom right like the opening's, its foot on the floor `STAIR.foot` px right
 * of x. It is scenery: nothing on it can be stood on, so its treads have no bright rim.
 */
function drawBsStairs(ctx: Ctx, x: number, floorY: number): void {
  const { steps, tread, drop, foot, rail } = STAIR;
  const footX = Math.round(x + foot);
  const left = footX - steps * tread;
  if (!on(left - 4, steps * tread + 12)) return;
  // The dark under the flight, down to the floor.
  ctx.fillStyle = STAIR_K.under;
  ctx.beginPath();
  ctx.moveTo(left - 40, floorY - steps * drop);
  ctx.lineTo(left, floorY - steps * drop);
  ctx.lineTo(footX, floorY - drop);
  ctx.lineTo(footX, floorY);
  ctx.lineTo(left - 40, floorY);
  ctx.closePath();
  ctx.fill();
  // The treads, top one first. Tread i's top is (steps - i) drops above the floor.
  for (let i = 0; i < steps; i++) {
    const tx = left + i * tread;
    const ty = floorY - (steps - i) * drop;
    rect(ctx, K.ink, tx - 1, ty - 1, tread + 3, drop + 2);
    rect(ctx, STAIR_K.riser, tx, ty, tread + 1, drop);
    rect(ctx, STAIR_K.tread, tx, ty, tread + 1, 3);
    rect(ctx, STAIR_K.nose, tx, ty, tread + 1, 1);
    // Mortar between the riser's stones.
    rect(ctx, STAIR_K.riserLo, tx, ty + 7, tread + 1, 1);
    rect(ctx, STAIR_K.riserLo, tx + ((i * 7) % 11) + 3, ty + 3, 1, 4);
  }
  // The balustrade: a baluster on every tread and a handrail `rail` px over the nosings.
  for (let i = 0; i < steps; i++) {
    const bx = left + i * tread + tread / 2;
    const top = floorY - (steps - i) * drop;
    const railY = top - rail + drop / 2;
    rect(ctx, STAIR_K.post, Math.round(bx), railY, 2, top - railY);
    rect(ctx, STAIR_K.postHi, Math.round(bx), railY, 1, top - railY);
  }
  for (let px = left - 4; px < footX; px++) {
    const y = Math.round(floorY - steps * drop - rail + ((px - left) * drop) / tread);
    rect(ctx, K.ink, px, y - 1, 1, 4);
    rect(ctx, STAIR_K.rail, px, y, 1, 2);
    rect(ctx, STAIR_K.postHi, px, y, 1, 1);
  }
  // The newel post at the foot, with its cap.
  const ny = floorY - drop - rail - 4;
  rect(ctx, K.ink, footX - 3, ny - 1, 7, floorY - drop - ny + 1);
  rect(ctx, STAIR_K.post, footX - 2, ny, 5, floorY - drop - ny);
  rect(ctx, STAIR_K.postHi, footX - 2, ny, 1, floorY - drop - ny);
  rect(ctx, K.ink, footX - 4, ny - 4, 9, 4);
  rect(ctx, STAIR_K.postHi, footX - 3, ny - 3, 7, 2);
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
    const x = Math.round(brass.room.from + brass.floor.from - camX);
    const w = brass.floor.to - brass.floor.from;
    if (on(x, w)) stampStrip(ctx, pack('bs-arena-mat'), x, floorY + 1, w);
  }
  rect(ctx, K.rim, 0, floorY, W, 1);
}

function stampStrip(ctx: Ctx, tile: ReturnType<typeof pack>, x: number, y: number, width: number): void {
  const step = tile.width / ART;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, tile.height / ART);
  ctx.clip();
  for (let sx = x; sx < x + width; sx += step) {
    if (on(sx, step)) put(ctx, tile, sx, y);
  }
  ctx.restore();
}

/** Three rows of cheering Staticlings, flanked by the Brassman's banners and lights. */
function drawArena(ctx: Ctx, left: number, wide: number, floorY: number, state: SimState): void {
  const L = Math.round(left);
  rect(ctx, 'rgba(6, 4, 10, 0.55)', L, 0, wide, floorY);
  const b = state.brass;
  const cheer = !!b && b.kick > 0 && b.kickHit;
  const fight = !!b && b.intro >= 0;
  const standsY = floorY - 105;
  ctx.save();
  ctx.globalAlpha *= 0.72;
  stampStrip(ctx, pack('bs-arena-stands'), L + 8, standsY, wide - 16);
  const fan = pack('bs-arena-crowd');
  const jumping = pack('bs-arena-cheer');
  for (let row = 0; row < 3; row++) {
    const seat = standsY + 5 + row * 15;
    for (let cx = 20 + (row % 2) * 9; cx < wide - 20; cx += 18) {
      if (Math.abs(cx - wide / 2) < 46 || !on(L + cx - 5, 10)) continue;
      const bounce = fight ? (cheer ? 4 + ((cx + row) % 3) : Math.round(Math.abs(Math.sin(state.tick * 0.12 + cx * 0.3 + row)) * 2)) : 0;
      put(ctx, fight && (cheer || bounce === 2) ? jumping : fan, L + cx - 5, seat - 9 - bounce);
    }
  }
  ctx.restore();
  const banner = pack('bs-arena-banner');
  for (const bx of [44, wide - 76]) {
    const x = L + bx;
    rect(ctx, K.ink, x + 5, 0, 1, 30);
    rect(ctx, K.ink, x + 25, 0, 1, 30);
    put(ctx, banner, x, 30);
  }
  // The light cones animate independently of their fixtures.
  const lamp = pack('bs-arena-light');
  ctx.fillStyle = 'rgba(255, 236, 190, 0.09)';
  for (const [from, to, flip] of [[35, 300, false], [wide - 35, 180, true]] as const) {
    ctx.beginPath();
    ctx.moveTo(L + from - 3, 21);
    ctx.lineTo(L + from + 3, 21);
    ctx.lineTo(L + to + 50, floorY);
    ctx.lineTo(L + to - 50, floorY);
    ctx.closePath();
    ctx.fill();
    put(ctx, lamp, L + from - 8, 5, flip);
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
    // Hung from the ceiling on two iron rods, like the lifts' chains.
    const X = Math.round(x);
    for (const rx of [X + 10, X + t.w - 14]) {
      rect(ctx, K.ink, rx - 1, 0, 6, t.y - A.catwalk.deck + 4);
      rect(ctx, K.iron, rx, 0, 4, t.y - A.catwalk.deck + 4);
      rect(ctx, K.ironHi, rx, 0, 1, t.y - A.catwalk.deck + 4);
    }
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
export function brassPoseNow(state: SimState, level: Level, tune: Tunables): BrassFightPose | 'stand' | 'scrape' | 'turn' {
  const b = state.brass;
  if (!b) return 'stand';
  switch (b.phase) {
    case 'windup':
    case 'punch':
    case 'recover':
    case 'reel':
      return b.phase;
    case 'down': // drawBsFront draws the separate knockout frame.
      return 'stand';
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
  rect(ctx, K.ink, X - 3, Y - 1, 7, 3);
  rect(ctx, K.ink, X - 1, Y - 3, 3, 7);
  rect(ctx, colour, X - 2, Y, 5, 1);
  rect(ctx, colour, X, Y - 2, 1, 5);
  rect(ctx, colour, X - 1, Y - 1, 3, 3);
}

/** Stars circling over its head while it is stunned against the wall or reels from a kick. */
function dazedStars(ctx: Ctx, cx: number, topY: number, tick: number): void {
  for (let i = 0; i < 4; i++) {
    const a = tick * 0.12 + (i * Math.PI * 2) / 4;
    const x = cx + Math.cos(a) * 16;
    const y = topY - 8 + Math.sin(a) * 4;
    star(ctx, x, y, Math.sin(a) > 0 ? K.amber : '#fff3c4');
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
  drawSurges(ctx, state, camX, alpha);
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
  } else if (on(cx - 64, 128)) {
    // Kicked, it shudders a pixel each way. It faces him even as it is knocked back.
    const shake = b.phase === 'reel' ? (b.t % 4 < 2 ? 1 : -1) : 0;
    const pose = brassPoseNow(state, level, tune);
    if (pose === 'stand' || pose === 'turn' || pose === 'scrape') {
      brassPose(ctx, pose, cx + shake, floorY, b.dir, b.capsule === 'chest');
    } else {
      brassFightPose(ctx, pose, cx + shake, floorY, b.dir, b.capsule === 'chest');
    }
    // Stunned against the stone, and reeling from a kick: stars round its head.
    if (b.phase === 'reel' || b.phase === 'recover') dazedStars(ctx, cx + shake, floorY - def.h, b.t);
  }
  // His heel on its brass.
  if (b.kick > 0 && b.kick <= frames(BRASS_TIME.kickPose) - 2) {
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
    } else lightPool(ctx, px + r.w / 2, r.y + r.h / 2, 15, 16, '255, 236, 140', 0.5);
    put(ctx, cap, px, py);
  }
}

/**
 * The radiation surges: a crackling green bolt running left along the floor or a top,
 * its bright head in front and a flickering tail of sparks behind. Drawn in
 * code (no art for it yet).
 */
function drawSurges(ctx: Ctx, state: SimState, camX: number, alpha: number): void {
  for (const sg of state.surges) {
    const x = Math.round(sg.prevX + (sg.x - sg.prevX) * alpha - camX);
    if (!on(x - 24, SURGE.w + 48)) continue;
    const r = surgeRect(sg.y, 0);
    const y = r.y;
    const h = r.h;
    const mid = y + h / 2;
    const flick = sg.age % 6 < 3;
    // The glow on the surface under it, and round it.
    lightPool(ctx, x + SURGE.w / 2, sg.y - 1, 23, 3, '95, 224, 138', 0.30);
    lightPool(ctx, x + SURGE.w / 2, mid, 22, 12, '95, 224, 138', 0.48);
    // The body: a zigzag of light, its points jumping each few steps.
    for (let i = 0; i < SURGE.w; i += 3) {
      const k = (i / 3 + Math.floor(sg.age / 3)) % 4;
      const dy = k === 0 ? -3 : k === 1 ? 0 : k === 2 ? 3 : 0;
      rect(ctx, K.green, x + i, mid - 2 + dy, 3, 4);
      rect(ctx, '#d8ffe4', x + i, mid - 1 + dy, 3, 2);
    }
    // The head: a bright knot at the front.
    rect(ctx, K.green, x - 2, mid - 4, 7, 8);
    rect(ctx, '#f4fff6', x - 1, mid - 2, 5, 4);
    // Sparks thrown off behind.
    for (let n = 0; n < 4; n++) {
      const sx = x + SURGE.w + 2 + ((sg.age * 3 + n * 7) % 16);
      const sy = mid + (((sg.age + n * 5) % 7) - 3) * 2;
      if ((n + (flick ? 0 : 1)) % 2 === 0) rect(ctx, '#d8ffe4', sx, sy, 2, 2);
      else rect(ctx, 'rgba(95, 224, 138, 0.7)', sx, sy, 1, 1);
    }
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
  drawStoneWall(ctx, 0, floorY);
  rect(ctx, rough ? K.rough : K.wall, 0, 0, W, floorY);
  rect(ctx, K.dark, 0, floorY, W, VIEW.height - floorY);
  const strip = pack('bs-tier');
  for (let x = 0; x < W; x += strip.width / ART) put(ctx, strip, x, floorY);
  rect(ctx, K.rim, 0, floorY, W, 1);
}

// ---- The fight's overlay --------------------------------------------------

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
function fightTitle(ctx: Ctx, k: number): void {
  const art = pack('bs-fight-en');
  const scale = 1 + (1 - Math.min(1, k / 0.12));
  const w = art.width / ART * scale;
  const h = art.height / ART * scale;
  ctx.save();
  if (k > 0.85) ctx.globalAlpha *= Math.max(0, (1 - k) / 0.15);
  ctx.drawImage(art, Math.round((W - w) / 2), Math.round(92 - h / 2), w, h);
  ctx.restore();
}

/** The puff he changes into his dobok in: grey-white clouds billowing round him, and the lab coat flying off. */
function changePuff(ctx: Ctx, cx: number, feetY: number, k: number, facing: -1 | 1): void {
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
    const coat = pack('dobok-coat');
    const x = cx + facing * (18 + c * 40) - coat.width / 2;
    const y = feetY - 56 - c * 50;
    put1(ctx, coat, x, y, facing === -1);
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
    changePuff(ctx, px + tune.playerWidth / 2 - camX, p.y + tune.playerHeight, b.intro / b.fightAt, p.facing);
  }
  if (b.capsule === 'carried') return;
  // The life bars: his on the left, the Brassman's on the right.
  const armor = state.goggles.worn;
  lifeBar(ctx, BAR.edge, words.fight.zorn, tune.health, state.mode === 'play' ? state.hp : 0, false, armor);
  lifeBar(ctx, W - BAR.edge - BAR.w, words.fight.brass, BRASS_HITS, BRASS_HITS - b.hits, true, false);
  if (b.intro >= b.fightAt && b.intro < b.introLen) fightTitle(ctx, (b.intro - b.fightAt) / (b.introLen - b.fightAt));
}
