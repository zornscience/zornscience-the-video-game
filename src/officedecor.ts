// The staff office as it really looks at Fair Verona (Nick's photos, Dec 17): a pale maple strip floor, a
// drop ceiling of white tiles with flush light panels and one stained-glass panel, cream walls, and a white
// brick accent wall in a dark wood frame (an old chalkboard's) with string lights along its top. Against the
// walls stand oak storage cabinets, the staff fridge with its Staff Menu sign, a wall TV under a Multilingual
// Services banner and a little Christmas tree; the copiers wear hand-made signs, and the tables are folding
// tables with black rolling chairs tucked under them.
//
// All of it is drawn in code for now, at art density (two sprite pixels to a logical pixel), as stand-ins
// until ChatGPT redraws it (art-prompts/dec17-office-photos-prompts.md). Nothing here is solid: every piece
// standing on the floor is scenery he walks in front of. No real people, and no school logo or branding.

import { drawText, drawTextCentred, textWidth } from './font';
import { ART, blank, put, sprite, type Sprite } from './pix';
import type { Ctx } from './palette';
import { VIEW } from './tunables';

const W = VIEW.width;

/** The room's colours. */
export const R = {
  wall: '#ece4cd',
  wallLo: '#e0d7bc',
  base: '#4a2f1f', // the dark wood baseboard and the brick wall's frame
  baseHi: '#6e4731',
  baseLo: '#2e1c12',
  ceil: '#ece9df',
  ceilLine: '#c9c3b2',
  ceilEdge: '#a9a291',
  panel: '#f7fbff',
  panelLo: '#d9e4f1',
  panelRim: '#b7bcc4',
  brick: '#f4f2ee',
  brickLo: '#e6e2dc',
  mortar: '#d2cdc6',
  maple: ['#e9cf9a', '#e3c58c', '#ddbd84', '#efd7a6', '#e6c992'],
  mapleLine: '#c9a670',
  mapleJoint: '#a8834e',
  mapleEdge: '#6b4a26',
  ink: '#1d1a22',
  oak: '#b8742f',
  oakHi: '#d08d45',
  oakLo: '#8c5420',
  oakDark: '#5e3614',
  fridge: '#f4f4f0',
  fridgeLo: '#d8d9d4',
  steel: '#c3c7cd',
  tableTop: '#a8652f',
  tableTopHi: '#c27d40',
  tableEdge: '#d8c7a0',
  tableLeg: '#d4c49c',
  tableLegLo: '#a99a74',
  chair: '#1c1d22',
  chairHi: '#3b3d45',
} as const;

/** Heights in px above the floor. */
export const DECOR = {
  base: 5, // the baseboard
  brickTop: 178, // the brick wall's frame, top edge
  brickLedge: 54, // the frame's ledge (an old chalk rail), top edge: just over a copier's lid
  tvTop: 170,
  noteTop: { subs: 122, thank: 150 },
  lightEvery: 192,
  ceiling: 12,
} as const;

function on(x: number, w: number): boolean {
  return x < W + 8 && x + w > -8;
}

function wrap(x: number, period: number): number {
  return ((x % period) + period) % period;
}

/** A filled rectangle in a sprite, in its own (art) pixels. */
function box(g: Ctx, color: string, x: number, y: number, w: number, h: number): void {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}

