// The Fair Verona establishing shot. The limestone front is drawn at the
// game's logical pixel size so its smaller details hold up on a phone.
import { drawTextCentred, textWidth } from './font';
import { C, rect, type Ctx } from './palette';
import { blank, poly, put1, sprite } from './pix';
import { VIEW } from './tunables';

const W = VIEW.width;
const GROUND = 166;
const STONE = {
  light: '#f0dfba',
  face: '#d9c7a4',
  shade: '#b5a184',
  joint: '#c5b191',
  dark: '#78695e',
  glass: '#47658a',
  glassLo: '#344965',
  glassHi: '#9dc0d8',
} as const;

function masonry(ctx: Ctx, x: number, y: number, w: number, h: number, shaded = false): void {
  const base = shaded ? STONE.shade : STONE.face;
  const edge = shaded ? '#a18e77' : STONE.joint;
  rect(ctx, base, x, y, w, h);
  for (let row = 0; row < h; row += 6) {
    rect(ctx, edge, x, y + row, w, 1);
    const offset = (row * 7 + x) % 13;
    for (let col = offset; col < w; col += 13) {
      rect(ctx, edge, x + col, y + row, 1, Math.min(6, h - row));
      if (row + 2 < h && (row + col) % 4 < 2) {
        rect(ctx, shaded ? STONE.joint : '#e3d2af', x + col + 1, y + row + 1, Math.min(7, w - col - 1), 1);
      }
    }
  }
}

function cornice(ctx: Ctx, x: number, y: number, w: number): void {
  rect(ctx, STONE.dark, x, y, w, 4);
  rect(ctx, STONE.light, x, y, w, 1);
  rect(ctx, STONE.shade, x, y + 1, w, 2);
}

function battlements(ctx: Ctx, x: number, y: number, count: number, spacing: number, block: number): void {
  rect(ctx, STONE.dark, x, y + 4, (count - 1) * spacing + block, 1);
  for (let i = 0; i < count; i++) {
    const left = x + spacing * i;
    rect(ctx, STONE.dark, left - 1, y - 1, block + 2, 10);
    masonry(ctx, left, y, block, 9);
    rect(ctx, STONE.light, left, y, block, 1);
  }
}

function sash(ctx: Ctx, x: number, y: number, n: number, h = 21): void {
  const w = 9 * n + 1;
  rect(ctx, STONE.light, x - 2, y - 2, w + 4, h + 4);
  rect(ctx, STONE.dark, x, y, w, h);
  for (let i = 0; i < n; i++) {
    const left = x + 1 + i * 9;
    rect(ctx, STONE.glassLo, left, y + 1, 8, h - 2);
    rect(ctx, STONE.glassHi, left + 1, y + 2, 6, 5);
    rect(ctx, STONE.glass, left + 1, y + 9, 6, h - 11);
    rect(ctx, STONE.shade, left, y + 7, 8, 1);
  }
  cornice(ctx, x - 3, y + h, w + 6);
}

function arch(ctx: Ctx, cx: number, y: number, half: number, h: number, color: string): void {
  poly(ctx, color, [
    [cx, y], [cx + half - 3, y + 7], [cx + half, y + 12], [cx + half, y + h],
    [cx - half, y + h], [cx - half, y + 12], [cx - half + 3, y + 7],
  ]);
}

function tower(ctx: Ctx, x: number): void {
  const y = 42;
  rect(ctx, STONE.dark, x - 1, y, 37, GROUND - y);
  masonry(ctx, x, y, 28, GROUND - y);
  masonry(ctx, x + 28, y + 3, 7, GROUND - y - 3, true);
  rect(ctx, STONE.light, x, y + 2, 2, GROUND - y - 2);
  battlements(ctx, x, y - 6, 3, 11, 8);
  cornice(ctx, x - 2, y + 11, 38);
  for (const wy of [62, 94, 126]) sash(ctx, x + 9, wy, 1, 23);
  cornice(ctx, x - 1, 151, 37);
}

