// Pixel-art tools. The game's logic and layout use a 480 x 270 logical view;
// the picture is drawn at twice that density (960 x 540), so one logical pixel
// is two art pixels. Detailed art is built once into small off-screen sprites
// at art density, with no anti-aliasing, and stamped each frame.
//
// The main canvas keeps a 2x transform, so positions everywhere else in the
// code stay in logical pixels. A sprite is stamped at half its own size.

import type { Ctx } from './palette';

/** Art pixels per logical pixel. */
export const ART = 2;

export type Sprite = HTMLCanvasElement;
export type Pt = readonly [number, number];

/** A blank sprite, w x h art pixels, and its context. */
export function blank(w: number, h: number): Ctx {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  // Not willReadFrequently: that keeps a canvas in main memory, and every stamp of
  // it onto the playfield would then be uploaded again. A sprite is read back at
  // most once, while it is built.
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return g;
}

const cache = new Map<string, Sprite>();

/** Build a sprite once and reuse it. `key` must name everything the picture depends on. */
export function sprite(key: string, build: () => Ctx): Sprite {
  let s = cache.get(key);
  if (!s) {
    s = build().canvas;
    cache.set(key, s);
  }
  return s;
}

/**
 * The part of `src` inside its opaque box: art pixels `left`, `top`, `right`, `bottom` in from each edge are cut off.
 * A floor length uses it to drop the see-through fringe the pack leaves round it, which would otherwise show
 * the wall through a strip along the floor's top edge and a sliver at every seam, both moving as the view scrolls.
 */
export function trimmed(src: Sprite, left: number, top: number, right: number, bottom: number): Sprite {
  // Kept per source canvas, so a stand-in frame drawn before its sheet is in is never what stays.
  const key = `${left},${top},${right},${bottom}`;
  let byCut = trims.get(src);
  if (!byCut) trims.set(src, (byCut = new Map()));
  let s = byCut.get(key);
  if (!s) {
    const w = src.width - left - right;
    const h = src.height - top - bottom;
    const g = blank(w, h);
    g.drawImage(src, left, top, w, h, 0, 0, w, h);
    s = g.canvas;
    byCut.set(key, s);
  }
  return s;
}
const trims = new WeakMap<Sprite, Map<string, Sprite>>();

/** Stamp a sprite with its top-left at logical x, y (rounded to the art grid). */
export function put(ctx: Ctx, s: Sprite, x: number, y: number, flip = false): void {
  const px = Math.round(x * ART) / ART;
  const py = Math.round(y * ART) / ART;
  const w = s.width / ART;
  const h = s.height / ART;
  if (flip) {
    ctx.save();
    ctx.translate(px + w, py);
    ctx.scale(-1, 1);
    ctx.drawImage(s, 0, 0, w, h);
    ctx.restore();
  } else ctx.drawImage(s, px, py, w, h);
}

/**
 * Stamp a sprite that was drawn at logical density (one sprite pixel per
 * logical pixel, as the sprite pack is), at a whole logical position.
 */
export function put1(ctx: Ctx, s: Sprite, x: number, y: number, flip = false, scale = 1): void {
  const px = Math.round(x);
  const py = Math.round(y);
  const w = s.width * scale;
  const h = s.height * scale;
  if (flip) {
    ctx.save();
    ctx.translate(px + w, py);
    ctx.scale(-1, 1);
    ctx.drawImage(s, 0, 0, w, h);
    ctx.restore();
  } else ctx.drawImage(s, px, py, w, h);
}

/**
 * Which source line each line of a resized sprite copies. `at` names lines
 * that are safe to repeat (to grow) or to start cutting from (to shrink); the
 * change is shared between them.
 */
export function fitLines(n: number, target: number, at: readonly number[]): number[] {
  const count = new Array<number>(n).fill(1);
  const delta = target - n;
  const each = Math.trunc(delta / at.length);
  let spare = delta - each * at.length;
  for (const line of at) {
    let d = each;
    if (spare !== 0) {
      d += Math.sign(spare);
      spare -= Math.sign(spare);
    }
    if (d >= 0) count[line] = count[line]! + d;
    else for (let k = 0; k < -d; k++) count[line + k] = 0;
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < count[i]!; k++) out.push(i);
  return out;
}

/** A copy of `src` whose columns and rows are picked by index, for fitting furniture to a collision box. */
export function refit(src: Sprite, cols: readonly number[], rows: readonly number[]): Ctx {
  const mid = blank(cols.length, src.height);
  cols.forEach((c, x) => mid.drawImage(src, c, 0, 1, src.height, x, 0, 1, src.height));
  const g = blank(cols.length, rows.length);
  rows.forEach((r, y) => g.drawImage(mid.canvas, 0, r, cols.length, 1, 0, y, cols.length, 1));
  return g;
}

// ---- Drawing into a sprite, in art pixels -------------------------------------

