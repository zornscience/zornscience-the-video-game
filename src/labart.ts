// The lab itself: ceiling, walls, windows, the long back counter, the floor,
// and the props that take part in a joke. All of it is scenery.
//
// Scenery is built once into sprites at art density and washed toward the
// wall colour, with mid-tone worktops and no pale lip, so it sits behind the
// furniture in render.ts that can be stood on. That furniture keeps the dark
// worktop, the pale lip, the dark outline and a floor shadow for itself.

import { drawText, drawTextCentred, textWidth } from './font';
import { GAG, eyeRollProgress, type GagState } from './gags';
import { BACK_COUNTER_TOP, type Level, type Rect } from './level';
import { C, rect, type Ctx } from './palette';
import { ART, blank, ell, outline, poly, put, px, ring, sprite, wash } from './pix';
import { VIEW, frames } from './tunables';

/** Words shown on equipment screens, already in the player's language. */
export interface ScreenWords {
  noSignal: string;
  autofocus: string;
  scalp: string;
  input: string;
  ok: string;
}

/** Logical heights: the ceiling band, and how far the floor's tiles start above the line he stands on. */
export const CEIL_H = 28;
export const FLOOR_BACK = 8;

// Paler versions of the furniture colours, for the counter along the back wall.
const B = {
  wood: '#e3b563',
  woodHi: '#efcb86',
  woodLo: '#c99647',
  top: '#8d92ad',
  topHi: '#b3b8cf',
  topLo: '#70759a',
  handle: '#9a8f7c',
  candy: ['#f0503c', '#ffc533', '#3fc4ff', '#5fae38'],
  pennant: '#c8463c',
  screen: '#eef1f4',
  screenShade: '#cfd5dc',
  posterA: '#f3ecd2',
  posterB: '#dfeaf4',
} as const;

const on = (x: number, w: number): boolean => x < VIEW.width && x + w > 0;

function overlaps(x: number, w: number, r: Rect, margin = 8): boolean {
  return x < r.x + r.w + margin && x + w > r.x - margin;
}

// ---- Scenery sprites (art pixels) ---------------------------------------------

function ceilingBay(): Ctx {
  // 144 logical px of ceiling tiles with one light panel.
  const g = blank(288, CEIL_H * ART);
  const h = CEIL_H * ART;
  px(g, C.ceil, 0, 0, 288, h);
  for (let x = 0; x < 288; x += 48) px(g, C.ceilLine, x, 0, 1, h);
  px(g, C.ceilLine, 0, 27, 288, 1);
  px(g, C.lampFrame, 96, 12, 96, 22);
  px(g, C.lamp, 98, 14, 92, 18);
  px(g, C.white, 102, 17, 38, 12);
  px(g, C.white, 148, 17, 38, 12);
  px(g, C.lampFrame, 143, 14, 2, 18);
  px(g, C.ceilEdge, 0, h - 4, 288, 3);
  px(g, C.outline, 0, h - 1, 288, 1);
  return g;
}

function windowSprite(seed: number): Ctx {
  // Blinds half down, trees outside. 48 x 95 logical.
  const g = blank(98, 192);
  px(g, C.winFrame, 1, 1, 96, 190);
  px(g, C.winFrameHi, 1, 1, 96, 2);
  for (let y = 7; y < 93; y += 6) {
    px(g, C.blindA, 7, y, 84, 3);
    px(g, C.blindB, 7, y + 3, 84, 2);
    px(g, C.blindC, 7, y + 5, 84, 1);
  }
  px(g, C.sky, 7, 97, 84, 86);
  px(g, C.skyHi, 15 + seed * 9, 105, 22, 5);
  px(g, C.skyHi, 21 + seed * 9, 101, 12, 4);
  for (let i = 0; i < 6; i++) ell(g, C.leafC, 15 + i * 14, 165 - ((i + seed) % 3) * 9, 13, 12);
  for (let i = 0; i < 6; i++) ell(g, C.leafB, 13 + i * 14, 161 - ((i + seed) % 3) * 9, 10, 9);
  for (let i = 0; i < 6; i++) ell(g, C.leafA, 11 + i * 14, 156 - ((i + seed) % 3) * 9, 5, 4);
  px(g, C.leafC, 7, 176, 84, 7);
  px(g, C.winFrame, 1, 1, 6, 190);
  px(g, C.winFrame, 91, 1, 6, 190);
  px(g, C.winFrame, 1, 183, 96, 8);
  px(g, C.winFrameHi, 1, 183, 96, 1);
  px(g, C.winFrame, 7, 93, 84, 4);
  px(g, C.winFrameHi, 7, 93, 84, 1);
  outline(g, C.winFrame);
  wash(g, C.wall, 0.2);
  return g;
}

