// Cutscene panels mix scene-specific sprites with the game's rooms and characters.
// Key art stays above the on-screen story captions.

import type { SceneId, SceneState } from './game';
import { SCENES } from './game';
import { drawCafeteriaBoard, drawCafeteriaDoors, drawGalleriaBackdrop } from './galleriaart';
import { ANCHOR, drawBank, drawBrassPoster, drawHallBackdrop } from './hallart';
import { drawFloorTiles, drawOkSlide, drawRoom, drawWindow, type ScreenWords } from './labart';
import { K as GYM_K, drawGymBackdrop } from './gymart';
import { drawAudBackdrop } from './auditoriumart';
import { drawFhBackdrop } from './fieldhouseart';
import { drawBsBackdrop } from './basementart';
import { K as LUNCH_K, drawLunchBackdrop, drawMenu } from './lunchart';
import { K as OFFICE_K, drawCopier, drawOfficeBackdrop } from './officeart';
import { pack } from './pack';
import { put1 } from './pix';
import { furniture, groundMark } from './props';
import { drawStaticArt } from './staticart';
import { FROZEN_POSE, brassPose, brassman } from './brass';
import { C, rect, type Ctx } from './render';
import { VIEW, frames } from './tunables';
import { drawZorn, type ZornPose } from './zorn';

const W = VIEW.width;
const FLOOR = 150; // floor line of every panel

const X = {
  dark: '#10151c',
  closet: '#1b212b',
  shelf: '#3b3226',
  brassLight: '#ecd08a',
  hall: '#16263f', // the hall glimpsed through the lab's doorway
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

function demonstrator(ctx: Ctx, x: number, y: number, scale: number, carrying: boolean): void {
  put1(ctx, pack(carrying ? 'intro-demonstrator' : 'intro-demonstrator-empty'), x, y, false, scale);
  if (carrying) label(ctx, 'Pu', Math.round(x + 113 * scale), Math.round(y + 97 * scale), 6, C.outline);
}

/** The portal grows in place with a slow change in size and steady light. */
function introPortal(ctx: Ctx, x: number, y: number, progress: number, creature = false): void {
  const art = pack(creature ? 'intro-portal-creature' : 'intro-portal');
  const scale = 0.88 * progress;
  put1(ctx, art, x - art.width * scale / 2, y - art.height * scale / 2, false, scale);
}

// ---- Panels -------------------------------------------------------------------

type PanelArt = (ctx: Ctx, k: number, tick: number, words: ScreenWords) => void; // k = 0..1 through the panel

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
    demonstrator(ctx, 194, 26, 1, true);
    zorn(ctx, 72, FLOOR, 3, 1);
  },
  // Power goes in. The portal opens and the first Staticling comes out.
  (ctx, k) => {
    room(ctx);
    wallPower(ctx, 90, 62, true);
    bench(ctx, 148, 2);
    demonstrator(ctx, 146, 14, 0.73, true);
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
      brassman(ctx, 199, 120, 113, false);
      introPortal(ctx, 345, 75, Math.min(0.65, k * 3));
      return;
    }
    room(ctx);
    bench(ctx, 69, 2);
    const stolen = k >= 0.42;
    const mounted = k >= 0.66;
    demonstrator(ctx, 74, 14, 0.73, !stolen);
    introPortal(ctx, 263, 76, 0.9);
    if (mounted) {
      brassman(ctx, 324 + (k - 0.66) * 46, FLOOR, 134, true);
      chevrons(ctx, 269, 40, X.brassLight, 2, tick);
    } else {
      brassman(ctx, 333, FLOOR, 134, false);
      if (stolen) {
        const travel = (k - 0.42) / 0.24;
        const x = 157 + travel * 224;
        const y = 59 - travel * 9 - Math.sin(travel * Math.PI) * 32;
        put1(ctx, pack('intro-capsule'), x, y, false, 0.68);
        label(ctx, 'Pu', x + 12, y + 23, 6, C.outline);
      }
    }
  },
  // The box is disconnected, but the portal is still open and the Brassman escapes.
  (ctx, k, tick) => {
    room(ctx);
    wallPower(ctx, 107, 62, false);
    bench(ctx, 166, 1);
    demonstrator(ctx, 166, 22, 0.65, false);
    introPortal(ctx, 319, 77, 0.88);
    rect(ctx, C.exitFrame, 415, 31, 65, 119);
    rect(ctx, X.hall, 423, 40, 57, 110);
    zorn(ctx, 32, FLOOR, 3, 1);
    brassman(ctx, 347 + Math.min(1, k * 1.75) * 139, FLOOR, 113, true);
    chevrons(ctx, 363, 19, C.exitSign, 3, tick);
  },
];