/** A small seeded random number source, so every stand-in is the same each time it is built. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Floor -------------------------------------------------------------------------------

/** One length of the maple strip floor, 128 px wide, its top edge at the floor line. */
export function mapleFloor(height: number): Sprite {
  return sprite(`officedecor:maple:${height}`, () => {
    const w = 128 * ART;
    const h = Math.ceil(height) * ART;
    const g = blank(w, h);
    const rnd = seeded(0xf100);
    box(g, R.maple[0], 0, 0, w, h);
    // Rows of long narrow strips, a little deeper toward the front: the floor seen from a little above.
    let y = 0;
    let row = 0;
    while (y < h) {
      const rh = Math.min(h - y, 3 + Math.floor(row / 3));
      let x = -Math.floor(rnd() * 120);
      while (x < w) {
        const len = 80 + Math.floor(rnd() * 110);
        const tone = R.maple[Math.floor(rnd() * R.maple.length)]!;
        const from = Math.max(0, x);
        const to = Math.min(w, x + len);
        box(g, tone, from, y, to - from, rh);
        if (x + len < w) box(g, R.mapleJoint, x + len, y, 1, rh); // the butt joint
        x += len + 1;
      }
      box(g, R.mapleLine, 0, y, w, 1);
      y += rh;
      row++;
    }
    // Where floor meets wall, and the shine of the ceiling lights on the varnish.
    box(g, R.mapleEdge, 0, 0, w, 2);
    box(g, 'rgba(255, 255, 255, 0.14)', 30, 10, 150, 6);
    box(g, 'rgba(255, 255, 255, 0.1)', 60, 16, 90, 6);
    return g;
  });
}

/** The maple floor from floorY to the bottom of the view. */
export function drawMapleFloor(ctx: Ctx, floorY: number, camX: number): void {
  const art = mapleFloor(VIEW.height - floorY);
  for (let x = -wrap(camX, 128); x < W; x += 128) put(ctx, art, x, floorY);
}

// ---- Ceiling -----------------------------------------------------------------------------

/** The drop ceiling: white tiles in a grid, flush light panels, and any stained-glass panels. */
export function drawDropCeiling(ctx: Ctx, camX: number, stained: readonly number[], skip: (x: number, w: number) => boolean): void {
  const h = DECOR.ceiling;
  ctx.fillStyle = R.ceil;
  ctx.fillRect(0, 0, W, h);
  // Two rows of tiles in perspective: the far row shallow, the near row deeper.
  ctx.fillStyle = R.ceilLine;
  ctx.fillRect(0, 4, W, 1);
  for (let x = -wrap(camX, 32); x < W; x += 32) {
    ctx.fillRect(x, 0, 1, 4);
    ctx.fillRect(x - 2, 5, 1, h - 5);
  }
  ctx.fillStyle = R.ceilEdge;
  ctx.fillRect(0, h - 1, W, 1);
  // Flush fluorescent panels, the lab's spacing.
  for (let k = Math.floor(camX / DECOR.lightEvery) - 1; k * DECOR.lightEvery < camX + W; k++) {
    const x = k * DECOR.lightEvery + 60 - camX;
    if (!on(x, 44) || skip(x, 44)) continue;
    ctx.fillStyle = R.panelRim;
    ctx.fillRect(x - 1, 5, 46, h - 6);
    ctx.fillStyle = R.panel;
    ctx.fillRect(x, 6, 44, h - 8);
    ctx.fillStyle = R.panelLo;
    for (let i = 11; i < 44; i += 11) ctx.fillRect(x + i, 6, 1, h - 8);
  }
  const glass = stainedGlass();
  const glow = stainedGlow();
  for (const sx of stained) {
    const x = sx - camX;
    if (!on(x - 16, glass.width / ART + 32)) continue;
    put(ctx, glow, x - 16, h);
    put(ctx, glass, x, 2);
  }
}

/** The soft coloured light the stained-glass panel throws on the wall below it: 80 x 60, fading downward. */
function stainedGlow(): Sprite {
  return sprite('officedecor:stainedglow', () => {
    const w = 80 * ART;
    const h = 60 * ART;
    const g = blank(w, h);
    const bands = ['#f2c230', '#e0412f', '#3f9e4a', '#2f6fd0', '#f08a2c', '#57c7e3'];
    for (let y = 0; y < h; y += 2) {
      const k = y / h;
      const spread = 32 + k * 32;
      const fade = 0.16 * (1 - k) * (1 - k);
      for (let i = 0; i < bands.length; i++) {
        const x0 = Math.round(w / 2 - spread * ART * 0.5 + (i * spread * ART) / bands.length);
        g.globalAlpha = fade;
        box(g, bands[i]!, x0, y, Math.ceil((spread * ART) / bands.length), 2);
      }
    }
    g.globalAlpha = 1;
    return g;
  });
}

