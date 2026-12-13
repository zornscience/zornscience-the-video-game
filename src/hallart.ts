// The blue-locker hall: a dropped ceiling of white tiles with recessed lights,
// a white plaster wall over a speckled granite wainscot, long banks of royal
// blue lockers on cream tile plinths, dark wooden classroom doors in granite
// surrounds, sash windows, strings of pennants up by the ceiling, and a pale
// polished terrazzo floor with a grey border along the wall.
//
// Everything in this file is scenery, and all of the building is drawn in
// code as original art. The Level 2 sprite pack supplies what hangs on the
// wall (clock, speakers, pennant, safety signs, the Cardboard Champion); its
// limestone wall, Gothic window and stone floor are not used.
//
// The banks along the wall are closed and never move. They stop short of every
// locker in play, so those always stand against bare wall: render.ts draws
// them on the floor in a brighter blue with a dark outline and a pale cap.

import { brassman } from './brass';
import { HALL_STUDENT_ANCHOR } from './hallstudentspack';
import { drawText, drawTextCentred, textWidth } from './font';
import { HALL_WORDS } from './hall';
import type { ScreenWords } from './labart';
import { LOCKER, type Level, type Rect } from './level';
import { C, rect, type Ctx } from './palette';
import { frameReady, pack, type PackId } from './pack';
import { ART, blank, fitLines, put, put1, px, refit, sprite, wash, type Sprite } from './pix';
import { wetSign } from './props';
import { VIEW } from './tunables';

const W = VIEW.width;

/** The ceiling band across the top of the view, in px. */
export const HALL_CEIL = 20;
/** The floor starts this far behind the line he stands on; the wall and everything against it end there. */
export const HALL_BACK = 6;
/** The granite band along the foot of the wall, in px. */
export const WAINSCOT_H = 38;
/** One wall locker's face, and the tile plinth the bank stands on. */
export const BANK = { w: 10, h: 62, plinth: 4, end: 3 } as const;
const BANK_H = BANK.h + BANK.plinth;
const RECESS_H = 76;

/**
 * Where each frame of the pack sits on its world position: the frame's own
 * anchor pixel, from the pack's manifest. Draw a frame at (x - ax, y - ay).
 */
export const ANCHOR = {
  cart: { x: 31, y: 43 }, // middle of the cart, on the floor
  locker: { x: 11, y: 46 }, // on the floor, 3 px inside the body's left edge
  bench: { x: 23, y: 20 },
  checkpoint: { x: 14, y: 32 },
  exit: { x: 27, y: 65 },
  jar: { x: 7, y: 12 },
  burst: { x: 29, y: 9 }, // under his feet; the cloud trails down and back from here
  pennant: { x: 5, y: 9 }, // the wall bracket
} as const;

const on = (x: number, w: number): boolean => x < W && x + w > 0;
const wrap = (n: number, m: number): number => ((n % m) + m) % m;

/** A repeatable scatter: the same number for the same pixel every time. */
function grain(x: number, y: number, seed: number): number {
  let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(seed, 83492791)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** Flecks of the given colours over a rectangle, `percent` of its pixels. `period` makes the scatter repeat across. */
function flecks(g: Ctx, colours: readonly string[], x0: number, y0: number, w: number, h: number, percent: number, seed: number, period: number): void {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const n = grain(x % period, y, seed);
      if (n % 100 < percent) px(g, colours[(n >>> 8) % colours.length]!, x, y, 1, 1);
    }
  }
}

// ---- Wall and floor, composed once into strips a little wider than the view ----

const WALL_PERIOD = 64;

