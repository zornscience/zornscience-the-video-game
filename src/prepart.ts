// Level 1's teacher prep area, between the two classrooms, and the doorways
// that join the three rooms. All of it is scenery, drawn in code at the
// sprite pack's density (one sprite pixel per logical pixel) until its sheet
// arrives (see the art prompts in the project files). Each piece is washed
// toward the wall colour, like the back counter, so it sits behind the
// furniture that can be stood on.
//
// From left to right along the prep area's wall: the fume hood with a mini
// basketball hoop on its sash, two 3D printer tents on a drawer cabinet, the
// chemical storage door, the drying peg rack over the sink, and the teacher's
// desk under two wall shelves.

import { drawTextCentred } from './font';
import type { Level } from './level';
import { C, rect, type Ctx } from './palette';
import { blank, ell, outline, put1, px, sprite, wash, type Sprite } from './pix';
import { VIEW } from './tunables';
import { CEIL_H, FLOOR_BACK } from './labart';

const P = {
  hood: '#d9d2bc',
  hoodHi: '#ece6d4',
  hoodLo: '#b8b09a',
  slot: '#8f8874',
  glassIn: '#f2cf96', // the lit inside of the hood, seen through the sash
  glassInLo: '#dcae6c',
  wood: '#d8992f',
  woodHi: '#f0b94c',
  woodLo: '#b0741f',
  top: '#2a2e46',
  black: '#24252c',
  blackHi: '#3d3f4a',
  tentWin: '#55606e',
  teal: '#39c4d8',
  door: '#8a5528',
  doorHi: '#a86a36',
  doorLo: '#6e411c',
  frame: '#3d6fa8', // the blue-painted door frames
  frameHi: '#5f8fc6',
  red: '#d8343a',
  rim: '#f06a1e',
  peg: '#3a3c46',
  flask: '#e4f4ff',
  paper: '#f7f3e6',
  binders: ['#f3f1ea', '#3a63b8', '#d24a8a', '#4a9a4a', '#e0b030', '#c84034', '#2a3a6a'],
} as const;

const BACK_WASH = 0.22;

/** One prop, built once at 1:1 and washed toward the wall. */
function prop(key: string, w: number, h: number, draw: (g: Ctx) => void): Sprite {
  return sprite(`prep:${key}`, () => {
    const art = blank(w, h);
    draw(art);
    outline(art, C.outline);
    // Washed on a fresh canvas: reading one canvas back twice makes Chrome warn.
    const g = blank(w, h);
    g.drawImage(art.canvas, 0, 0);
    wash(g, C.wall, BACK_WASH);
    return g;
  });
}

/** Honey-oak base cabinets with a black worktop, w wide and h tall, at (x, y). */
function cabinets(g: Ctx, x: number, y: number, w: number, h: number, doors: number): void {
  px(g, P.top, x, y, w, 4);
  px(g, P.blackHi, x, y, w, 1);
  px(g, P.wood, x + 1, y + 4, w - 2, h - 4);
  const dw = Math.floor((w - 2) / doors);
  for (let i = 0; i < doors; i++) {
    const dx = x + 1 + i * dw;
    px(g, P.woodLo, dx, y + 4, 1, h - 4);
    px(g, P.woodHi, dx + 2, y + 6, dw - 4, 1);
    px(g, P.black, dx + (i % 2 === 0 ? dw - 4 : 3), y + 10, 1, 6); // the handle
  }
  px(g, P.black, x + 1, y + h - 3, w - 2, 3); // kick board
}

