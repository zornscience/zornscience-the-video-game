// Cutscene panels mix scene-specific sprites with the game's rooms and characters.
// Key art stays above the on-screen story captions.

import type { SceneId, SceneState } from './game';
import { SCENES } from './game';
import { drawCafeteriaBoard, drawCafeteriaDoors, drawGalleriaBackdrop, drawGalleriaPedestal } from './galleriaart';
import { ANCHOR, drawBank, drawBrassPoster, drawHallBackdrop } from './hallart';
import { drawFloorTiles, drawOkSlide, drawRoom, drawWindow, type ScreenWords } from './labart';
import { K as GYM_K, drawGymBackdrop } from './gymart';
import { drawAudBackdrop, drawAudSeat } from './auditoriumart';
import { drawFhBackdrop } from './fieldhouseart';
import { drawBsBackdrop } from './basementart';
import { K as LUNCH_K, drawLunchBackdrop, drawMenu } from './lunchart';
import { drawCopier, drawOfficeBackdrop } from './officeart';
import { pack } from './pack';
import { openingSprite } from './openingart';
import { ART, blank, poly, put, put1, sprite } from './pix';
import { furniture, groundMark } from './props';
import { drawSchoolExterior } from './schoolart';
import { drawStaticArt, staticWalk } from './staticart';
import { brassPose, brassman } from './brass';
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

/**
 * The wall outlet, and the device's power cord once the device is on the bench:
 * `cord` is 'none' before it is set down (no cord, no plug anywhere), 'loose'
 * hanging off the bench, or 'plugged'. The cord runs from the plug to (toX, toY)
 * on the device's side. The unplugged position leaves a visible gap.
 */
function wallPower(ctx: Ctx, x: number, y: number, cord: 'none' | 'loose' | 'plugged', toX = 0, toY = 0): void {
  // The outlet (art 33), 19 x 25, its sockets' middles at (9.5, 8.5) and (9.5, 17.5).
  put(ctx, pack('opening-kit-wall-outlet'), x - 1, y - 1);
  if (cord === 'none') return;
  const plugged = cord === 'plugged';
  // The plug art has its cord on the left; it is drawn flipped, so the prongs face the outlet and the cord runs right.
  const plug = plugged ? x + 2 : x + 28;
  const plugY = plugged ? y + 12 : y + 19;
  ctx.strokeStyle = C.outline;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(plug + 12, plugY + 6);
  ctx.bezierCurveTo(plug + 30, plugY + 7, toX - 14, toY + 10, toX, toY);
  ctx.stroke();
  put(ctx, pack(plugged ? 'opening-kit-plug-inserted' : 'opening-kit-plug-unplugged'), plug, plugY, true);
}

/** The teacher's desk (art 33), 64 x 32, its top on FLOOR - 32, with the packed lunch on it. */
function desk(ctx: Ctx): void {
  put(ctx, pack('opening-kit-teachers-desk'), 388, FLOOR - 32);
  put1(ctx, pack('intro-lunch'), 420, FLOOR - 31 - 22, false, 0.22);
}

function demonstrator(ctx: Ctx, x: number, y: number, scale: number, carrying: boolean): void {
  put1(ctx, pack(carrying ? 'intro-demonstrator' : 'intro-demonstrator-empty'), x, y, false, scale);
  if (carrying && scale >= 0.3) label(ctx, 'Pu', Math.round(x + 113 * scale), Math.round(y + 97 * scale), 6, C.outline);
}

/** The portal grows in place with a slow change in size and steady light. */
function introPortal(ctx: Ctx, x: number, y: number, progress: number, creature = false): void {
  const art = pack(creature ? 'intro-portal-creature' : 'intro-portal');
  // Whole, even sizes about a fixed middle: as it grows or breathes it swells evenly instead of drifting a pixel side to side.
  const w = 2 * Math.round((art.width * 0.88 * progress) / 2);
  const h = 2 * Math.round((art.height * 0.88 * progress) / 2);
  if (w > 0 && h > 0) ctx.drawImage(art, Math.round(x) - w / 2, Math.round(y) - h / 2, w, h);
}

// ---- Panels -------------------------------------------------------------------

type PanelArt = (ctx: Ctx, k: number, tick: number, words: ScreenWords) => void; // k = 0..1 through the panel

// ---- The opening ---------------------------------------------------------------
// Ten animated beats before Level 1. Each panel plays its motion over its
// `seconds`, then keeps breathing on `tick` (clouds, portal, Staticlings)
// while it waits for the reader to turn the page.

const ease = (t: number): number => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** 0 before a, 1 after b, eased in between. */
const span = (k: number, a: number, b: number): number => ease((k - a) / (b - a));

/** Mr. Zorn at play size (60 px), centred on cx. */
function zornAt(ctx: Ctx, cx: number, feetY: number, facing: -1 | 1, pose: ZornPose = 'idle', frame = 0): void {
  zorn(ctx, cx - 14, feetY, 2, facing, pose, frame);
}

/**
 * Ground covered by one frame of each gait, px. The frame follows distance, as in play, so his feet do not slide.
 * The walk (art 38) is a calm indoor pace; the capsule run matches the gameplay run's stride.
 */
const WALK_STRIDE = 12;
const RUN_STRIDE = 16;
type Gait = 'walk' | 'capsule';

/** He walks (or, with the capsule, runs) from x0 to x1 over k in [a, b] and stands still either side of it. */
function walker(ctx: Ctx, k: number, a: number, b: number, x0: number, x1: number, feetY: number, tick: number, gait: Gait = 'walk'): number {
  const t = Math.max(0, Math.min(1, (k - a) / (b - a)));
  const x = x0 + (x1 - x0) * t;
  const moving = t > 0 && t < 1;
  const facing = x1 >= x0 ? 1 : -1;
  if (!moving) zornAt(ctx, x, feetY, facing, 'idle', Math.floor(tick / 40));
  else {
    const stride = gait === 'walk' ? WALK_STRIDE : RUN_STRIDE;
    const frame = (Math.floor(Math.abs(x - x0) / stride) % 4) as 0 | 1 | 2 | 3;
    openingSprite(ctx, gait === 'walk' ? `opening-zorn-walk-${frame}` : `opening-zorn-capsule-run-${frame}`, x, feetY, facing === -1);
  }
  return x;
}

/** A Staticling at 1.5x, the size it reads at next to him in the scenes. */
function blob(ctx: Ctx, frame: Parameters<typeof drawStaticArt>[1], cx: number, feet: number, flip = false, scale = 1.5): void {
  drawStaticArt(ctx, frame, cx, feet, flip, scale);
}

