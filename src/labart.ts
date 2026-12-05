// The lab itself: walls, windows, posters, and the props that take part in a
// joke. All of it is scenery. It is kept dim and cool, with no pale top edge,
// so nothing here reads as a place to stand; the pale lip belongs to the
// surfaces in render.ts that can be stood on.

import { drawText, drawTextCentred, textWidth } from './font';
import { GAG, eyeRollProgress, type GagState } from './gags';
import type { Level, Rect } from './level';
import { C, rect, type Ctx } from './palette';
import { VIEW, frames } from './tunables';

/** Words shown on equipment screens, already in the player's language. */
export interface ScreenWords {
  noSignal: string;
  autofocus: string;
  scalp: string;
  input: string;
  ok: string;
}

const L = {
  ceiling: '#2b3541',
  light: '#93a1ad',
  lightGlow: '#465362',
  glass: '#4a6076',
  sky: '#566e85',
  stone: '#6a7884',
  stoneDark: '#586570',
  frame: '#33404d',
  door: '#394451',
  handle: '#5a6674',
  posterBack: '#474c62',
  posterInk: '#666d8a',
  cells: ['#6b6f8c', '#5f7d86', '#857a62', '#7a6480'],
  board: '#c5cdd2',
  boardShade: '#a9b3ba',
  ink: '#4b5560',
  inkRed: '#a8574d',
  eye: '#e8edf0',
  jar: '#7f93a3',
  candy: ['#b06a6a', '#b59a5a', '#6a94b0', '#7bab7e'],
  pennant: '#9a3f42',
  pennantInk: '#e6dcd0',
  sign: '#505b69',
  belt: '#14181d',
  screenRoll: '#768391',
  screen: '#b9c2ca',
  osd: '#1b2f55',
  osdBar: '#2c4a82',
  amber: '#ffc94d',
  green: '#3ecf7c',
} as const;

const on = (x: number, w: number): boolean => x < VIEW.width && x + w > 0;

function overlaps(x: number, w: number, r: Rect, margin = 8): boolean {
  return x < r.x + r.w + margin && x + w > r.x - margin;
}

/** The framed blue panel every projector message uses, so NO SIGNAL, INPUT? and SIGNAL OK read as one family. */
export function drawOsd(ctx: Ctx, x: number, y: number, w: number, h: number, kind: 'error' | 'ok', text: string, scale: number): void {
  rect(ctx, C.outline, x - 1, y - 1, w + 2, h + 2);
  rect(ctx, L.osd, x, y, w, h);
  rect(ctx, L.osdBar, x, y, w, Math.max(2, scale * 2));
  const color = kind === 'ok' ? L.green : L.amber;
  const tw = textWidth(text, scale) + (kind === 'ok' ? 7 * scale : 0);
  const tx = Math.round(x + (w - tw) / 2);
  const ty = Math.round(y + (h - 7 * scale) / 2) + scale;
  drawText(ctx, text, tx, ty, color, scale);
  if (kind === 'ok') drawText(ctx, '✓', tx + tw - 5 * scale, ty, color, scale);
}

