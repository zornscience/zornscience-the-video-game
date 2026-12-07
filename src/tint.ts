// The second classroom's cool palette (Level 1). Its lights are out, so its
// walls go black and everything built into the room (floor, counters, cabinets,
// windows) turns to shades of teal. Hazards, pickups and Mr. Zorn are drawn
// as usual on top, so the burners' warm flames stand out against the cold room.
//
// Nothing is filtered per frame. A drawing call made through cool(ctx) has its
// colour swapped from a small table, and each sprite it stamps is swapped for a
// teal copy built once, the first time it is used (warmCool builds them all as
// the level loads). Drawing the room this way costs what drawing it normally does.

import { C, type Ctx } from './palette';

type Rgb = readonly [number, number, number];

/** The teal ramp, dark to light, by brightness. Our own shades. */
const RAMP: readonly (readonly [number, Rgb])[] = [
  [0, [2, 6, 9]],
  [0.18, [6, 30, 38]],
  [0.4, [12, 78, 88]],
  [0.62, [24, 138, 142]],
  [0.82, [62, 196, 190]],
  [1, [178, 242, 232]],
];

/** The room's own wall and ceiling colours, which go black: the cold room's backdrop. */
const BLACK: readonly (readonly [Rgb, Rgb])[] = [
  [hex(C.wall), [5, 8, 11]],
  [hex(C.wallLo), [9, 18, 22]],
  [hex(C.wallShade), [12, 26, 30]],
];