/** The sealed capsule, standing, its middle at (cx, cy). */
function capsuleAt(ctx: Ctx, cx: number, cy: number, scale = 0.5): void {
  const art = pack('intro-capsule');
  put1(ctx, art, cx - (art.width * scale) / 2, cy - (art.height * scale) / 2, false, scale);
}

/** The 1958 box at a carrying size, its bottom middle at (cx, bottom). */
function boxAt(ctx: Ctx, cx: number, bottom: number, scale: number, full = true): void {
  const art = pack(full ? 'intro-demonstrator' : 'intro-demonstrator-empty');
  put1(ctx, art, cx - (art.width * scale) / 2, bottom - art.height * scale, false, scale);
}

/** A whiteboard with an atom (art 33, 124 x 66): its electrons go round the painted rings while he talks. */
function atomBoard(ctx: Ctx, x: number, y: number, tick: number): void {
  put(ctx, pack('opening-kit-atom-whiteboard'), x - 2, y - 2);
  // The painted rings: centre (37.5, 33.5) of the art, 22.5 x 8, turned 90, 150 and 210 degrees.
  const cx = x - 2 + 37.5;
  const cy = y - 2 + 33.5;
  for (let i = 0; i < 3; i++) {
    const a = tick / 14 + i * 2.1;
    const ex = Math.cos(a) * 22.5;
    const ey = Math.sin(a) * 8;
    const r = Math.PI / 2 + (i * Math.PI) / 3;
    rect(ctx, '#d8433a', Math.round(cx + ex * Math.cos(r) - ey * Math.sin(r)) - 1, Math.round(cy + ex * Math.sin(r) + ey * Math.cos(r)) - 1, 3, 3);
  }
}

/** The door nobody remembers: old wood, a brass plate, a draught of cold air under it. `open` 0..1 swings it in. */
function oddDoor(ctx: Ctx, x: number, bottom: number, open: number, tick: number): void {
  const frame = open < 0.28 ? 'shut' : open < 0.72 ? 'ajar' : 'open';
  openingSprite(ctx, `opening-door-${frame}`, x + 20, bottom);
  if (frame === 'shut') {
    for (let i = 0; i < 3; i++) {
      const drift = (tick * 0.4 + i * 13) % 34;
      rect(ctx, `rgba(200, 210, 230, ${0.4 - drift / 90})`, x + 20 - drift, bottom - 2 - (i % 2), 6, 1);
    }
  }
}