/** Plaster down to the wainscot, the wainscot, and the dark band at its foot. The ceiling is drawn over the top of it. */
function wallStrip(floorY: number): Sprite {
  return sprite(`hall:wall:${floorY}`, () => {
    const foot = floorY - HALL_BACK;
    const w = W + WALL_PERIOD;
    const g = blank(w, foot);
    const top = foot - WAINSCOT_H;
    px(g, C.plaster, 0, 0, w, top);
    px(g, C.plasterLo, 0, HALL_CEIL, w, 3); // the ceiling's shadow
    px(g, C.plasterLo, 0, top - 1, w, 1);
    px(g, C.granite, 0, top, w, WAINSCOT_H);
    flecks(g, [C.graniteHi, C.graniteHi, C.graniteMid], 0, top + 2, w, WAINSCOT_H - 7, 20, 1, WALL_PERIOD);
    flecks(g, [C.graniteLo], 0, top + 2, w, WAINSCOT_H - 7, 2, 5, WALL_PERIOD);
    for (let x = 0; x < w; x += WALL_PERIOD / 2) px(g, C.graniteLo, x, top + 2, 1, WAINSCOT_H - 7);
    px(g, C.graniteHi, 0, top, w, 1);
    px(g, C.graniteLo, 0, top + 1, w, 1);
    px(g, C.base, 0, foot - 5, w, 5);
    px(g, C.baseHi, 0, foot - 5, w, 1);
    return g;
  });
}

const FLOOR_PERIOD = 96;

/** Terrazzo from the wall's foot to the bottom of the view: a grey border, then big cream tiles. */
function floorStrip(depth: number): Sprite {
  return sprite(`hall:floor:${depth}`, () => {
    const w = W + FLOOR_PERIOD;
    const g = blank(w, depth);
    px(g, C.terrazzo, 0, 0, w, depth);
    flecks(g, [C.terrazzoFleck, C.terrazzoHi, C.terrazzoFleck], 0, 0, w, depth, 14, 2, FLOOR_PERIOD);
    flecks(g, [C.terrazzoLine, C.graniteMid], 0, 0, w, depth, 2, 6, FLOOR_PERIOD);
    // Joints: two across, widening toward the viewer, and one every three tiles along.
    for (const y of [HALL_BACK + 13, HALL_BACK + 32]) px(g, C.terrazzoLine, 0, y, w, 1);
    for (let x = 0; x < w; x += FLOOR_PERIOD / 2) px(g, C.terrazzoLine, x, HALL_BACK, 1, depth - HALL_BACK);
    // The strip behind the line he stands on: the grey border against the wall, then floor in the wall's shade.
    px(g, C.terrazzoFleck, 0, 2, w, HALL_BACK - 2);
    px(g, C.terrazzoEdge, 0, 0, w, 3);
    flecks(g, [C.terrazzoEdgeLo, C.baseHi], 0, 1, w, 2, 30, 3, FLOOR_PERIOD);
    px(g, C.terrazzoEdgeLo, 0, 0, w, 1);
    px(g, C.terrazzoHi, 0, HALL_BACK, w, 1);
    return g;
  });
}

/** A frame of the hall's wall kit (art 28), washed a little toward the plaster so it sits behind the things in play. */
function wallPiece(id: PackId, amount: number): Sprite {
  if (!frameReady(id)) return pack(id); // blank and not kept: built for real once the sheet is in
  return sprite(`hall:piece:${id}`, () => {
    const src = pack(id);
    const g = blank(src.width, src.height);
    g.drawImage(src, 0, 0);
    wash(g, C.plaster, amount);
    return g;
  });
}

/**
 * Where the doors are in the art's bank of four (art px): its left edge and first door, then one door from each seam
 * (19 px each, widened to 20 by repeating a middle column so a bank is 10 logical px a locker), and the end panel.
 */
const BANK_ART = { first: 20, doors: [20, 39, 58], door: 19, end: [77, 78, 79, 83, 84, 85] } as const;

/** A bank of n wall lockers on its plinth, with an end panel on the right. Closed, plain, and a shade quieter than a locker in play. At art density. */
function bank(n: number, seed: number): Sprite {
  if (!frameReady('hall-kit-wall-lockers')) return pack('hall-kit-wall-lockers');
  return sprite(`hall:bank:${n}:${seed}`, () => {
    const src = wallPiece('hall-kit-wall-lockers', 0.06);
    const cols: number[] = [];
    for (let c = 0; c < BANK_ART.first; c++) cols.push(c);
    for (let k = 1; k < n; k++) {
      const u = BANK_ART.doors[(k - 1 + seed) % BANK_ART.doors.length]!;
      for (let c = 0; c < BANK_ART.door; c++) {
        cols.push(u + c);
        if (c === 10) cols.push(u + c);
      }
    }
    cols.push(...BANK_ART.end);
    return refit(src, cols, Array.from({ length: src.height }, (_, i) => i));
  });
}

