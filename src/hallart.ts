// The blue-locker hall: a low tiled ceiling with strip lights, a pale wall, runs
// of lockers with classroom doorways set back between them, the school's
// banner and BRASSMEN poster, hanging signs to the galleria, and a pale
// polished floor. All of it is scenery, drawn in code as original stand-in art.
//
// The lockers along the wall are closed and never move. The few that swing
// open are in play: render.ts draws those over the wall, in a brighter blue
// with a dark edge.

import { brassman } from './brass';
import { drawText, drawTextCentred } from './font';
import { HALL_WORDS } from './hall';
import { CEIL_H, FLOOR_BACK } from './labart';
import type { HallDecor, Level, Rect } from './level';
import { C, rect, type Ctx } from './palette';
import { pack } from './pack';
import { blank, outline, put1, px, sprite, type Sprite } from './pix';
import { wetSign } from './props';
import { VIEW } from './tunables';

const T = VIEW.tile;
const W = VIEW.width;

/** A locker's face is one tile wide and this tall; it stands on the line where the floor starts. */
export const LOCKER_H = 56;
/** How far a doorway's recess rises above the lockers beside it. */
const RECESS_RISE = 22;

/** The top edge of the locker run, in px down the screen. */
export function lockerTop(floorY: number): number {
  return floorY - FLOOR_BACK - LOCKER_H;
}

const on = (x: number, w: number): boolean => x < W && x + w > 0;
const wrap = (n: number, m: number): number => ((n % m) + m) % m;

// Lockers come in uneven runs with one tile of bare wall between them.
const RUNS = [5, 3, 6, 4, 7, 3, 5, 8];
const PERIOD = RUNS.reduce((n, r) => n + r + 1, 0);

/** True when tile `i` of the wall is the bare tile between two runs of lockers. */
function gapTile(i: number): boolean {
  let k = wrap(i, PERIOD);
  for (const r of RUNS) {
    if (k < r) return false;
    if (k === r) return true;
    k -= r + 1;
  }
  return false;
}

function locker(variant: number): Sprite {
  return sprite(`hall:locker:${variant}`, () => {
    const g = blank(T, LOCKER_H);
    px(g, C.locker, 0, 0, T, LOCKER_H);
    px(g, C.lockerLine, 0, 0, 1, LOCKER_H);
    px(g, C.lockerHi, 1, 0, T - 1, 1);
    px(g, C.lockerLo, 1, LOCKER_H - 4, T - 1, 4);
    for (let i = 0; i < 3; i++) px(g, C.lockerLo, 4, 6 + i * 3, 9, 1);
    px(g, C.lockerHi, 6, 17, 5, 2);
    px(g, C.steel, 11, 27, 2, 5);
    if (variant === 1) px(g, C.gold, 4, 36, 3, 3); // a sticker
    if (variant === 2) px(g, C.redHi, 8, 40, 4, 3);
    return g;
  });
}

/** The bare tile between runs, with something small on it now and then. */
function wallTile(kind: number): Sprite {
  return sprite(`hall:gap:${kind}`, () => {
    const g = blank(T, LOCKER_H);
    px(g, C.hallWallLo, 0, 0, T, LOCKER_H);
    px(g, C.recessLo, 0, LOCKER_H - 4, T, 4);
    if (kind === 1) {
      // A fire-alarm pull.
      px(g, C.redLo, 4, 14, 8, 10);
      px(g, C.red, 5, 15, 6, 8);
      px(g, C.white, 6, 18, 4, 1);
    } else if (kind === 2) {
      // A drinking fountain.
      px(g, C.steelLo, 2, 26, 12, 9);
      px(g, C.steelHi, 2, 26, 12, 2);
      px(g, C.steelDark, 5, 35, 6, 17);
    }
    return g;
  });
}

/** A classroom doorway set back into the wall, w wide. Its top is RECESS_RISE above the lockers. */
function recess(w: number): Sprite {
  return sprite(`hall:recess:${w}`, () => {
    const h = LOCKER_H + RECESS_RISE;
    const g = blank(w, h);
    px(g, C.recessLo, 0, 0, w, h);
    px(g, C.recess, 2, 2, w - 4, h - 2);
    // The door, with a window and a room plate.
    px(g, C.woodDark, 8, 12, w - 16, h - 12);
    px(g, C.woodLo, 10, 14, w - 20, h - 14);
    px(g, C.exitDark, 14, 20, 11, 20);
    px(g, C.blindB, 15, 21, 9, 18);
    px(g, C.blindA, 15, 21, 9, 3);
    px(g, C.steelHi, w - 16, 48, 3, 2);
    px(g, C.paper, w - 19, 21, 7, 5);
    px(g, C.ink, w - 18, 23, 5, 1);
    return g;
  });
}

function note(): Sprite {
  return sprite('hall:note', () => {
    const g = blank(9, 11);
    px(g, C.winFrame, 5, 1, 1, 7);
    px(g, C.winFrame, 6, 1, 2, 2);
    px(g, C.winFrame, 2, 6, 4, 3);
    outline(g, C.white);
    return g;
  });
}