function foliage(ctx: Ctx, x: number, y: number, scale: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  rect(ctx, '#625647', -2, -21, 4, 21);
  rect(ctx, '#a18a64', -2, -14, 1, 13);
  poly(ctx, '#3d604a', [[-21, -15], [-20, -28], [-13, -32], [-9, -43], [3, -46], [12, -38], [20, -37], [23, -26], [17, -14], [5, -11], [-5, -16]]);
  poly(ctx, '#567b4e', [[-19, -21], [-16, -31], [-9, -34], [-7, -41], [3, -44], [11, -35], [17, -34], [14, -26], [7, -27], [1, -20], [-7, -23]]);
  poly(ctx, '#729056', [[-14, -32], [-7, -34], [-5, -40], [3, -42], [7, -36], [3, -32], [-5, -33], [-8, -28]]);
  rect(ctx, '#819858', -14, -30, 5, 2);
  rect(ctx, '#819858', -4, -38, 5, 2);
  rect(ctx, '#4d704d', 8, -21, 6, 3);
  ctx.restore();
}

function facade(): Ctx {
  const ctx = blank(W, VIEW.height);
  for (const x of [13, 345]) {
    masonry(ctx, x, 82, 122, GROUND - 82, true);
    battlements(ctx, x + 1, 76, 8, 16, 8);
    cornice(ctx, x, 90, 122);
    for (const wx of [x + 8, x + 47, x + 86]) {
      sash(ctx, wx, 99, 3);
      sash(ctx, wx, 129, 3);
    }
  }

  masonry(ctx, 120, 60, 240, GROUND - 60);
  battlements(ctx, 122, 53, 15, 16, 11);
  cornice(ctx, 120, 69, 240);
  for (const x of [134, 172, 280, 318]) {
    for (const y of [77, 107, 136]) sash(ctx, x, y, 3, y === 136 ? 18 : 21);
  }

  // The stepped center parapet and paired Gothic windows above the entry.
  for (const [x, y, w] of [[196, 43, 88], [212, 35, 56], [229, 26, 22]] as const) {
    rect(ctx, STONE.dark, x - 1, y - 1, w + 2, 62 - y);
    masonry(ctx, x, y, w, 62 - y);
    rect(ctx, STONE.light, x, y, w, 2);
  }
  for (const [x, y] of [[199, 37], [240, 19], [280, 37]] as const) {
    rect(ctx, STONE.dark, x - 4, y + 5, 8, 3);
    poly(ctx, STONE.dark, [[x - 4, y + 5], [x - 3, y], [x, y + 1], [x + 4, y - 1], [x + 3, y + 5]]);
    rect(ctx, STONE.light, x - 2, y + 2, 2, 2);
  }
  cornice(ctx, 198, 61, 84);
  for (const cx of [221, 259]) {
    arch(ctx, cx, 73, 13, 33, STONE.light);
    arch(ctx, cx, 76, 10, 27, STONE.glassLo);
    rect(ctx, STONE.glassHi, cx - 7, 89, 14, 10);
    rect(ctx, STONE.shade, cx - 1, 82, 2, 20);
    cornice(ctx, cx - 14, 104, 28);
  }
  rect(ctx, STONE.light, 237, 40, 2, 77);
  rect(ctx, STONE.shade, 241, 47, 2, 70);

  tower(ctx, 94);
  tower(ctx, 351);
  cornice(ctx, 0, 157, W);
  arch(ctx, 240, 111, 32, 55, STONE.dark);
  arch(ctx, 240, 113, 29, 53, STONE.light);
  arch(ctx, 240, 117, 25, 49, STONE.glassLo);
  rect(ctx, STONE.shade, 239, 123, 2, 16);
  rect(ctx, STONE.shade, 227, 131, 26, 2);
  for (const x of [219, 241]) {
    rect(ctx, '#593e33', x, 138, 20, 28);
    rect(ctx, '#98674d', x + 2, 140, 16, 25);
    rect(ctx, '#694b40', x + 4, 143, 12, 10);
    rect(ctx, '#694b40', x + 4, 157, 12, 7);
  }
  for (const x of [235, 243]) rect(ctx, '#e4bd69', x, 151, 2, 4);

  // Steps, iron rails, the tree lawn, and the street seen from the far curb.
  rect(ctx, '#658455', 0, GROUND, W, 17);
  for (let i = 0; i < 4; i++) cornice(ctx, 215 - i * 3, GROUND + i * 3, 51 + i * 6);
  for (const x of [213, 266]) {
    const dir = x < 240 ? -1 : 1;
    for (let i = 0; i <= 10; i++) rect(ctx, '#3d3c40', x + dir * i, 159 + i, 2, i % 5 === 0 ? 11 : 2);
  }
  rect(ctx, '#d9c7ad', 0, 179, W, 8);
  rect(ctx, '#a18d81', 0, 186, W, 2);
  rect(ctx, '#777b83', 0, 188, W, VIEW.height - 188);
  for (let x = -20; x < W; x += 72) rect(ctx, '#b4a383', x, 198, 27, 2);
  rect(ctx, '#9d9b9c', 0, 209, W, 3);
  rect(ctx, '#b4a799', 0, 212, W, VIEW.height - 212);
  foliage(ctx, 54, 178, 1);
  foliage(ctx, 301, 178, 1);
  foliage(ctx, 426, 179, 1);
  return ctx;
}