export function drawWall(ctx: Ctx, level: Level, camX: number): void {
  const floorY = level.floorY;
  const d = level.decor;
  rect(ctx, L.ceiling, 0, 0, VIEW.width, 22);
  rect(ctx, C.wall, 0, 22, VIEW.width, floorY - 22);

  // Fluorescent fixtures along the ceiling.
  for (let i = Math.floor(camX / 144) - 1; i <= Math.floor(camX / 144) + 4; i++) {
    const x = i * 144 + 40 - camX;
    rect(ctx, L.lightGlow, x - 3, 13, 62, 7);
    rect(ctx, L.light, x, 15, 56, 3);
  }

  // Tall windows with the pale stone arches of the school outside, and now
  // and then a periodic table. Skipped where a joke prop hangs.
  const reserved = [d.jokeBoard, d.eyePosters[0], d.eyePosters[1], d.screen, d.brainBreak, d.blackBelt, { x: d.pennant.x - 14, y: 0, w: 28, h: 0 }];
  const spacing = 176;
  for (let i = Math.floor(camX / spacing) - 1; i <= Math.floor(camX / spacing) + 4; i++) {
    const wx = i * spacing + 48;
    const x = wx - camX;
    const isPoster = ((i % 3) + 3) % 3 === 2;
    const w = isPoster ? 64 : 72;
    if (reserved.some((r) => overlaps(wx, w, r))) continue;
    if (isPoster) {
      rect(ctx, L.posterBack, x + 4, 56, 64, 48);
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 7; c++) {
          if (r === 0 && c > 0 && c < 6) continue; // the table's notch
          rect(ctx, L.cells[(c + r) % 4 === 0 ? 1 : c < 2 ? 0 : c > 4 ? 3 : 2]!, x + 8 + c * 8, 61 + r * 10, 6, 7);
        }
      }
    } else {
      rect(ctx, L.frame, x - 2, 36, 76, 88);
      rect(ctx, L.glass, x, 38, 72, 84);
      // Outside: sky above a row of stone arches.
      rect(ctx, L.sky, x, 38, 72, 40);
      rect(ctx, L.stone, x, 78, 72, 44);
      for (let a = 0; a < 3; a++) {
        const ax = x + 4 + a * 23;
        rect(ctx, L.stoneDark, ax + 2, 90, 14, 32);
        rect(ctx, L.stoneDark, ax + 4, 87, 10, 3);
        rect(ctx, L.stoneDark, ax + 6, 85, 6, 2);
      }
      rect(ctx, L.frame, x + 35, 38, 2, 84);
      rect(ctx, L.frame, x, 76, 72, 2);
    }
  }

  // Wainscot as a run of low cabinet doors.
  rect(ctx, C.wainscot, 0, floorY - 52, VIEW.width, 52);
  rect(ctx, C.rail, 0, floorY - 54, VIEW.width, 2);
  const start = -(((camX % 32) + 32) % 32);
  for (let x = start; x < VIEW.width; x += 32) {
    rect(ctx, L.door, x, floorY - 50, 1, 46);
    rect(ctx, L.handle, x + 26, floorY - 30, 2, 5);
  }
  rect(ctx, L.door, 0, floorY - 4, VIEW.width, 4);
}

function eyes(ctx: Ctx, cx: number, cy: number, gap: number, look: { x: number; y: number }): void {
  for (const ex of [cx - gap, cx + gap]) {
    rect(ctx, C.outline, ex - 3, cy - 3, 7, 7);
    rect(ctx, L.eye, ex - 2, cy - 2, 5, 5);
    rect(ctx, C.outline, ex - 1 + look.x, cy - 1 + look.y, 2, 2);
  }
}