const OUTRO: PanelArt[] = [
  // The bell and a close shot of the two clearly labeled inputs.
  (ctx, k) => {
    room(ctx);
    put1(ctx, pack('scene-bell'), 43, 36);
    put1(ctx, pack('scene-hdmi'), 146, 18);
    const two = k > 0.4;
    const button = two ? 273 : 202;
    rect(ctx, C.exitSign, button - 19, 85, 38, 4);
    label(ctx, 'HDMI 1', 202, 67, 11, C.white);
    label(ctx, 'HDMI 2', 273, 67, 11, C.white);
    zorn(ctx, 328, FLOOR, 3, -1);
  },
  // The cart stops, the picture comes back, and Mr. Zorn takes his selfie.
  (ctx, k, _tick, words) => {
    room(ctx);
    const stopped = k >= 0.44;
    const travel = Math.min(1, k / 0.44);
    const cart = pack('scene-projector');
    put1(ctx, cart, 154 - (1 - travel) * 230, FLOOR - cart.height, true);
    if (stopped) {
      drawOkSlide(ctx, 303, 20, 145, 47, words.ok);
      rect(ctx, C.steelDark, 126, FLOOR - 1, 45, 2);
    }
    zorn(ctx, 253, FLOOR, 3, -1, !stopped || k <= 0.55 ? 'idle' : k > 0.87 ? 'lower' : 'selfie');
  },
  // The stolen capsule is still visible in the Brassman's chest as he flees.
  (ctx, k, tick) => {
    drawHallBackdrop(ctx, FLOOR);
    drawBank(ctx, 118, FLOOR, 6, 2);
    drawBank(ctx, 268, FLOOR, 9, 2);
    rect(ctx, C.exitFrame, 0, FLOOR - 104, 92, 104);
    rect(ctx, C.wall, 0, FLOOR - 98, 86, 98);
    zorn(ctx, 28, FLOOR, 3, 1);
    brassman(ctx, 289 + k * 211, FLOOR - (Math.floor(tick / 9) % 2), 117, true);
  },
];

function hallEnd(ctx: Ctx): void {
  drawHallBackdrop(ctx, FLOOR);
  drawBank(ctx, 10, FLOOR, 9);
  drawBank(ctx, 307, FLOOR, 5);
  put1(ctx, pack('exit-open'), 404 - ANCHOR.exit.x * 2, FLOOR - ANCHOR.exit.y * 2, false, 2);
}

/** Keep walking past the right jamb until the entire sprite is hidden. */
function brassThroughDoor(ctx: Ctx, progress: number, startX: number, jamb: number, tick: number): void {
  const end = jamb + 5;
  const x = startX + Math.min(1, progress * 1.33) * (end - startX);
  if (x >= jamb) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, jamb, FLOOR);
  ctx.clip();
  brassman(ctx, x, FLOOR - (Math.floor(tick / 9) % 2), 122, true);
  ctx.restore();
}

const HALL_OUTRO: PanelArt[] = [
  // The poster goes from familiar mascot portrait to empty pedestal.
  (ctx, k) => {
    hallEnd(ctx);
    drawBrassPoster(ctx, 175, 17, 142, 106, k < 0.36);
    zorn(ctx, 94, FLOOR, 3, 1);
  },
  (ctx, k, tick) => {
    hallEnd(ctx);
    drawBrassPoster(ctx, 153, 18, 133, 97, false);
    put1(ctx, pack('cart-roll-0'), 29, FLOOR - ANCHOR.cart.y * 2, false, 2);
    drawStaticArt(ctx, 'out', 73, FLOOR - 64, false, 2);
    put1(ctx, groundMark(), 52, FLOOR - 64 - 18 - 15);
    const hop = Math.min(1, k * 2.4);
    put1(ctx, pack('scene-staticling'), 60 + hop * 99, 63 + hop * 53 - Math.sin(hop * Math.PI) * 24, false, 0.74);
    zorn(ctx, 189, FLOOR, 3, 1);
    brassThroughDoor(ctx, k, 293, 444, tick);
  },
];

function galleryEnd(ctx: Ctx): void {
  drawGalleriaBackdrop(ctx, FLOOR);
  drawCafeteriaBoard(ctx, 251, 12, 1.5);
  drawCafeteriaDoors(ctx, 404, FLOOR, true, 2);
}

const GALLERIA_OUTRO: PanelArt[] = [
  (ctx, k, tick) => {
    galleryEnd(ctx);
    zorn(ctx, 84, FLOOR, 3, 1);
    brassThroughDoor(ctx, k, 293, 444, tick);
  },
  // The little Staticling touches the fading opening, then bounces away.
  (ctx, k) => {
    galleryEnd(ctx);
    const x = 291;
    const width = Math.round(27 - k * 14);
    const tearLeft = x - Math.round(width / 2);
    ctx.drawImage(pack('intro-portal'), tearLeft, 46, width, 94);
    const creature = pack('scene-staticling');
    const scale = 0.86;
    const reach = k < 0.46 ? k / 0.46 : k < 0.62 ? 1 : Math.max(0.22, 1 - (k - 0.62) * 3.4);
    const bounce = Math.sin(Math.PI * Math.min(1, Math.max(0, (k - 0.62) / 0.25))) * 13;
    put1(ctx, creature, tearLeft - creature.width * scale - 73 + reach * 84, FLOOR - creature.height * scale - bounce, k >= 0.62, scale);
    zorn(ctx, 84, FLOOR, 3, 1);
  },
];

/** A pack frame cut at art density, drawn `scale` times its logical size with its top-left at x, y. */
function big(ctx: Ctx, id: Parameters<typeof pack>[0], x: number, y: number, scale = 1): void {
  const s = pack(id);
  ctx.drawImage(s, Math.round(x), Math.round(y), Math.round((s.width / 2) * scale), Math.round((s.height / 2) * scale));
}