/** The fume hood: 112 wide, 150 tall. A mini basketball hoop hangs on the sash. */
function hood(): Sprite {
  return prop('hood', 112, 150, (g) => {
    px(g, P.hood, 0, 0, 112, 108);
    px(g, P.hoodHi, 0, 0, 112, 2);
    px(g, P.hoodLo, 0, 32, 112, 1);
    // The louvres.
    for (let i = 0; i < 9; i++) for (let r = 0; r < 4; r++) px(g, P.slot, 8 + i * 11, 38 + r * 4, 8, 2);
    // The caution notice.
    px(g, P.black, 48, 34, 12, 14);
    px(g, P.paper, 50, 36, 8, 2);
    for (let r = 0; r < 3; r++) px(g, P.slot, 50, 40 + r * 2, 8, 1);
    // The sash: a steel frame round the glass, and the lit inside.
    px(g, C.steelLo, 4, 58, 104, 48);
    px(g, P.glassIn, 7, 61, 98, 42);
    px(g, P.glassInLo, 7, 92, 98, 11);
    // Inside: a test tube rack, a jug, a flask.
    px(g, C.white, 16, 88, 22, 4);
    for (let i = 0; i < 5; i++) {
      px(g, C.glass, 17 + i * 4, 80, 2, 9);
      px(g, '#3a7ae0', 17 + i * 4, 85, 2, 4);
    }
    px(g, '#e8e2c8', 72, 74, 14, 18);
    px(g, '#9cc8d8', 72, 84, 14, 8);
    px(g, '#e8e2c8', 76, 70, 6, 4);
    px(g, P.black, 48, 86, 10, 6);
    px(g, P.black, 51, 80, 4, 6);
    px(g, C.steelHi, 4, 58, 104, 1);
    px(g, C.steel, 40, 101, 18, 2); // the sash handle
    // The mini hoop on the right of the sash: backboard, orange rim, net.
    px(g, C.white, 78, 60, 24, 18);
    px(g, P.black, 78, 60, 24, 1);
    px(g, P.black, 78, 77, 24, 1);
    px(g, P.black, 78, 60, 1, 18);
    px(g, P.black, 101, 60, 1, 18);
    px(g, P.black, 85, 66, 10, 1);
    px(g, P.black, 85, 66, 1, 7);
    px(g, P.black, 94, 66, 1, 7);
    px(g, P.rim, 82, 77, 16, 2);
    for (let i = 0; i < 4; i++) px(g, C.white, 83 + i * 4, 79, 1, 8 - Math.abs(i - 1.5) * 2);
    px(g, C.white, 84, 82, 12, 1);
    px(g, C.white, 86, 86, 8, 1);
    // Worktop and base cabinets.
    cabinets(g, 0, 106, 112, 44, 3);
  });
}

/** Two 3D printer tents on a drawer cabinet: 84 wide, 96 tall. */
function printers(): Sprite {
  return prop('printers', 84, 96, (g) => {
    for (const x of [2, 43]) {
      px(g, P.black, x, 6, 39, 48);
      px(g, P.blackHi, x, 6, 39, 2);
      px(g, P.blackHi, x + 19, 8, 1, 46); // the zip
      // The clear window, rounded.
      ell(g, P.tentWin, x + 19.5, 30, 11, 16);
      ell(g, '#6c7888', x + 17, 25, 5, 7);
      px(g, P.teal, x + 10, 46, 19, 2); // a teal stripe: no brand
    }
    // A clear cover thrown over the left tent.
    px(g, '#c8d0d8', 6, 0, 22, 12);
    px(g, '#e8eef2', 8, 2, 8, 3);
    // The drawer cabinet.
    px(g, P.wood, 0, 54, 84, 42);
    px(g, P.woodLo, 42, 54, 1, 42);
    for (const x of [4, 46]) {
      px(g, P.woodHi, x, 57, 34, 10);
      px(g, P.woodLo, x, 66, 34, 1);
      px(g, P.black, x + 13, 61, 8, 1);
    }
    px(g, P.black, 0, 93, 84, 3);
  });
}

