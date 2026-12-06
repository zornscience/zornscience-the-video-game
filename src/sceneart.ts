// Cutscene panels mix scene-specific sprites with the game's rooms and characters.
// The opening keeps its key art above the on-screen story captions.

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
  brassLight: '#ecd08a',
  hall: '#16263f', // the hall glimpsed through the lab's doorway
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

/** Power cord at the wall outlet. The unplugged position leaves a visible gap. */
function wallPower(ctx: Ctx, x: number, y: number, plugged: boolean): void {
  rect(ctx, C.outline, x - 1, y - 1, 19, 25);
  rect(ctx, C.paper, x, y, 17, 23);
  for (const top of [y + 4, y + 14]) {
    rect(ctx, C.outline, x + 5, top, 2, 4);
    rect(ctx, C.outline, x + 10, top, 2, 4);
  }
  const plug = plugged ? x + 3 : x + 32;
  const plugY = plugged ? y + 11 : y + 19;
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(plug + 12, plugY + 4);
  ctx.bezierCurveTo(plug + 30, plugY + 5, x + 30, y + 39, x + 80, y + 35);
  ctx.stroke();
  if (!plugged) {
    rect(ctx, C.steel, plug - 6, plugY + 1, 7, 2);
    rect(ctx, C.steel, plug - 6, plugY + 5, 7, 2);
  }
  rect(ctx, C.outline, plug, plugY, 14, 9);
  rect(ctx, C.steelDark, plug + 2, plugY + 1, 10, 3);
}

/** The portal grows in place with a slow change in size and steady light. */
function introPortal(ctx: Ctx, x: number, y: number, progress: number, creature = false): void {
  const art = pack(creature ? 'intro-portal-creature' : 'intro-portal');
  const scale = 0.88 * progress;
  put1(ctx, art, x - art.width * scale / 2, y - art.height * scale / 2, false, scale);
}

// ---- Panels -------------------------------------------------------------------

type PanelArt = (ctx: Ctx, k: number, tick: number, tune: Tunables, words: ScreenWords) => void; // k = 0..1 through the panel

const INTRO: PanelArt[] = [
  // A familiar lab and an unmistakable packed lunch.
  (ctx) => {
    room(ctx);
    windowAt(ctx, 40);
    windowAt(ctx, 330);
    bench(ctx, 179, 2);
    put1(ctx, pack('intro-lunch'), 210, 23, false, 0.8);
    zorn(ctx, 112, FLOOR, 3, 1);
  },
  // A close look at the demonstrator before it is plugged in.
  (ctx) => {
    rect(ctx, X.closet, 0, 0, W, VIEW.height);
    rect(ctx, '#272d35', 112, 4, 330, 142);
    rect(ctx, X.shelf, 140, 146, 290, 9);
    rect(ctx, X.shelf, 365, 85, 69, 5);
    rect(ctx, C.woodDark, 383, 47, 42, 38);
    rect(ctx, C.steelDark, 268, 0, 2, 14);
    rect(ctx, C.beam, 263, 13, 12, 8);
    put1(ctx, pack('intro-demonstrator'), 194, 26);
    zorn(ctx, 72, FLOOR, 3, 1);
  },
  // Power goes in. The portal opens and the first Staticling comes out.
  (ctx, k) => {
    room(ctx);
    wallPower(ctx, 90, 62, true);
    bench(ctx, 148, 2);
    put1(ctx, pack('intro-demonstrator'), 146, 14, false, 0.73);
    introPortal(ctx, k >= 0.34 ? 377 : 362, 79, Math.min(1, k * 4), k >= 0.34);
    zorn(ctx, 33, FLOOR, 3, 1);
  },
  // Match-cut from the mascot on its pedestal to its theft in the lab.
  (ctx, k, tick) => {
    if (k < 0.31) {
      rect(ctx, '#29343e', 0, 0, W, FLOOR);
      windowAt(ctx, 44);
      windowAt(ctx, 346);
      drawFloorTiles(ctx, FLOOR, 0, 4);
      rect(ctx, C.steelDark, 182, 124, 116, 26);
      rect(ctx, C.steel, 177, 120, 126, 6);
      rect(ctx, X.brassLight, 213, 130, 54, 13);
      put1(ctx, pack('intro-brass-dormant'), 189, 3, false, 0.76);
      introPortal(ctx, 345, 75, Math.min(0.65, k * 3));
      return;
    }
    room(ctx);
    bench(ctx, 69, 2);
    const stolen = k >= 0.42;
    const mounted = k >= 0.66;
    put1(ctx, pack(stolen ? 'intro-demonstrator-empty' : 'intro-demonstrator'), 74, 14, false, 0.73);
    introPortal(ctx, 263, 76, 0.9);
    if (mounted) {
      put1(ctx, pack('intro-brass-running'), 324 + (k - 0.66) * 46, 16, false, 0.92);
      chevrons(ctx, 269, 40, X.brassLight, 2, tick);
    } else {
      put1(ctx, pack('intro-brass-dormant'), 333, 16, false, 0.92);
      if (stolen) {
        const travel = (k - 0.42) / 0.24;
        put1(ctx, pack('intro-dial'), 158 + travel * 220, 62 - travel * 13 - Math.sin(travel * Math.PI) * 32, false, 0.68);
      }
    }
  },
  // The box is disconnected, but the portal is still open and the Brassman escapes.
  (ctx, k, tick) => {
    room(ctx);
    wallPower(ctx, 107, 62, false);
    bench(ctx, 166, 1);
    put1(ctx, pack('intro-demonstrator-empty'), 166, 22, false, 0.65);
    introPortal(ctx, 319, 77, 0.88);
    rect(ctx, C.exitFrame, 415, 31, 65, 119);
    rect(ctx, X.hall, 423, 40, 57, 110);
    zorn(ctx, 32, FLOOR, 3, 1);
    put1(ctx, pack('intro-brass-running'), 347 + Math.min(1, k * 1.75) * 139, 37, false, 0.78);
    chevrons(ctx, 363, 19, C.exitSign, 3, tick);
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

/** The Brassman going in through the doors: he passes in front of the near jamb and is gone at the far one. */
function intoCafeteria(ctx: Ctx, x: number, tick: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, 440, VIEW.height);
  ctx.clip();
  brassman(ctx, x, FLOOR, 3, true, Math.floor(tick / 10) % 2 === 0 ? 2 : -2);
  ctx.restore();
}

const GALLERIA_OUTRO: PanelArt[] = [
  // The statue ducks through the CAFETERIA doors with the dial.
  (ctx, k, tick) => {
    galleryEnd(ctx);
    zorn(ctx, 84, FLOOR, 3, 1);
    intoCafeteria(ctx, 300 + k * 130, tick);
    chevrons(ctx, 250, 82, C.exitSign, 4, tick);
  },
  // Beside the doors, a small Staticling keeps trying a tear that is too small for it.
  (ctx, _k, tick) => {
    galleryEnd(ctx);
    drawTear(ctx, 306, FLOOR - 52, FLOOR, tick, 2);
    zorn(ctx, 84, FLOOR, 3, 1);
    intoCafeteria(ctx, 424, tick);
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