/** A printed card: dark words on pale paper, centred on cx. */
function card(ctx: Ctx, text: string, cx: number, y: number, size: number): void {
  ctx.font = `bold ${size}px ui-monospace, Menlo, Consolas, monospace`;
  const w = Math.ceil(ctx.measureText(text).width) + 12;
  rect(ctx, C.outline, Math.round(cx - w / 2) - 1, y - 1, w + 2, size + 9);
  rect(ctx, C.paper, Math.round(cx - w / 2), y, w, size + 7);
  label(ctx, text, cx, y + (size + 7) / 2 + 0.5, size, C.outline);
}

/** The tray return in the wall, over a steel counter: where the trays go, and where one comes back. */
function trayReturn(ctx: Ctx, x: number): void {
  big(ctx, 'steel-counter', x - 100, FLOOR - 56, 2);
  big(ctx, 'steel-counter', x + 60, FLOOR - 56, 2);
  big(ctx, 'return-hatch', x, 10);
}

const LUNCH_INTRO: PanelArt[] = [
  // The menu board flips to today's special.
  (ctx, k, _tick, words) => {
    drawLunchBackdrop(ctx, FLOOR);
    const cx = 300;
    drawMenu(ctx, cx, 6, 1.1);
    // The dark panel at the top of the board: blank, a flap turning over, then the special.
    const flip = Math.min(1, Math.max(0, (k - 0.22) / 0.12));
    if (flip > 0 && flip < 1) rect(ctx, LUNCH_K.steelHi, cx - 38, 26 - Math.round(8 * (1 - Math.abs(2 * flip - 1))), 96, 2);
    if (flip >= 1) label(ctx, words.lunch.special, cx + 10, 27, 9, C.signText);
    if (k >= 0.45) card(ctx, words.lunch.bread, cx, 116, 9);
    zorn(ctx, 78, FLOOR, 3, 1);
  },
  // His own lunch, and what the label on it says.
  (ctx, k, _tick, words) => {
    drawLunchBackdrop(ctx, FLOOR);
    big(ctx, 'table-long', 214, FLOOR - 80, 2);
    const open = k >= 0.38;
    if (open) {
      big(ctx, 'lunchbox-open', 268, FLOOR - 62 - 81, 0.8);
      card(ctx, words.lunch.tag, 306, 20, 9);
    } else big(ctx, 'lunchbox', 268, FLOOR - 62 - 65, 0.8);
    zorn(ctx, 104, FLOOR, 3, 1);
  },
  // The tray return rattles, and he goes to look.
  (ctx, k, tick) => {
    drawLunchBackdrop(ctx, FLOOR);
    trayReturn(ctx, 318);
    // The tray in the hatch shivers a pixel from side to side: a rattle, not a flash.
    const shiver = Math.floor(tick / 5) % 2;
    big(ctx, 'scene-tray', 318 + shiver, 76, 1);
    chevrons(ctx, 196, 44, C.exitSign, 3, tick);
    zorn(ctx, 34 + k * 96, FLOOR, 2, 1, 'run', Math.floor(tick / 6) & 3);
  },
];

const LUNCH_OUTRO: PanelArt[] = [
  // A tray slides out of the return, under its sign.
  (ctx, k, _tick, words) => {
    drawLunchBackdrop(ctx, FLOOR);
    trayReturn(ctx, 318);
    card(ctx, words.lunch.please, 176, 30, 9);
    const out = 1 - Math.pow(1 - Math.min(1, k / 0.55), 2);
    // From the hatch's mouth, where the arrival scene left one rattling, out along the counter.
    big(ctx, 'scene-tray-tag', 318 - out * 118, 62 - out * 18);
    zorn(ctx, 62, FLOOR, 3, 1);
  },
  // The scrap on it, and the tray going round again without it.
  (ctx, k, _tick, words) => {
    drawLunchBackdrop(ctx, FLOOR);
    trayReturn(ctx, 318);
    const taken = k >= 0.3;
    if (!taken) big(ctx, 'scene-tray-tag', 200, 44);
    else {
      // The empty tray goes back the way it came.
      const back = Math.min(1, (k - 0.3) / 0.5);
      const slid = back * back;
      big(ctx, 'scene-tray', 200 + slid * 118, 58 + slid * 18);
      big(ctx, 'scene-tag', 150, 8, 1.25);
      label(ctx, '1958', 222, 38, 13, C.outline);
      label(ctx, words.lunch.archive, 222, 58, 8, C.outline);
    }
    zorn(ctx, 62, FLOOR, 3, 1);
  },
];

/** The shared copier in a scene: its cabinet `w` px wide with its left side at x. */
function sharedCopier(ctx: Ctx, x: number, pose: 'idle' | 'warning' | 'firing', tick: number): void {
  drawCopier(ctx, x, FLOOR, true, pose, tick);
}