/** Small picture on the joke board, one per joke, so the board visibly changes between runs. */
function doodle(ctx: Ctx, joke: number, x: number, y: number): void {
  ctx.fillStyle = L.ink;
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

export function drawDecor(ctx: Ctx, level: Level, gags: GagState, words: ScreenWords, camX: number): void {
  const d = level.decor;
  const floorY = level.floorY;

  // Joke of the Day board: a cool grey whiteboard in a dark frame.
  {
    const b = d.jokeBoard;
    const x = b.x - camX;
    if (on(x, b.w)) {
      rect(ctx, C.outline, x - 2, b.y - 2, b.w + 4, b.h + 4);
      rect(ctx, L.board, x, b.y, b.w, b.h);
      rect(ctx, L.boardShade, x, b.y + b.h - 4, b.w, 4);
      rect(ctx, L.inkRed, x + 6, b.y + 6, 40, 3); // heading
      rect(ctx, L.inkRed, x + 6, b.y + 11, 26, 1);
      // The joke itself as marker lines; their lengths change with the joke.
      const lens = [[58, 44, 50], [62, 36, 54], [48, 60, 30], [40, 56, 46], [60, 52, 22], [52, 40, 58]][gags.joke % 6]!;
      for (let i = 0; i < 3; i++) rect(ctx, L.ink, x + 6, b.y + 20 + i * 8, Math.min(lens[i]!, b.w - 30), 2);
      doodle(ctx, gags.joke, x + b.w - 22, b.y + 38);
      rect(ctx, L.ink, x + 6, b.y + 46, 18, 2);
      // Marker tray.
      rect(ctx, C.outline, x + 8, b.y + b.h + 2, b.w - 16, 3);
      rect(ctx, L.inkRed, x + 14, b.y + b.h, 8, 2);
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
      rect(ctx, C.outline, x - 1, p.y - 1, p.w + 2, p.h + 2);
      rect(ctx, L.posterBack, x, p.y, p.w, p.h);
      const cx = Math.round(x + p.w / 2);
      ctx.fillStyle = L.posterInk;
      if (i === 0) {
        // Atom: nucleus and two crossed orbits.
        const cy = p.y + 30;
        for (let a = 0; a < 28; a++) {
          const u = Math.cos((a / 28) * Math.PI * 2) * 14;
          const v = Math.sin((a / 28) * Math.PI * 2) * 5;
          ctx.fillRect(Math.round(cx + (u - v) * 0.7) - 1, Math.round(cy + (u + v) * 0.7) - 1, 2, 2);
          ctx.fillRect(Math.round(cx + (u + v) * 0.7) - 1, Math.round(cy + (-u + v) * 0.7) - 1, 2, 2);
        }
        ctx.fillRect(cx - 2, cy - 2, 4, 4);
      } else {
        // Flask with liquid.
        ctx.fillRect(cx - 4, p.y + 18, 8, 3);
        ctx.fillRect(cx - 2, p.y + 21, 4, 6);
        ctx.fillRect(cx - 6, p.y + 27, 12, 3);
        ctx.fillRect(cx - 10, p.y + 30, 20, 10);
      }
      // By default they look toward the board between them.
      eyes(ctx, cx, p.y + 10, 5, sweep ?? { x: i === 0 ? 1 : -1, y: 0 });
      if (rolling) {
        // Flat, unimpressed mouth.
        rect(ctx, C.outline, cx - 4, p.y + 16, 8, 1);
      }
    });
  }

  // Friday candy jar on a small bracket.
  {
    const x = d.candyJar.x - camX;
    const y = d.candyJar.y;
    if (on(x - 10, 20)) {
      rect(ctx, L.door, x - 9, y, 18, 2);
      rect(ctx, L.door, x - 1, y + 2, 2, 5);
      rect(ctx, C.outline, x - 6, y - 15, 12, 15);
      rect(ctx, L.jar, x - 5, y - 14, 10, 13);
      for (let i = 0; i < 9; i++) rect(ctx, L.candy[i % 4]!, x - 4 + (i % 3) * 3, y - 4 - Math.floor(i / 3) * 3, 2, 2);
      rect(ctx, C.outline, x - 5, y - 18, 10, 3);
      rect(ctx, L.handle, x - 4, y - 17, 8, 1);
    }
  }

  // Red square pennant with a geometric snowflake.
  {
    const x = d.pennant.x - camX;
    const y = d.pennant.y;
    if (on(x - 14, 28)) {
      rect(ctx, L.handle, x - 14, y, 28, 1);
      rect(ctx, C.outline, x - 12, y + 1, 24, 24);
      rect(ctx, L.pennant, x - 11, y + 2, 22, 22);
      ctx.fillStyle = L.pennantInk;
      ctx.fillRect(x - 1, y + 5, 2, 16);
      ctx.fillRect(x - 8, y + 12, 16, 2);
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(x - 6 + i * 2 + (i > 1 ? 1 : 0), y + 7 + i * 2 + (i > 1 ? 1 : 0), 2, 2);
        ctx.fillRect(x + 4 - i * 2 - (i > 1 ? 1 : 0), y + 7 + i * 2 + (i > 1 ? 1 : 0), 2, 2);
      }
    }
  }

  // BRAIN BREAK sign by the first place to wait: a pause mark on a plain plate.
  {
    const b = d.brainBreak;
    const x = b.x - camX;
    if (on(x, b.w)) {
      rect(ctx, C.outline, x - 1, b.y - 1, b.w + 2, b.h + 2);
      rect(ctx, L.sign, x, b.y, b.w, b.h);
      rect(ctx, L.posterInk, x + 6, b.y + 5, 5, 12);
      rect(ctx, L.posterInk, x + 15, b.y + 5, 5, 12);
      drawText(ctx, 'BRAIN', x + 26, b.y + 4, L.posterInk);
      drawText(ctx, 'BREAK', x + 26, b.y + 15, L.posterInk);
    }
  }

  // Framed black belt.
  {
    const b = d.blackBelt;
    const x = b.x - camX;
    if (on(x, b.w)) {
      rect(ctx, C.outline, x - 1, b.y - 1, b.w + 2, b.h + 2);
      rect(ctx, L.posterBack, x, b.y, b.w, b.h);
      // The belt runs edge to edge, tied in the middle, tails hanging apart.
      const mx = Math.round(x + b.w / 2);
      rect(ctx, L.belt, x, b.y + 9, b.w, 5);
      rect(ctx, L.belt, mx - 3, b.y + 8, 6, 7);
      for (let i = 0; i < 6; i++) {
        rect(ctx, L.belt, mx - 4 - i * 2, b.y + 15 + i * 2, 4, 2);
        rect(ctx, L.belt, mx + i * 2, b.y + 15 + i * 2, 4, 2);
      }
      for (let i = 0; i < 5; i++) rect(ctx, L.amber, x + 4 + i * 2, b.y + 10, 1, 3); // five stripes: 5th dan
    }
  }

  // Pull-down projector screen: NO SIGNAL until the autofocus finds a head.
  {
    const b = d.screen;
    const x = b.x - camX;
    if (on(x, b.w)) {
      rect(ctx, C.outline, x - 3, b.y - 6, b.w + 6, 6);
      rect(ctx, L.screenRoll, x - 2, b.y - 5, b.w + 4, 4);
      rect(ctx, C.outline, x - 1, b.y, b.w + 2, b.h + 1);
      rect(ctx, L.screen, x, b.y, b.w, b.h);
      rect(ctx, L.screenRoll, x + b.w / 2 - 1, b.y + b.h + 1, 2, 5);
      const px = x + 6;
      const py = b.y + 6;
      const pw = b.w - 12;
      const ph = b.h - 12;
      if (gags.scalp === 'focus' || gags.scalp === 'found') {
        rect(ctx, C.outline, px - 1, py - 1, pw + 2, ph + 2);
        rect(ctx, L.osd, px, py, pw, ph);
        rect(ctx, L.osdBar, px, py, pw, 4);
        // The readout runs the full width, so the longer Spanish word fits; the close-up sits under it.
        drawText(ctx, words.autofocus, px + Math.floor((pw - textWidth(words.autofocus)) / 2), py + 6, L.amber);
        // A close-up of the top of his head, with focus brackets closing in.
        const hx = px + 12;
        const hy = py + 22;
        rect(ctx, C.skin, hx, hy + 6, 34, py + ph - (hy + 6));
        rect(ctx, C.skin, hx + 4, hy + 2, 26, 4);
        rect(ctx, C.skin, hx + 10, hy, 14, 2);
        rect(ctx, C.skinLight, hx + 8, hy + 3, 12, 3);
        const found = gags.scalp === 'found';
        const gap = found ? 0 : Math.round((1 - gags.scalpT / frames(GAG.focusTime)) * 6) + ((gags.scalpT >> 2) & 1);
        ctx.fillStyle = found ? L.green : L.amber;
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
        const tx = px + 56;
        drawText(ctx, '>', tx, py + 30, found ? L.green : L.amber);
        if (found) drawText(ctx, words.scalp, tx + 8, py + 30, L.green);
      } else {
        drawOsd(ctx, px, py, pw, ph, 'error', words.noSignal, 2);
      }
    }
  }
  void floorY;
}