/** A classroom doorway, 48 wide: a granite surround and a dark wooden door with a window and two panels. At art density. */
function recess(w: number): Sprite {
  const src = wallPiece('hall-kit-classroom-door', 0);
  if (w * ART === src.width || !frameReady('hall-kit-classroom-door')) return src;
  return sprite(`hall:recess:${w}`, () => refit(src, fitLines(src.width, w * ART, [src.width / 2]), Array.from({ length: src.height }, (_, i) => i)));
}

/** A sash window in a dark wooden frame, looking out on the brick of the next wing. Its sill is the wainscot's cap. At art density. */
function sash(): Sprite {
  return wallPiece('hall-kit-sash-window', 0.1);
}

/** Chart paper taped along the wainscot: student work, too small to read. */
function papers(variant: number): Sprite {
  return sprite(`hall:papers:${variant}`, () => {
    const g = blank(SIZE.papers.w, SIZE.papers.h);
    const inks = [C.ink, C.inkRed, C.gasD, C.shirt];
    let x = 0;
    for (let i = 0; i < 4; i++) {
      const n = grain(i, variant, 11);
      const w = 15 + (n % 6);
      const h = 28 + ((n >>> 4) % 9);
      // A label card above each sheet.
      px(g, C.white, x + 2, 0, w - 5, 4);
      px(g, C.ink, x + 4, 1, w - 9, 1);
      px(g, C.paper, x, 7, w, h);
      px(g, C.paperLine, x, 7 + h - 1, w, 1);
      px(g, inks[(n >>> 8) % inks.length]!, x + 2, 9, w - 6, 1);
      for (let y = 13; y < 7 + h - 3; y += 3) px(g, C.paperLine, x + 2, y, w - 4 - ((n >>> y) % 5), 1);
      if (n % 2 === 0) {
        px(g, inks[(n >>> 12) % inks.length]!, x + 3, 7 + h - 12, 6, 6); // a small diagram
        px(g, C.paper, x + 4, 7 + h - 11, 4, 4);
      }
      x += w + 2;
    }
    wash(g, C.plaster, 0.14);
    return g;
  });
}

/** A string of small paper pennants up by the ceiling. No names on them: Fair Verona's students are going to invented places. At art density. */
function bunting(): Sprite {
  return wallPiece('hall-kit-pennant-string', 0.12);
}

/** A fire-alarm pull beside a doorway. At art density. */
function alarm(): Sprite {
  return wallPiece('hall-kit-fire-alarm', 0.1);
}

/** The school's poster. `figure` is false once the Brassman has left it. */
export function drawBrassPoster(ctx: Ctx, x: number, y: number, w: number, h: number, figure: boolean): void {
  rect(ctx, C.outline, x - 1, y - 1, w + 2, h + 2);
  rect(ctx, C.paper, x, y, w, h);
  rect(ctx, C.hallTrim, x, y, w, 22);
  drawTextCentred(ctx, HALL_WORDS.team, x + w / 2, y + 4, C.white, 2);
  const feet = y + h - 8;
  rect(ctx, C.steelLo, x + 9, feet, 43, 4);
  rect(ctx, C.steelHi, x + 9, feet, 43, 1);
  if (figure) {
    brassman(ctx, x + 14, feet, 51, false);
  } else {
    // Only the outline of where it stood is left.
    ctx.fillStyle = C.paperLine;
    for (let i = 0; i < 9; i++) {
      ctx.fillRect(x + 14, feet - 50 + i * 6, 1, 3);
      ctx.fillRect(x + 46, feet - 50 + i * 6, 1, 3);
    }
    for (let i = 0; i < 6; i++) ctx.fillRect(x + 14 + i * 6, feet - 51, 3, 1);
  }
  drawText(ctx, HALL_WORDS.motto[0], x + 58, y + 36, C.winFrame);
  drawText(ctx, HALL_WORDS.motto[1], x + 58, y + 48, C.winFrame);
}

// ---- Laying out what hangs on the wall ----------------------------------------

type ItemKind = 'window' | 'clock' | 'speaker' | 'pennant' | 'safety' | 'papers' | 'bunting' | 'alarm';
interface Item extends Rect {
  kind: ItemKind;
  variant: number;
}
/** A run of wall lockers: n of them from x. */
interface Bank {
  x: number;
  n: number;
  seed: number;
}
interface Plan {
  items: Item[];
  banks: Bank[];
}