function periodicPoster(): Ctx {
  const g = blank(150, 98);
  px(g, C.paperLine, 0, 0, 150, 98);
  px(g, C.paper, 1, 1, 148, 96);
  px(g, C.paperLine, 9, 7, 60, 3);
  const cols = ['#f2a7a0', '#f6cf8a', '#a8d4f2', '#b9e3a4', '#d4b4ee', '#f4e58c'];
  for (let cy = 0; cy < 7; cy++) {
    for (let cx = 0; cx < 18; cx++) {
      if (cy === 0 && cx > 0 && cx < 17) continue;
      if (cy < 3 && cx > 1 && cx < 12) continue;
      const k = cx < 2 ? 0 : cx < 12 ? 2 : cx < 16 ? 3 : cx < 17 ? 5 : 4;
      px(g, cols[k]!, 7 + cx * 7.6, 17 + cy * 8, 6, 6);
    }
  }
  for (let cx = 3; cx < 17; cx++) {
    px(g, cols[1]!, 7 + cx * 7.6, 77, 6, 6);
    px(g, cols[4]!, 7 + cx * 7.6, 85, 6, 6);
  }
  wash(g, C.wall, 0.15);
  return g;
}

function counterStrip(h: number): Ctx {
  // 160 logical px of the back counter: a mid-tone worktop over pale cabinets.
  const g = blank(320, h);
  px(g, B.wood, 0, 12, 320, h - 12);
  for (let x = 0; x < 320; x += 80) {
    px(g, B.woodLo, x, 12, 2, h - 12);
    px(g, B.woodLo, x + 6, 20, 70, 22);
    px(g, B.woodHi, x + 8, 22, 66, 18);
    px(g, B.wood, x + 10, 24, 62, 14);
    px(g, B.handle, x + 34, 30, 14, 3);
    px(g, B.woodLo, x + 6, 50, 70, h - 58);
    px(g, B.woodHi, x + 8, 52, 66, h - 62);
    px(g, B.wood, x + 10, 54, 62, h - 66);
    px(g, B.woodLo, x + 40, 52, 2, h - 62);
    px(g, B.handle, x + 34, 78, 3, 12);
    px(g, B.handle, x + 45, 78, 3, 12);
  }
  px(g, B.top, 0, 0, 320, 12);
  px(g, B.topHi, 0, 0, 320, 2);
  px(g, B.topLo, 0, 9, 320, 3);
  px(g, B.woodLo, 0, h - 3, 320, 3);
  return g;
}

function floorStrip(): Ctx {
  // 64 logical px of floor: two rows of cream tiles, then the dark front edge of the room.
  const g = blank(128, 124);
  px(g, C.tile, 0, 0, 128, 46);
  px(g, C.tileShade, 0, 0, 128, 3);
  px(g, C.tileLine, 0, 21, 128, 1);
  px(g, C.tileLine, 32, 3, 1, 18);
  px(g, C.tileLine, 96, 3, 1, 18);
  px(g, C.tileLine, 0, 22, 1, 24);
  px(g, C.tileLine, 64, 22, 1, 24);
  px(g, C.outline, 0, 46, 128, 2);
  px(g, C.ledge, 0, 48, 128, 76);
  px(g, C.ledgeHi, 0, 48, 128, 4);
  for (let y = 66, row = 0; y < 124; y += 16, row++) {
    px(g, C.ledgeLo, 0, y, 128, 1);
    px(g, C.ledgeLo, row % 2 ? 24 : 88, y - 14, 1, 14);
  }
  px(g, C.ledgeLo, 88, 52, 1, 14);
  return g;
}