/** The one stained-glass light panel, set into the ceiling grid: 48 x 9. */
export function stainedGlass(): Sprite {
  return sprite('officedecor:stained', () => {
    const w = 48 * ART;
    const h = 9 * ART;
    const g = blank(w, h);
    const colors = ['#e0412f', '#f2c230', '#3f9e4a', '#2f6fd0', '#f08a2c', '#8fd14f', '#57c7e3', '#c23a7a'];
    const rnd = seeded(0x51a1);
    // Irregular panes: slanted columns of glass, each split once at a random height.
    let x = 0;
    while (x < w) {
      const cw = 8 + Math.floor(rnd() * 12);
      const split = 3 + Math.floor(rnd() * (h - 6));
      const slant = Math.floor(rnd() * 7) - 3;
      for (let y = 0; y < h; y++) {
        const off = Math.round((slant * (y - h / 2)) / h);
        g.fillStyle = colors[Math.floor(rnd() * 0.2 + (y < split ? x / 7 : x / 7 + 3)) % colors.length]!;
        g.fillRect(x + off, y, cw, 1);
      }
      x += cw;
    }
    // The lead between the panes, and the frame.
    const lead = '#3a2c2a';
    const rnd2 = seeded(0x1ead);
    for (let i = 0; i < 9; i++) {
      const lx = Math.floor(rnd2() * w);
      g.fillStyle = lead;
      for (let y = 0; y < h; y++) g.fillRect(lx + Math.round(((rnd2() - 0.5) * 2 * (y - h / 2)) / 4), y, 1, 1);
    }
    for (let i = 0; i < 4; i++) box(g, lead, Math.floor(rnd2() * (w - 20)), 3 + Math.floor(rnd2() * (h - 6)), 14 + Math.floor(rnd2() * 16), 1);
    box(g, 'rgba(255, 255, 255, 0.25)', 0, 1, w, 1);
    box(g, lead, 0, 0, w, 1);
    box(g, lead, 0, h - 1, w, 1);
    box(g, lead, 0, 0, 1, h);
    box(g, lead, w - 1, 0, 1, h);
    return g;
  });
}

// ---- Walls -------------------------------------------------------------------------------

/** The cream wall, from the ceiling to the dark wood baseboard. */
export function drawCreamWall(ctx: Ctx, floorY: number, camX: number): void {
  ctx.fillStyle = R.wall;
  ctx.fillRect(0, 0, W, floorY);
  // Painted block, a seam every 96 px, barely there.
  ctx.fillStyle = R.wallLo;
  for (let x = -wrap(camX, 96); x < W; x += 96) ctx.fillRect(x, DECOR.ceiling, 1, floorY - DECOR.ceiling);
  ctx.fillStyle = R.baseLo;
  ctx.fillRect(0, floorY - DECOR.base - 1, W, 1);
  ctx.fillStyle = R.base;
  ctx.fillRect(0, floorY - DECOR.base, W, DECOR.base);
  ctx.fillStyle = R.baseHi;
  ctx.fillRect(0, floorY - DECOR.base, W, 1);
}

/** 64 px of white brick, `h` px high, the courses anchored to its top. */
function brickTile(h: number): Sprite {
  return sprite(`officedecor:brick:${h}`, () => {
    const w = 64 * ART;
    const g = blank(w, h * ART);
    box(g, R.mortar, 0, 0, w, h * ART);
    const course = 6 * ART;
    for (let r = 0; r * course < h * ART; r++) {
      const off = r % 2 === 0 ? 0 : 8 * ART;
      for (let x = -off; x < w; x += 16 * ART) {
        const bx = Math.max(0, x + 1);
        const bw = Math.min(w, x + 16 * ART - 1) - bx;
        box(g, R.brick, bx, r * course + 1, bw, course - 2);
        box(g, R.brickLo, bx, r * course + course - 3, bw, 2);
        box(g, '#fbfaf8', bx, r * course + 1, bw, 1);
      }
    }
    return g;
  });
}