const SIZE: Record<ItemKind, { w: number; h: number }> = {
  window: { w: 38, h: 92 },
  clock: { w: 19, h: 19 },
  speaker: { w: 23, h: 17 },
  pennant: { w: 40, h: 35 },
  safety: { w: 32, h: 23 },
  papers: { w: 78, h: 44 },
  bunting: { w: 56, h: 28 },
  alarm: { w: 7, h: 9 },
};

const layouts = new Map<Level, Plan>();

function hits(a: Rect, b: Rect, margin: number): boolean {
  return a.x < b.x + b.w + margin && a.x + a.w > b.x - margin && a.y < b.y + b.h + margin && a.y + a.h > b.y - margin;
}

// Lockers come in uneven runs with bare wainscot between them.
const RUNS = [11, 7, 14, 9, 6, 12] as const;
const GAPS = [38, 64, 46, 86, 52, 70] as const;
const SHORTEST_BANK = 3;

/**
 * Everything on the wall, placed once per level. Things are tried in order of
 * importance and dropped where the wall is already taken: by the lettering, a
 * poster, a sign, a doorway, a shelf, or anything that can be collected there
 * (a window must never sit behind an atom). The banks of lockers come last and
 * fill what is left along the foot of the wall, except behind a locker in play.
 */
function layout(level: Level): Plan {
  const made = layouts.get(level);
  if (made) return made;
  const d = level.hall;
  const floorY = level.floorY;
  const foot = floorY - HALL_BACK;
  const sill = foot - WAINSCOT_H;
  const taken: Rect[] = [];
  const plan: Plan = { items: [], banks: [] };
  if (d) {
    taken.push(d.banner, d.poster);
    taken.push({ x: d.champion - 34, y: 76, w: 68, h: 66 });
    for (const s of d.signs) taken.push({ x: s - 36, y: 0, w: 72, h: SIGN_Y + 24 });
    for (const r of d.recesses) taken.push({ x: r.x, y: foot - RECESS_H, w: r.w, h: RECESS_H });
  }
  for (const s of level.solids) if (s.kind === 'ledge') taken.push({ x: s.x, y: s.y - 6, w: s.w, h: s.h + 12 });
  // Nothing hangs behind the galleria doors.
  taken.push({ x: level.exit.x - 8, y: 0, w: level.exit.w + 16, h: floorY });
  const atoms: Rect[] = level.atoms.map((a) => ({ x: a.x - 9, y: a.y - 9, w: 18, h: 18 }));

  const place = (kind: ItemKind, x: number, y: number, margin: number, variant = 0): boolean => {
    const r: Item = { kind, variant, x, y, ...SIZE[kind] };
    if (r.x < 4 || r.x + r.w > level.width - 4) return false;
    if (taken.some((t) => hits(r, t, margin)) || atoms.some((t) => hits(r, t, 4))) return false;
    taken.push(r);
    plan.items.push(r);
    return true;
  };

  // A warning sign ahead of every book-cart lane.
  for (const c of level.bookCarts) place('safety', c.xMin - 56, sill - 50, 4);
  // Speakers come first of the rest: during the late rush their notes are the music cue for a muted player.
  for (let x = 200; x < level.width; x += 320) place('speaker', x, 60, 10);
  for (let x = 104, i = 0; x < level.width; x += 272, i++) {
    if (place('window', x, sill - SIZE.window.h, 8)) place('papers', x + SIZE.window.w + 12, sill - 12, 4, i);
  }
  for (let x = 262, i = 0; x < level.width; x += 416, i++) place('bunting', x, HALL_CEIL + 6, 6, i);
  for (let x = 330; x < level.width; x += 608) place('pennant', x, 70, 8);
  for (let x = 620; x < level.width; x += 1040) place('clock', x, 60, 10);
  if (d) for (const r of d.recesses) place('alarm', r.x - 14, foot - 72, 2);

  // The banks. Each slot is one locker; a run is cut wherever a slot is taken, and stubs are dropped.
  const blocked: Rect[] = [...taken];
  for (const door of level.doors) blocked.push({ x: door.x - 12, y: foot - BANK_H, w: LOCKER.w + 36, h: BANK_H });
  for (let x = 8, i = 0; x < level.width - 8; i++) {
    const want = RUNS[i % RUNS.length]!;
    let from = -1;
    for (let k = 0; k <= want; k++) {
      const slot: Rect = { x: x + k * BANK.w, y: foot - BANK_H, w: BANK.w, h: BANK_H };
      const free = k < want && slot.x + slot.w + BANK.end < level.width - 4 && !blocked.some((t) => hits(slot, t, 2));
      if (free && from < 0) from = k;
      if (!free && from >= 0) {
        if (k - from >= SHORTEST_BANK) plan.banks.push({ x: x + from * BANK.w, n: k - from, seed: i });
        from = -1;
      }
    }
    x += want * BANK.w + GAPS[i % GAPS.length]!;
  }
  layouts.set(level, plan);
  return plan;
}