function flaskSprite(): Ctx {
  const g = blank(26, 36);
  px(g, C.glass, 9, 1, 8, 12);
  poly(g, C.glass, [[8, 12], [18, 12], [24, 34], [2, 34]]);
  poly(g, C.purple, [[7, 18], [19, 18], [23, 34], [3, 34]]);
  px(g, C.purpleHi, 7, 22, 2, 9);
  outline(g, C.steelDark);
  wash(g, C.wall, 0.2);
  return g;
}

function rackSprite(): Ctx {
  const g = blank(44, 34);
  const tubes = ['#ff5d5d', '#ffc533', '#5fd06a', '#4fd6f0', '#a04fe0'];
  for (let i = 0; i < 5; i++) {
    px(g, C.glass, 5 + i * 7, 2, 4, 22);
    px(g, tubes[i]!, 5 + i * 7, 10, 4, 14);
  }
  px(g, C.woodLo, 1, 15, 42, 18);
  px(g, C.woodHi, 1, 15, 42, 2);
  for (let i = 0; i < 5; i++) px(g, tubes[i]!, 5 + i * 7, 10, 4, 5);
  outline(g, C.steelDark);
  wash(g, C.wall, 0.2);
  return g;
}

function plantSprite(): Ctx {
  const g = blank(52, 72);
  poly(g, C.pot, [[12, 50], [40, 50], [36, 71], [16, 71]]);
  poly(g, C.potLo, [[32, 50], [40, 50], [36, 71], [31, 71]]);
  const leaves: [number, number, number, number][] = [[26, 28, 16, 9], [12, 18, 12, 8], [40, 16, 12, 8], [26, 6, 9, 12], [16, 36, 9, 6], [38, 36, 9, 6]];
  for (const [x, y, a, b] of leaves) ell(g, C.leafC, x, y + 2, a, b);
  for (const [x, y, a, b] of leaves) ell(g, C.leafB, x - 1, y, a * 0.75, b * 0.7);
  for (const [x, y] of leaves) ell(g, C.leafA, x - 4, y - 2, 4, 2.4);
  outline(g, C.leafC);
  wash(g, C.wall, 0.2);
  return g;
}

function sinkSprite(): Ctx {
  const g = blank(56, 46);
  px(g, C.steel, 16, 1, 6, 40);
  px(g, C.steelHi, 16, 1, 2, 40);
  px(g, C.steel, 16, 1, 24, 6);
  px(g, C.steelHi, 16, 1, 24, 2);
  px(g, C.steelLo, 34, 7, 6, 8);
  px(g, C.steelLo, 2, 40, 50, 5);
  px(g, C.steelHi, 2, 40, 50, 2);
  outline(g, C.steelDark);
  wash(g, C.wall, 0.2);
  return g;
}

function jarSprite(): Ctx {
  // The Friday candy jar. 18 x 22 logical.
  const g = blank(36, 44);
  px(g, C.glass, 4, 10, 28, 32);
  px(g, C.white, 6, 12, 3, 26);
  for (let i = 0; i < 20; i++) px(g, B.candy[(i * 3 + Math.floor(i / 5)) % 4]!, 7 + (i % 5) * 5, 36 - Math.floor(i / 5) * 5, 4, 4);
  px(g, C.steelLo, 6, 4, 24, 6);
  px(g, C.steelHi, 6, 4, 24, 2);
  px(g, C.steelLo, 14, 1, 8, 3);
  outline(g, C.outline);
  return g;
}

const PROPS = [flaskSprite, rackSprite, sinkSprite, plantSprite] as const;

/**
 * Ceiling, wall and, when `counter` is set, the long back counter. `camX`
 * slides the pattern; `floorY` is the line he stands on.
 */