/** The chemical storage door in its blue frame, with a DANGER sign: 46 wide, 110 tall. A little whiteboard hangs to its left. */
function chemDoor(): Sprite {
  return prop('chem', 62, 110, (g) => {
    // The little whiteboard with a ticked note.
    px(g, C.steel, 0, 34, 13, 18);
    px(g, C.white, 1, 35, 11, 16);
    px(g, '#4a4f66', 2, 38, 6, 1);
    px(g, '#2a8a3a', 9, 37, 2, 2);
    // The door.
    const x = 16;
    px(g, P.frame, x, 0, 46, 110);
    px(g, P.frameHi, x, 0, 46, 1);
    px(g, P.door, x + 4, 4, 38, 106);
    px(g, P.doorHi, x + 6, 6, 2, 102);
    px(g, P.doorLo, x + 40, 4, 2, 106);
    for (let i = 0; i < 6; i++) px(g, P.doorLo, x + 12 + i * 5, 10, 1, 94); // the grain
    px(g, '#d8b040', x + 8, 60, 7, 2); // the lever handle
    px(g, '#d8b040', x + 8, 57, 2, 5);
    // The DANGER sign: red band, then lines of small print.
    px(g, P.paper, x + 18, 22, 20, 18);
    px(g, P.black, x + 18, 22, 20, 1);
    px(g, P.red, x + 20, 24, 16, 5);
    px(g, P.paper, x + 23, 26, 10, 1);
    for (let r = 0; r < 4; r++) px(g, P.black, x + 21, 31 + r * 2, r === 3 ? 10 : 14, 1);
  });
}

/** The drying peg rack with flasks on it, over the sink counter: 72 wide, 104 tall. */
function sink(): Sprite {
  return prop('sink', 72, 104, (g) => {
    // The peg board.
    px(g, P.black, 4, 0, 50, 48);
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) {
        const x = 8 + c * 8 + (r % 2) * 2;
        const y = 4 + r * 7;
        px(g, P.peg, x, y + 2, 1, 1);
        px(g, P.peg, x + 1, y + 1, 1, 1);
        px(g, P.peg, x + 2, y, 1, 1);
      }
    }
    // Round-bottom flasks hanging upside down, and a brush.
    for (const [x, y] of [[22, 6], [32, 10], [44, 16]] as const) {
      ell(g, P.flask, x, y, 5, 5);
      px(g, P.flask, x - 1, y + 4, 2, 5);
      px(g, C.white, x - 2, y - 2, 2, 2);
    }
    px(g, '#e0c890', 9, 10, 2, 10);
    px(g, '#5a3a20', 7, 20, 6, 12);
    // The drip tray.
    px(g, C.steel, 2, 48, 56, 3);
    // The sink counter.
    cabinets(g, 0, 68, 72, 36, 2);
    // Faucet, sink bowl edge, paper towel roll.
    px(g, C.steel, 30, 54, 2, 14);
    px(g, C.steel, 30, 54, 10, 2);
    px(g, C.steel, 38, 56, 2, 4);
    px(g, P.black, 22, 68, 26, 2);
    px(g, C.white, 4, 52, 12, 16);
    px(g, '#d8d4c8', 4, 52, 2, 16);
  });
}