/** A bare bulb on a cord, swinging, and the warm light it throws. */
function bulb(ctx: Ctx, x: number, y: number, tick: number, reach: number): number {
  const swing = Math.sin(tick / 22) * 4;
  const bx = x + swing;
  const g = ctx.createRadialGradient(bx, y + 4, 2, bx, y + 4, reach);
  g.addColorStop(0, 'rgba(255, 214, 140, 0.42)');
  g.addColorStop(1, 'rgba(255, 214, 140, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(bx - reach, y + 4 - reach, reach * 2, reach * 2);
  ctx.strokeStyle = '#1c1a18';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(bx, y);
  ctx.stroke();
  const pose = swing < -1.4 ? 'left' : swing > 1.4 ? 'right' : 'straight';
  openingSprite(ctx, `opening-bulb-${pose}`, bx, y + 9);
  return bx;
}

/**
 * The lights dim once while the box draws power, then recover: one slow
 * swell over the window [a, b], never a pulse (no rapid flashing anywhere).
 */
function brownout(ctx: Ctx, k: number, a: number, b: number): void {
  if (k <= a || k >= b) return;
  const depth = Math.sin(((k - a) / (b - a)) * Math.PI);
  rect(ctx, `rgba(8, 6, 20, ${(0.3 * depth).toFixed(3)})`, 0, 0, W, VIEW.height);
}

/**
 * The classroom with its back wall, used by beats 7 to 9: the box on the bench, the door at the right.
 * The device is one size everywhere it appears (on the crate, in his arms, on the bench):
 * about 27 x 21 px beside his 60 px, a case he can carry in both arms.
 */
const DEMO_SCALE = 0.17;
const DEMO_W = 156 * DEMO_SCALE;
const DEMO_H = 122 * DEMO_SCALE;
const DEMO_CX = 150;
const DEMO_X = DEMO_CX - DEMO_W / 2;
const BENCH_TOP = FLOOR - 48;
const DEMO_TOP = BENCH_TOP - DEMO_H;
/** Where its cord leaves the case: low on its left side. */
const CORD_X = DEMO_X + 2;
const CORD_Y = BENCH_TOP - 4;
/** The capsule bay of a device drawn with its bottom middle at (cx, bottom). */
const bayAt = (cx: number, bottom: number): { x: number; y: number } => ({
  x: cx - DEMO_W / 2 + 113 * DEMO_SCALE,
  y: bottom - DEMO_H + 97 * DEMO_SCALE,
});

/**
 * The carry frames have a small copy of the device painted in his arms. The
 * device is drawn over it at its one size, held in front of his chest:
 * its middle this far ahead of the sprite's centre in each frame, its bottom
 * CARRY_BOTTOM above his feet.
 */
const CARRY_AHEAD = [10.5, 12, 14, 13] as const;
const CARRY_BOTTOM = 23;

function carrying(ctx: Ctx, frame: 0 | 1 | 2 | 3, cx: number, flip: boolean): void {
  openingSprite(ctx, `opening-zorn-carry-${frame}`, cx, FLOOR, flip);
  boxAt(ctx, cx + (flip ? -1 : 1) * CARRY_AHEAD[frame], FLOOR - CARRY_BOTTOM, DEMO_SCALE);
}

function classroom(ctx: Ctx): void {
  room(ctx);
  windowAt(ctx, 232);
  rect(ctx, C.exitFrame, 420, 34, 60, FLOOR - 34);
  rect(ctx, X.hall, 427, 42, 53, FLOOR - 42);
  bench(ctx, 110, 2);
}

/**
 * Where the k-th Staticling out of the portal is at time u (0..1 of its own
 * trip): a hop out of the portal's mouth, landing at its spot in the room.
 */
/** Where the Staticlings out of the portal land in the classroom, in the order they come out. */
const LANDING = [300, 250, 210, 350, 180, 270, 330, 230] as const;
/** In panel 9, the one that hops onto the device and the one that steals the capsule, by landing spot. */
const BOUNCER = 4;
const THIEF = 3;
/** Where he stands startled after plugging it in (opening 7), and where he has backed off to (end of 8, all of 9). */
const STARTLED_AT = 113;
const BACKED_OFF = 40;

/** A Staticling that has landed, hopping in place at its spot: the same in panels 8 and 9, so the cut between them does not move it. */
function crowdBlob(ctx: Ctx, i: number, tick: number): void {
  const x = LANDING[i]!;
  blob(ctx, staticWalk(tick + i * 8), x, FLOOR - Math.abs(Math.sin(tick / 9 + i)) * 4, x < 340);
}

function pourOut(i: number, u: number, mouthX: number): { x: number; y: number; frame: Parameters<typeof drawStaticArt>[1]; flip: boolean } {
  const to = LANDING[i % LANDING.length]!;
  const t = Math.max(0, Math.min(1, u));
  const x = mouthX + (to - mouthX) * t;
  const mouthFeet = 96;
  const y = mouthFeet + (FLOOR - mouthFeet) * t * t - Math.sin(t * Math.PI) * (17 + (i % 3) * 5);
  const frame = t < 0.5 ? 'fall-a' : t < 1 ? 'fall-b' : 'walk-a';
  return { x, y, frame, flip: to < mouthX };
}

// The Brassman's walk (art 32): six frames of a stiff stomp facing right, two
// steps, in 110 x 96 cells like the opening sheet's, feet on the bottom row.
// The frame follows the distance walked, so a planted boot does not slide.
const BRASS_CELL = { w: 110, h: 96 } as const; // the opening sheet's cell, anchored bottom middle
const BRASS_STEP = 22; // ground covered by one step, px: three frames
const BRASS_GREEN = '#59ff7c';
type BrassWalkFrame = 'opening-brass-awake' | `opening-brass-walk-${1 | 2 | 3 | 4 | 5 | 6}`;

function brassFrame(id: BrassWalkFrame, green: boolean): HTMLCanvasElement {
  if (!green) return pack(id);
  return sprite(`scene:brass-walk:${id}:green`, () => {
    const src = pack(id);
    const g = blank(src.width, src.height);
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    rect(g, BRASS_GREEN, 0, 0, src.width, src.height);
    return g;
  });
}

/**
 * The Brassman walking right, feet at (cx, feetY), `walked` px along his way.
 * Before his first step he stands in the awake pose.
 * `glow` 0..1 washes him green, with a halo and a few motes rising off him:
 * one slow swell, never a flash.
 */
function brassWalking(ctx: Ctx, cx: number, feetY: number, walked: number, glow: number, tick: number): void {
  const id: BrassWalkFrame = walked > 0 ? `opening-brass-walk-${((Math.floor((walked * 3) / BRASS_STEP) % 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6}` : 'opening-brass-awake';
  const left = cx - BRASS_CELL.w / 2;
  const top = feetY - BRASS_CELL.h;
  if (glow > 0) {
    const g = ctx.createRadialGradient(cx, feetY - 52, 6, cx, feetY - 52, 64);
    g.addColorStop(0, `rgba(89, 255, 124, ${(0.5 * glow).toFixed(3)})`);
    g.addColorStop(1, 'rgba(89, 255, 124, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 64, feetY - 116, 128, 128);
  }
  ctx.drawImage(brassFrame(id, false), Math.round(left), Math.round(top));
  if (glow > 0) {
    ctx.globalAlpha = 0.42 * glow;
    ctx.drawImage(brassFrame(id, true), Math.round(left), Math.round(top));
    ctx.globalAlpha = 1;
    for (let i = 0; i < 6; i++) {
      const rise = (tick * 0.5 + i * 17) % 50;
      const mx = cx - 24 + ((i * 19) % 48);
      ctx.globalAlpha = glow * (1 - rise / 50);
      rect(ctx, BRASS_GREEN, Math.round(mx), Math.round(feetY - 30 - rise), 2, 2);
    }
    ctx.globalAlpha = 1;
  }
}

const INTRO: PanelArt[] = [
  // 1. The school from across the street. Clouds and the flag move on the pixel grid.
  (ctx, _k, tick, words) => drawSchoolExterior(ctx, tick, words.opening.school),
  // 2. Mr. Zorn teaching: an atom on the board, four students, one hand up.
  (ctx, k, tick) => {
    room(ctx);
    windowAt(ctx, 26);
    atomBoard(ctx, 230, 38, tick);
    // His desk, with the packed lunch on it (the ending opens it).
    desk(ctx);
    const seats = [[0, 43], [1, 101], [2, 159], [3, 217]] as const;
    for (const [i, x] of seats) {
      const pose = i === 1 && k > 0.42 ? 'raise' : 'listen';
      openingSprite(ctx, `opening-student-${i}-${pose}`, x, FLOOR);
    }
    if (k < 0.56) openingSprite(ctx, 'opening-zorn-teach', 365, FLOOR, true);
    else zornAt(ctx, 365, FLOOR, -1, k < 0.85 ? 'thumb' : 'idle', Math.floor(tick / 40));
  },
  // 3. Later that day: the classroom clock races round, then the words.
  (ctx, k, _tick, words) => {
    rect(ctx, '#151a2a', 0, 0, W, VIEW.height);
    const cx = W / 2;
    const cy = 72;
    // The clock face (art 33), 74 x 74 with its tick marks; the hands are drawn here.
    put(ctx, pack('opening-kit-clock-face'), cx - 37, cy - 37);
    ctx.strokeStyle = C.outline;
    // 10:00 to 3:30, the minute hand spinning five and a half times.
    const minutes = 600 + 330 * ease(Math.min(1, k * 1.4));
    const ma = ((minutes % 60) / 60) * Math.PI * 2;
    const ha = (((minutes / 60) % 12) / 12) * Math.PI * 2;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.sin(ha) * 17, cy - Math.cos(ha) * 17);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#c8463c';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.sin(ma) * 27, cy - Math.cos(ma) * 27);
    ctx.stroke();
    rect(ctx, C.outline, cx - 2, cy - 2, 4, 4);
    ctx.globalAlpha = span(k, 0.55, 0.85);
    label(ctx, words.opening.later, cx, 132, 16, '#f6e7b8');
    ctx.globalAlpha = 1;
  },
  // 4. The hallway: he walks along the lockers and stops at a door that was never there.
  (ctx, k, tick) => {
    drawHallBackdrop(ctx, FLOOR);
    drawBank(ctx, 0, FLOOR, 7);
    drawBank(ctx, 330, FLOOR, 6);
    oddDoor(ctx, 268, FLOOR - 8, span(k, 0.84, 0.98), tick);
    const x = walker(ctx, k, 0, 0.5, -20, 226, FLOOR, tick);
    if (k > 0.52 && k < 0.86) {
      // A question mark over his head.
      const bob = Math.floor(tick / 8) % 2;
      rect(ctx, C.outline, x - 6, 58 - bob, 13, 17);
      rect(ctx, C.white, x - 5, 59 - bob, 11, 15);
      label(ctx, '?', x + 1, 67 - bob, 12, '#c8463c');
    }
  },
  // 5. Down the old stairs, under one swinging bulb, onto the basement floor, and on out of the picture to the right.
  (ctx, k, tick) => {
    // The stair, top left to bottom right, coming in from past the left edge of the picture (no gap of wall beside
    // its top). Its foot is the basement floor, one drop below the last tread.
    const steps = 12;
    const left = 0;
    const above = 2; // treads drawn up past the left edge, so the stair runs on out of the picture
    const top = 56;
    const tread = 27;
    const drop = 10;
    const end = left + steps * tread;
    const floor = top + steps * drop;
    drawBsBackdrop(ctx, floor, true);
    poly(ctx, '#352e2b', [[left - above * tread, top - above * drop + 5], [end, top + steps * drop - 3], [end, floor], [left - above * tread, floor]]);
    for (let i = -above; i < steps; i++) {
      const sx = left + i * tread;
      const sy = top + i * drop;
      openingSprite(ctx, 'opening-rail', sx + tread / 2, sy + 1);
      openingSprite(ctx, 'opening-step', sx + tread / 2, sy + 11);
    }
    const bx = bulb(ctx, 250, 22, tick, 150);
    // He comes down from off the top left, one step at a time, steps off onto the floor and walks on out of the
    // picture to the right without stopping: the next panel picks him up coming in from the left.
    const x = -16 + (W + 48) * Math.min(1, k / 0.94);
    const pos = (x - left - 8) / tread;
    const step = Math.floor(pos);
    const feet = pos >= steps ? floor : top + (step + ease((pos - step - 0.55) / 0.45)) * drop;
    if (x < W + 30) zornAt(ctx, x, feet, 1, 'run', Math.floor((x + 32) / 16));
    // Darkness everywhere the bulb does not reach.
    const g = ctx.createRadialGradient(bx, 40, 30, bx, 40, 260);
    g.addColorStop(0, 'rgba(5, 4, 8, 0)');
    g.addColorStop(1, 'rgba(5, 4, 8, 0.8)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, VIEW.height);
    // Dust in the light.
    for (let i = 0; i < 10; i++) {
      const dx = bx - 50 + ((i * 37 + tick * 0.2) % 100);
      const dy = 30 + ((i * 23 + tick * 0.15) % 90);
      rect(ctx, 'rgba(255, 236, 190, 0.6)', dx, dy, 1, 1);
    }
  },
  // 6. A dust sheet on a crate. He pulls it off: the 1958 demonstrator, its capsule glinting.
  (ctx, k, tick) => {
    drawBsBackdrop(ctx, FLOOR);
    put(ctx, pack('bs-shelf-tall'), 9, FLOOR - 106);
    put(ctx, pack('bs-shelf-tall'), 374, FLOOR - 106);
    rect(ctx, '#5c5048', 0, 22, W, 6);
    rect(ctx, '#7a6a5c', 0, 22, W, 1);
    for (const x of [74, 211, 359]) rect(ctx, '#443e39', x, 20, 5, 10);
    const bx = bulb(ctx, 300, 30, tick, 120);
    const pulled = k > 0.42;
    const sheet = span(k, 0.42, 0.6);
    openingSprite(ctx, pulled ? 'opening-crate-bare' : 'opening-crate-covered', 308, FLOOR);
    if (pulled && sheet < 1) {
      openingSprite(ctx, 'opening-cloth-air', 308 - sheet * 133, 84 + sheet * 65 - Math.sin(sheet * Math.PI) * 44);
    } else if (pulled) openingSprite(ctx, 'opening-cloth-floor', 175, FLOOR);

    const lifted = span(k, 0.66, 0.92);
    const crateTop = FLOOR - 36;
    if (lifted === 1) carrying(ctx, 0, 252, false);
    else {
      if (lifted > 0) openingSprite(ctx, 'opening-zorn-lunge', 252 - lifted * 5, FLOOR);
      // He bends and reaches for the sheet, and stays bent over the crate until he lifts the box.
      else if (k > 0.38) openingSprite(ctx, 'opening-zorn-reach', 252, FLOOR);
      else walker(ctx, k, 0, 0.36, -20, 252, FLOOR, tick); // in from the left, where the stairs panel let him go
      // Lifted off the crate into his arms, the same size all the way.
      const held = 252 + CARRY_AHEAD[0];
      if (pulled) boxAt(ctx, 308 + (held - 308) * lifted, crateTop + (FLOOR - CARRY_BOTTOM - crateTop) * lifted, DEMO_SCALE);
    }
    // The glint on the capsule.
    if (pulled && lifted === 0 && tick % 51 < 10) {
      const bay = bayAt(308, crateTop);
      const gx = Math.round(bay.x);
      const gy = Math.round(bay.y);
      rect(ctx, '#fff6c0', gx - 4, gy, 9, 1);
      rect(ctx, '#fff6c0', gx, gy - 4, 1, 9);
    }
    // The cellar stays dark at the edges.
    const g = ctx.createRadialGradient(bx, 60, 40, bx, 60, 300);
    g.addColorStop(0, 'rgba(5, 4, 8, 0)');
    g.addColorStop(1, 'rgba(5, 4, 8, 0.7)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, VIEW.height);
  },
  // 7. Back in class: he sets the box on the bench and plugs it in. The lights stutter; a portal tears open.
  (ctx, k, tick) => {
    classroom(ctx);
    // The cord comes with the device: nothing on the bench or by the outlet until it is set down.
    const placed = k >= 0.30;
    const plugged = k > 0.45;
    wallPower(ctx, 84, 105, plugged ? 'plugged' : placed ? 'loose' : 'none', CORD_X, CORD_Y);
    if (placed) demonstrator(ctx, DEMO_X, DEMO_TOP, DEMO_SCALE, true);
    const setDown = 176; // where he stands to put it on the bench
    if (k < 0.24) {
      const x = 330 - span(k, 0, 0.24) * (330 - setDown);
      carrying(ctx, (Math.floor(tick / 9) % 4) as 0 | 1 | 2 | 3, x, true);
    } else if (k < 0.30) {
      const place = span(k, 0.24, 0.30);
      zornAt(ctx, setDown, FLOOR, -1, 'idle');
      const from = setDown - CARRY_AHEAD[0];
      boxAt(ctx, from + (DEMO_CX - from) * place, FLOOR - CARRY_BOTTOM + (BENCH_TOP - FLOOR + CARRY_BOTTOM) * place, DEMO_SCALE);
    } else if (k < 0.40) {
      walker(ctx, k, 0.30, 0.40, setDown, STARTLED_AT, FLOOR, tick);
    } else if (k < 0.43 || (k >= 0.52 && k < 0.55)) {
      // Down to the outlet and back up again: the in-between kneel (art 38).
      openingSprite(ctx, 'opening-zorn-kneel', STARTLED_AT, FLOOR, true);
    } else if (k < 0.52) {
      openingSprite(ctx, 'opening-zorn-plug', STARTLED_AT, FLOOR, true);
    } else if (k < 0.63) zornAt(ctx, STARTLED_AT, FLOOR, 1);
    else openingSprite(ctx, 'opening-zorn-startled', STARTLED_AT, FLOOR);
    // Sparks off the box once it has power.
    if (plugged && k < 0.62) {
      for (let i = 0; i < 4; i++) rect(ctx, '#c9a6ff', DEMO_X - 6 + ((i * 29 + tick * 3) % 40), DEMO_TOP - 16 + ((i * 17 + tick) % 14), 2, 2);
    }
    // Once it has power the case glows (one slow swell), and a bolt crawls from it across the room. Where it
    // strikes, the portal tears open; the bolt fades as the portal grows. Steady light, no flashing.
    deviceGlow(ctx, span(k, 0.45, 0.52));
    discharge(ctx, span(k, 0.48, 0.55), 1 - span(k, 0.6, 0.7), tick);
    const open = span(k, 0.55, 0.95);
    if (open > 0) introPortal(ctx, 340, 80, 0.2 + open * 0.8);
    brownout(ctx, k, 0.42, 0.7);
  },
  // 8. They pour out of the portal: one, then two, then a crowd, hopping into every corner of the room.
  (ctx, k, tick) => {
    classroom(ctx);
    wallPower(ctx, 84, 105, 'plugged', CORD_X, CORD_Y);
    demonstrator(ctx, DEMO_X, DEMO_TOP, DEMO_SCALE, true);
    deviceGlow(ctx, 1);
    introPortal(ctx, 340, 80, 0.95 + Math.sin(tick / 9) * 0.05);
    const count = 8;
    for (let i = 0; i < count; i++) {
      const start = i * 0.1;
      if (k < start) continue;
      const u = (k - start) / 0.22;
      const p = pourOut(i, u, 340);
      if (u >= 1.13) crowdBlob(ctx, i, tick);
      else blob(ctx, u < 1 ? p.frame : 'land', p.x, p.y, p.flip);
    }
    // He backs away from it all: from the outlet, where panel 7 left him, to where panel 9 finds him.
    openingSprite(ctx, 'opening-zorn-startled', STARTLED_AT - span(k, 0.1, 0.6) * (STARTLED_AT - BACKED_OFF), FLOOR);
  },
  // 9. One lands on the box: the capsule pops out, another catches it and runs out the door.
  (ctx, k, tick) => {
    classroom(ctx);
    wallPower(ctx, 84, 105, 'plugged', CORD_X, CORD_Y);
    const popped = k > 0.3;
    demonstrator(ctx, DEMO_X, DEMO_TOP, DEMO_SCALE, !popped);
    deviceGlow(ctx, 1 - span(k, 0.3, 0.45)); // it dims once the capsule is knocked out
    introPortal(ctx, 340, 80, 0.95 + Math.sin(tick / 9) * 0.05);
    // The crowd keeps hopping in place, each where it landed in panel 8.
    for (let i = 0; i < LANDING.length; i++) if (i !== BOUNCER && i !== THIEF) crowdBlob(ctx, i, tick);
    // The Staticling nearest the bench hops from its spot onto the case, then drops into the aisle.
    const boxTop = DEMO_TOP + 2;
    const impact = 0.30;
    const rebound = span(k, impact, 0.52);
    const hopOn = span(k, 0.08, impact);
    const from = LANDING[BOUNCER];
    const landX = DEMO_CX + 3;
    const bounceX = k < impact ? from + (landX - from) * hopOn : landX - rebound * 70;
    const bounceY = k < impact ? FLOOR + (boxTop - FLOOR) * hopOn - Math.sin(hopOn * Math.PI) * 40
      : boxTop + rebound * (FLOOR - boxTop) - Math.sin(rebound * Math.PI) * 52;
    if (hopOn === 0) crowdBlob(ctx, BOUNCER, tick);
    else if (k < impact) blob(ctx, 'fall-a', bounceX, bounceY, true);
    else if (rebound < 1) openingSprite(ctx, k < 0.33 ? 'opening-blob-squash' : 'opening-blob-spring', bounceX, bounceY, true);
    else blob(ctx, 'smug', bounceX, bounceY, true);

    // The capsule follows one path from the bay to the thief's hands.
    const catchAt = 0.57;
    const catchX = 272;
    if (popped && k < catchAt) {
      const arc = Math.min(1, (k - impact) / (catchAt - impact));
      const { x: bayX, y: bayY } = bayAt(DEMO_CX, BENCH_TOP);
      capsuleAt(ctx, bayX + (catchX - bayX) * arc, bayY + (FLOOR - 27 - bayY) * arc - Math.sin(arc * Math.PI) * 47, 0.24);
    }
    if (k <= 0.36) crowdBlob(ctx, THIEF, tick);
    else if (k < 0.98) {
      const toward = span(k, 0.36, catchAt);
      const away = span(k, catchAt + 0.06, 0.97);
      const x = catchX + (1 - toward) * (LANDING[THIEF] - catchX) + away * 237;
      if (toward < 1) blob(ctx, staticWalk(tick), x, FLOOR, true);
      else openingSprite(ctx, Math.floor(tick / 6) % 2 ? 'opening-blob-carry-a' : 'opening-blob-carry-b', x, FLOOR);
    }
    // He lunges a moment too late.
    const lunge = span(k, 0.62, 0.86);
    if (lunge > 0 && lunge < 1) openingSprite(ctx, 'opening-zorn-lunge', BACKED_OFF + lunge * 150, FLOOR - Math.sin(lunge * Math.PI) * 13);
    else if (lunge === 0) openingSprite(ctx, 'opening-zorn-startled', BACKED_OFF, FLOOR);
    else zornAt(ctx, BACKED_OFF + 150, FLOOR, 1, 'hit');
  },
  // 10. In the galleria the thief climbs the statue and slots the capsule into its chest. The Brassman wakes and stomps off.
  (ctx, k, tick) => {
    drawGalleriaBackdrop(ctx, FLOOR, true);
    const cx = 250;
    const top = FLOOR - 28;
    const wakes = 0.52;
    const stride = span(k, 0.64, 1);
    drawGalleriaPedestal(ctx, cx - 41, top, 82, FLOOR - top, stride > 0.1);
    if (k < wakes) {
      openingSprite(ctx, 'opening-brass-dormant', cx, top);
    } else {
      // He lights up green as he wakes, holds it a moment, and it fades as he walks away.
      const glow = span(k, wakes, wakes + 0.05) * (1 - span(k, 0.7, 0.86));
      const walked = stride * 300;
      const y = top + span(k, 0.64, 0.75) * (FLOOR - top);
      brassWalking(ctx, cx + walked, y, walked, glow, tick);
    }

    // Empty chest window in the dormant sprite, measured from its foot anchor.
    const chestX = cx + 6;
    const chestY = top - 54;
    const gripFeet = chestY + 14;
    if (k < wakes) {
      const run = span(k, 0, 0.30);
      const hop = span(k, 0.30, wakes);
      const x = -20 + run * 222 + hop * (chestX - 202);
      const feet = FLOOR + (gripFeet - FLOOR) * hop - Math.sin(hop * Math.PI) * 28;
      if (hop > 0) openingSprite(ctx, 'opening-blob-cling', x - hop * 13, feet);
      else openingSprite(ctx, Math.floor(tick / 6) % 2 ? 'opening-blob-carry-a' : 'opening-blob-carry-b', x, feet);
    } else {
      const off = span(k, wakes, 0.67);
      const feet = gripFeet + (FLOOR - gripFeet) * off - Math.sin(off * Math.PI) * 15;
      blob(ctx, off < 1 ? 'fall-b' : 'smug', chestX - 13 - off * 57, feet, true);
    }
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
    put(ctx, groundMark(), 52, FLOOR - 64 - 18 - 15);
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

const OFFICE_INTRO: PanelArt[] = [
  // The door behind the cafeteria, and what it says.
  (ctx, k, _tick, words) => {
    drawOfficeBackdrop(ctx, FLOOR);
    big(ctx, 'service-exit', 300, FLOOR - 96 * 1.4, 1.4);
    card(ctx, words.office.staffOnly, 337, 28, 9);
    // He reads it, and goes in.
    zorn(ctx, 60 + Math.max(0, k - 0.55) * 300, FLOOR, 3, 1);
  },
  // The shared copier, jammed: it rolls to and fro on its own, and paper critters hop out.
  (ctx, _k, tick, words) => {
    drawOfficeBackdrop(ctx, FLOOR);
    const x = Math.round(200 + Math.sin(tick / 40) * 36);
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
    zorn(ctx, 56, FLOOR, 3, 1);
  },
];

const OFFICE_OUTRO: PanelArt[] = [
  // The copier prints one last page: the archived equipment card.
  (ctx, k, tick, words) => {
    drawOfficeBackdrop(ctx, FLOOR);
    const x = 250;
    sharedCopier(ctx, x, 'idle', tick);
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
      drawAudSeat(ctx, x, FLOOR + (up ? 5 : 11), up);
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

// ---- The ending ----------------------------------------------------------------
// After Level 9 (Nick, Dec 12). Back in the classroom of the opening: the
// plutonium goes back into the device, the portal pulls every Staticling home,
// it closes, he unplugs the device. The next day he is teaching, tells a joke
// and the class laughs. The End. It plays through on its own, like the opening.
// No flashes: the device's glow swells slowly, the portal shrinks, and the pull
// is shown by things drifting and being dragged toward it at a steady pace.

const PORTAL = { x: 340, y: 80 } as const;
/** Where the capsule sits in his raised hand in the capsule-run frames: ahead of his middle, and above his feet. */
const CAPSULE_HAND = { x: 17, up: 40 } as const;
/** Where he stops at the bench to slot the capsule home, and holds on through the pull (ending 1 to 3). */
const AT_BENCH = 178;
/** The last Staticling, clinging to the doorframe from the start of the pull until its grip goes in panel 3. */
const CLING = { x: 432, feet: FLOOR - 46 } as const;
function clinger(ctx: Ctx, tick: number): void {
  blob(ctx, 'fall-b', CLING.x, CLING.feet + Math.sin(tick / 12) * 1.5, true);
}
/** Some Staticlings have hopped onto the bench while the rest crowd the near side of the aisle. */
const LEFT_BEHIND = [
  { x: 406, feet: FLOOR + 22 },
  { x: 252, feet: BENCH_TOP },
  { x: 203, feet: BENCH_TOP },
  { x: 371, feet: FLOOR + 35 },
  { x: 159, feet: FLOOR + 30 },
  { x: 289, feet: FLOOR + 32 },
  { x: 329, feet: FLOOR + 19 },
  { x: 224, feet: FLOOR + 37 },
] as const;

/** The portal breathing, at full size. */
const portalNow = (tick: number): number => 0.95 + Math.sin(tick / 9) * 0.05;

/**
 * The bolt from the device to where the portal opens: a jagged line that crawls out to its full length as
 * `reach` goes 0 to 1, at `fade` strength. Its kinks change shape slowly (every 10 steps), never blink.
 */
function discharge(ctx: Ctx, reach: number, fade: number, tick: number): void {
  if (reach <= 0 || fade <= 0) return;
  const x0 = DEMO_CX + 4;
  const y0 = DEMO_TOP + 2;
  const x1 = 340;
  const y1 = 80;
  const n = 12;
  const shape = Math.floor(tick / 10);
  const kink = (i: number): [number, number] => {
    const u = i / n;
    // A small fixed hash per kink and shape: up to 7 px off the straight line, none at the two ends.
    const h = Math.sin((i + 1) * 12.9898 + shape * 78.233) * 43758.5453;
    const off = i === 0 || i === n ? 0 : ((h - Math.floor(h)) * 2 - 1) * 7;
    return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - Math.sin(u * Math.PI) * 18 + off];
  };
  // Every whole segment up to `reach`, then the part of the next one it has reached, so the tip travels smoothly.
  const along = Math.min(1, reach) * n;
  const whole = Math.floor(along);
  const pts: [number, number][] = [];
  for (let i = 0; i <= whole; i++) pts.push(kink(i));
  if (whole < n && along > whole) {
    const [ax, ay] = kink(whole);
    const [bx, by] = kink(whole + 1);
    const f = along - whole;
    pts.push([ax + (bx - ax) * f, ay + (by - ay) * f]);
  }
  if (pts.length < 2) return;
  ctx.save();
  ctx.lineJoin = 'round';
  // A soft glow where it strikes.
  const [tx, ty] = pts[pts.length - 1]!;
  const g = ctx.createRadialGradient(tx, ty, 1, tx, ty, 16);
  g.addColorStop(0, `rgba(220, 190, 255, ${(0.8 * fade).toFixed(3)})`);
  g.addColorStop(1, 'rgba(176, 108, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(tx - 16, ty - 16, 32, 32);
  ctx.globalAlpha = 0.6 * fade;
  ctx.strokeStyle = '#a45cff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.globalAlpha = fade;
  ctx.strokeStyle = '#fbf6ff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

/** A slow glow round the device once the capsule is home: one swell up, then it holds. */
function deviceGlow(ctx: Ctx, amount: number): void {
  if (amount <= 0) return;
  const cx = DEMO_CX;
  const cy = DEMO_TOP + DEMO_H / 2;
  const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 50);
  g.addColorStop(0, `rgba(190, 160, 255, ${(0.7 * amount).toFixed(3)})`);
  g.addColorStop(0.45, `rgba(176, 150, 255, ${(0.3 * amount).toFixed(3)})`);
  g.addColorStop(1, 'rgba(176, 150, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - 50, cy - 50, 100, 100);
}

/** Loose paper and dust drifting toward the portal at a steady pace: the pull. */
function pull(ctx: Ctx, tick: number, strength: number): void {
  if (strength <= 0) return;
  for (let i = 0; i < 14; i++) {
    const u = ((tick * 0.006 + i * 0.137) % 1);
    const sx = 20 + ((i * 53) % 260);
    const sy = 40 + ((i * 37) % 100);
    const x = sx + (PORTAL.x - sx) * u;
    const y = sy + (PORTAL.y - sy) * u;
    ctx.globalAlpha = strength * (1 - u) * 0.9;
    if (i % 3 === 0) rect(ctx, '#f4f1e6', Math.round(x), Math.round(y), 5, 4); // a scrap of worksheet
    else rect(ctx, 'rgba(230, 226, 255, 0.9)', Math.round(x), Math.round(y), 3, 1);
  }
  ctx.globalAlpha = 1;
}

/**
 * One Staticling dragged into the portal. Before `u` = 0 it digs in where it
 * stands, leaning toward the portal; from 0 to 1 it is pulled off its feet
 * along a curve and shrinks into the portal's mouth.
 */
function dragged(ctx: Ctx, fromX: number, fromFeet: number, u: number, tick: number, i: number, size = 1.25): void {
  if (u >= 1) return;
  if (u <= 0) {
    // Digging in: it leans away, feet planted, and wobbles slowly (no shaking).
    const lean = Math.sin(tick / 11 + i) * 1.5;
    blob(ctx, Math.floor(tick / 10 + i) % 2 ? 'walk-a' : 'walk-b', fromX + lean, fromFeet, fromX > PORTAL.x, size);
    return;
  }
  const t = ease(u);
  const x = fromX + (PORTAL.x - fromX) * t;
  const feet = fromFeet + (PORTAL.y + 14 - fromFeet) * t - Math.sin(t * Math.PI) * 24;
  ctx.globalAlpha = 1 - span(u, 0.75, 1);
  blob(ctx, i % 2 ? 'fall-a' : 'fall-b', x, feet, fromX > PORTAL.x, size * (1 - 0.7 * t));
  ctx.globalAlpha = 1;
}

/** The classroom in the ending: the device on the bench, plugged in, and the portal. */
function endingRoom(ctx: Ctx, capsuleIn: boolean, portal: number, cord: 'loose' | 'plugged' = 'plugged'): void {
  classroom(ctx);
  wallPower(ctx, 84, 105, cord, CORD_X, CORD_Y);
  demonstrator(ctx, DEMO_X, DEMO_TOP, DEMO_SCALE, capsuleIn);
  if (portal > 0.02) introPortal(ctx, PORTAL.x, PORTAL.y, portal);
}

/** The teaching room: the board, his desk, four students. `laugh` 0..1 is how hard they laugh. */
function lesson(ctx: Ctx, tick: number, laugh: number, ha: string): void {
  room(ctx);
  windowAt(ctx, 26);
  atomBoard(ctx, 230, 38, tick);
  desk(ctx);
  const seats = [[0, 43], [1, 101], [2, 159], [3, 217]] as const;
  for (const [i, x] of seats) {
    // Laughing: each bounces in its seat at its own pace, and two of them throw a hand up.
    const bounce = laugh > 0 ? Math.round(Math.abs(Math.sin(tick / (6 + i) + i)) * 3 * laugh) : 0;
    const pose = laugh > 0 && (i === 1 || i === 3) ? 'raise' : 'listen';
    openingSprite(ctx, `opening-student-${i}-${pose}`, x, FLOOR - bounce);
    if (laugh > 0.3) {
      // A "HA!" over each head, coming and going in turn.
      const on = Math.floor(tick / 18 + i * 1.7) % 3 !== 0;
      if (on) {
        const y = 72 - ((i * 7) % 12);
        rect(ctx, C.outline, x - 15, y - 8, 30, 15);
        rect(ctx, C.white, x - 14, y - 7, 28, 13);
        label(ctx, ha, x, y, 9, '#c8463c');
      }
    }
  }
}

/** A speech bubble with a short mark in it, over a speaker's head at (x, y). */
function bubble(ctx: Ctx, x: number, y: number, mark: string): void {
  rect(ctx, C.outline, x - 13, y - 10, 26, 19);
  rect(ctx, C.white, x - 12, y - 9, 24, 17);
  rect(ctx, C.outline, x + 2, y + 9, 4, 4);
  rect(ctx, C.white, x + 3, y + 8, 2, 3);
  label(ctx, mark, x, y, 12, '#3c6ec8');
}

const ENDING: PanelArt[] = [
  // 1. He runs in with the capsule, past the Staticlings still loose in the room, and slots it into the device.
  (ctx, k, tick) => {
    const home = k > 0.68;
    endingRoom(ctx, home, portalNow(tick));
    deviceGlow(ctx, span(k, 0.68, 0.95));
    LEFT_BEHIND.forEach(({ x, feet }, i) => {
      blob(ctx, Math.floor(tick / 8 + i) % 2 ? 'walk-a' : 'walk-b', x, feet - Math.abs(Math.sin(tick / 9 + i)) * 4, i % 2 === 0, 1.25);
    });
    clinger(ctx, tick); // already hanging on to the doorframe as he runs in
    // He runs in with the capsule held up in his hand (art 38), stops, and still holds it until he tosses it.
    const toss = span(k, 0.5, 0.68);
    if (k < 0.42) walker(ctx, k, 0, 0.42, 470, AT_BENCH, FLOOR, tick, 'capsule');
    else if (toss === 0) openingSprite(ctx, 'opening-zorn-capsule-run-3', AT_BENCH, FLOOR, true);
    else zornAt(ctx, AT_BENCH, FLOOR, -1, 'idle', Math.floor(tick / 40));
    // The capsule: painted in his hand until the toss, then a short arc into the bay from where his hand held it.
    const bay = bayAt(DEMO_CX, BENCH_TOP);
    const held = { x: AT_BENCH - CAPSULE_HAND.x, y: FLOOR - CAPSULE_HAND.up };
    if (toss > 0 && toss < 1) {
      const cx = held.x + (bay.x - held.x) * toss;
      const cy = held.y + (bay.y - held.y) * toss - Math.sin(toss * Math.PI) * 26;
      capsuleAt(ctx, cx, cy, 0.24);
    }
  },
  // 2. The portal turns around and pulls: paper drifts in, and the Staticlings are dragged in one by one.
  (ctx, k, tick) => {
    endingRoom(ctx, true, portalNow(tick));
    deviceGlow(ctx, 1);
    pull(ctx, tick, span(k, 0, 0.15));
    LEFT_BEHIND.forEach(({ x, feet }, i) => {
      const start = 0.12 + i * 0.09;
      dragged(ctx, x, feet, (k - start) / 0.16, tick, i);
    });
    // One got as far as the door and hangs on to the frame.
    clinger(ctx, tick);
    // He holds on to the bench where he stopped, leaning away from it all.
    openingSprite(ctx, 'opening-zorn-startled', AT_BENCH, FLOOR);
  },
  // 3. The last one clings to the doorframe, lets go, and is gone. The portal shrinks shut; he unplugs the device.
  (ctx, k, tick) => {
    const shut = span(k, 0.4, 0.62);
    const unplugged = k > 0.9;
    endingRoom(ctx, true, portalNow(tick) * (1 - shut), unplugged ? 'loose' : 'plugged');
    deviceGlow(ctx, 1 - span(k, 0.86, 1));
    pull(ctx, tick, 1 - span(k, 0.3, 0.5));
    // Clinging to the doorframe, stretched toward the portal, until its grip goes.
    const letGo = (k - 0.22) / 0.18;
    if (letGo <= 0) clinger(ctx, tick);
    else dragged(ctx, CLING.x, CLING.feet, letGo, tick, 1, 1.5);
    // Then he walks to the wall and pulls the plug.
    if (k < 0.68) openingSprite(ctx, 'opening-zorn-startled', AT_BENCH, FLOOR);
    else if (k < 0.8) walker(ctx, k, 0.68, 0.8, AT_BENCH, 113, FLOOR, tick);
    else if (k < 0.83 || (k >= 0.9 && k < 0.93)) openingSprite(ctx, 'opening-zorn-kneel', 113, FLOOR, true);
    else if (k < 0.9) openingSprite(ctx, 'opening-zorn-plug', 113, FLOOR, true);
    else zornAt(ctx, 113, FLOOR, 1, 'thumb');
  },
  // 4. The next day: back to teaching. The question, in a bubble over his head.
  (ctx, k, tick) => {
    lesson(ctx, tick, 0, '');
    openingSprite(ctx, 'opening-zorn-teach', 365, FLOOR, true);
    if (k > 0.3) bubble(ctx, 352, 70, '?');
  },
  // 5. The punchline. The whole class laughs; he gives them a thumbs-up.
  (ctx, k, tick, words) => {
    const laugh = span(k, 0.15, 0.4);
    lesson(ctx, tick, laugh, words.ending.ha);
    if (k < 0.15) bubble(ctx, 352, 70, '!');
    // He holds the pose panel 4 ended on through the punchline, then gives the thumbs-up.
    if (k < 0.15) openingSprite(ctx, 'opening-zorn-teach', 365, FLOOR, true);
    else zornAt(ctx, 365, FLOOR, -1, 'thumb', Math.floor(tick / 40));
  },
  // 6. The End.
  (ctx, k, tick, words) => {
    rect(ctx, '#151a2a', 0, 0, W, VIEW.height);
    atomBoard(ctx, W / 2 - 62, 18, tick);
    ctx.globalAlpha = span(k, 0.1, 0.4);
    label(ctx, words.ending.theEnd, W / 2, 118, 22, '#f6e7b8');
    ctx.globalAlpha = 1;
    zornAt(ctx, 78, 160, 1, 'thumb');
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
  ending: ENDING,
};

/** The portal-room camera: zoom and the room's left edge on screen, and how far right the ending's pan starts. */
const ROOM_ZOOM = 1.125;
const ROOM_LEFT = 24;
const ROOM_PAN = 32;

export function drawScene(ctx: Ctx, scene: SceneState, words: ScreenWords): void {
  const panel = SCENES[scene.id][scene.panel]!;
  const k = Math.min(1, scene.panelT / frames(panel.seconds));
  rect(ctx, X.dark, 0, 0, W, VIEW.height);
  ctx.save();
  // The classroom panels with the portal (opening 7 to 9, ending 1 to 3) share one camera, closer in than the
  // other panels, so a cut from one of them to the next never jumps the room. Only the ending's first panel moves
  // it: a pan in from the doorway that comes to rest on that same framing.
  const portalRoom = (scene.id === 'intro' && scene.panel >= 6 && scene.panel <= 8) || (scene.id === 'ending' && scene.panel <= 2);
  if (portalRoom) {
    const pan = scene.id === 'ending' && scene.panel === 0 ? 1 - span(k, 0, 0.42) : 0;
    ctx.scale(ROOM_ZOOM, ROOM_ZOOM);
    // Whole screen pixels only, so the pan glides instead of stepping a logical pixel at a time.
    const px = ROOM_ZOOM * ART;
    ctx.translate(-Math.round((ROOM_LEFT + ROOM_PAN * pan) * px) / px, 0);
  }
  PANELS[scene.id][scene.panel]!(ctx, k, scene.t, words);
  ctx.restore();
  // No panel dots: nothing on screen counts the panels (Nick, Dec 17).
}