/** The runs of wall lockers on a level, for the test that keeps them out from behind the lockers in play. */
export function wallBanks(level: Level): Rect[] {
  return layout(level).banks.map((b) => ({ x: b.x, y: level.floorY - HALL_BACK - BANK_H, w: b.n * BANK.w + BANK.end, h: BANK_H }));
}

const FRAME: Partial<Record<ItemKind, PackId>> = {
  clock: 'wall-clock',
  speaker: 'speaker',
  safety: 'safety-sign',
};

/** The wall items drawn from the wall kit, at art density. */
const ART_ITEMS: ReadonlySet<ItemKind> = new Set<ItemKind>(['window', 'bunting', 'alarm']);

function itemSprite(it: Item, tick: number, rush: boolean): Sprite {
  switch (it.kind) {
    case 'window':
      return sash();
    case 'papers':
      return papers(it.variant % 3);
    case 'bunting':
      return bunting();
    case 'alarm':
      return alarm();
    case 'pennant':
      return pack(Math.floor(tick / pennantPeriod(rush)) % 2 === 0 ? 'pennant-0' : 'pennant-1');
    default:
      return pack(FRAME[it.kind]!);
  }
}

/** The ceiling lights are two ceiling tiles long and this far apart; the first starts at LIGHT_X0. */
const CEIL_TILE = 24;
const LIGHT_W = 2 * CEIL_TILE;
const LIGHT_X0 = 2 * CEIL_TILE;
/**
 * Where a hanging sign's board starts, below its two rods. Long rods: the bell
 * clock never moves and covers the top 50 px or so of the middle of the view
 * (more on a phone held sideways), so the board hangs below it and stays readable.
 */
const SIGN_Y = HALL_CEIL + 36;

const LIGHT_SPACING = 144;

/** How often a pennant changes frame, in steps: a slow sway, quicker once the late rush starts. */
export function pennantPeriod(rush: boolean): number {
  return rush ? 14 : 40;
}

/** The dropped ceiling, seen from below: white tiles in a grid, recessed lights, and a camera dome now and then. */
function drawCeiling(ctx: Ctx, camX: number): void {
  rect(ctx, C.ceilTile, 0, 0, W, HALL_CEIL);
  rect(ctx, C.ceilGrid, 0, 6, W, 1);
  rect(ctx, C.ceilGrid, 0, 14, W, 1);
  for (let x = -wrap(camX, CEIL_TILE); x < W; x += CEIL_TILE) rect(ctx, C.ceilGrid, x, 0, 1, HALL_CEIL);
  for (let x = LIGHT_X0 - wrap(camX, LIGHT_SPACING) - LIGHT_SPACING; x < W; x += LIGHT_SPACING) {
    rect(ctx, C.ceilGrid, x, 6, LIGHT_W + 1, 9);
    rect(ctx, C.ceilLens, x + 1, 7, LIGHT_W - 1, 7);
    rect(ctx, C.white, x + 5, 9, LIGHT_W - 9, 3);
  }
  for (let x = 420 - wrap(camX, 5 * LIGHT_SPACING) - 5 * LIGHT_SPACING; x < W; x += 5 * LIGHT_SPACING) {
    rect(ctx, C.ceilGrid, x, HALL_CEIL - 3, 9, 2);
    rect(ctx, C.steelDark, x + 2, HALL_CEIL - 1, 5, 3);
    rect(ctx, C.steelLo, x + 3, HALL_CEIL, 1, 1);
  }
  rect(ctx, C.plasterShade, 0, HALL_CEIL - 1, W, 1);
}