function speaker(): Sprite {
  return sprite('hall:speaker', () => {
    const g = blank(16, 12);
    px(g, C.steelLo, 1, 1, 14, 10);
    px(g, C.steelDark, 3, 3, 10, 6);
    for (let x = 4; x < 12; x += 2) px(g, C.steelLo, x, 3, 1, 6);
    return g;
  });
}

/** A cork notice board with a few sheets pinned to it. Pale and low in contrast: scenery only. */
function board(variant: number): Sprite {
  return sprite(`hall:board:${variant}`, () => {
    const g = blank(58, 36);
    px(g, C.hallWallLo, 0, 0, 58, 36);
    px(g, C.cork, 2, 2, 54, 32);
    const sheets: [number, number, number, number][][] = [
      [[5, 5, 12, 15], [21, 7, 14, 10], [39, 5, 12, 18], [22, 21, 12, 9]],
      [[6, 6, 18, 12], [28, 5, 10, 14], [42, 8, 11, 10], [8, 21, 14, 9], [30, 22, 20, 8]],
      [[5, 5, 22, 24], [31, 6, 10, 10], [44, 6, 9, 12], [32, 20, 20, 9]],
    ];
    for (const [x, y, w, h] of sheets[variant % sheets.length]!) {
      px(g, C.paper, x, y, w, h);
      px(g, C.paperLine, x + 2, y + 3, w - 4, 1);
      if (h > 9) px(g, C.paperLine, x + 2, y + 6, w - 6, 1);
      px(g, C.hallTrim, x + Math.floor(w / 2), y, 1, 1);
    }
    return g;
  });
}

const BOARD_SPACING = 352;
const LIGHT_SPACING = 144;
const SPEAKER_SPACING = 320;
const SPEAKER_Y = 60;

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
    brassman(ctx, x + 14, feet, 1.5, false, 0);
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

function overlapsX(x: number, w: number, r: Rect, margin = 6): boolean {
  return x < r.x + r.w + margin && x + w > r.x - margin;
}

/** Ceiling, wall, lockers and everything that hangs on them. `rush` sets the speakers playing. */
export function drawHallWall(ctx: Ctx, level: Level, camX: number, tick: number, rush: boolean): void {
  const floorY = level.floorY;
  const d: HallDecor | null = level.hall;
  const top = lockerTop(floorY);

  // Wall and ceiling.
  rect(ctx, C.hallWall, 0, CEIL_H, W, floorY - FLOOR_BACK - CEIL_H);
  rect(ctx, C.hallTrim, 0, CEIL_H + 5, W, 3);
  rect(ctx, C.hallCeil, 0, 0, W, CEIL_H);
  rect(ctx, C.hallCeilLine, 0, 13, W, 1);
  for (let x = -wrap(camX, 24); x < W; x += 24) rect(ctx, C.hallCeilLine, x, 0, 1, CEIL_H);
  rect(ctx, C.ceilEdge, 0, CEIL_H - 2, W, 2);
  const light = pack('fluorescent-light');
  for (let x = 41 - wrap(camX, LIGHT_SPACING); x < W; x += LIGHT_SPACING) put1(ctx, light, x, 7);

  if (d) {
    // Speakers along the wall, clear of the banner, the poster and the signs.
    const box = speaker();
    for (let i = Math.floor(camX / SPEAKER_SPACING) - 1; i <= Math.floor((camX + W) / SPEAKER_SPACING) + 1; i++) {
      const sx = i * SPEAKER_SPACING + 200;
      if (overlapsX(sx, 16, d.banner, 24) || overlapsX(sx, 16, d.poster, 24) || d.signs.some((s) => Math.abs(s - sx - 8) < 64)) continue;
      // Clear of the gold atoms too: a note must never be taken for something to collect.
      if (level.atoms.some((a) => Math.abs(a.x - sx - 20) < 44 && a.y < SPEAKER_Y + 24)) continue;
      const x = sx - camX;
      if (!on(x - 4, 60)) continue;
      put1(ctx, box, x, SPEAKER_Y);
      if (rush) {
        // The late-rush music, for a player with the sound off: notes drift up from each speaker. Steady, no flashing.
        for (let n = 0; n < 2; n++) {
          const k = ((tick + n * 60) % 120) / 120;
          put1(ctx, note(), x + 16 + k * 20, SPEAKER_Y - 2 - k * 18 + Math.round(Math.sin(k * 6.3) * 2));
        }
      }
    }

    // The banner over the entrance.
    {
      const b = d.banner;
      const x = b.x - camX;
      if (on(x, b.w)) {
        rect(ctx, C.outline, x - 1, b.y - 1, b.w + 2, b.h + 2);
        rect(ctx, C.hallTrim, x, b.y, b.w, b.h);
        rect(ctx, C.white, x + 2, b.y + 2, b.w - 4, 1);
        rect(ctx, C.white, x + 2, b.y + b.h - 3, b.w - 4, 1);
        drawTextCentred(ctx, HALL_WORDS.banner, x + b.w / 2, b.y + 6, C.white);
      }
    }

    // BRASSMEN: BUILT TO STAND STILL.
    {
      const p = d.poster;
      const x = p.x - camX;
      if (on(x, p.w)) drawBrassPoster(ctx, x, p.y, p.w, p.h, true);
    }

    // Hanging signs to the galleria, in both languages.
    for (const centre of d.signs) {
      const x = centre - camX - 34;
      if (!on(x, 68)) continue;
      rect(ctx, C.steelLo, x + 8, CEIL_H, 1, 8);
      rect(ctx, C.steelLo, x + 59, CEIL_H, 1, 8);
      rect(ctx, C.outline, x - 1, CEIL_H + 7, 70, 24);
      rect(ctx, C.winFrame, x, CEIL_H + 8, 68, 22);
      drawTextCentred(ctx, HALL_WORDS.signs[0], x + 34, CEIL_H + 11, C.white);
      drawTextCentred(ctx, HALL_WORDS.signs[1], x + 34, CEIL_H + 20, C.cyanHi);
    }
  }

  if (d) {
    // Notice boards, where the wall is free of everything else and of anything to collect or stand on.
    for (let i = Math.floor(camX / BOARD_SPACING) - 1; i <= Math.floor((camX + W) / BOARD_SPACING) + 1; i++) {
      const r: Rect = { x: i * BOARD_SPACING + 72, y: 84, w: 58, h: 36 };
      if (overlapsX(r.x, r.w, d.banner, 16) || overlapsX(r.x, r.w, d.poster, 16)) continue;
      if (level.atoms.some((a) => Math.abs(a.x - r.x - r.w / 2) < r.w / 2 + 14 && a.y < r.y + r.h + 14)) continue;
      if (level.solids.some((sd) => sd.kind === 'ledge' && overlapsX(r.x, r.w, sd, 8))) continue;
      const x = r.x - camX;
      if (on(x, r.w)) put1(ctx, board(wrap(i, 3)), x, r.y);
    }
  }

  // The locker wall, tile by tile.
  rect(ctx, C.lockerLine, 0, top - 2, W, 2);
  const first = Math.floor(camX / T);
  for (let i = first; i <= first + Math.ceil(W / T); i++) {
    const x = i * T - camX;
    if (gapTile(i)) {
      // Mostly bare wall; now and then a drinking fountain, rarely a fire-alarm pull.
      const pick = wrap(i * 7 + Math.floor(i / PERIOD) * 3, 11);
      put1(ctx, wallTile(pick === 0 ? 1 : pick === 4 || pick === 8 ? 2 : 0), x, top);
    }
    else put1(ctx, locker(wrap(i * 5 + Math.floor(i / 3), 9) < 2 ? wrap(i, 2) + 1 : 0), x, top);
  }

  if (d) {
    for (const r of d.recesses) {
      const x = r.x - camX;
      if (on(x, r.w)) put1(ctx, recess(r.w), x, top - RECESS_RISE);
    }
    // A fold-out sign stands at the back of each wet floor.
    const sign = wetSign();
    for (const centre of d.wetSigns) {
      const x = centre - camX - sign.width / 2;
      if (on(x, sign.width)) put1(ctx, sign, x, floorY - FLOOR_BACK + 3 - sign.height);
    }
  }
}

