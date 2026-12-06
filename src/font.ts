// A 5 x 7 pixel font for the few words that appear on equipment in the lab:
// the projector screens, the input panel, and the signs in the hall. Everything a player has to read
// to play is in the page's caption lane, not here.

import type { Ctx } from './palette';

const G: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['111', '010', '010', '010', '010', '010', '111'],
  Í: ['011', '000', '111', '010', '010', '010', '111'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  Ñ: ['01110', '00000', '10001', '11001', '10101', '10011', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  '1': ['010', '110', '010', '010', '010', '010', '111'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '?': ['01110', '10001', '00001', '00010', '00100', '00000', '00100'],
  '¿': ['00100', '00000', '00100', '01000', '10000', '10001', '01110'],
  '>': ['00000', '00100', '00010', '11111', '00010', '00100', '00000'], // arrow
  '✓': ['00000', '00001', '00010', '00010', '10100', '01000', '00000'],
  ' ': ['000', '000', '000', '000', '000', '000', '000'],
};

export function textWidth(text: string, scale = 1): number {
  let w = 0;
  for (const ch of text) w += ((G[ch] ?? G['?']!)[0]!.length + 1) * scale;
  return Math.max(0, w - scale);
}

/** Draw text with its top-left corner at x, y. Unknown characters show as "?". */
export function drawText(ctx: Ctx, text: string, x: number, y: number, color: string, scale = 1): void {
  ctx.fillStyle = color;
  let cx = x;
  for (const ch of text) {
    const rows = G[ch] ?? G['?']!;
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r]!;
      for (let c = 0; c < row.length; c++) if (row[c] === '1') ctx.fillRect(cx + c * scale, y + r * scale, scale, scale);
    }
    cx += (rows[0]!.length + 1) * scale;
  }
}

export function drawTextCentred(ctx: Ctx, text: string, cx: number, y: number, color: string, scale = 1): void {
  drawText(ctx, text, Math.round(cx - textWidth(text, scale) / 2), y, color, scale);
}

/** Characters the font can draw, for the test that keeps screen words inside it. */
export const FONT_CHARS = Object.keys(G).join('');
