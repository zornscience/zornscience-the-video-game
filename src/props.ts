// Sprites for everything in play: furniture, atoms, pickups, vents, the cart,
// the attendance station and the exit. Each is built once at art density
// (see pix.ts) with a dark outline, then stamped.
//
// Readability rules from the polish brief, kept from the placeholder art:
//  - a pale lip only on surfaces that can be stood on
//  - vent states differ in shape: flat grate, rising chevrons, solid plume
//  - the cart's states differ in pose: upright, leaning back with its lamp
//    lit, leaning forward, slumped with its lamp out
//  - main-route atoms have one ring, detour atoms two

import type { AtomKind, SolidKind } from './level';
import { C, type Ctx } from './palette';
import { ART, blank, ell, limb, outline, poly, px, ring, sprite, type Sprite } from './pix';

// ---- Furniture ----------------------------------------------------------------

/** How far a ledge's brackets hang below it, in logical px. */
export const BRACKET_DROP = 7;

function slab(g: Ctx, x: number, y: number, w: number): void {
  // A dark worktop with the pale lip along its top.
  px(g, C.top, x, y, w, 10);
  px(g, C.lip, x, y, w, 3);
  px(g, C.topHi, x, y + 3, w, 1);
  px(g, C.topLo, x, y + 8, w, 2);
}