/** The brick accent walls: white brick in a dark wood frame whose ledge runs just over the copiers' lids. */
export function drawBrickWalls(ctx: Ctx, floorY: number, camX: number, bricks: readonly { from: number; to: number }[]): void {
  const top = floorY - DECOR.brickTop;
  const ledge = floorY - DECOR.brickLedge;
  const tile = brickTile(ledge - top);
  for (const b of bricks) {
    const x0 = b.from - camX;
    const x1 = b.to - camX;
    if (x1 < -8 || x0 > W + 8) continue;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, top, x1 - x0, ledge - top);
    ctx.clip();
    for (let x = x0 + Math.floor(Math.max(0, -x0) / 64) * 64; x < Math.min(x1, W); x += 64) put(ctx, tile, x, top);
    ctx.restore();
    // The frame: top and sides, then the ledge, which stands out a little.
    ctx.fillStyle = R.baseLo;
    ctx.fillRect(x0 - 5, top - 5, x1 - x0 + 10, 5);
    ctx.fillRect(x0 - 5, top - 5, 5, ledge - top + 5);
    ctx.fillRect(x1, top - 5, 5, ledge - top + 5);
    ctx.fillStyle = R.base;
    ctx.fillRect(x0 - 4, top - 4, x1 - x0 + 8, 3);
    ctx.fillRect(x0 - 4, top - 4, 3, ledge - top + 4);
    ctx.fillRect(x1 + 1, top - 4, 3, ledge - top + 4);
    ctx.fillStyle = R.baseLo;
    ctx.fillRect(x0 - 7, ledge, x1 - x0 + 14, 5);
    ctx.fillStyle = R.baseHi;
    ctx.fillRect(x0 - 7, ledge, x1 - x0 + 14, 1);
    ctx.fillStyle = 'rgba(40, 25, 15, 0.18)';
    ctx.fillRect(x0 - 6, ledge + 5, x1 - x0 + 12, 2);
    // String lights along the top of the frame, with a few cards pegged to them.
    const lights = stringLights();
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, top - 6, x1 - x0, 30);
    ctx.clip();
    for (let x = x0; x < Math.min(x1, W + 8); x += 120) if (x + 120 > -8) put(ctx, lights, x, top - 2);
    ctx.restore();
  }
}

/** 120 px of string lights: three swags of wire, a bulb every 5 px, and two cards pegged on. Static: no twinkle. */
function stringLights(): Sprite {
  return sprite('officedecor:lights', () => {
    const w = 120 * ART;
    const h = 22 * ART;
    const g = blank(w, h);
    const colors = ['#e0412f', '#3fae4a', '#2f6fd0', '#f2c230', '#f08a2c', '#a05ad0'];
    const sag = (x: number): number => Math.round(2 + Math.sin(((x % 80) / 80) * Math.PI) * 9 * ART);
    for (let x = 0; x < w; x++) box(g, '#4a4f3e', x, sag(x), 1, 2);
    let n = 0;
    for (let x = 4; x < w; x += 10) {
      const y = sag(x) + 2;
      box(g, '#2e3328', x, y, 3, 2);
      box(g, colors[n++ % colors.length]!, x - 1, y + 2, 5, 6);
      box(g, 'rgba(255, 255, 255, 0.6)', x, y + 3, 1, 2);
    }
    // Two cards on clothes pegs.
    for (const [cx, color] of [[52, '#f3c6a8'], [178, '#bfe0f2']] as const) {
      const y = sag(cx) + 2;
      box(g, '#7a5a3a', cx + 6, y - 1, 3, 5);
      box(g, R.ink, cx, y + 3, 16, 18);
      box(g, color, cx + 1, y + 4, 14, 16);
      box(g, 'rgba(40, 40, 60, 0.45)', cx + 3, y + 9, 10, 1);
      box(g, 'rgba(40, 40, 60, 0.45)', cx + 3, y + 12, 8, 1);
    }
    return g;
  });
}

