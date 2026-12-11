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
 * The doorways between the rooms, drawn the way Nick sketched them: the wall
 * between two rooms runs back from the player, so it is seen end-on, as a thin
 * strip from the ceiling down to the top of the door. The door under it stands
 * open, swung back against the far side so its face (window, knob) is seen
 * flat on, hinged at the wall. The wall is drawn in front of Mr. Zorn and the
 * door behind him, so he walks through the open doorway past the door.
 * Nothing here is collision.
 */
// The wall's end, the open door, and how far over the floor the top of the doorway is.
export const DOORWAY = { wall: 8, door: 30, head: 80 } as const;
const BLUE = { hi: '#6496ea', mid: '#2f5fb5', lo: '#234887', edge: '#07092a' } as const;
const DOOR = { wood: '#4f3324', woodHi: '#6d4833', woodLo: '#33211a', glass: '#aab3c2', glassHi: '#dfe5ee', knob: '#d9861a' } as const;

/** The top of the doorway, in view px. */
function headY(level: Level): number {
  return level.floorY - DOORWAY.head;
}

/** Left edge of the wall's end for the doorway centred on cx (world px), in view px. */
function wallLeft(cx: number, camX: number): number {
  return Math.round(cx - camX - DOORWAY.wall / 2);
}

/**
 * The walls between the rooms, over Mr. Zorn and everything in play. Where he
 * is behind one (in a jump), it fades, so he can still be seen.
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
  drawWalls(ctx, level, camX);
  ctx.restore();
}

/** How much of a doorway wall shows where Mr. Zorn is behind it. */
export const WALL_SEE_THROUGH = 0.3;

function drawWalls(ctx: Ctx, level: Level, camX: number): void {
  const d = level.decor;
  if (!d) return;
  const W = DOORWAY.wall;
  const head = headY(level);
  const roof = Math.min(0, level.top) - 40; // past the top of the view, however high it scrolls
  for (const cx of d.doorways) {
    const left = wallLeft(cx, camX);
    if (left + W + 2 < 0 || left - 2 > VIEW.width) continue;
    // The wall's end: plaster faces either side and the studs between, cut through.
    rect(ctx, C.outline, left - 1, roof, W + 2, head - roof);
    rect(ctx, C.wallShade, left, roof, W, head - roof - 3);
    rect(ctx, C.wallLo, left + 1, roof, 1, head - roof - 3);
    rect(ctx, C.wallLo, left + W - 2, roof, 1, head - roof - 3);
    // A zigzag down the middle, as in the sketch: the inside of the wall.
    ctx.fillStyle = C.outline;
    for (let y = Math.max(roof, -8); y < head - 5; y++) {
      const k = ((y % 6) + 6) % 6;
      ctx.fillRect(left + 2 + (k < 3 ? k : 6 - k), y, 1, 1);
    }
    // The doorway's head, the blue frame seen end-on.
    rect(ctx, BLUE.edge, left - 1, head - 3, W + 2, 4);
    rect(ctx, BLUE.mid, left, head - 3, W, 2);
    rect(ctx, BLUE.hi, left, head - 3, W, 1);
  }
}

/**
 * Behind him: each open door, hinged at the wall and swung back so its face
 * shows, with the number of the room ahead on the wall over it.
 * Draw after the floor, so the door stands on it.
 */
export function drawDoorways(ctx: Ctx, level: Level, camX: number): void {
  const d = level.decor;
  if (!d) return;
  const W = DOORWAY.wall;
  const DW = DOORWAY.door;
  const head = headY(level);
  const foot = level.floorY;
  d.doorways.forEach((cx, i) => {
    const x = wallLeft(cx, camX) + W; // the hinge side
    if (x + DW + 2 < 0 || x - W > VIEW.width) return;
    const h = foot - head;
    // The door, a dark wooden slab with its edge outlined.
    rect(ctx, DOOR.woodLo, x, head, DW, h);
    rect(ctx, DOOR.wood, x + 2, head + 2, DW - 4, h - 3);
    rect(ctx, DOOR.woodHi, x + 2, head + 2, DW - 4, 1);
    rect(ctx, C.outline, x + DW, head, 1, h);
    rect(ctx, C.outline, x, head - 1, DW + 1, 1);
    // Its window, high on the side away from the hinge.
    const gx = x + 9;
    const gw = DW - 15;
    rect(ctx, DOOR.woodLo, gx - 1, head + 9, gw + 2, 24);
    rect(ctx, DOOR.glass, gx, head + 10, gw, 22);
    rect(ctx, DOOR.glassHi, gx, head + 10, gw, 5);
    rect(ctx, DOOR.glassHi, gx + 2, head + 17, 2, 8);
    // A kick plate, and the knob.
    rect(ctx, DOOR.woodLo, x + 4, foot - 12, DW - 8, 8);
    rect(ctx, C.outline, x + DW - 6, head + 44, 3, 3);
    rect(ctx, DOOR.knob, x + DW - 6, head + 44, 2, 2);
    // The hinges, at the wall.
    rect(ctx, C.outline, x, head + 8, 2, 5);
    rect(ctx, C.outline, x, foot - 16, 2, 5);
    // The number of the room ahead, on the wall over the door.
    const plate = pack('prep-plate');
    const pw = plate.width / ART;
    const ph = plate.height / ART;
    const px0 = Math.max(x + 1, Math.round(x + DW / 2 - pw / 2));
    const py0 = Math.round(head - 6 - ph);
    put(ctx, plate, px0, py0);
    drawTextCentred(ctx, ROOMS[i] ?? '', px0 + pw / 2, py0 + Math.round((ph - 7) / 2), '#e8edf2');
  });
}
