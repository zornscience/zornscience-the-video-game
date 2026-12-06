// Placeholder cutscene panels, drawn with the same shapes as the game.
// The story is carried by the captions in the page (English or Spanish); the
// few words drawn here are labels on objects in the fictional school.
// Art stays in the upper two thirds: the caption bar covers the rest.

import type { SceneId, SceneState } from './game';
import { SCENES } from './game';
import { drawCafeteriaBoard, drawCafeteriaDoors, drawGalleriaBackdrop, drawTear } from './galleriaart';
import { ANCHOR, drawBank, drawBrassPoster, drawHallBackdrop } from './hallart';
import { drawFloorTiles, drawOkSlide, drawRoom, drawWindow, type ScreenWords } from './labart';
import { pack } from './pack';
import { put1 } from './pix';
import { furniture, groundMark, staticling, staticlingGrounded } from './props';
import { brassman } from './brass';
import { C, drawProjector, rect, type Ctx } from './render';
import { VIEW, frames, type Tunables } from './tunables';
import { drawZorn, type ZornPose } from './zorn';

const W = VIEW.width;
const FLOOR = 150; // floor line of every panel

const X = {
  dark: '#10151c',
  closet: '#1b212b',
  shelf: '#3b3226',
  brass: '#c9a04a',
  brassLight: '#ecd08a',
  brassDark: '#8a6a2c',
  patina: '#4f9a86',
  yellow: '#d9c36a',
  magenta: '#c0338f',
  foam: '#f4f7fa',
  foamShade: '#cbd6df',
  portalA: '#7a3cc4',
  portalB: '#c35ad6',
  portalC: '#f0b6ff',
  hall: '#16263f', // the hall glimpsed through the lab's doorway
  bag: '#9b7a4d',
  bagDark: '#7a5d37',
  green: '#3ecf7c',
  red: '#d8574b',
} as const;