/** WELCOME, cut out of dark board, standing on a brick wall's ledge. */
export function drawWelcome(ctx: Ctx, floorY: number, camX: number, xs: readonly number[], words: readonly string[]): void {
  const word = words[0] ?? '';
  const art = sprite(`officedecor:welcome:${word}`, () => {
    const w = textWidth(word, 2) + 4;
    const g = blank(w, 18);
    drawText(g, word, 2, 2, '#25272d', 2);
    drawText(g, word, 1, 1, '#53565f', 2);
    return g;
  });
  for (const cx of xs) {
    const x = cx - art.width / ART / 2 - camX;
    if (on(x, art.width / ART)) put(ctx, art, x, floorY - DECOR.brickLedge - art.height / ART + 1);
  }
}

// ---- On the walls -------------------------------------------------------------------------

/** The wall TV under its banner, with its cable hanging down: 74 x 70. The banner is the same in either language. */
export function wallTv(banner: readonly [string, string]): Sprite {
  return sprite(`officedecor:tv:${banner.join('|')}`, () => {
    const w = 74 * ART;
    const h = 70 * ART;
    const g = blank(w, h);
    // The banner: navy, gold edges, a butterfly at each end.
    const bh = 32;
    box(g, '#d9b23a', 0, 0, w, bh);
    box(g, '#1f2f6b', 2, 2, w - 4, bh - 4);
    box(g, '#2c3f86', 2, 2, w - 4, 2);
    drawTextCentred(g, banner[0], w / 2, 6, '#f2c230');
    drawTextCentred(g, banner[1], w / 2, 16, '#ffffff');
    for (const bx of [6, w - 14]) {
      box(g, '#f08a2c', bx, 4, 3, 4);
      box(g, '#f08a2c', bx + 4, 4, 3, 4);
      box(g, R.ink, bx + 3, 4, 1, 5);
    }
    // The TV, hung in front of the banner's lower edge.
    const tx = 8;
    const ty = 26;
    const tw = w - 16;
    const th = 76;
    box(g, '#0e0f12', tx, ty, tw, th);
    box(g, '#23262d', tx + 3, ty + 3, tw - 6, th - 9);
    // The glare off the dark screen.
    for (let i = 0; i < 26; i++) box(g, 'rgba(255, 255, 255, 0.05)', tx + 20 + i * 2, ty + 3 + i * 2, 18, 2);
    box(g, '#3a3e46', tx, ty + th - 3, tw, 1);
    box(g, '#4f8fe0', tx + tw / 2, ty + th - 5, 2, 1);
    // Its cable, down the wall to the socket.
    for (let y = ty + th; y < h - 4; y++) box(g, '#26272c', w / 2 + 10 + Math.round(Math.sin((y - ty - th) / 6) * 3), y, 1, 1);
    box(g, '#e4dcc4', w / 2 + 4, h - 6, 10, 6);
    box(g, '#b7ae94', w / 2 + 4, h - 6, 10, 1);
    return g;
  });
}

/** A small sign on the wall: the yellow Substitute Folders sign, or the black Thank a Teacher print. */
export function note(kind: 'subs' | 'thank', lines: readonly string[]): Sprite {
  return sprite(`officedecor:note:${kind}:${lines.join('|')}`, () => {
    const w = Math.max(...lines.map((l) => textWidth(l))) + 12;
    const h = lines.length * 9 + 10;
    const g = blank(w, h);
    if (kind === 'subs') {
      box(g, R.ink, 0, 0, w, h);
      box(g, '#f4d43c', 2, 2, w - 4, h - 4);
      lines.forEach((l, i) => drawTextCentred(g, l, w / 2, 6 + i * 9, R.ink));
    } else {
      box(g, '#e8b6c4', 0, 0, w, h);
      box(g, '#141418', 3, 3, w - 6, h - 6);
      lines.forEach((l, i) => drawTextCentred(g, l, w / 2, 6 + i * 9, i === lines.length - 1 ? '#f2d27a' : '#f4f4f4'));
    }
    box(g, 'rgba(60, 50, 30, 0.2)', 2, h - 1, w - 2, 1);
    return g;
  });
}