export function drawRoom(ctx: Ctx, floorY: number, camX: number, counter: boolean): void {
  rect(ctx, C.wall, 0, CEIL_H, VIEW.width, floorY - FLOOR_BACK - CEIL_H);
  rect(ctx, C.wallLo, 0, CEIL_H, VIEW.width, 3);
  const ceil = sprite('ceil', ceilingBay);
  for (let x = -(((camX % 144) + 144) % 144); x < VIEW.width; x += 144) put(ctx, ceil, x, 0);
  if (counter) {
    const top = floorY - BACK_COUNTER_TOP;
    const strip = sprite('counter', () => counterStrip((BACK_COUNTER_TOP - FLOOR_BACK) * ART));
    for (let x = -(((camX % 160) + 160) % 160); x < VIEW.width; x += 160) put(ctx, strip, x, top);
  } else {
    rect(ctx, C.wallShade, 0, floorY - FLOOR_BACK - 3, VIEW.width, 3); // skirting
  }
}

/** The floor's tiles and the dark front edge of the room, from just behind the line he stands on. */
export function drawFloorTiles(ctx: Ctx, floorY: number, camX: number): void {
  const top = floorY - FLOOR_BACK;
  rect(ctx, C.ledge, 0, top + 62, VIEW.width, Math.max(0, VIEW.height - top - 62));
  const strip = sprite('floor', floorStrip);
  for (let x = -(((camX % 64) + 64) % 64); x < VIEW.width; x += 64) put(ctx, strip, x, top);
}

/** One window, for the scene panels. */
export function drawWindow(ctx: Ctx, x: number, y: number, seed = 0): void {
  put(ctx, sprite(`win${seed % 3}`, () => windowSprite(seed % 3)), x, y);
}

export function drawWall(ctx: Ctx, level: Level, camX: number): void {
  const floorY = level.floorY;
  const d = level.decor;
  drawRoom(ctx, floorY, camX, true);

  // Windows with the blinds half down, and now and then a periodic table.
  // Skipped where a joke prop hangs. Flasks, racks, sinks and plants stand on the counter.
  const reserved = [d.jokeBoard, d.eyePosters[0], d.eyePosters[1], d.screen, d.brainBreak, d.blackBelt, { x: d.pennant.x - 14, y: 0, w: 28, h: 0 }];
  const counterTop = floorY - BACK_COUNTER_TOP;
  const spacing = 176;
  for (let i = Math.floor(camX / spacing) - 1; i <= Math.floor(camX / spacing) + 3; i++) {
    const wx = i * spacing + 56;
    const x = wx - camX;
    const kind = ((i % 3) + 3) % 3;
    const w = kind === 2 ? 75 : 49;
    if (!reserved.some((r) => overlaps(wx, w, r))) {
      if (kind === 2) put(ctx, sprite('periodic', periodicPoster), x, 60);
      else drawWindow(ctx, x, 51, ((i % 5) + 5) % 5);
    }
    // Two props per bay, either side of the window.
    for (const [slot, dx] of [[0, -40], [1, 84]] as const) {
      const n = (((i * 2 + slot) % 4) + 4) % 4;
      const s = sprite(`prop${n}`, PROPS[n]!);
      const sx = wx + dx;
      if (Math.abs(sx + s.width / ART / 2 - d.candyJar.x) < 26) continue; // the candy jar stands here
      put(ctx, s, sx - camX, counterTop - s.height / ART + 1);
    }
  }
}

function eyes(ctx: Ctx, cx: number, cy: number, gap: number, look: { x: number; y: number }): void {
  for (const ex of [cx - gap, cx + gap]) {
    rect(ctx, C.outline, ex - 3, cy - 3, 7, 7);
    rect(ctx, C.white, ex - 2.5, cy - 2.5, 6, 6);
    rect(ctx, C.outline, ex - 1 + look.x, cy - 1 + look.y, 2.5, 2.5);
  }
}