function hex(s: string): Rgb {
  const n = parseInt(s.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function ramp(l: number): Rgb {
  for (let i = 1; i < RAMP.length; i++) {
    const [b, hi] = RAMP[i]!;
    if (l <= b) {
      const [a, lo] = RAMP[i - 1]!;
      const t = (l - a) / (b - a);
      return [lo[0] + (hi[0] - lo[0]) * t, lo[1] + (hi[1] - lo[1]) * t, lo[2] + (hi[2] - lo[2]) * t];
    }
  }
  return RAMP[RAMP.length - 1]![1];
}

/**
 * Which layer is being drawn. The wall and its decor sit back, a step darker;
 * the floor and the furniture he stands on are the brightest teal in the room.
 */
export type Layer = 'back' | 'front';

/** One colour in the cool room. `wall` turns the room's own wall colours black (flat fills only, never sprite pixels). */
export function coolRgb(r: number, g: number, b: number, layer: Layer, wall = false): Rgb {
  if (wall) {
    for (const [w, to] of BLACK) {
      if (Math.abs(r - w[0]) + Math.abs(g - w[1]) + Math.abs(b - w[2]) < 12) return to;
    }
  }
  // Perceived brightness, eased a little toward dark so the room reads as unlit.
  const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return ramp(Math.pow(l, 1.15) * (layer === 'back' ? 0.8 : 1));
}

const colours = { back: new Map<string, string>(), front: new Map<string, string>() };

/** A CSS colour (#rgb, #rrggbb, rgb(), rgba()) in the cool room. Anything else passes through. */
export function coolColor(css: string, layer: Layer): string {
  let out = colours[layer].get(css);
  if (out !== undefined) return out;
  out = css;
  let rgb: Rgb | null = null;
  let a = '';
  const s = css.trim();
  if (/^#[0-9a-f]{6}$/i.test(s)) rgb = hex(s);
  else if (/^#[0-9a-f]{3}$/i.test(s)) rgb = hex('#' + s[1]! + s[1] + s[2] + s[2] + s[3] + s[3]);
  else {
    const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(s);
    if (m) {
      rgb = [+m[1]!, +m[2]!, +m[3]!];
      if (m[4] !== undefined) a = m[4];
    }
  }
  if (rgb) {
    const [r, g, b] = coolRgb(rgb[0], rgb[1], rgb[2], layer, true).map(Math.round) as [number, number, number];
    out = a ? `rgba(${r}, ${g}, ${b}, ${a})` : `rgb(${r}, ${g}, ${b})`;
  }
  colours[layer].set(css, out);
  return out;
}

type Source = HTMLCanvasElement | HTMLImageElement | ImageBitmap | OffscreenCanvas;
const images = { back: new WeakMap<object, HTMLCanvasElement>(), front: new WeakMap<object, HTMLCanvasElement>() };

/** A teal copy of a sprite or sheet, made once. */
export function coolImage(src: CanvasImageSource, layer: Layer): CanvasImageSource {
  if (!(src instanceof HTMLCanvasElement || src instanceof HTMLImageElement || (typeof ImageBitmap !== 'undefined' && src instanceof ImageBitmap))) return src;
  const done = images[layer].get(src);
  if (done) return done;
  const s = src as Source;
  const w = 'naturalWidth' in s ? s.naturalWidth : s.width;
  const h = 'naturalHeight' in s ? s.naturalHeight : s.height;
  if (!w || !h) return src; // not loaded yet: draw it as it is this once
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(s, 0, 0);
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  // Many pixels share a colour: remember each one.
  const seen = new Map<number, number>();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const key = (d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!;
    let v = seen.get(key);
    if (v === undefined) {
      const [r, gg, b] = coolRgb(d[i]!, d[i + 1]!, d[i + 2]!, layer);
      v = (Math.round(r) << 16) | (Math.round(gg) << 8) | Math.round(b);
      seen.set(key, v);
    }
    d[i] = v >> 16;
    d[i + 1] = (v >> 8) & 255;
    d[i + 2] = v & 255;
  }
  // A fresh canvas without willReadFrequently, so stamping it stays on the GPU.
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const o = out.getContext('2d')!;
  o.putImageData(img, 0, 0);
  images[layer].set(src, out);
  return out;
}

const proxies = { back: new WeakMap<Ctx, Ctx>(), front: new WeakMap<Ctx, Ctx>() };

/** The same context, drawing in the cool room's colours. */
export function cool(ctx: Ctx, layer: Layer): Ctx {
  const known = proxies[layer].get(ctx);
  if (known) return known;
  const bound = new Map<PropertyKey, unknown>();
  const gradient = (g: CanvasGradient): CanvasGradient => {
    const add = g.addColorStop.bind(g);
    g.addColorStop = (o: number, c: string): void => add(o, coolColor(c, layer));
    return g;
  };
  const own: Record<string, unknown> = {
    drawImage: (src: CanvasImageSource, ...rest: number[]): void =>
      (ctx.drawImage as (s: CanvasImageSource, ...r: number[]) => void).call(ctx, coolImage(src, layer), ...rest),
    createLinearGradient: (x0: number, y0: number, x1: number, y1: number) => gradient(ctx.createLinearGradient(x0, y0, x1, y1)),
    createRadialGradient: (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) =>
      gradient(ctx.createRadialGradient(x0, y0, r0, x1, y1, r1)),
  };
  const p = new Proxy(ctx, {
    get(t, k) {
      if (typeof k === 'string' && k in own) return own[k];
      const v = Reflect.get(t, k, t) as unknown;
      if (typeof v !== 'function') return v;
      let f = bound.get(k);
      if (!f) {
        f = (v as (...a: unknown[]) => unknown).bind(t);
        bound.set(k, f);
      }
      return f;
    },
    set(t, k, v) {
      if ((k === 'fillStyle' || k === 'strokeStyle') && typeof v === 'string') v = coolColor(v, layer);
      return Reflect.set(t, k, v, t);
    },
  });
  proxies[layer].set(ctx, p);
  return p;
}

/**
 * Draw part of a frame with the stretch from..to (world px) in the cool room's
 * colours and the rest as usual. Only the part on screen is drawn each way.
 */
export function drawCool(ctx: Ctx, zone: { from: number; to: number } | undefined, layer: Layer, camX: number, width: number, draw: (c: Ctx) => void): void {
  if (!zone) return draw(ctx);
  const a = Math.max(0, zone.from - camX);
  const b = Math.min(width, zone.to - camX);
  if (b <= a) return draw(ctx); // the cool room is off screen
  if (a <= 0 && b >= width) return draw(cool(ctx, layer)); // all of the screen is in it
  const clip = (x0: number, x1: number, c: Ctx): void => {
    if (x1 <= x0) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, -1000, x1 - x0, 3000);
    ctx.clip();
    draw(c);
    ctx.restore();
  };
  clip(0, a, ctx);
  clip(a, b, cool(ctx, layer));
  clip(b, width, ctx);
}
