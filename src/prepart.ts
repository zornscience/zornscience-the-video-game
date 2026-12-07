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
import { PREP_ANCHORS } from './preppack';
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
 * The doorways between the rooms: the doorway art (a stretch of the partition
 * wall each side, a blue-painted frame, and a dim opening onto the next room)
 * with the partition carried on up to the ceiling above it. He walks straight
 * through; nothing here is collision.
 */
// The doorway art's blue frame, in its own art px: the two posts and the head
// over the opening. It is drawn again in front of Mr. Zorn, so he walks through
// the doorway rather than past a picture of one. The posts are narrow, so he
// and anything near him stay in sight.
const FRAME = { left: [48, 68], right: [175, 196], top: [46, 64] } as const;

/** The doorway frames again, over Mr. Zorn and everything in play. */
export function drawDoorwayFrames(ctx: Ctx, level: Level, camX: number): void {
  const d = level.decor;
  if (!d) return;
  const A = PREP_ANCHORS.doorway;
  const art = pack('prep-doorway');
  const top = level.floorY - FLOOR_BACK - A.openBottom;
  for (const cx of d.doorways) {
    const left = cx - camX - (A.openL + A.openR) / 2;
    if (left + art.width / ART < 0 || left > VIEW.width) continue;
    const x0 = Math.round(left * ART) / ART;
    const y0 = Math.round(top * ART) / ART;
    const part = (sx: number, sy: number, sw: number, sh: number): void =>
      ctx.drawImage(art, sx, sy, sw, sh, x0 + sx / ART, y0 + sy / ART, sw / ART, sh / ART);
    const [ty0, ty1] = FRAME.top;
    for (const [a, b] of [FRAME.left, FRAME.right]) part(a, ty0, b - a, art.height - ty0);
    part(FRAME.left[0], ty0, FRAME.right[1] - FRAME.left[0], ty1 - ty0);
  }
}

export function drawDoorways(ctx: Ctx, level: Level, camX: number): void {
  const d = level.decor;
  if (!d) return;
  const A = PREP_ANCHORS.doorway;
  const art = pack('prep-doorway');
  const plate = pack('prep-plate');
  // The opening's floor meets the room's back floor line.
  const top = level.floorY - FLOOR_BACK - A.openBottom;
  d.doorways.forEach((cx, i) => {
    const left = cx - camX - (A.openL + A.openR) / 2;
    if (left + art.width / ART < 0 || left > VIEW.width) return;
    // The partition above the art, a shade darker than the back wall.
    const wl = Math.round(left + A.wallL);
    const wr = Math.round(left + A.wallR);
    rect(ctx, C.wallShade, wl, CEIL_H, wr - wl, Math.ceil(top - CEIL_H) + 1);
    rect(ctx, C.wallLo, wl, CEIL_H, 1, Math.ceil(top - CEIL_H) + 1);
    rect(ctx, C.wallLo, wr - 1, CEIL_H, 1, Math.ceil(top - CEIL_H) + 1);
    put(ctx, art, left, top);
    // The number of the room ahead, on the cap over the door.
    const pw = plate.width / ART;
    const ph = plate.height / ART;
    const px0 = Math.round(cx - camX - pw / 2);
    const py0 = Math.round(top + A.plateMid - ph / 2);
    put(ctx, plate, px0, py0);
    drawTextCentred(ctx, ROOMS[i] ?? '', px0 + pw / 2, py0 + Math.round((ph - 7) / 2), '#e8edf2');
  });
}
