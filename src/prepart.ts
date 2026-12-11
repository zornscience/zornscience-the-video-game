// Level 1's teacher prep area, between the two classrooms, and the doorways
// that join the three rooms. All of it is scenery, cut from art prompts 14 and
// 15 by scripts/cut-prep.py (src/preppack.ts). Each piece is washed toward the
// wall colour, like the back counter, so it sits behind the furniture that
// can be stood on.
//
// From left to right along the prep area's wall: the fume hood with a mini
// basketball hoop on its sash, two 3D printer tents on a drawer cabinet, the
// chemical storage door with a little whiteboard beside it, the drying peg
// rack over the sink, and the teacher's desk under two wall shelves.

import { drawTextCentred } from './font';
import type { Level } from './level';
import { pack, type PackId } from './pack';
import { C, rect, type Ctx } from './palette';
import { ART, blank, put, sprite, wash, type Sprite } from './pix';
import { VIEW } from './tunables';
import { CEIL_H, FLOOR_BACK } from './labart';

const BACK_WASH = 0.22;

/** One piece of furniture from the sheet, washed toward the wall once. */
function prop(id: PackId): Sprite {
  // Nothing draws before its level's sheets are in (main.ts sees to that).
  return sprite(`prep:${id}`, () => {
    const src = pack(id);
    const g = blank(src.width, src.height);
    g.drawImage(src, 0, 0);
    wash(g, C.wall, BACK_WASH);
    return g;
  });
}

/** The prep area: plain wall (no windows or back counter) and its furniture. Draw after the room, before the floor. */
export function drawPrepArea(ctx: Ctx, level: Level, camX: number): void {
  const p = level.decor?.prep;
  if (!p) return;
  const floorY = level.floorY;
  const x0 = Math.round(p.from - camX);
  const x1 = Math.round(p.to - camX);
  if (x1 < 0 || x0 > VIEW.width) return;
  // Paint out the back counter, then a skirting board.
  const l = Math.max(0, x0);
  const r = Math.min(VIEW.width, x1);
  rect(ctx, C.wall, l, CEIL_H + 3, r - l, floorY - FLOOR_BACK - CEIL_H - 3);
  rect(ctx, C.wallShade, l, floorY - FLOOR_BACK - 3, r - l, 3);
  const base = floorY - FLOOR_BACK + 4; // props stand here: the floor's tiles hide their feet
  const at = (id: PackId, x: number): void => {
    const s = prop(id);
    const w = s.width / ART;
    const sx = x - camX;
    if (sx + w > 0 && sx < VIEW.width) put(ctx, s, sx, base - s.height / ART);
  };
  at('prep-hood', p.hood);
  at('prep-printers', p.printers);
  at('prep-chem', p.chem);
  at('prep-sink', p.pegs);
  at('prep-desk', p.desk);
}

/** Room number plates over the doorways: numbers only, so nothing needs translating. 215 is the prep area. */
const ROOMS = ['215', '216'];

/**
 * The doorways between the rooms. Each is a partition wall seen end-on, as a
 * side-scroller sees a wall that runs back from the camera: a header from the
 * ceiling down to just over his head, blue door casing down each side, and the
 * passage between them. The header and the casing are drawn in front of him and
 * the inside of the passage behind him, so he walks under the header and through
 * the frame. Nothing here is collision.
 */
// The wall's thickness, the casing's width, and how far over the floor the header's underside is.
export const DOORWAY = { wall: 40, casing: 5, head: 80 } as const;
const BLUE = { hi: '#6496ea', mid: '#2f5fb5', lo: '#234887', edge: '#07092a', inside: '#bfa877', insideLo: '#a8915f' } as const;

/** The header's underside, in view px. */
function headY(level: Level): number {
  return level.floorY - DOORWAY.head;
}

/**
 * The walls between the rooms, over Mr. Zorn and everything in play: the
 * header and the casing. Where he is behind the header (in a jump), it fades,
 * so he can still be seen.
 */