/** Ceiling, wall, windows, lockers and everything that hangs there. `rush` sets the speakers playing and the pennant swaying faster. */
export function drawHallWall(ctx: Ctx, level: Level, camX: number, tick: number, rush: boolean, words: ScreenWords): void {
  const floorY = level.floorY;
  const foot = floorY - HALL_BACK;
  const d = level.hall;

  put1(ctx, wallStrip(floorY), -wrap(camX, WALL_PERIOD), 0);
  drawCeiling(ctx, camX);

  const plan = layout(level);
  for (const it of plan.items) {
    const x = it.x - camX;
    if (!on(x - 8, it.w + 40)) continue;
    if (ART_ITEMS.has(it.kind)) put(ctx, itemSprite(it, tick, rush), x, it.y);
    else put1(ctx, itemSprite(it, tick, rush), x, it.y);
    if (it.kind === 'speaker' && rush) {
      // The late-rush music, for a player with the sound off: notes drift up from each speaker. Steady, no flashing.
      for (let n = 0; n < 2; n++) {
        const k = ((tick + n * 60) % 120) / 120;
        const note = pack(n === 0 ? 'note-pair' : 'note-single');
        put1(ctx, note, x + it.w + 2 + k * 18, it.y + 2 - k * 20 + Math.round(Math.sin(k * 6.3) * 2));
      }
    }
  }
  for (const b of plan.banks) {
    const x = b.x - camX;
    if (on(x, b.n * BANK.w + BANK.end)) put(ctx, bank(b.n, b.seed % 3), x, foot - BANK_H);
  }

  if (d) {
    // The school's name over the entrance, in cut-out letters stuck straight to the plaster.
    {
      const b = d.banner;
      const x = b.x - camX;
      if (on(x, b.w)) {
        const left = Math.round(x + (b.w - textWidth(HALL_WORDS.banner, 2)) / 2);
        drawText(ctx, HALL_WORDS.banner, left + 1, b.y + 3, C.letterLo, 2);
        drawText(ctx, HALL_WORDS.banner, left, b.y + 2, C.letter, 2);
      }
    }

    // BRASSMEN: BUILT TO STAND STILL. The school's mascot art, not a sighting.
    {
      const p = d.poster;
      const x = p.x - camX;
      if (on(x, p.w)) drawBrassPoster(ctx, x, p.y, p.w, p.h, true);
    }

    // The Cardboard Champion, with its care instructions on a plate underneath.
    {
      const x = d.champion - camX;
      if (on(x - 40, 80)) {
        const poster = pack('champion-poster');
        put1(ctx, poster, x - poster.width / 2, 80);
        const wide = Math.max(textWidth(words.champion[0]), textWidth(words.champion[1])) + 8;
        rect(ctx, C.outline, x - wide / 2 - 1, 119, wide + 2, 22);
        rect(ctx, C.paper, x - wide / 2, 120, wide, 20);
        drawTextCentred(ctx, words.champion[0], x, 122, C.winFrame);
        drawTextCentred(ctx, words.champion[1], x, 131, C.winFrame);
      }
    }

    // Hanging signs to the galleria, in both languages: brown boards on two rods from the ceiling.
    for (const centre of d.signs) {
      const x = centre - camX - 34;
      if (!on(x, 68)) continue;
      rect(ctx, C.steelLo, x + 8, HALL_CEIL - 1, 1, SIGN_Y - HALL_CEIL + 1);
      rect(ctx, C.steelLo, x + 59, HALL_CEIL - 1, 1, SIGN_Y - HALL_CEIL + 1);
      rect(ctx, C.walnutLo, x - 1, SIGN_Y - 1, 70, 24);
      rect(ctx, C.signBrown, x, SIGN_Y, 68, 22);
      drawTextCentred(ctx, HALL_WORDS.signs[0], x + 34, SIGN_Y + 3, C.signText);
      drawTextCentred(ctx, HALL_WORDS.signs[1], x + 34, SIGN_Y + 12, C.signTextLo);
    }

    for (const r of d.recesses) {
      const x = r.x - camX;
      if (on(x, r.w)) put(ctx, recess(r.w), x, foot - RECESS_H);
    }
    // A fold-out sign stands at the back of each wet floor.
    const sign = wetSign();
    for (const centre of d.wetSigns) {
      const x = centre - camX - sign.width / ART / 2;
      if (on(x, sign.width / ART)) put(ctx, sign, x, floorY - 3 - sign.height / ART);
    }
  }
}

