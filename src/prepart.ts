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
import { DOORWAY, type Level } from './level';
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
 * The wall over the doorway is solid (level.ts doorwayHeads); nothing drawn here is.
 */
export { DOORWAY };
/** The wall strip's repeat, and how far the doorway's head piece reaches above the head line, logical px. */
const WALL_TILE = 32;
const LINTEL_HEAD = 7;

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
    // The wall's end (art 31): a plaster strip 8 x 32 repeated up from the doorway's head piece, which
    // carries the wooden head and the top of the hinge jamb. The head's underside is 7 px below its top.
    const lintelTop = head - LINTEL_HEAD;
    put(ctx, pack('lab-kit-door-wall-lintel'), left, lintelTop);
    for (let y = lintelTop - WALL_TILE; y + WALL_TILE > roof && y + WALL_TILE > -8; y -= WALL_TILE) put(ctx, pack('lab-kit-door-wall-repeat'), left, y);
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
    // The door (art 31), 30 x 80, hinged on its left edge at the wall, standing on the floor.
    put(ctx, pack('lab-kit-door-open-door'), x, foot - DOORWAY.head);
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