/** Small picture on the joke board, one per joke, so the board visibly changes between runs. */
function doodle(ctx: Ctx, joke: number, x: number, y: number): void {
  ctx.fillStyle = C.ink;
  const f = (dx: number, dy: number, w: number, h: number): void => ctx.fillRect(x + dx, y + dy, w, h);
  switch (joke) {
    case 0: // atom
      f(2, 6, 12, 1); f(2, 9, 12, 1); f(1, 7, 1, 2); f(14, 7, 1, 2);
      f(6, 2, 1, 12); f(9, 2, 1, 12); f(7, 1, 2, 1); f(7, 14, 2, 1);
      f(7, 7, 2, 2);
      break;
    case 1: // flask
      f(6, 1, 4, 1); f(7, 2, 2, 5); f(6, 7, 4, 1); f(5, 8, 6, 1); f(4, 9, 8, 1); f(3, 10, 10, 4);
      break;
    case 2: // thermometer
      f(7, 1, 2, 10); f(6, 11, 4, 4); f(10, 3, 2, 1); f(10, 6, 2, 1); f(10, 9, 2, 1);
      break;
    case 3: // falling apple
      f(6, 1, 4, 4); f(5, 2, 6, 2); f(8, 0, 1, 1); f(7, 7, 2, 5); f(5, 11, 6, 1); f(6, 12, 4, 1); f(7, 13, 2, 1);
      break;
    case 4: // neutron and a cup
      f(2, 4, 4, 4); f(8, 7, 6, 7); f(14, 9, 2, 3); f(9, 4, 1, 2); f(12, 3, 1, 3);
      break;
    default: // a book that will not come down
      f(3, 3, 10, 6); f(8, 3, 1, 6); f(2, 12, 2, 1); f(6, 13, 2, 1); f(10, 12, 2, 1); f(13, 13, 1, 1);
      break;
  }
}

function posterArt(which: number): Ctx {
  // The picture on an eye poster, below where its eyes go. 40 x 52 art px.
  const g = blank(40, 52);
  if (which === 0) {
    ring(g, C.goldLo, 20, 26, 17, 7, 0.6, 2.4);
    ring(g, C.goldLo, 20, 26, 17, 7, -0.6, 2.4);
    ring(g, C.gold, 20, 26, 17, 7, 0.6, 1.2);
    ring(g, C.gold, 20, 26, 17, 7, -0.6, 1.2);
    ell(g, C.nucC, 20, 26, 5, 5);
    ell(g, C.nucA, 19, 25, 3.4, 3.4);
  } else {
    px(g, C.glass, 16, 6, 8, 12);
    poly(g, C.glass, [[15, 17], [25, 17], [34, 46], [6, 46]]);
    poly(g, C.purple, [[13, 26], [27, 26], [33, 46], [7, 46]]);
    px(g, C.purpleHi, 12, 32, 2, 10);
    outline(g, C.steelDark);
  }
  return g;
}