// ---- Standing against the walls ----------------------------------------------------------------

/** The staff fridge: white, freezer on top, the orange Staff Menu sign and two flyers on its doors, a coffee urn on top. 34 x 88. */
export function fridge(menu: readonly string[]): Sprite {
  return sprite(`officedecor:fridge:${menu.join('|')}`, () => {
    const w = 34 * ART;
    const h = 88 * ART;
    const g = blank(w, h);
    const top = 20; // the urn and the box stand above the fridge
    // On top: a steel coffee urn and a small box.
    box(g, R.ink, 6, 2, 16, top - 2);
    box(g, R.steel, 7, 3, 14, top - 4);
    box(g, '#e5e8ec', 9, 4, 3, top - 6);
    box(g, R.ink, 26, 8, 26, top - 8);
    box(g, '#c79a5f', 27, 9, 24, top - 10);
    box(g, '#a87b44', 27, 9, 24, 2);
    // The body.
    box(g, '#2a2f38', 0, top, w, h - top);
    box(g, R.fridge, 1, top + 1, w - 2, h - top - 6);
    box(g, R.fridgeLo, w - 7, top + 1, 6, h - top - 6);
    box(g, '#2a2f38', 1, top + 54, w - 2, 2); // between the doors
    box(g, '#6b6f78', 2, h - 5, w - 4, 4); // the kick plate
    // Handles down the hinge-free side.
    box(g, R.steel, 4, top + 28, 3, 22);
    box(g, R.steel, 4, top + 60, 3, 34);
    // Staff Menu, on an orange sheet on the freezer door.
    const sw = Math.max(...menu.map((l) => textWidth(l))) + 6;
    const sx = Math.round((w - sw) / 2) + 2;
    box(g, '#c96a18', sx - 1, top + 7, sw + 2, menu.length * 9 + 4);
    box(g, '#f08a2c', sx, top + 8, sw, menu.length * 9 + 2);
    menu.forEach((l, i) => drawTextCentred(g, l, sx + sw / 2, top + 10 + i * 9, R.ink));
    // An emergency flyer and the hallway-pass colour chart on the fridge door.
    box(g, '#9aa0a8', 10, top + 66, 22, 30);
    box(g, '#ffffff', 11, top + 67, 20, 28);
    box(g, '#d43a2c', 12, top + 69, 18, 3);
    for (let y = top + 75; y < top + 93; y += 3) box(g, '#8a8f98', 13, y, 14 - (y % 5), 1);
    box(g, '#2f5fb8', 36, top + 70, 22, 34);
    box(g, '#ffffff', 37, top + 71, 20, 32);
    ['#e0412f', '#3fae4a', '#f2c230', '#f08a2c', '#2f6fd0'].forEach((c, i) => {
      box(g, c, 39, top + 75 + i * 5, 7, 4);
      box(g, c, 48, top + 75 + i * 5, 7, 4);
    });
    return g;
  });
}