/** A numbered latch plate on the shared copier's side, 14 px square: dark, lit (amber) or closed. */
function latchCard(ctx: Ctx, n: number, x: number, y: number, look: 'dark' | 'lit' | 'closed'): void {
  rect(ctx, C.outline, x - 1, y - 1, 16, 16);
  rect(ctx, look === 'lit' ? OFFICE_K.amber : look === 'closed' ? OFFICE_K.spent : '#4b4a52', x, y, 14, 14);
  label(ctx, look === 'closed' ? '✓' : String(n), x + 7, y + 7.5, 10, look === 'lit' ? C.outline : '#e8e2d0');
}

const OFFICE_INTRO: PanelArt[] = [
  // The door behind the cafeteria, and what it says.
  (ctx, k, _tick, words) => {
    drawOfficeBackdrop(ctx, FLOOR);
    big(ctx, 'service-exit', 300, FLOOR - 96 * 1.4, 1.4);
    card(ctx, words.office.staffOnly, 337, 28, 9);
    // He reads it, and goes in.
    zorn(ctx, 60 + Math.max(0, k - 0.55) * 300, FLOOR, 3, 1);
  },
  // The shared copier, jammed: paper critters hop out, and its latches light 1, 2, 3.
  (ctx, k, tick, words) => {
    drawOfficeBackdrop(ctx, FLOOR);
    const x = 200;
    const firing = Math.floor(tick / 20) % 2 === 0;
    sharedCopier(ctx, x, firing ? 'firing' : 'warning', tick);
    card(ctx, words.office.jam, x + 44, 10, 9);
    // Paper critters hop out of both trays and away across the carpet.
    for (let i = 0; i < 4; i++) {
      const t = ((tick + i * 23) % 92) / 92;
      const dir = i % 2 === 0 ? -1 : 1;
      const hop = Math.abs(Math.sin(t * Math.PI * 3)) * 12;
      const cx = (dir < 0 ? x - 6 : x + 94) + dir * t * 90;
      const cy = FLOOR - 56 + t * 48 - hop;
      rect(ctx, C.outline, cx - 1, cy - 1, 12, 9);
      rect(ctx, '#f6f0e0', cx, cy, 10, 7);
      rect(ctx, C.outline, cx + 2, cy + 2, 2, 2);
      rect(ctx, C.outline, cx + 6, cy + 2, 2, 2);
    }
    for (let n = 0; n < 3; n++) latchCard(ctx, n + 1, x - 40 + n * 20, 60 + n * 12, k >= 0.2 + n * 0.22 ? 'lit' : 'dark');
    zorn(ctx, 56, FLOOR, 3, 1);
  },
];

const OFFICE_OUTRO: PanelArt[] = [
  // The copier prints one last page: the archived equipment card.
  (ctx, k, tick, words) => {
    drawOfficeBackdrop(ctx, FLOOR);
    const x = 250;
    sharedCopier(ctx, x, 'idle', tick);
    for (let n = 0; n < 3; n++) latchCard(ctx, n + 1, x - 40 + n * 20, 60 + n * 12, 'closed');
    // The card slides up out of the output tray and grows into view.
    const out = Math.min(1, k / 0.4);
    const cw = 150;
    const ch = 98;
    const cx = 60;
    const cy = 20 + (1 - out) * 60;
    ctx.globalAlpha = out;
    rect(ctx, C.outline, cx - 1, cy - 1, cw + 2, ch + 2);
    rect(ctx, '#f4ead2', cx, cy, cw, ch);
    rect(ctx, '#c9b98f', cx + 4, cy + 18, cw - 8, 1);
    label(ctx, words.office.card, cx + cw / 2, cy + 10, 8, C.outline);
    put1(ctx, pack('intro-capsule'), cx + 14, cy + 26, false, 1);
    label(ctx, words.office.capsule, cx + 32, cy + 88, 7, C.outline);
    label(ctx, words.office.station, cx + 100, cy + 40, 7, C.outline);
    // The station's floor label is torn off: a ragged edge where it was.
    for (let i = 0; i < 9; i++) rect(ctx, '#10151c', cx + 66 + i * 8, cy + 52 + (i % 2) * 3, 8, ch - 52 - (i % 2) * 3);
    ctx.globalAlpha = 1;
    zorn(ctx, 400, FLOOR, 3, -1);
  },
  // Through the door's window: across the gym, the Brassman walks past.
  (ctx, k, tick) => {
    drawOfficeBackdrop(ctx, FLOOR);
    // The door, close: its window is the gymnasium.
    rect(ctx, C.outline, 150, 8, 190, FLOOR - 8);
    rect(ctx, '#596066', 152, 10, 186, FLOOR - 10);
    rect(ctx, C.outline, 190, 24, 110, 84);
    rect(ctx, '#2c3b47', 192, 26, 106, 80);
    ctx.save();
    ctx.beginPath();
    ctx.rect(192, 26, 106, 80);
    ctx.clip();
    rect(ctx, '#c58c4b', 192, 86, 106, 20); // the gym's wooden floor
    rect(ctx, '#e8d2a0', 192, 92, 106, 1);
    brassman(ctx, 130 + k * 170, 106 - (Math.floor(tick / 9) % 2), 70, true);
    ctx.restore();
    rect(ctx, '#d9dde2', 166, FLOOR - 70, 158, 8); // the push bar
    zorn(ctx, 40, FLOOR, 3, 1);
  },
];