export function drawDecor(ctx: Ctx, level: Level, gags: GagState, words: ScreenWords, camX: number): void {
  const d = level.decor;
  const h = 1 / ART; // one art pixel, for fine edges

  // Joke of the Day board: a whiteboard in a metal frame.
  {
    const b = d.jokeBoard;
    const x = b.x - camX;
    if (on(x, b.w)) {
      rect(ctx, C.outline, x - 2 - h, b.y - 2 - h, b.w + 4 + 1, b.h + 4 + 1);
      rect(ctx, C.steel, x - 2, b.y - 2, b.w + 4, b.h + 4);
      rect(ctx, C.steelHi, x - 2, b.y - 2, b.w + 4, 1);
      rect(ctx, C.white, x, b.y, b.w, b.h);
      rect(ctx, C.paper, x, b.y + b.h - 4, b.w, 4);
      rect(ctx, C.inkRed, x + 6, b.y + 6, 40, 3); // heading
      rect(ctx, C.inkRed, x + 6, b.y + 11, 26, 1);
      // The joke itself as marker lines; their lengths change with the joke.
      const lens = [[58, 44, 50], [62, 36, 54], [48, 60, 30], [40, 56, 46], [60, 52, 22], [52, 40, 58]][gags.joke % 6]!;
      for (let i = 0; i < 3; i++) rect(ctx, C.ink, x + 6, b.y + 20 + i * 8, Math.min(lens[i]!, b.w - 30), 2);
      doodle(ctx, gags.joke, x + b.w - 22, b.y + 38);
      rect(ctx, C.ink, x + 6, b.y + 46, 18, 2);
      // Marker tray.
      rect(ctx, C.outline, x + 8 - h, b.y + b.h + 2 - h, b.w - 16 + 1, 3 + 1);
      rect(ctx, C.steelLo, x + 8, b.y + b.h + 2, b.w - 16, 3);
      rect(ctx, C.inkRed, x + 14, b.y + b.h, 8, 2);
      rect(ctx, C.shirt, x + 26, b.y + b.h, 8, 2);
    }
  }

  // The atom poster and the flask poster, which roll their eyes at the joke.
  {
    const k = eyeRollProgress(gags);
    const rolling = gags.jokeT >= frames(GAG.eyeRollDelay) && k < 1;
    // Pupils sweep up and over, then drop back.
    const sweep = rolling ? { x: Math.round(-Math.cos(Math.min(1, k * 1.4) * Math.PI) * 1.5), y: k < 0.72 ? -1 : 0 } : null;
    d.eyePosters.forEach((p, i) => {
      const x = p.x - camX;
      if (!on(x, p.w)) return;
      rect(ctx, C.outline, x - h, p.y - h, p.w + 1, p.h + 1);
      rect(ctx, i === 0 ? B.posterA : B.posterB, x, p.y, p.w, p.h);
      rect(ctx, C.white, x, p.y, p.w, 1);
      const cx = Math.round(x + p.w / 2);
      put(ctx, sprite(`poster${i}`, () => posterArt(i)), cx - 10, p.y + 19);
      // By default they look toward the board between them.
      eyes(ctx, cx, p.y + 10, 5, sweep ?? { x: i === 0 ? 1 : -1, y: 0 });
      if (rolling) rect(ctx, C.outline, cx - 4, p.y + 16.5, 8, 1); // flat, unimpressed mouth
    });
  }

  // Friday candy jar, standing on the back counter.
  {
    const x = d.candyJar.x - camX;
    if (on(x - 10, 20)) put(ctx, sprite('jar', jarSprite), x - 9, d.candyJar.y - 21.5);
  }

  // Red square pennant with a geometric snowflake.
  {
    const x = d.pennant.x - camX;
    const y = d.pennant.y;
    if (on(x - 14, 28)) {
      rect(ctx, C.steelLo, x - 14, y, 28, 1);
      rect(ctx, C.outline, x - 11 - h, y + 2 - h, 22 + 1, 22 + 1);
      rect(ctx, B.pennant, x - 11, y + 2, 22, 22);
      ctx.fillStyle = C.white;
      ctx.fillRect(x - 1, y + 5, 2, 16);
      ctx.fillRect(x - 8, y + 12, 16, 2);
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(x - 6 + i * 2 + (i > 1 ? 1 : 0), y + 7 + i * 2 + (i > 1 ? 1 : 0), 2, 2);
        ctx.fillRect(x + 4 - i * 2 - (i > 1 ? 1 : 0), y + 7 + i * 2 + (i > 1 ? 1 : 0), 2, 2);
      }
    }
  }

  // BRAIN BREAK sign by the first place to wait: a pause mark on a plain card.
  {
    const b = d.brainBreak;
    const x = b.x - camX;
    if (on(x, b.w)) {
      rect(ctx, C.outline, x - h, b.y - h, b.w + 1, b.h + 1);
      rect(ctx, B.posterB, x, b.y, b.w, b.h);
      rect(ctx, C.white, x, b.y, b.w, 1);
      rect(ctx, C.winFrame, x + 6, b.y + 5, 5, 12);
      rect(ctx, C.winFrame, x + 15, b.y + 5, 5, 12);
      drawText(ctx, 'BRAIN', x + 26, b.y + 4, C.winFrame);
      drawText(ctx, 'BREAK', x + 26, b.y + 15, C.winFrame);
    }
  }

  // Framed black belt.
  {
    const b = d.blackBelt;
    const x = b.x - camX;
    if (on(x, b.w)) {
      rect(ctx, C.outline, x - 2 - h, b.y - 2 - h, b.w + 4 + 1, b.h + 4 + 1);
      rect(ctx, C.woodLo, x - 2, b.y - 2, b.w + 4, b.h + 4);
      rect(ctx, C.woodHi, x - 2, b.y - 2, b.w + 4, 1);
      rect(ctx, C.paper, x, b.y, b.w, b.h);
      // The belt runs edge to edge, tied in the middle, tails hanging apart.
      const mx = Math.round(x + b.w / 2);
      rect(ctx, C.shoe, x, b.y + 9, b.w, 5);
      rect(ctx, C.shoe, mx - 3, b.y + 8, 6, 7);
      for (let i = 0; i < 6; i++) {
        rect(ctx, C.shoe, mx - 4 - i * 2, b.y + 15 + i * 2, 4, 2);
        rect(ctx, C.shoe, mx + i * 2, b.y + 15 + i * 2, 4, 2);
      }
      for (let i = 0; i < 5; i++) rect(ctx, C.gold, x + 4 + i * 2, b.y + 10, 1, 3); // five stripes: 5th dan
    }
  }

  // Pull-down projector screen: NO SIGNAL until the autofocus finds a head.
  {
    const b = d.screen;
    const x = b.x - camX;
    if (on(x, b.w)) {
      rect(ctx, C.outline, x - 3, b.y - 6, b.w + 6, 6);
      rect(ctx, C.steel, x - 2.5, b.y - 5.5, b.w + 5, 5);
      rect(ctx, C.steelHi, x - 2.5, b.y - 5.5, b.w + 5, 1);
      rect(ctx, C.outline, x - h, b.y, b.w + 1, b.h + h);
      rect(ctx, B.screen, x, b.y, b.w, b.h);
      rect(ctx, B.screenShade, x, b.y + b.h - 3, b.w, 3);
      rect(ctx, C.steelLo, x + b.w / 2 - 1, b.y + b.h + h, 2, 5);
      const pxl = x + 6;
      const py = b.y + 6;
      const pw = b.w - 12;
      const ph = b.h - 12;
      if (gags.scalp === 'focus' || gags.scalp === 'found') {
        rect(ctx, C.outline, pxl - h, py - h, pw + 1, ph + 1);
        rect(ctx, C.osd, pxl, py, pw, ph);
        rect(ctx, C.osdBar, pxl, py, pw, 4);
        // The readout runs the full width, so the longer Spanish word fits; the close-up sits under it.
        drawText(ctx, words.autofocus, pxl + Math.floor((pw - textWidth(words.autofocus)) / 2), py + 6, C.osdAmber);
        // A close-up of the top of his head, with focus brackets closing in.
        const hx = pxl + 12;
        const hy = py + 22;
        rect(ctx, C.skin, hx, hy + 6, 34, py + ph - (hy + 6));
        rect(ctx, C.skin, hx + 4, hy + 2, 26, 4);
        rect(ctx, C.skin, hx + 10, hy, 14, 2);
        rect(ctx, C.skinHi, hx + 8, hy + 3, 12, 3);
        const found = gags.scalp === 'found';
        const gap = found ? 0 : Math.round((1 - gags.scalpT / frames(GAG.focusTime)) * 6) + ((gags.scalpT >> 2) & 1);
        ctx.fillStyle = found ? C.osdGreen : C.osdAmber;
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
          const bx = hx + 17 + sx * (20 + gap);
          const by = hy + 11 + sy * (10 + gap);
          ctx.fillRect(bx - (sx > 0 ? 5 : 0), by, 6, 2);
          ctx.fillRect(bx, by - (sy > 0 ? 5 : 0), 2, 6);
        }
        if (found) {
          // The shine.
          rect(ctx, C.white, hx + 12, hy + 3, 4, 1);
          rect(ctx, C.white, hx + 13, hy + 1, 2, 5);
        }
        const tx = pxl + 56;
        drawText(ctx, '>', tx, py + 30, found ? C.osdGreen : C.osdAmber);
        if (found) drawText(ctx, words.scalp, tx + 8, py + 30, C.osdGreen);
      } else {
        drawOsd(ctx, pxl, py, pw, ph, 'error', words.noSignal, 2);
      }
    }
  }
}