export function drawDoorwayWalls(ctx: Ctx, level: Level, camX: number, see: { x: number; y: number; w: number; h: number } | null = null): void {
  const d = level.decor;
  if (!d) return;
  const near = see !== null && d.doorways.some((cx) => Math.abs(see.x + see.w / 2 - (cx - camX)) < DOORWAY.wall / 2 + see.w);
  if (!see || !near) return drawWalls(ctx, level, camX);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-1000, -1000, 3000, 3000);
  ctx.rect(see.x, see.y, see.w, see.h);
  ctx.clip('evenodd');
  drawWalls(ctx, level, camX);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(see.x, see.y, see.w, see.h);
  ctx.clip();
  ctx.globalAlpha = WALL_SEE_THROUGH;
  drawWalls(ctx, level, camX, false);
  ctx.restore();
  // The casing is only a thin strip: it stays solid over him, so he is seen to pass through it.
  ctx.save();
  ctx.beginPath();
  ctx.rect(see.x, see.y, see.w, see.h);
  ctx.clip();
  for (const cx of d.doorways) drawCasing(ctx, level, cx - camX);
  ctx.restore();
}

/** How much of a doorway header shows where Mr. Zorn is behind it. */
export const WALL_SEE_THROUGH = 0.3;

/** The blue casing down each side of the passage, floor to header. */
function drawCasing(ctx: Ctx, level: Level, centre: number): void {
  const W = DOORWAY.wall;
  const K = DOORWAY.casing;
  const left = Math.round(centre - W / 2);
  const head = headY(level);
  const foot = level.floorY + 2;
  if (left + W < 0 || left > VIEW.width) return;
  for (const x of [left, left + W - K]) {
    rect(ctx, BLUE.edge, x - 1, head, K + 2, foot - head);
    rect(ctx, BLUE.mid, x, head, K, foot - head - 1);
    rect(ctx, BLUE.hi, x, head, 1, foot - head - 1);
    rect(ctx, BLUE.lo, x + K - 1, head, 1, foot - head - 1);
    rect(ctx, BLUE.edge, x - 1, foot - 3, K + 2, 3); // a dark plinth at the foot
  }
}

function drawWalls(ctx: Ctx, level: Level, camX: number, casing = true): void {
  const d = level.decor;
  if (!d) return;
  const W = DOORWAY.wall;
  const head = headY(level);
  const roof = Math.min(0, level.top) - 40; // past the top of the view, however high it scrolls
  d.doorways.forEach((cx, i) => {
    const left = Math.round(cx - camX - W / 2);
    if (left + W + 2 < 0 || left - 2 > VIEW.width) return;
    // The header: the end of the wall between the rooms, from the ceiling to over his head.
    rect(ctx, C.outline, left - 1, roof, W + 2, head - roof + 1);
    rect(ctx, C.wallShade, left, roof, W, head - roof - 4);
    rect(ctx, C.wallLo, left + 2, roof, 1, head - roof - 4);
    rect(ctx, C.wallLo, left + W - 3, roof, 1, head - roof - 4);
    // The casing's head, under it.
    rect(ctx, BLUE.mid, left, head - 4, W, 4);
    rect(ctx, BLUE.hi, left, head - 4, W, 1);
    // The number of the room ahead, on the header over the door.
    const plate = pack('prep-plate');
    const pw = plate.width / ART;
    const ph = plate.height / ART;
    const px0 = Math.round(cx - camX - pw / 2);
    const py0 = Math.round(head - 8 - ph);
    put(ctx, plate, px0, py0);
    drawTextCentred(ctx, ROOMS[i] ?? '', px0 + pw / 2, py0 + Math.round((ph - 7) / 2), '#e8edf2');
    if (casing) drawCasing(ctx, level, cx - camX);
  });
}

/** Behind him: the inside of the passage through the wall, and its shadow on the floor. */
export function drawDoorways(ctx: Ctx, level: Level, camX: number): void {
  const d = level.decor;
  if (!d) return;
  const W = DOORWAY.wall;
  const head = headY(level);
  const back = level.floorY - FLOOR_BACK;
  for (const cx of d.doorways) {
    const left = Math.round(cx - camX - W / 2);
    if (left + W < 0 || left > VIEW.width) continue;
    // The passage's far side, in the wall's shade, darker toward its top.
    rect(ctx, BLUE.edge, left - 1, CEIL_H, W + 2, back - CEIL_H);
    rect(ctx, BLUE.insideLo, left, CEIL_H, W, back - CEIL_H);
    rect(ctx, BLUE.inside, left + 3, head, W - 6, back - head);
    // The far casing, a shade darker: the frame has depth.
    rect(ctx, BLUE.lo, left + 3, head, 2, back - head);
    rect(ctx, BLUE.lo, left + W - 5, head, 2, back - head);
  }
}