/** A row of boot prints across a scene floor, from x0 to x1; `k` of them shown, the rest still to come. */
function bootPrints(ctx: Ctx, x0: number, x1: number, k: number): void {
  const n = Math.max(0, Math.floor(((x1 - x0) / 18) * k));
  for (let i = 0; i < n; i++) {
    const x = x0 + i * 18;
    const y = FLOOR + 6 + (i % 2) * 5;
    rect(ctx, '#6b4527', x, y, 8, 3);
    rect(ctx, '#6b4527', x + 9, y, 3, 3);
  }
}

/** A scene launcher, big: its barrel's mouth at (x, y), firing a ball along an arc at phase t (0..1). */
function sceneLauncher(ctx: Ctx, x: number, y: number, t: number, warn: boolean): void {
  rect(ctx, GYM_K.steel, x + 30, y, 6, FLOOR - y);
  big(ctx, warn ? 'launcher-warning' : 'launcher-idle', x, y - 30, 1.4);
  // The ball, bouncing away from the barrel across the court.
  const bx = x - 20 - t * 360;
  const u = (((t * 3) + 0.5) % 1) - 0.5;
  const up = 110 * (1 - 4 * u * u);
  rect(ctx, GYM_K.shade, bx - 6, FLOOR - 1, 14, 2);
  big(ctx, 'ball', bx - 8, FLOOR - 16 * 1.4 - up, 1.4);
}

const GYM_INTRO: PanelArt[] = [
  // Through the office's service door: the gym, launchers still running.
  (ctx, k, tick, words) => {
    drawGymBackdrop(ctx, FLOOR);
    big(ctx, 'scoreboard', 40, 16, 1.2);
    sceneLauncher(ctx, 380, 64, (tick % 150) / 150, tick % 150 > 120);
    card(ctx, words.gym.launchers, 360, 12, 9);
    // The office door, open on the left edge; he looks in from it.
    rect(ctx, C.outline, 0, 30, 34, FLOOR - 30);
    rect(ctx, '#596066', 0, 32, 32, FLOOR - 32);
    zorn(ctx, 70 + Math.min(1, k * 2) * 20, FLOOR, 3, 1);
  },
  // Boot prints cross the court toward the far door. He follows them.
  (ctx, k, _tick) => {
    drawGymBackdrop(ctx, FLOOR);
    big(ctx, 'basketball-hoop', 300, 30, 1.2);
    bootPrints(ctx, 120, 470, 1);
    zorn(ctx, 60 + k * 120, FLOOR, 3, 1, k > 0.1 ? 'run' : 'idle', Math.floor(k * 24) % 4);
  },
];

const GYM_OUTRO: PanelArt[] = [
  // The backstage door. The boot prints lead through it.
  (ctx, k, _tick, words) => {
    drawGymBackdrop(ctx, FLOOR);
    big(ctx, 'auditorium-exit', 290, FLOOR - 96 * 1.3, 1.3);
    card(ctx, words.gym.backstage, 336, 16, 9);
    bootPrints(ctx, 40, 300, Math.min(1, 0.4 + k));
    zorn(ctx, 70, FLOOR, 3, 1);
  },
  // Beyond it, stage lights. He steps through.
  (ctx, k) => {
    rect(ctx, '#140f18', 0, 0, W, VIEW.height);
    // The stage: a pale apron and the curtain's edge.
    rect(ctx, '#5a1d2a', 0, 0, 60, FLOOR);
    rect(ctx, '#5a1d2a', W - 60, 0, 60, FLOOR);
    rect(ctx, '#3a2a20', 0, FLOOR, W, 16);
    rect(ctx, '#7a5a3a', 0, FLOOR, W, 2);
    // Lights come up one by one along the batten.
    for (let i = 0; i < 6; i++) {
      const on = k >= 0.1 + i * 0.12;
      const x = 90 + i * 60;
      rect(ctx, C.outline, x - 6, 14, 12, 10);
      if (!on) continue;
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = X.brassLight;
      ctx.beginPath();
      ctx.moveTo(x - 4, 24);
      ctx.lineTo(x + 4, 24);
      ctx.lineTo(x + 30, FLOOR);
      ctx.lineTo(x - 30, FLOOR);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      rect(ctx, X.brassLight, x - 4, 22, 8, 3);
    }
    zorn(ctx, 30 + k * 160, FLOOR, 3, 1, 'run', Math.floor(k * 24) % 4);
  },
];

/** A scene's drop flat, big, its lower edge `up` px over the floor, on its cables. */
function sceneFlat(ctx: Ctx, x: number, up: number): void {
  const s = pack('flat-idle');
  const w = (s.width / 2) * 1.5;
  const h = (s.height / 2) * 1.5;
  const top = FLOOR - up - h;
  rect(ctx, '#3a3046', Math.round(x + w * 0.17), 0, 1, Math.max(0, top + 4));
  rect(ctx, '#3a3046', Math.round(x + w * 0.83), 0, 1, Math.max(0, top + 4));
  big(ctx, 'flat-idle', x, top, 1.5);
}