/** The framed blue panel every projector message uses, so NO SIGNAL, INPUT? and SIGNAL OK read as one family. */
export function drawOsd(ctx: Ctx, x: number, y: number, w: number, h: number, kind: 'error' | 'ok', text: string, scale: number): void {
  rect(ctx, C.outline, x - 0.5, y - 0.5, w + 1, h + 1);
  rect(ctx, C.osd, x, y, w, h);
  rect(ctx, C.osdBar, x, y, w, Math.max(2, scale * 2));
  const color = kind === 'ok' ? C.osdGreen : C.osdAmber;
  const tw = textWidth(text, scale) + (kind === 'ok' ? 7 * scale : 0);
  const tx = Math.round(x + (w - tw) / 2);
  const ty = Math.round(y + (h - 7 * scale) / 2) + scale;
  drawText(ctx, text, tx, ty, color, scale);
  if (kind === 'ok') drawText(ctx, '✓', tx + tw - 5 * scale, ty, color, scale);
}

/**
 * Where a stopped cart's screen is drawn, outline included: centred over the
 * cart, then slid sideways until it is clear of any furniture beside it, so
 * it never covers the edge of something that can be stood on. `cartX` is the
 * cart's left edge; use the same units (world or view px) for everything.
 */
export function cartOsdRect(solids: readonly Rect[], cartX: number, cartW: number, cartTop: number, text: string): Rect {
  const w = textWidth(text) + 10;
  const r = { x: Math.round(cartX + cartW / 2 - w / 2), y: cartTop - 20, w, h: 19 };
  const mid = cartX + cartW / 2;
  for (let pass = 0; pass < 2; pass++) {
    for (const s of solids) {
      const gap = 2;
      if (r.y >= s.y + s.h || r.y + r.h <= s.y) continue;
      if (r.x >= s.x + s.w + gap || r.x + r.w <= s.x - gap) continue;
      r.x = s.x + s.w / 2 > mid ? s.x - gap - r.w : s.x + s.w + gap;
    }
  }
  return r;
}