export function px(g: Ctx, color: string, x: number, y: number, w: number, h: number): void {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** A filled ellipse with hard edges. */
export function ell(g: Ctx, color: string, cx: number, cy: number, rx: number, ry: number): void {
  g.fillStyle = color;
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    const dy = (y + 0.5 - cy) / ry;
    const span = 1 - dy * dy;
    if (span <= 0) continue;
    const half = Math.sqrt(span) * rx;
    const x0 = Math.round(cx - half);
    const x1 = Math.round(cx + half);
    if (x1 > x0) g.fillRect(x0, y, x1 - x0, 1);
  }
}

/** A thick line with round ends. */
export function limb(g: Ctx, color: string, a: Pt, b: Pt, radius: number): void {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])) * 2 + 1;
  for (let i = 0; i <= n; i++) ell(g, color, a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, radius, radius);
}

/** A filled polygon with hard edges. */
export function poly(g: Ctx, color: string, pts: readonly Pt[]): void {
  g.fillStyle = color;
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of pts) {
    lo = Math.min(lo, p[1]);
    hi = Math.max(hi, p[1]);
  }
  for (let y = Math.floor(lo); y <= Math.ceil(hi); y++) {
    const xs: number[] = [];
    const yy = y + 0.5;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]!;
      const b = pts[(i + 1) % pts.length]!;
      if ((a[1] <= yy && b[1] > yy) || (b[1] <= yy && a[1] > yy)) xs.push(a[0] + ((yy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const x0 = Math.round(xs[i]!);
      g.fillRect(x0, y, Math.max(1, Math.round(xs[i + 1]!) - x0), 1);
    }
  }
}

/** An elliptical ring, turned by `rot` radians. */
export function ring(g: Ctx, color: string, cx: number, cy: number, rx: number, ry: number, rot: number, thick: number): void {
  g.fillStyle = color;
  const reach = Math.ceil(Math.max(rx, ry)) + 2;
  const cs = Math.cos(rot);
  const sn = Math.sin(rot);
  const thin = Math.min(rx, ry);
  for (let y = -reach; y <= reach; y++) {
    for (let x = -reach; x <= reach; x++) {
      const u = (x * cs + y * sn) / rx;
      const v = (-x * sn + y * cs) / ry;
      if (Math.abs(Math.sqrt(u * u + v * v) - 1) * thin <= thick / 2) g.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
    }
  }
}

/**
 * Only a stepped halo round a sprite's outline, its own pixels left clear: draw it behind the sprite, `steps.length`
 * px up and to the left of it. `steps` is the opacity at each step out.
 */
export function halo(src: Sprite, color: string, steps: readonly number[]): Ctx {
  const reach = steps.length;
  const near: { dx: number; dy: number; ring: number }[] = [];
  for (let dy = -reach; dy <= reach; dy++) {
    for (let dx = -reach; dx <= reach; dx++) {
      const ring = Math.round(Math.hypot(dx, dy));
      if (ring >= 1 && ring <= reach) near.push({ dx, dy, ring });
    }
  }
  near.sort((a, b) => a.ring - b.ring);
  // One read-back of the sprite, then one write: a few milliseconds, not a stamp per pixel.
  const w = src.width + reach * 2;
  const h = src.height + reach * 2;
  const g = blank(w, h);
  g.drawImage(src, reach, reach);
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < solid.length; i++) solid[i] = d[i * 4 + 3]! > 0 ? 1 : 0;
  const n = parseInt(color.slice(1), 16);
  for (let py = 0; py < h; py++) {
    for (let qx = 0; qx < w; qx++) {
      const i = py * w + qx;
      d[i * 4 + 3] = 0;
      if (solid[i]) continue;
      for (const o of near) {
        const x = qx + o.dx;
        const y = py + o.dy;
        if (x < 0 || y < 0 || x >= w || y >= h || !solid[y * w + x]) continue;
        d[i * 4] = n >> 16;
        d[i * 4 + 1] = (n >> 8) & 255;
        d[i * 4 + 2] = n & 255;
        d[i * 4 + 3] = Math.round(steps[o.ring - 1]! * 255);
        break;
      }
    }
  }
  g.putImageData(img, 0, 0);
  return g;
}

/** A one-pixel outline round everything drawn so far. Leave a clear pixel at each edge of the sprite. */
export function outline(g: Ctx, color: string): void {
  const w = g.canvas.width;
  const h = g.canvas.height;
  const src = g.getImageData(0, 0, w, h).data;
  const solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && src[(y * w + x) * 4 + 3]! > 0;
  g.fillStyle = color;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) g.fillRect(x, y, 1, 1);
    }
  }
}

/** Mix every drawn pixel toward `color` by `amount` (0 to 1). Used to push scenery back. */
export function wash(g: Ctx, color: string, amount: number): void {
  const w = g.canvas.width;
  const h = g.canvas.height;
  const img = g.getImageData(0, 0, w, h);
  const r = parseInt(color.slice(1, 3), 16);
  const gr = parseInt(color.slice(3, 5), 16);
  const b = parseInt(color.slice(5, 7), 16);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    d[i] = Math.round(d[i]! + (r - d[i]!) * amount);
    d[i + 1] = Math.round(d[i + 1]! + (gr - d[i + 1]!) * amount);
    d[i + 2] = Math.round(d[i + 2]! + (b - d[i + 2]!) * amount);
  }
  g.putImageData(img, 0, 0);
}