function furnitureSprite(kind: SolidKind, w: number, h: number): Ctx {
  const W = w * ART;
  const H = h * ART;
  const extra = kind === 'ledge' ? BRACKET_DROP * ART : 0;
  const g = blank(W + 2, H + extra + 2);
  g.translate(1, 1);
  switch (kind) {
    case 'stool': {
      // A wide metal lab stool: padded seat, four legs, a rung.
      for (const lx of [5, W - 11]) {
        px(g, C.steelLo, lx, 9, 6, H - 9);
        px(g, C.steelHi, lx, 9, 2, H - 9);
      }
      for (const lx of [17, W - 22]) px(g, C.steelDark, lx, 9, 5, H - 13);
      px(g, C.steelLo, 5, H - 13, W - 10, 4);
      px(g, C.steelHi, 5, H - 13, W - 10, 1);
      px(g, C.steelDark, 2, 7, W - 4, 3);
      slab(g, 0, 0, W);
      px(g, C.top, 0, 4, W, 4);
      break;
    }
    case 'table': {
      // An open lab table: wooden legs and apron under the worktop.
      for (const lx of [6, W - 18]) {
        px(g, C.wood, lx, 10, 12, H - 10);
        px(g, C.woodHi, lx, 10, 3, H - 10);
        px(g, C.woodLo, lx + 9, 10, 3, H - 10);
      }
      px(g, C.wood, 4, 10, W - 8, 12);
      px(g, C.woodHi, 4, 10, W - 8, 2);
      px(g, C.woodLo, 4, 19, W - 8, 3);
      px(g, C.woodDark, 4, 22, W - 8, 1);
      slab(g, 0, 0, W);
      break;
    }
    case 'counter': {
      // A cabinet: a drawer and a door per bay, a dark kick-board.
      px(g, C.wood, 3, 10, W - 6, H - 10);
      const bays = Math.max(1, Math.round(W / 64));
      const bw = (W - 6) / bays;
      for (let i = 0; i < bays; i++) {
        const bx = 3 + i * bw;
        px(g, C.woodLo, bx, 10, 2, H - 16);
        px(g, C.woodLo, bx + 5, 16, bw - 10, 18);
        px(g, C.woodHi, bx + 7, 18, bw - 14, 14);
        px(g, C.wood, bx + 9, 20, bw - 18, 10);
        px(g, C.steelDark, bx + bw / 2 - 6, 24, 12, 3);
        px(g, C.woodLo, bx + 5, 40, bw - 10, H - 52);
        px(g, C.woodHi, bx + 7, 42, bw - 14, H - 56);
        px(g, C.wood, bx + 9, 44, bw - 18, H - 60);
        px(g, C.steelDark, bx + bw - 16, 54, 3, 12);
      }
      px(g, C.woodLo, W - 5, 10, 2, H - 16);
      px(g, C.woodDark, 3, H - 6, W - 6, 6);
      slab(g, 0, 0, W);
      break;
    }
    case 'ledge': {
      // A wall shelf: a thick plank on two metal brackets.
      for (const bx of [12, W - 18]) {
        poly(g, C.steelLo, [[bx - 4, H], [bx + 10, H], [bx + 2, H + extra], [bx, H + extra]]);
        px(g, C.steelHi, bx - 4, H, 14, 2);
      }
      px(g, C.wood, 0, 3, W, H - 3);
      px(g, C.woodHi, 0, 3, W, 3);
      px(g, C.woodLo, 0, H - 6, W, 6);
      px(g, C.woodDark, 0, H - 2, W, 2);
      px(g, C.lip, 0, 0, W, 3);
      break;
    }
    case 'floor':
    case 'wall':
      break;
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  outline(g, C.outline);
  return g;
}

/** Furniture w x h logical px. Stamp it half a logical px up and left of the solid, for its outline. */
export function furniture(kind: SolidKind, w: number, h: number): Sprite {
  return sprite(`solid:${kind}:${w}:${h}`, () => furnitureSprite(kind, w, h));
}

// ---- Atoms --------------------------------------------------------------------

export const ATOM_FRAMES = 8;

function nucleus(g: Ctx, c: number, r: number): void {
  ell(g, C.nucC, c, c, r, r);
  ell(g, C.nucA, c - r * 0.36, c - r * 0.36, r * 0.5, r * 0.5);
  ell(g, C.nucB, c + r * 0.36, c - r * 0.28, r * 0.46, r * 0.46);
  ell(g, C.nucB, c - r * 0.28, c + r * 0.38, r * 0.46, r * 0.46);
  ell(g, C.nucA, c + r * 0.38, c + r * 0.38, r * 0.5, r * 0.5);
  px(g, C.goldHi, c - r * 0.6, c - r * 0.6, 2, 1);
}

function atomSprite(kind: AtomKind, frame: number): Ctx {
  const main = kind === 'main';
  const size = main ? 40 : 48;
  const g = blank(size, size);
  const c = size / 2;
  const turn = (frame / ATOM_FRAMES) * Math.PI;
  const [mid, hi, lo] = main ? [C.gold, C.goldHi, C.goldLo] : [C.violet, C.violetHi, C.violetLo];
  // One orbit on the main route, two crossed orbits on a detour.
  const orbits = main ? [-0.5 + turn] : [0.6 + turn, -0.6 + turn + Math.PI / 2];
  const rx = main ? 16 : 20;
  const ry = main ? 6.5 : 7.5;
  for (const rot of orbits) ring(g, lo, c, c, rx, ry, rot, 4);
  for (const rot of orbits) ring(g, mid, c, c, rx, ry, rot, 2.4);
  for (const rot of orbits) ring(g, hi, c, c - 0.5, rx, ry, rot, 0.6);
  nucleus(g, c, main ? 6 : 6.5);
  orbits.forEach((rot, i) => {
    const side = i === 0 ? 1 : -1;
    const ex = c + Math.cos(rot) * rx * side;
    const ey = c + Math.sin(rot) * rx * side;
    ell(g, lo, ex, ey, 3.2, 3.2);
    ell(g, hi, ex, ey, 2, 2);
  });
  outline(g, C.outline);
  return g;
}

export function atom(kind: AtomKind, frame: number): Sprite {
  const f = ((frame % ATOM_FRAMES) + ATOM_FRAMES) % ATOM_FRAMES;
  return sprite(`atom:${kind}:${f}`, () => atomSprite(kind, f));
}

// ---- Pickups ------------------------------------------------------------------

function gogglesSprite(): Ctx {
  // 24 x 14 logical.
  const g = blank(48, 28);
  px(g, C.strap, 1, 10, 46, 7);
  px(g, C.shirtLo, 1, 15, 46, 2);
  ell(g, C.cyanLo, 15, 14, 12, 11);
  ell(g, C.cyanLo, 33, 14, 12, 11);
  ell(g, C.cyan, 15, 14, 9.5, 8.5);
  ell(g, C.cyan, 33, 14, 9.5, 8.5);
  ell(g, C.glass, 14, 13, 6.5, 5.5);
  ell(g, C.glass, 32, 13, 6.5, 5.5);
  ell(g, C.cyanHi, 12, 11, 3, 2);
  ell(g, C.cyanHi, 30, 11, 3, 2);
  px(g, C.white, 10, 10, 2, 1);
  px(g, C.white, 28, 10, 2, 1);
  outline(g, C.outline);
  return g;
}

export function goggles(): Sprite {
  return sprite('goggles', gogglesSprite);
}

function mugSprite(quarters: number): Ctx {
  // 15 x 14 logical. `quarters` is how full it is, 0 to 4.
  const g = blank(30, 28);
  ring(g, C.mugLo, 21, 14, 6, 7, 0, 3.4);
  px(g, C.mug, 3, 3, 18, 22);
  px(g, C.mugLo, 17, 3, 4, 22);
  px(g, C.white, 4, 4, 3, 18);
  px(g, C.mugLo, 3, 3, 18, 2);
  const fill = Math.round(quarters * 4.5);
  if (fill > 0) {
    px(g, C.coffee, 5, 24 - fill, 14, fill);
    px(g, C.warm, 5, 24 - fill, 14, 1);
  }
  outline(g, C.outline);
  return g;
}

export function mug(quarters: number): Sprite {
  const q = Math.max(0, Math.min(4, Math.round(quarters)));
  return sprite(`mug:${q}`, () => mugSprite(q));
}

// ---- Vents --------------------------------------------------------------------

function grateSprite(w: number): Ctx {
  const W = w * ART;
  const g = blank(W + 2, 14);
  px(g, C.grate, 1, 1, W, 12);
  px(g, C.steelLo, 1, 1, W, 2);
  for (let x = 5; x < W - 6; x += 9) px(g, C.grateSlot, x + 1, 5, 5, 6);
  outline(g, C.outline);
  return g;
}

export function grate(w: number): Sprite {
  return sprite(`grate:${w}`, () => grateSprite(w));
}

export const PLUME_FRAMES = 3;

function plumeSprite(w: number, h: number, frame: number): Ctx {
  // The gas fills its whole rectangle: the drawn plume is exactly the area that hurts.
  const W = w * ART;
  const H = h * ART;
  const g = blank(W, H);
  px(g, C.gasC, 0, 0, W, H);
  let seed = 7 + frame * 31;
  const rnd = (): number => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const blobs: [number, number, number][] = [];
  for (let y = H - 6; y > -8; y -= 13) {
    for (let k = 0; k < 2; k++) blobs.push([W * (0.25 + 0.5 * k) + (rnd() - 0.5) * 16, y + (rnd() - 0.5) * 8, 13 + rnd() * 7]);
  }
  for (const [x, y, r] of blobs) ell(g, C.gasD, x + 2, y + 3, r, r);
  for (const [x, y, r] of blobs) ell(g, C.gasB, x, y, r - 1, r - 1);
  for (const [x, y, r] of blobs) ell(g, C.gasA, x - r * 0.28, y - r * 0.32, r * 0.42, r * 0.38);
  // A firm edge, so the limit of the danger is a line, not a guess.
  px(g, C.gasD, 0, 0, 2, H);
  px(g, C.gasD, W - 2, 0, 2, H);
  px(g, C.gasD, 0, 0, W, 2);
  px(g, C.outline, 0, 0, 1, H);
  px(g, C.outline, W - 1, 0, 1, H);
  px(g, C.outline, 0, 0, W, 1);
  return g;
}

export function plume(w: number, h: number, frame: number): Sprite {
  const f = ((frame % PLUME_FRAMES) + PLUME_FRAMES) % PLUME_FRAMES;
  return sprite(`plume:${w}:${h}:${f}`, () => plumeSprite(w, h, f));
}

function chevronSprite(): Ctx {
  // A hollow "^" as wide as a plume, 24 x 10 logical, with a dark edge.
  const g = blank(52, 24);
  limb(g, C.warn, [4, 19], [26, 5], 3);
  limb(g, C.warn, [26, 5], [48, 19], 3);
  limb(g, C.goldHi, [6, 17], [26, 4], 0.8);
  outline(g, C.warnEdge);
  return g;
}

export function chevron(): Sprite {
  return sprite('chevron', chevronSprite);
}

// ---- The Runaway Projector ------------------------------------------------------

export type CartPose = 'up' | 'back' | 'fwd' | 'slump';
export type CartLamp = 'idle' | 'lit' | 'off';

/** Clear art pixels round the cart's 56 x 52 box in its sprite. */
export const CART_PAD = 10;

function cartSprite(pose: CartPose, lamp: CartLamp, spin: number): Ctx {
  const W = 56 + CART_PAD * 2;
  const H = 52 + CART_PAD + 2;
  // The body, upright, facing right; then sheared row by row for the lean.
  const b = blank(W, H);
  b.translate(CART_PAD, CART_PAD);
  px(b, C.steelLo, 16, 0, 26, 4); // handle
  px(b, C.steelLo, 16, 0, 4, 11);
  px(b, C.steelLo, 38, 0, 4, 11);
  px(b, C.steelHi, 17, 0, 24, 1);
  px(b, C.steel, 3, 10, 46, 30);
  px(b, C.steelHi, 3, 10, 46, 4);
  px(b, C.steelLo, 3, 34, 46, 6);
  px(b, C.steelDark, 3, 39, 46, 1);
  for (let i = 0; i < 4; i++) {
    px(b, C.steelLo, 9, 18 + i * 4, 20, 2);
    px(b, C.steelHi, 9, 20 + i * 4, 20, 1);
  }
  px(b, C.steelDark, 42, 14, 12, 24); // lens housing at the front
  const [rim, glass, glint] = lamp === 'lit' ? [C.red, C.redHi, C.white] : lamp === 'idle' ? [C.redLo, C.red, C.redHi] : [C.steelDark, C.steelLo, C.steel];
  ell(b, rim, 49, 26, 8, 10);
  ell(b, glass, 49, 26, 6, 8);
  ell(b, glint, 47, 23, 2.6, 2.6);
  if (lamp === 'lit') px(b, C.white, 46, 22, 2, 2);

  const g = blank(W, H);
  const lean = pose === 'back' ? -1 : pose === 'fwd' ? 1 : 0;
  const drop = pose === 'slump' ? 2 : 0;
  for (let y = 0; y < CART_PAD + 40; y++) {
    const shift = Math.round(((CART_PAD + 40 - y) / 40) * 5 * lean);
    g.drawImage(b.canvas, 0, y, W, 1, shift, y + drop, W, 1);
  }
  // Wheels: the front one lifts while it leans back.
  g.translate(CART_PAD, CART_PAD);
  for (const [wx, lift] of [[13, 0], [43, pose === 'back' ? 4 : 0]] as const) {
    ell(g, C.eye, wx, 45 - lift, 7, 7);
    ell(g, C.steelDark, wx, 45 - lift, 4.4, 4.4);
    px(g, C.steel, wx - 1 + (spin ? 2 : -2), 44 - lift, 2, 2);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  outline(g, C.outline);
  return g;
}

/** The cart facing right. Flip it for a cart heading left. */
export function cart(pose: CartPose, lamp: CartLamp, spin: number): Sprite {
  return sprite(`cart:${pose}:${lamp}:${spin & 1}`, () => cartSprite(pose, lamp, spin & 1));
}

function coneSprite(): Ctx {
  // The light just in front of the lamp, as a dither that thins out. 44 logical px long, pointing right.
  const g = blank(88, 44);
  g.fillStyle = C.beam;
  for (let d = 0; d < 88; d++) {
    const half = 5 + d * 0.19;
    const dense = d < 28 ? 1 : d < 60 ? 2 : 3;
    for (let y = Math.ceil(22 - half); y < 22 + half; y++) {
      if ((d + y) % dense === 0 && (dense < 3 || d % 2 === 0)) g.fillRect(d, y, 1, 1);
    }
  }
  return g;
}

export function cone(): Sprite {
  return sprite('cone', coneSprite);
}

// ---- Attendance station and exit ----------------------------------------------

function stationSprite(stamped: boolean): Ctx {
  // A post with a clipboard and a lamp. 30 x 72 logical; the post stands at x = 15.
  const g = blank(60, 146);
  px(g, C.steelLo, 28, 56, 5, 86);
  px(g, C.steelHi, 28, 56, 2, 86);
  px(g, C.steelLo, 16, 140, 28, 5);
  px(g, C.steelHi, 16, 140, 28, 1);
  px(g, C.woodLo, 6, 18, 48, 42);
  px(g, C.paper, 9, 22, 42, 35);
  px(g, C.white, 9, 22, 42, 2);
  for (let i = 0; i < 4; i++) px(g, C.paperLine, 14, 30 + i * 7, 32, 2);
  px(g, C.steel, 20, 13, 20, 9);
  px(g, C.steelHi, 20, 13, 20, 2);
  px(g, C.steelDark, 23, 2, 14, 11);
  px(g, stamped ? C.stamp : C.steelLo, 25, 4, 10, 8);
  if (stamped) {
    px(g, C.white, 26, 5, 3, 2);
    limb(g, C.stamp, [15, 40], [24, 50], 2.6);
    limb(g, C.stamp, [24, 50], [46, 27], 2.6);
  }
  outline(g, C.outline);
  return g;
}

export function station(stamped: boolean): Sprite {
  return sprite(`station:${stamped ? 1 : 0}`, () => stationSprite(stamped));
}

function doorSprite(w: number, h: number): Ctx {
  // An open doorway into the blue-locker hall, in a wooden frame. The opening is w x h logical.
  const W = w * ART;
  const H = h * ART;
  const g = blank(W + 22, H + 12);
  px(g, C.exitFrame, 1, 1, W + 20, H + 10);
  px(g, C.woodHi, 1, 1, W + 20, 2);
  px(g, C.woodLo, 1, 1, 3, H + 10);
  px(g, C.exitDark, 11, 11, W, H);
  // Lockers down the hall, and light on the floor.
  for (let i = 0; i < 3; i++) {
    px(g, C.exitHall, 15 + i * 17, 19, 13, H - 20);
    px(g, C.winFrameHi, 15 + i * 17, 19, 13, 2);
    px(g, C.exitDark, 18 + i * 17, 27, 7, 2);
    px(g, C.steel, 24 + i * 17, 50, 2, 6);
  }
  px(g, C.winFrame, 11, H - 1, W, 12);
  px(g, C.winFrameHi, 11, H - 1, W, 2);
  outline(g, C.outline);
  return g;
}

export function door(w: number, h: number): Sprite {
  return sprite(`door:${w}:${h}`, () => doorSprite(w, h));
}