/** The screen itself. `left` is the left edge of its outline, from cartOsdRect; `bottom` is 2 px above the cart. */
export function drawCartOsd(ctx: Ctx, left: number, bottom: number, text: string, pips: number): void {
  const w = textWidth(text) + 8;
  const x = left + 1;
  const y = bottom - 17;
  rect(ctx, C.outline, x - 1, y - 1, w + 2, 19);
  rect(ctx, C.osd, x, y, w, 17);
  rect(ctx, C.osdBar, x, y, w, 6);
  for (let i = 0; i < pips; i++) rect(ctx, C.chalk, x + 3 + i * 6, y + 1, 4, 4);
  drawText(ctx, text, x + 4, y + 8, C.osdAmber);
}

/** SIGNAL OK with the Friday candy jar slide, for the exit scene. */
export function drawOkSlide(ctx: Ctx, x: number, y: number, w: number, h: number, text: string): void {
  rect(ctx, C.outline, x - 1, y - 1, w + 2, h + 2);
  rect(ctx, C.osd, x, y, w, h);
  rect(ctx, C.osdBar, x, y, w, 4);
  drawTextCentred(ctx, text, x + w / 2 - 22, y + Math.round((h - 14) / 2) + 2, C.osdGreen, 2);
  drawText(ctx, '✓', Math.round(x + w / 2 - 22 + textWidth(text, 2) / 2 + 4), y + Math.round((h - 14) / 2) + 2, C.osdGreen, 2);
  // The slide: the candy jar.
  put(ctx, sprite('jar', jarSprite), x + w - 30, y + h - 30);
}