/** The teacher's desk under two wall shelves of binders, with a monitor and chair: 120 wide, 134 tall. */
function desk(): Sprite {
  return prop('desk', 120, 134, (g) => {
    // Shelves on brackets, packed with binders and books.
    for (const [y, n] of [[0, 14], [30, 16]] as const) {
      for (let i = 0; i < n; i++) {
        const h = 16 + ((i * 7) % 6);
        px(g, P.binders[(i * 3 + y) % P.binders.length]!, 8 + i * 6, y + 22 - h, 5, h);
      }
      px(g, P.black, 0, y + 22, 112, 3);
      px(g, C.steelLo, 20, y + 25, 2, 5);
      px(g, C.steelLo, 90, y + 25, 2, 5);
    }
    // A periodic table taped under the shelves.
    px(g, P.paper, 12, 60, 26, 18);
    for (let r = 0; r < 4; r++) px(g, '#b8c0d8', 14, 63 + r * 3, r === 0 ? 4 : 22, 2);
    // The desk: black top, drawer pedestal on the right.
    px(g, P.top, 0, 96, 120, 4);
    px(g, P.blackHi, 0, 96, 120, 1);
    px(g, P.black, 2, 100, 3, 34);
    px(g, P.wood, 90, 100, 28, 34);
    for (let r = 0; r < 3; r++) {
      px(g, P.woodLo, 90, 108 + r * 9, 28, 1);
      px(g, P.black, 101, 103 + r * 9, 6, 1);
    }
    // Monitor and a coffee tumbler.
    px(g, P.black, 52, 74, 34, 20);
    px(g, '#31384a', 54, 76, 30, 15);
    px(g, P.black, 66, 94, 6, 2);
    px(g, '#c8ccd2', 36, 84, 7, 12);
    // The office chair.
    px(g, P.black, 58, 102, 22, 16);
    px(g, P.black, 54, 116, 28, 4);
    px(g, P.black, 66, 120, 3, 8);
    px(g, P.black, 56, 128, 24, 2);
    px(g, P.black, 56, 130, 2, 2);
    px(g, P.black, 78, 130, 2, 2);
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
  const at = (s: Sprite, x: number): void => {
    const sx = Math.round(x - camX);
    if (sx + s.width > 0 && sx < VIEW.width) put1(ctx, s, sx, base - s.height);
  };
  at(hood(), p.hood);
  at(printers(), p.printers);
  at(chemDoor(), p.chem);
  at(sink(), p.pegs);
  at(desk(), p.desk);
}

/** Room number plates over the doorways: numbers only, so nothing needs translating. 215 is the prep area. */
const ROOMS = ['215', '216'];

/**
 * The doorways between the rooms: a short stretch of the partition wall each
 * side, a blue-painted frame, and a dim opening onto the next room. He walks
 * straight through; nothing here is collision.
 */
export function drawDoorways(ctx: Ctx, level: Level, camX: number): void {
  const d = level.decor;
  if (!d) return;
  const floorY = level.floorY;
  const OPEN = 56;
  const TOP = floorY - 104;
  d.doorways.forEach((cx, i) => {
    const x = Math.round(cx - camX - OPEN / 2);
    if (x + OPEN + 24 < 0 || x - 24 > VIEW.width) return;
    // The partition's end walls, a shade darker than the back wall.
    for (const wx of [x - 14, x + OPEN + 4]) {
      rect(ctx, C.wallShade, wx, CEIL_H, 10, floorY - FLOOR_BACK - CEIL_H);
      rect(ctx, C.wallLo, wx, CEIL_H, 1, floorY - FLOOR_BACK - CEIL_H);
    }
    // The bulkhead over the door.
    rect(ctx, C.wallShade, x - 4, CEIL_H, OPEN + 8, TOP - CEIL_H - 4);
    // The opening: the next room, a little dimmer.
    rect(ctx, '#dcc690', x, TOP, OPEN, floorY - FLOOR_BACK - TOP);
    rect(ctx, '#cdb57c', x, TOP, OPEN, 6);
    // The blue frame.
    rect(ctx, C.outline, x - 5, TOP - 5, OPEN + 10, 1);
    rect(ctx, P.frame, x - 4, TOP - 4, OPEN + 8, 4);
    rect(ctx, P.frame, x - 4, TOP, 4, floorY - FLOOR_BACK - TOP);
    rect(ctx, P.frame, x + OPEN, TOP, 4, floorY - FLOOR_BACK - TOP);
    rect(ctx, P.frameHi, x - 4, TOP - 4, OPEN + 8, 1);
    rect(ctx, C.outline, x - 5, TOP - 4, 1, floorY - FLOOR_BACK - TOP + 4);
    rect(ctx, C.outline, x + OPEN + 4, TOP - 4, 1, floorY - FLOOR_BACK - TOP + 4);
    // The number of the room ahead, on the bulkhead.
    const plate = (px0: number, label: string): void => {
      rect(ctx, C.outline, px0 - 1, TOP - 19, 26, 11);
      rect(ctx, '#2f3446', px0, TOP - 18, 24, 9);
      drawTextCentred(ctx, label, px0 + 12, TOP - 17, '#e8edf2');
    };
    plate(x + OPEN / 2 - 12, ROOMS[i] ?? '');
  });
}