/**
 * INPUT? just above a recovering cart, in the same frame as the wall screen's
 * messages. The pips along its top count down the recovery.
 */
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
  rect(ctx, L.osd, x, y, w, 17);
  rect(ctx, L.osdBar, x, y, w, 6);
  for (let i = 0; i < pips; i++) rect(ctx, C.chalk, x + 3 + i * 6, y + 1, 4, 4);
  drawText(ctx, text, x + 4, y + 8, L.amber);
}

/** SIGNAL OK with the Friday candy jar slide, for the exit scene. */
export function drawOkSlide(ctx: Ctx, x: number, y: number, w: number, h: number, text: string): void {
  rect(ctx, C.outline, x - 1, y - 1, w + 2, h + 2);
  rect(ctx, L.osd, x, y, w, h);
  rect(ctx, L.osdBar, x, y, w, 4);
  drawTextCentred(ctx, text, x + w / 2 - 22, y + Math.round((h - 14) / 2) + 2, L.green, 2);
  drawText(ctx, '✓', Math.round(x + w / 2 - 22 + textWidth(text, 2) / 2 + 4), y + Math.round((h - 14) / 2) + 2, L.green, 2);
  // The slide: a candy jar.
  const jx = x + w - 30;
  const jy = y + h - 8;
  rect(ctx, C.outline, jx - 1, jy - 21, 20, 22);
  rect(ctx, L.jar, jx, jy - 20, 18, 20);
  for (let i = 0; i < 16; i++) rect(ctx, L.candy[i % 4]!, jx + 2 + (i % 4) * 4, jy - 4 - Math.floor(i / 4) * 4, 3, 3);
  rect(ctx, C.outline, jx + 1, jy - 25, 16, 4);
}