/** The pale polished floor, from just behind the line he stands on, and the dark front edge of the room. */
export function drawHallFloor(ctx: Ctx, floorY: number, camX: number): void {
  const top = floorY - FLOOR_BACK;
  const depth = 32;
  rect(ctx, C.hallFloor, 0, top, W, depth);
  // A soft reflection of the lockers, then of the ceiling lights.
  rect(ctx, C.hallFloorBlue, 0, top, W, 4);
  rect(ctx, C.hallFloorLine, 0, top + 16, W, 1);
  for (let x = -wrap(camX, 32); x < W; x += 32) rect(ctx, C.hallFloorLine, x, top, 1, depth);
  for (let x = 41 - wrap(camX, LIGHT_SPACING); x < W; x += LIGHT_SPACING) {
    rect(ctx, C.hallFloorHi, x + 6, top + 19, 50, 2);
    rect(ctx, C.hallFloorHi, x + 14, top + 24, 34, 1);
  }
  const edge = top + depth;
  rect(ctx, C.outline, 0, edge, W, 1);
  rect(ctx, C.ledge, 0, edge + 1, W, Math.max(0, VIEW.height - edge - 1));
  rect(ctx, C.ledgeHi, 0, edge + 1, W, 2);
}

/** The same floor filling a cutscene panel from `floorY` down, with nothing scrolling. */
export function drawHallFloorDeep(ctx: Ctx, floorY: number): void {
  const top = floorY - FLOOR_BACK;
  rect(ctx, C.hallFloor, 0, top, W, VIEW.height - top);
  rect(ctx, C.hallFloorBlue, 0, top, W, 5);
  for (let y = top + 22; y < VIEW.height; y += 26) rect(ctx, C.hallFloorLine, 0, y, W, 1);
  for (let x = 20; x < W; x += 48) rect(ctx, C.hallFloorLine, x, top, 1, VIEW.height - top);
  for (let x = 60; x < W; x += LIGHT_SPACING) rect(ctx, C.hallFloorHi, x, top + 30, 60, 3);
}