/** Old oak storage cabinets, `w` px wide, 80 high, with boxes and a rolled poster on top. */
export function cabinets(w: number): Sprite {
  return sprite(`officedecor:cabinets:${w}`, () => {
    const aw = w * ART;
    const top = 20;
    const ah = 80 * ART + top;
    const g = blank(aw, ah);
    // On top: a file box and a rolled-up poster.
    box(g, R.ink, 14, 2, 40, top - 2);
    box(g, '#d2aa70', 15, 3, 38, top - 3);
    box(g, '#b48a52', 15, 9, 38, 2);
    box(g, R.ink, 64, top - 9, 54, 9);
    box(g, '#2b2d33', 65, top - 8, 52, 7);
    box(g, '#4a4d55', 65, top - 7, 52, 1);
    // The case.
    box(g, '#3b2414', 0, top, aw, ah - top);
    box(g, R.oak, 2, top + 2, aw - 4, ah - top - 12);
    box(g, R.oakLo, 2, top + 2, aw - 4, 3); // no bright top edge: nothing to stand on
    box(g, R.oakDark, 2, ah - 10, aw - 4, 10); // the plinth
    const doors = Math.max(2, Math.round(w / 32));
    const dw = (aw - 4) / doors;
    const rnd = seeded(w * 31);
    for (let i = 0; i < doors; i++) {
      const dx = Math.round(2 + i * dw);
      const dwi = Math.round(dw);
      box(g, R.oakLo, dx, top + 6, 2, ah - top - 18); // the gap between doors
      // The recessed panel, with its grain.
      box(g, R.oakLo, dx + 8, top + 14, dwi - 16, ah - top - 36);
      box(g, R.oak, dx + 10, top + 16, dwi - 20, ah - top - 40);
      for (let k = 0; k < 7; k++) {
        const gx = dx + 12 + Math.floor(rnd() * (dwi - 26));
        box(g, '#a3652a', gx, top + 18 + Math.floor(rnd() * 20), 1, 40 + Math.floor(rnd() * 60));
      }
      // Black strap hinges, and a hasp on every other door.
      const hx = i % 2 === 0 ? dx + 3 : dx + dwi - 7;
      box(g, '#1a1a1e', hx, top + 22, 5, 7);
      box(g, '#1a1a1e', hx, ah - 34, 5, 7);
      if (i % 2 === 1) {
        box(g, '#1a1a1e', dx - 4, top + 64, 8, 5);
        box(g, '#c9a24a', dx - 2, top + 70, 5, 7); // the padlock
      }
    }
    return g;
  });
}

/** A little Christmas tree on a red skirt, with red and gold balls and a white bow on top: 28 x 50. */
export function christmasTree(): Sprite {
  return sprite('officedecor:tree', () => {
    const w = 28 * ART;
    const h = 50 * ART;
    const g = blank(w, h);
    const cx = w / 2;
    // Tiers, widest at the bottom.
    const tiers = [
      [10, 34, 18],
      [26, 54, 22],
      [44, 70, 26],
      [62, 90, 30],
    ] as const;
    for (const [y0, y1, half] of tiers) {
      for (let y = y0; y < y1; y++) {
        const k = (y - y0) / (y1 - y0);
        const hw = Math.round(4 + k * half);
        box(g, '#1d4226', cx - hw - 1, y, 2 * hw + 2, 1);
        box(g, y % 4 < 2 ? '#2f6b3a' : '#3a7d45', cx - hw, y, 2 * hw, 1);
      }
    }
    box(g, '#244d2d', cx - 20, 84, 40, 4);
    // Balls.
    const rnd = seeded(0x7ee);
    for (let i = 0; i < 14; i++) {
      const y = 20 + Math.floor(rnd() * 64);
      const reach = 4 + ((y - 10) / 80) * 22;
      const x = Math.round(cx + (rnd() * 2 - 1) * reach);
      box(g, i % 3 === 0 ? '#e7b53c' : '#d0262e', x - 2, y - 2, 4, 4);
      box(g, 'rgba(255, 255, 255, 0.7)', x - 1, y - 1, 1, 1);
    }
    // The bow, the trunk, the skirt.
    box(g, '#e9ecef', cx - 9, 2, 7, 7);
    box(g, '#e9ecef', cx + 2, 2, 7, 7);
    box(g, '#c6ccd3', cx - 2, 4, 4, 5);
    box(g, '#5b3a22', cx - 3, 88, 6, 6);
    box(g, '#8a1d24', cx - 18, 92, 36, 8);
    box(g, '#c62d36', cx - 16, 92, 32, 3);
    return g;
  });
}