/** A big spotlight hanging at (x, y), lit or dark, with its beam to the floor when lit. */
function sceneSpot(ctx: Ctx, x: number, y: number, lit: boolean): void {
  if (lit) {
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = X.brassLight;
    ctx.beginPath();
    ctx.moveTo(x + 36, y + 40);
    ctx.lineTo(x + 50, y + 40);
    ctx.lineTo(x + 140, FLOOR);
    ctx.lineTo(x + 20, FLOOR);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  big(ctx, lit ? 'spot-on' : 'spot-off', x, y, 1.4);
}

const AUD_INTRO: PanelArt[] = [
  // Through the backstage door: the stage, its scenery going up and down by itself.
  (ctx, k, tick, words) => {
    drawAudBackdrop(ctx, FLOOR);
    const t = (tick % 216) / 216; // one 3.6 s cycle
    const up = t < 0.61 ? 110 : t < 0.68 ? 110 * (1 - ((t - 0.61) / 0.07) ** 2) : t < 0.875 ? 0 : 110 * ((t - 0.875) / 0.125);
    sceneFlat(ctx, 250, up);
    card(ctx, words.auditorium.rehearsal, 360, 12, 9);
    // The gym's backstage door, open at the left edge; he looks in from it.
    rect(ctx, C.outline, 0, 30, 34, FLOOR - 30);
    rect(ctx, '#2f4552', 0, 32, 32, FLOOR - 32);
    zorn(ctx, 70 + Math.min(1, k * 2) * 20, FLOOR, 3, 1);
  },
  // The boot prints cross the stage. He follows them.
  (ctx, k) => {
    drawAudBackdrop(ctx, FLOOR);
    bootPrints(ctx, 120, 470, 1);
    zorn(ctx, 60 + k * 120, FLOOR, 3, 1, k > 0.1 ? 'run' : 'idle', Math.floor(k * 24) % 4);
  },
];

const AUD_OUTRO: PanelArt[] = [
  // At the stage manager's desk he picks the right input. The flats stop, held up.
  (ctx, k) => {
    drawAudBackdrop(ctx, FLOOR);
    sceneFlat(ctx, 40, 110);
    big(ctx, 'booth', 250, FLOOR - 80 * 1.1, 2.2);
    zorn(ctx, 210, FLOOR, 3, 1, k > 0.5 ? 'thumb' : 'idle');
  },
  // The screen lights up. "Can everyone see my screen?" One empty seat flips up.
  (ctx, k, _tick, words) => {
    drawAudBackdrop(ctx, FLOOR);
    sceneSpot(ctx, 30, 8, true);
    // The screen.
    rect(ctx, C.outline, 150, 18, 220, 96);
    rect(ctx, '#e9e6f0', 152, 20, 216, 92);
    label(ctx, words.auditorium.seeScreen, 260, 66, 9, C.outline);
    // A row of empty seats along the front, one flipping up.
    for (let i = 0; i < 9; i++) {
      const x = 60 + i * 44;
      const up = i === 5 && k > 0.5;
      rect(ctx, C.outline, x - 1, FLOOR + 6, 32, up ? 24 : 16);
      rect(ctx, '#7a2a3a', x, FLOOR + 7, 30, up ? 22 : 14);
      rect(ctx, '#a33c4f', x + 2, FLOOR + 8, 26, 3);
    }
    zorn(ctx, 400, FLOOR, 3, -1);
  },
  // The archived building survey: two basement levels, the way in under the Field House. The dock door lights.
  (ctx, k, _tick, words) => {
    rect(ctx, '#10151c', 0, 0, W, VIEW.height);
    const sx = 40;
    const sy = 14;
    rect(ctx, C.outline, sx - 2, sy - 2, 324, 136);
    rect(ctx, '#e9e6f0', sx, sy, 320, 132);
    label(ctx, words.auditorium.survey, sx + 160, sy + 10, 9, C.outline);
    // Ground level, then two floors below it.
    rect(ctx, '#5a567a', sx + 20, sy + 30, 120, 26);
    rect(ctx, '#5a567a', sx + 170, sy + 36, 120, 20);
    label(ctx, words.auditorium.fieldHouse, sx + 230, sy + 46, 7, '#e9e6f0');
    rect(ctx, '#8a86a0', sx + 10, sy + 58, 300, 2);
    for (let i = 0; i < 2; i++) {
      const y = sy + 72 + i * 26;
      rect(ctx, '#b4b0c8', sx + 30, y, 260, 18);
      label(ctx, `${words.auditorium.basement} ${i + 1}`, sx + 90, y + 9, 7, C.outline);
    }
    // The way in, marked in red under the Field House.
    if (k > 0.3) {
      rect(ctx, '#d8433a', sx + 228, sy + 56, 4, 44);
      rect(ctx, '#d8433a', sx + 222, sy + 96, 16, 4);
    }
    // The dock door's lamp turns green.
    rect(ctx, C.outline, 392, 40, 70, 110);
    rect(ctx, '#2f4552', 394, 42, 66, 108);
    rect(ctx, k > 0.6 ? '#5fe08a' : '#d8433a', 414, 30, 26, 8);
  },
];

const FH_INTRO: PanelArt[] = [
  // Past the loading dock: the long track, a cart doing a lap by itself, the lap timer counting.
  (ctx, k, tick, words) => {
    drawFhBackdrop(ctx, FLOOR);
    big(ctx, 'fh-timer', 330, FLOOR - 64 * 1.4, 1.4);
    card(ctx, words.fieldhouse.lapTimer, 368, 14, 9);
    // A cart rolling to and fro along the track, on its 6 s lap.
    const t = (tick % 360) / 360;
    const u = t < 0.1 ? 0 : t < 0.5 ? (t - 0.1) / 0.4 : t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
    const right = t < 0.55;
    big(ctx, right ? 'fh-cart-right' : 'fh-cart-left', 140 + u * 120, FLOOR - 24 * 1.5, 1.5);
    // The dock door, open at the left edge; he looks in from it.
    rect(ctx, C.outline, 0, 30, 34, FLOOR - 30);
    rect(ctx, '#2f4552', 0, 32, 32, FLOOR - 32);
    zorn(ctx, 70 + Math.min(1, k * 2) * 20, FLOOR, 3, 1);
  },
  // The boot prints run along the infield. He follows them.
  (ctx, k) => {
    drawFhBackdrop(ctx, FLOOR);
    bootPrints(ctx, 120, 470, 1);
    zorn(ctx, 60 + k * 120, FLOOR, 3, 1, k > 0.1 ? 'run' : 'idle', Math.floor(k * 24) % 4);
  },
];

const FH_OUTRO: PanelArt[] = [
  // The maintenance hatch, open. The survey's arrow points straight down.
  (ctx, k, _tick, words) => {
    drawFhBackdrop(ctx, FLOOR);
    big(ctx, 'fh-hatch', 250, FLOOR - 20 * 1.8 + 10, 1.8);
    card(ctx, words.fieldhouse.hatch, 308, 16, 9);
    // The arrow.
    const ay = 70 + Math.round(Math.min(1, k * 2) * 20);
    rect(ctx, '#d8433a', 304, ay - 30, 6, 30);
    for (let i = 0; i < 8; i++) rect(ctx, '#d8433a', 299 + i, ay + i - 2, 16 - 2 * i, 1);
    bootPrints(ctx, 40, 260, Math.min(1, 0.4 + k));
    zorn(ctx, 150, FLOOR, 3, 1);
  },
  // "There's a basement under the basement?" The boot prints go down the ladder.
  (ctx, k, _tick, words) => {
    rect(ctx, '#0b0d16', 0, 0, W, VIEW.height);
    // The shaft: a ladder going down into the purple dark.
    rect(ctx, '#1d1830', 160, 0, 160, VIEW.height);
    rect(ctx, '#2d2546', 170, 0, 4, VIEW.height);
    rect(ctx, '#2d2546', 306, 0, 4, VIEW.height);
    for (let y = (Math.floor(k * 40) % 24) - 24; y < VIEW.height; y += 24) rect(ctx, '#5a4f80', 196, y, 88, 4);
    rect(ctx, '#7a5ad8', 180, 230, 120, 40);
    card(ctx, words.fieldhouse.down, 360, 120, 9);
    zorn(ctx, 240, 150 + k * 40, 3, 1);
  },
];

/** A cellar lamp on the wall, with its warm pool. */
function cellarLamp(ctx: Ctx, x: number, y: number): void {
  rect(ctx, 'rgba(255, 196, 110, 0.16)', x - 34, y - 14, 68, 80);
  big(ctx, 'bs-lamp', x - 16, y, 2);
}

/** The station on the wall at 2x: the 1958 box in it, or not. A word card over it. */
function sceneStation(ctx: Ctx, x: number, y: number, id: 'bs-station-empty' | 'bs-station-box' | 'bs-station-home', word: string, color: string): void {
  big(ctx, id, x, y, 2);
  if (!word) return;
  rect(ctx, C.outline, x + 20, y - 20, 48, 16);
  label(ctx, word, x + 44, y - 12, 10, color);
}

const BS_INTRO: PanelArt[] = [
  // Down the ladder from the Field House hatch. Warm light at the bottom.
  (ctx, k) => {
    rect(ctx, '#0b0806', 0, 0, W, VIEW.height);
    rect(ctx, '#1d140d', 160, 0, 160, VIEW.height);
    rect(ctx, '#3a2a1c', 170, 0, 4, VIEW.height);
    rect(ctx, '#3a2a1c', 306, 0, 4, VIEW.height);
    for (let y = (Math.floor(k * 40) % 24) - 24; y < VIEW.height; y += 24) rect(ctx, '#6a5238', 196, y, 88, 4);
    rect(ctx, 'rgba(255, 196, 110, 0.28)', 170, 200, 140, 70);
    bootPrints(ctx, 200, 280, Math.min(1, k * 1.5));
    zorn(ctx, 240, 120 + k * 30, 3, 1);
  },
  // The cellar: shelves, pipes, warm lamps. Far off to the right, a brass shape crosses a doorway.
  (ctx, k) => {
    drawBsBackdrop(ctx, FLOOR);
    cellarLamp(ctx, 120, 20);
    cellarLamp(ctx, 330, 20);
    big(ctx, 'bs-shelf-tall', 150, FLOOR - 105.5 * 1.2, 1.2);
    big(ctx, 'bs-pipe', 300, 70, 1.4);
    // The far doorway, and something brass passing it.
    rect(ctx, '#0b0806', 410, 40, 56, FLOOR - 40);
    ctx.save();
    ctx.beginPath();
    ctx.rect(410, 40, 56, FLOOR - 40);
    ctx.clip();
    ctx.globalAlpha = 0.55;
    brassPose(ctx, Math.floor(k * 10) % 2 ? 'dash0' : 'dash1', 380 + k * 120, FLOOR, 1, false, 1.3);
    ctx.restore();
    bootPrints(ctx, 40, 400, 1);
    zorn(ctx, 50 + k * 60, FLOOR, 3, 1, k > 0.1 ? 'run' : 'idle', Math.floor(k * 24) % 4);
  },
];

const BRASS_AWAKE: PanelArt[] = [
  // He slides the 1958 box into its station on the wall. The pointer reads AWAY.
  (ctx, k, _tick, words) => {
    drawBsBackdrop(ctx, FLOOR, true);
    cellarLamp(ctx, 70, 16);
    const inBox = k > 0.45;
    sceneStation(ctx, 210, 40, inBox ? 'bs-station-box' : 'bs-station-empty', inBox ? words.basement.away : '', '#f0b040');
    if (!inBox) big(ctx, 'bs-station-box', 120 + k * 200, 90, 1.2);
    big(ctx, 'bs-plate', 320, 60, 2);
    label(ctx, words.basement.year, 350, 74, 10, '#120d0a');
    zorn(ctx, 110, FLOOR, 3, 1);
  },
  // The Brassman plants its feet before the arch, the capsule in its chest.
  (ctx, k) => {
    drawBsBackdrop(ctx, FLOOR, true);
    big(ctx, k > 0.3 ? 'bs-arch-lit' : 'bs-arch-dark', 240 - 83, FLOOR - 144, 1.1);
    const planted = k > 0.25;
    brassPose(ctx, planted ? 'stand' : 'turn', 240, FLOOR, -1, true, 1.7);
    zorn(ctx, 60, FLOOR, 3, 1);
  },
  // A Staticling peers from behind a pipe and points at the homeward arrow.
  (ctx, k) => {
    drawBsBackdrop(ctx, FLOOR, true);
    big(ctx, 'bs-arrow', 90, 70, 3);
    const peek = Math.min(1, k * 2.5);
    big(ctx, 'bs-pointer', 330 - peek * 40, 46, 2.2);
    big(ctx, 'bs-pipe', 260, 40, 2);
    zorn(ctx, 70, FLOOR, 3, 1);
  },
];

const BS_OUTRO: PanelArt[] = [
  // The capsule clicks into the box. The pointer swings to HOME.
  (ctx, k, _tick, words) => {
    drawBsBackdrop(ctx, FLOOR, true);
    const home = k > 0.5;
    sceneStation(ctx, 150, 30, home ? 'bs-station-home' : 'bs-station-box', home ? words.basement.home : words.basement.away, home ? '#5fe08a' : '#f0b040');
    if (k < 0.35) big(ctx, 'bs-capsule', 270 - k * 100, 70 + k * 60, 2);
    big(ctx, 'bs-plate', 340, 50, 2);
    label(ctx, words.basement.year, 370, 64, 10, '#120d0a');
    zorn(ctx, 100, FLOOR, 3, 1);
  },
  // The Brassman stops mid-stride, one boot in the air: the same pose gameplay freezes it in.
  (ctx) => {
    drawBsBackdrop(ctx, FLOOR, true);
    big(ctx, 'bs-arch-lit', 240 - 83, FLOOR - 144, 1.1);
    brassPose(ctx, FROZEN_POSE, 250, FLOOR, -1, false, 1.6);
    zorn(ctx, 60, FLOOR, 3, 1);
  },
];

const PANELS: Record<SceneId, PanelArt[]> = {
  intro: INTRO,
  outro: OUTRO,
  hallOutro: HALL_OUTRO,
  galleriaOutro: GALLERIA_OUTRO,
  lunchIntro: LUNCH_INTRO,
  lunchOutro: LUNCH_OUTRO,
  officeIntro: OFFICE_INTRO,
  officeOutro: OFFICE_OUTRO,
  gymIntro: GYM_INTRO,
  gymOutro: GYM_OUTRO,
  auditoriumIntro: AUD_INTRO,
  auditoriumOutro: AUD_OUTRO,
  fieldIntro: FH_INTRO,
  fieldOutro: FH_OUTRO,
  basementIntro: BS_INTRO,
  brassAwake: BRASS_AWAKE,
  basementOutro: BS_OUTRO,
};

export function drawScene(ctx: Ctx, scene: SceneState, words: ScreenWords): void {
  const panel = SCENES[scene.id][scene.panel]!;
  const k = Math.min(1, scene.panelT / frames(panel.seconds));
  rect(ctx, X.dark, 0, 0, W, VIEW.height);
  PANELS[scene.id][scene.panel]!(ctx, k, scene.t, words);
  // Panel dots, top left: which panel this is.
  const count = SCENES[scene.id].length;
  for (let i = 0; i < count; i++) {
    rect(ctx, C.outline, 7 + i * 12, 7, 8, 8);
    rect(ctx, i === scene.panel ? C.white : C.steelDark, 8 + i * 12, 8, 6, 6);
  }
}