function label(ctx: Ctx, text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center'): void {
  ctx.font = `bold ${size}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function zorn(ctx: Ctx, x: number, feetY: number, scale: number, facing: -1 | 1, pose: ZornPose = 'idle', frame = 0): void {
  if (scale === 3) {
    // Close shots use the pack's larger frames, at their own size: feet anchored at (60, 103) of a 120 x 112 tile.
    const s = pack(pose === 'selfie' ? 'cutscene-selfie' : pose === 'lower' ? 'cutscene-selfie-lower' : 'cutscene-idle');
    put1(ctx, s, x + 7 * scale - 60, feetY - 103, facing === -1);
    return;
  }
  // `scale` counts in 30 px figures; the gameplay frames are 60 px tall with a 20 x 58 box.
  const k = scale / 2;
  ctx.save();
  ctx.translate(x + 7 * scale - 10 * k, feetY - 58 * k);
  ctx.scale(k, k);
  drawZorn(ctx, 0, 0, facing, pose, frame);
  ctx.restore();
}

function room(ctx: Ctx): void {
  drawRoom(ctx, FLOOR, -31, false); // lights clear of the panel dots
  drawFloorTiles(ctx, FLOOR, 0, 4);
}

function windowAt(ctx: Ctx, x: number): void {
  drawWindow(ctx, x, 36);
}

/** A run of lab cabinets, 80 px each, standing on the floor. */
function bench(ctx: Ctx, x: number, cabinets: number): void {
  rect(ctx, 'rgba(70, 40, 20, 0.22)', x - 2, FLOOR - 1, cabinets * 80 + 4, 3);
  for (let i = 0; i < cabinets; i++) put1(ctx, furniture('counter', 80, 48), x + i * 80, FLOOR - 48);
}

/** The 1958 demonstrator: brass face, big dial, faded yellow label with a magenta trefoil. */
function demonstrator(ctx: Ctx, x: number, y: number, s: number, pointer: 'rest' | 'out', hasDial: boolean): void {
  const u = (n: number): number => n * s;
  rect(ctx, C.outline, x - u(1), y - u(1), u(30), u(20));
  rect(ctx, X.shelf, x, y, u(28), u(18));
  rect(ctx, X.brass, x + u(2), y + u(2), u(24), u(14));
  rect(ctx, X.brassLight, x + u(2), y + u(2), u(24), u(1));
  // Dial, or the empty socket once it has been torn off.
  const dx = x + u(9);
  const dy = y + u(9);
  rect(ctx, C.outline, dx - u(6), dy - u(6), u(12), u(12));
  if (hasDial) {
    rect(ctx, C.paper, dx - u(5), dy - u(5), u(10), u(10));
    ctx.fillStyle = C.outline;
    if (pointer === 'out') for (let i = 0; i < 4; i++) ctx.fillRect(dx + u(i), dy - u(i) - u(1), u(1), u(1));
    else for (let i = 0; i < 4; i++) ctx.fillRect(dx - u(i) - u(1), dy - u(i) - u(1), u(1), u(1));
    rect(ctx, X.red, dx - u(1), dy - u(1), u(2), u(2));
  } else {
    rect(ctx, X.dark, dx - u(4), dy - u(4), u(8), u(8));
  }
  // Label.
  rect(ctx, X.yellow, x + u(17), y + u(4), u(8), u(8));
  rect(ctx, X.magenta, x + u(20), y + u(7), u(2), u(2));
  rect(ctx, X.magenta, x + u(20), y + u(5), u(2), u(1));
  rect(ctx, X.magenta, x + u(18), y + u(9), u(2), u(1));
  rect(ctx, X.magenta, x + u(22), y + u(9), u(2), u(1));
  rect(ctx, C.paper, x + u(17), y + u(13), u(8), u(2));
}

function chevrons(ctx: Ctx, x: number, y: number, color: string, count: number, tick: number): void {
  const slide = Math.floor(tick / 12) % 3;
  ctx.fillStyle = color;
  for (let i = 0; i < count; i++) {
    const ax = x + i * 18 + slide * 3;
    for (let k = 0; k < 4; k++) {
      ctx.fillRect(ax + k * 2, y - 8 + k * 2, 3, 3);
      ctx.fillRect(ax + k * 2, y + 6 - k * 2, 3, 3);
    }
  }
}

function portal(ctx: Ctx, cx: number, cy: number, tick: number): void {
  // Slow pulse: one size step every half second. No flashing.
  const pulse = Math.floor(tick / 30) % 2;
  const rings: [string, number][] = [[X.portalA, 34], [X.portalB, 24], [X.portalC, 13], [X.dark, 6]];
  for (const [color, r0] of rings) {
    const r = r0 + pulse * 2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.7, r, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- Panels -------------------------------------------------------------------

type PanelArt = (ctx: Ctx, k: number, tick: number, tune: Tunables, words: ScreenWords) => void; // k = 0..1 through the panel

const INTRO: PanelArt[] = [
  // Mr. Zorn packs his lunch.
  (ctx, k) => {
    room(ctx);
    windowAt(ctx, 40);
    windowAt(ctx, 330);
    bench(ctx, 150, 2);
    // Satchel on the bench, lunch bag sliding into it.
    rect(ctx, C.outline, 229, FLOOR - 84, 54, 40);
    rect(ctx, C.pants, 230, FLOOR - 83, 52, 38);
    rect(ctx, C.steel, 252, FLOOR - 70, 8, 5);
    const drop = Math.min(1, k * 1.6);
    const bx = 196 + drop * 44;
    const by = FLOOR - 110 + drop * 24;
    if (drop < 1) {
      rect(ctx, C.outline, bx - 1, by - 1, 22, 28);
      rect(ctx, X.bag, bx, by, 20, 26);
      rect(ctx, X.bagDark, bx, by, 20, 5);
      rect(ctx, X.green, bx + 6, by + 11, 8, 8);
    }
    rect(ctx, C.pants, 230, FLOOR - 62, 52, 17);
    zorn(ctx, 110, FLOOR, 3, 1);
  },
  // The 1958 demonstrator in the science closet.
  (ctx, _k, tick) => {
    rect(ctx, X.closet, 0, 0, W, VIEW.height);
    rect(ctx, X.dark, 0, FLOOR, W, VIEW.height - FLOOR);
    // Bulb with a soft, slow glow.
    ctx.globalAlpha = 0.16 + (Math.floor(tick / 40) % 2) * 0.04;
    ctx.fillStyle = C.beam;
    ctx.beginPath();
    ctx.ellipse(250, 34, 150, 96, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    rect(ctx, C.steelDark, 249, 0, 2, 20);
    rect(ctx, C.beam, 245, 20, 10, 10);
    // Shelves, cases and an old balance.
    for (const y of [70, 128]) rect(ctx, X.shelf, 150, y, 310, 5);
    rect(ctx, C.woodDark, 160, 42, 44, 28);
    rect(ctx, C.woodDark, 400, 46, 50, 24);
    rect(ctx, C.steel, 372, 108, 2, 20);
    rect(ctx, C.steel, 356, 108, 34, 2);
    rect(ctx, C.steelDark, 352, 110, 12, 3);
    rect(ctx, C.steelDark, 382, 110, 12, 3);
    demonstrator(ctx, 220, 74, 3, 'rest', true);
    label(ctx, '1958', 283, 120, 9, C.outline);
    zorn(ctx, 70, FLOOR, 3, 1);
  },
  // Plugged in: pointer to OUT, foam to the ceiling, the portal opens.
  (ctx, k, tick) => {
    room(ctx);
    bench(ctx, 50, 2);
    demonstrator(ctx, 96, FLOOR - 82, 2, 'out', true);
    label(ctx, 'OUT', 124, FLOOR - 92, 11, C.warn);
    // Cord to the wall socket.
    rect(ctx, C.outline, 152, FLOOR - 60, 30, 2);
    rect(ctx, C.paper, 182, FLOOR - 66, 8, 12);
    // Foam column, rising to the ceiling and spreading. Kept left of the portal.
    const rise = Math.min(1, k * 2.2);
    const top = FLOOR - 82 - rise * (FLOOR - 82);
    rect(ctx, X.foamShade, 100, top, 34, FLOOR - 82 - top);
    rect(ctx, X.foam, 104, top, 26, FLOOR - 82 - top);
    if (rise >= 1) {
      const spread = Math.min(1, (k - 0.45) * 3) * 70;
      rect(ctx, X.foamShade, 117 - spread, 0, spread * 2, 12);
      rect(ctx, X.foam, 117 - spread + 4, 0, spread * 2 - 8, 8);
    }
    if (k > 0.3) portal(ctx, 360, 84, tick);
    zorn(ctx, 214, FLOOR, 3, 1);
  },
  // The Brassman takes the Return Dial and leaves.
  (ctx, k, tick) => {
    room(ctx);
    bench(ctx, 36, 1);
    demonstrator(ctx, 52, FLOOR - 82, 2, 'out', false);
    portal(ctx, 210, 70, tick);
    // Doorway to the hall on the right.
    rect(ctx, C.exitFrame, 420, FLOOR - 98, 60, 98);
    rect(ctx, X.hall, 426, FLOOR - 92, 54, 92);
    const bx = 250 + k * 150;
    brassman(ctx, bx, FLOOR, 2, true, Math.floor(tick / 10) % 2 === 0 ? 2 : -2);
    zorn(ctx, 160, FLOOR, 2, 1);
    chevrons(ctx, 250, 28, C.exitSign, 4, tick);
  },
];

const OUTRO: PanelArt[] = [
  // The bell, and the wall panel flipped to HDMI 2.
  (ctx, k) => {
    room(ctx);
    // Bell on the wall with still sound marks.
    rect(ctx, C.outline, 59, 37, 30, 30);
    rect(ctx, X.red, 60, 38, 28, 28);
    rect(ctx, X.brassLight, 68, 46, 12, 12);
    ctx.fillStyle = C.chalk;
    for (const [dx, dy] of [[-14, 0], [-10, -14], [38, 0], [34, -14]] as const) ctx.fillRect(64 + dx, 50 + dy, 6, 2);
    // Input panel.
    rect(ctx, C.outline, 219, 39, 142, 62);
    rect(ctx, C.steelDark, 220, 40, 140, 60);
    const two = k > 0.45;
    rect(ctx, two ? C.steel : C.exitSign, 228, 50, 58, 22);
    rect(ctx, two ? C.exitSign : C.steel, 294, 50, 58, 22);
    label(ctx, 'HDMI 1', 257, 62, 11, C.outline);
    label(ctx, 'HDMI 2', 323, 62, 11, C.outline);
    rect(ctx, two ? C.exitSign : C.steelDark, 284, 82, 12, 8);
    zorn(ctx, 250, FLOOR, 3, 1);
  },
  // The cart stops just short of his shoes. SIGNAL OK.
  (ctx, k, tick, tune, words) => {
    room(ctx);
    const stopX = 250;
    const x = stopX - (1 - Math.min(1, k * 2.5)) * 170;
    const stopped = k >= 0.4;
    ctx.save();
    ctx.translate(x, FLOOR);
    ctx.scale(3, 3);
    drawProjector(ctx, -tune.projectorWidth, 0, tune, { dir: 1, phase: stopped ? 'idle' : 'charge', t: 0, stop: null }, tick);
    ctx.restore();
    if (stopped) {
      // Its screen, in the same frame the error messages use, with the candy jar slide.
      drawOkSlide(ctx, 40, 18, 190, 50, words.ok);
      // Skid mark.
      rect(ctx, C.chalk, 60, FLOOR + 6, 100, 2);
    }
    // "Let's go!" and the selfie.
    zorn(ctx, stopX + 14, FLOOR, 3, -1, !stopped || k <= 0.55 ? 'idle' : k > 0.85 ? 'lower' : 'selfie');
  },
  // Into the blue-locker hall: a brass boot and the dial.
  (ctx, k, tick) => {
    // The same hall Level 2 is played in, with its lockers seen close.
    drawHallBackdrop(ctx, FLOOR);
    drawBank(ctx, 118, FLOOR, 6, 2);
    drawBank(ctx, 268, FLOOR, 9, 2);
    // Lab door frame on the left, Mr. Zorn looking down the hall.
    rect(ctx, C.exitFrame, 0, FLOOR - 104, 92, 104);
    rect(ctx, C.wall, 0, FLOOR - 98, 86, 98);
    zorn(ctx, 28, FLOOR, 3, 1);
    // The Brassman leaves at the right edge, most of it already out of view.
    brassman(ctx, 380 + k * 90, FLOOR, 3, true, Math.floor(tick / 10) % 2 === 0 ? 2 : -2);
    chevrons(ctx, 150, 16, C.exitSign, 5, tick);
  },
];

/** The end of the locker hall: the plaster wall, banks of lockers, and the galleria doors on the right, open. */
function hallEnd(ctx: Ctx): void {
  drawHallBackdrop(ctx, FLOOR);
  drawBank(ctx, 10, FLOOR, 9);
  drawBank(ctx, 316, FLOOR, 5);
  // The pack's doors at twice their size, like the figures in front of them.
  put1(ctx, pack('exit-open'), 404 - ANCHOR.exit.x * 2, FLOOR - ANCHOR.exit.y * 2, false, 2);
}

const HALL_OUTRO: PanelArt[] = [
  // On time or not, the poster by the doors is empty: the figure has stepped out of it.
  (ctx, k) => {
    hallEnd(ctx);
    drawBrassPoster(ctx, 170, 40, 128, 80, k > 0.35 ? false : true);
    zorn(ctx, 96, FLOOR, 3, 1);
  },
  // The Staticlings hop off the cart, discharged, and a brass boot leaves through the galleria doors.
  (ctx, k, tick) => {
    hallEnd(ctx);
    drawBrassPoster(ctx, 170, 40, 128, 80, false);
    ctx.save();
    ctx.translate(40, FLOOR);
    ctx.scale(2, 2);
    put1(ctx, pack('cart-roll-0'), -16, -ANCHOR.cart.y);
    const flat = staticlingGrounded();
    put1(ctx, flat, 6, -32 - flat.height);
    const mark = groundMark();
    put1(ctx, mark, 16 - mark.width / 2, -32 - flat.height - 12);
    // A second one hops down and away, a step at a time.
    const hop = Math.min(1, k * 1.6);
    const s = staticling(Math.floor(tick / 10) % 2);
    put1(ctx, s, 48 + hop * 18, -s.height - Math.round(Math.sin(hop * Math.PI) * 14));
    ctx.restore();
    zorn(ctx, 268, FLOOR, 3, 1);
    brassman(ctx, 396 + k * 80, FLOOR, 3, true, Math.floor(tick / 10) % 2 === 0 ? 2 : -2);
    chevrons(ctx, 300, 16, C.exitSign, 4, tick);
  },
];

/** The far end of the gallery: limestone, the rail, the name board on the wall, and the cafeteria doors on the right, open. */
function galleryEnd(ctx: Ctx): void {
  drawGalleriaBackdrop(ctx, FLOOR);
  drawCafeteriaBoard(ctx, 214, 22, 2);
  // The pack's doors at twice their size, like the figures in front of them.
  drawCafeteriaDoors(ctx, 404, FLOOR, true, 2);
}

/** Where the doorway's far jamb hides him, in panel px, and how far he walks in the first panel to be wholly behind it. */
export const DOOR_JAMB = 440;
export const BRASS_GONE = DOOR_JAMB + 6 - 300;

/** The Brassman going in through the doors: he passes in front of the near jamb and is gone at the far one. */
function intoCafeteria(ctx: Ctx, x: number, tick: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, DOOR_JAMB, VIEW.height);
  ctx.clip();
  brassman(ctx, x, FLOOR, 3, true, Math.floor(tick / 10) % 2 === 0 ? 2 : -2);
  ctx.restore();
}

const GALLERIA_OUTRO: PanelArt[] = [
  // The statue ducks through the CAFETERIA doors with the dial.
  (ctx, k, tick) => {
    galleryEnd(ctx);
    zorn(ctx, 84, FLOOR, 3, 1);
    // He is through the far jamb and out of sight before the panel ends.
    intoCafeteria(ctx, 300 + Math.min(1, k / 0.85) * BRASS_GONE, tick);
    chevrons(ctx, 250, 82, C.exitSign, 4, tick);
  },
  // Beside the doors, a small Staticling keeps trying a tear that is too small for it.
  (ctx, _k, tick) => {
    galleryEnd(ctx);
    drawTear(ctx, 306, FLOOR - 52, FLOOR, tick, 2);
    zorn(ctx, 84, FLOOR, 3, 1);
  },
];

const PANELS: Record<SceneId, PanelArt[]> = { intro: INTRO, outro: OUTRO, hallOutro: HALL_OUTRO, galleriaOutro: GALLERIA_OUTRO };

export function drawScene(ctx: Ctx, scene: SceneState, tune: Tunables, words: ScreenWords): void {
  const panel = SCENES[scene.id][scene.panel]!;
  const k = Math.min(1, scene.panelT / frames(panel.seconds));
  rect(ctx, X.dark, 0, 0, W, VIEW.height);
  PANELS[scene.id][scene.panel]!(ctx, k, scene.t, tune, words);
  // Panel dots, top left: which panel this is.
  const count = SCENES[scene.id].length;
  for (let i = 0; i < count; i++) {
    rect(ctx, C.outline, 7 + i * 12, 7, 8, 8);
    rect(ctx, i === scene.panel ? C.white : C.steelDark, 8 + i * 12, 8, 6, 6);
  }
}