// ---- On the copiers and tables -------------------------------------------------------------------

/** The hand-made sign taped to a copier. The colour copier's last word is in rainbow letters. */
export function copierSign(kind: 'color' | 'bw', lines: readonly string[]): Sprite {
  return sprite(`officedecor:copiersign:${kind}:${lines.join('|')}`, () => {
    const w = Math.max(...lines.map((l) => textWidth(l))) + 8;
    const h = lines.length * 9 + 6;
    const g = blank(w, h);
    box(g, '#8f949c', 0, 0, w, h);
    box(g, '#fbfbf6', 1, 1, w - 2, h - 2);
    const rainbow = ['#e0412f', '#f08a2c', '#e7b53c', '#3fae4a', '#2f6fd0', '#8a4ad0'];
    lines.forEach((l, i) => {
      const y = 4 + i * 9;
      if (kind === 'color' && i === lines.length - 1) {
        let x = Math.round(w / 2 - textWidth(l) / 2);
        [...l].forEach((ch, k) => {
          drawText(g, ch, x, y, rainbow[k % rainbow.length]!);
          x += textWidth(ch) + 1;
        });
      } else drawTextCentred(g, l, w / 2, y, '#24252b');
    });
    // Tape.
    box(g, 'rgba(255, 250, 220, 0.8)', 2, 0, 8, 3);
    box(g, 'rgba(255, 250, 220, 0.8)', w - 10, 0, 8, 3);
    return g;
  });
}

/**
 * A folding table, the size of the pack's staff desk (62 x 34): a woodgrain top with a pale edge band on two beige
 * T-legs, and a black rolling chair tucked under it, below the top he stands on.
 */
export function foldingTable(): Sprite {
  return sprite('officedecor:table', () => {
    const w = 124;
    const h = 68;
    const g = blank(w, h);
    // The chair, behind the legs.
    const cx = 62;
    box(g, R.chair, cx - 14, 16, 28, 20); // its back, under the top
    box(g, R.chairHi, cx - 12, 18, 24, 2);
    box(g, R.chair, cx - 16, 36, 32, 7); // the seat
    box(g, R.chairHi, cx - 15, 37, 30, 1);
    box(g, '#2a2b31', cx - 2, 43, 4, 14); // the gas column
    box(g, R.chair, cx - 22, 57, 44, 3); // the star base
    for (const wx of [cx - 22, cx - 4, cx + 16]) {
      box(g, R.chair, wx, 60, 6, 5);
      box(g, '#3a3c44', wx + 1, 61, 2, 2);
    }
    // The legs: a pole each end, a foot along the floor.
    for (const lx of [14, w - 20]) {
      box(g, R.ink, lx - 1, 12, 8, h - 16);
      box(g, R.tableLeg, lx, 12, 6, h - 16);
      box(g, R.tableLegLo, lx + 4, 12, 2, h - 16);
      box(g, R.ink, lx - 9, h - 6, 24, 5);
      box(g, R.tableLeg, lx - 8, h - 5, 22, 3);
      box(g, '#2a2b31', lx - 8, h - 2, 4, 2);
      box(g, '#2a2b31', lx + 10, h - 2, 4, 2);
    }
    // The top: outline, woodgrain, and the pale edge band along its front.
    box(g, R.ink, 0, 0, w, 13);
    box(g, R.tableTop, 1, 1, w - 2, 7);
    box(g, R.tableTopHi, 1, 1, w - 2, 1);
    const rnd = seeded(0x7ab1e);
    for (let i = 0; i < 12; i++) box(g, '#8f5226', 2 + Math.floor(rnd() * (w - 30)), 3 + Math.floor(rnd() * 4), 14 + Math.floor(rnd() * 20), 1);
    box(g, R.tableEdge, 1, 8, w - 2, 4);
    box(g, '#bfae86', 1, 11, w - 2, 1);
    return g;
  });
}