function cloud(ctx: Ctx, x: number, y: number, w: number): void {
  x = Math.floor((x + w) % (W + w + 30)) - w;
  poly(ctx, '#cadfea', [[x, y + 5], [x + 8, y + 2], [x + 21, y + 2], [x + 27, y - 2], [x + w - 8, y - 1], [x + w, y + 7], [x + 4, y + 7]]);
  rect(ctx, '#e2edf2', x + 13, y + 3, w - 25, 2);
}

export function drawSchoolExterior(ctx: Ctx, tick: number, name: string): void {
  rect(ctx, '#426fa8', 0, 0, W, GROUND);
  rect(ctx, '#527fb6', 0, 45, W, GROUND - 45);
  rect(ctx, '#6792c1', 0, 69, W, GROUND - 69);
  cloud(ctx, 24 + tick * 0.12, 37, 93);
  cloud(ctx, 290 + tick * 0.08, 28, 110);
  put1(ctx, sprite('scene:school-facade', facade), 0, 0);

  const pole = 399;
  rect(ctx, C.steelDark, pole, 53, 3, 122);
  rect(ctx, C.steelHi, pole, 53, 1, 121);
  rect(ctx, '#ecd08a', pole - 1, 51, 4, 3);
  for (let i = 0; i < 25; i++) {
    const wave = Math.round(Math.sin(tick / 10 - i / 4) * (i / 13));
    rect(ctx, '#b64e43', pole + i + 2, 56 + wave, 1, 13);
    for (const stripe of [2, 6, 10]) rect(ctx, '#f1e5ce', pole + i + 2, 56 + wave + stripe, 1, 2);
    if (i < 9) rect(ctx, '#435d88', pole + i + 2, 56 + wave, 1, 7);
  }

  const sign = textWidth(name) + 12;
  rect(ctx, STONE.dark, 20, 164, 5, 13);
  rect(ctx, STONE.dark, 6 + sign - 13, 164, 5, 13);
  rect(ctx, C.outline, 6, 152, sign, 17);
  rect(ctx, '#394458', 8, 154, sign - 4, 13);
  rect(ctx, '#c9a96b', 8, 154, sign - 4, 1);
  drawTextCentred(ctx, name, 6 + sign / 2, 157, '#fff0ca');

  for (let i = 0; i < 2; i++) {
    const x = Math.floor((tick * 0.65 + i * 19 + 25) % (W + 16)) - 8;
    const y = 27 + i * 6 + Math.round(Math.sin(tick / 14 + i) * 2);
    const wing = Math.floor(tick / 7 + i) % 2;
    rect(ctx, '#2f4565', x, y + wing, 3, 1);
    rect(ctx, '#2f4565', x + 3, y + 1 - wing, 3, 1);
  }
}