/** The lights' reflections in the polish: a pale streak under each one. They are part of the floor and never change. */
function drawGloss(ctx: Ctx, floorY: number, camX: number): void {
  const before = ctx.globalAlpha;
  for (let x = LIGHT_X0 - wrap(camX, LIGHT_SPACING) - LIGHT_SPACING; x < W; x += LIGHT_SPACING) {
    ctx.globalAlpha = 0.22;
    rect(ctx, C.white, x + 8, floorY + 3, LIGHT_W - 16, VIEW.height - floorY - 3);
    ctx.globalAlpha = 0.28;
    rect(ctx, C.white, x + 17, floorY + 6, LIGHT_W - 34, VIEW.height - floorY - 6);
  }
  ctx.globalAlpha = before;
}

/** The terrazzo floor. It starts HALL_BACK behind the line he stands on, and its polish shows the ceiling lights. */
export function drawHallFloor(ctx: Ctx, floorY: number, camX: number): void {
  put1(ctx, floorStrip(VIEW.height - floorY + HALL_BACK), -wrap(camX, FLOOR_PERIOD), floorY - HALL_BACK);
  drawGloss(ctx, floorY, camX);
}

/** The hall as a cutscene backdrop: ceiling, wall, wainscot and the same floor around `floorY`, with nothing scrolling. */
export function drawHallBackdrop(ctx: Ctx, floorY: number): void {
  put1(ctx, wallStrip(floorY), 0, 0);
  drawCeiling(ctx, 0);
  drawHallFloor(ctx, floorY, 0);
}

/** A bank of n wall lockers for a cutscene, standing at the foot of the wall behind `floorY`. `scale` 2 is a close-up. */
export function drawBank(ctx: Ctx, x: number, floorY: number, n: number, scale = 1): void {
  put1(ctx, bank(n, 1), x, floorY - HALL_BACK - BANK_H * scale, false, scale / ART);
}

// ---- Students late for class ---------------------------------------------------

/**
 * Students running left to right down the hall to their next class. Scenery
 * only: they are not in the simulation, nothing touches them and they touch
 * nothing. Where each one is comes from the tick alone, so a replay or a
 * paused frame draws them the same. One sets off from the far left every
 * couple of seconds, each at its own pace, a little faster than Mr. Zorn
 * can run with Coffee.
 */
export const HALL_STUDENTS = { every: 120, speedMin: 200, speedMax: 245, from: -80 } as const;

function hash(n: number): number {
  let h = (n * 2654435761) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** The students on the hall at `tick`: world x of each one's feet, which student, and its frame. */
export function hallStudents(tick: number, end: number): { x: number; who: number; frame: number }[] {
  const out: { x: number; who: number; frame: number }[] = [];
  const every = HALL_STUDENTS.every;
  const last = Math.floor(tick / every);
  const longest = Math.ceil(((end - HALL_STUDENTS.from) / HALL_STUDENTS.speedMin) * 60 / every) + 1;
  for (let k = last; k >= 0 && k > last - longest; k--) {
    const id = k;
    const r = hash(id);
    const speed = HALL_STUDENTS.speedMin + r * (HALL_STUDENTS.speedMax - HALL_STUDENTS.speedMin);
    const t = (tick - k * every) / 60;
    const x = HALL_STUDENTS.from + speed * t;
    if (x > end + 80) continue;
    out.push({ x, who: Math.floor(hash(id + 7) * 4), frame: Math.floor((tick - k * every) / 6 + r * 4) % 4 });
  }
  return out;
}

/** Draw the running students, behind everything in play. */
export function drawHallStudents(ctx: Ctx, level: Level, camX: number, tick: number): void {
  const A = HALL_STUDENT_ANCHOR;
  for (const s of hallStudents(tick, level.exit.x)) {
    const x = Math.round(s.x - camX) - A.x;
    if (x + A.w < 0 || x > VIEW.width) continue;
    put1(ctx, pack(`hall-student-${s.who}-run-${s.frame}` as PackId), x, level.floorY - A.y);
  }
}
