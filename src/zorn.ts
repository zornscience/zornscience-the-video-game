// Mr. Zorn: bald head, grey goatee, white lab coat over a blue shirt, dark
// trousers. An original cartoon, not a portrait of anyone.
//
// Every pose comes from one jointed figure, drawn facing right at art density
// (twice the logical grid) inside his 14 x 30 logical collision box, which is
// 28 x 60 art pixels. Head, coat tails, hands and shoes may reach a little
// outside it. Each pose is built once, outlined, and stamped from a cache.

import { C, type Ctx } from './palette';
import { ART, blank, ell, limb, outline, poly, put, px, sprite, type Pt } from './pix';

export type ZornPose = 'idle' | 'run' | 'rise' | 'fall' | 'hit' | 'thumb' | 'selfie';

const BOX_W = 28;
const PAD_X = 14;
const PAD_Y = 6;
const SHEET_W = BOX_W + PAD_X * 2;
const SHEET_H = 60 + PAD_Y + 4;

type Look = 'ahead' | 'up' | 'shut';

interface Arm {
  elbow: Pt;
  hand: Pt;
}
interface Leg {
  knee: Pt;
  sole: Pt; // the point of the sole under the ankle
  tilt?: number; // radians; positive points the toe down
}
interface Rig {
  head: Pt; // centre
  look: Look;
  sh: Pt; // base of the neck
  hip: Pt;
  near: Arm;
  far: Arm;
  nearLeg: Leg;
  farLeg: Leg;
  tail: 'down' | 'back' | 'up';
  prop?: 'thumb' | 'phone';
}

function rigFor(pose: ZornPose, frame: number): Rig {
  switch (pose) {
    case 'idle': {
      const b = frame % 2; // breathing: the shoulders settle one pixel
      return {
        head: [14, 10 + b], look: 'ahead', sh: [13, 21 + b], hip: [13, 38],
        near: { elbow: [10, 31 + b], hand: [11, 39 + b] }, far: { elbow: [17, 30 + b], hand: [19, 38 + b] },
        nearLeg: { knee: [15, 48], sole: [15, 60] }, farLeg: { knee: [11, 48], sole: [10, 60] }, tail: 'down',
      };
    }
    case 'thumb':
      return {
        head: [14, 10], look: 'shut', sh: [13, 21], hip: [13, 38],
        near: { elbow: [19, 29], hand: [25, 25] }, far: { elbow: [17, 30], hand: [19, 38] },
        nearLeg: { knee: [15, 48], sole: [15, 60] }, farLeg: { knee: [11, 48], sole: [10, 60] }, tail: 'down', prop: 'thumb',
      };
    case 'selfie':
      return {
        head: [14, 10], look: 'shut', sh: [13, 21], hip: [13, 38],
        near: { elbow: [21, 23], hand: [26, 14] }, far: { elbow: [17, 30], hand: [19, 38] },
        nearLeg: { knee: [15, 48], sole: [15, 60] }, farLeg: { knee: [11, 48], sole: [10, 60] }, tail: 'down', prop: 'phone',
      };
    case 'run': {
      const f = frame % 4;
      const up = f % 2 === 1 ? -2 : 0; // passing frames ride a little higher
      const reach: Leg = { knee: [20, 47], sole: [25, 59], tilt: -0.3 };
      const push: Leg = { knee: [9, 49], sole: [2, 55], tilt: 0.6 };
      const stand: Leg = { knee: [15, 48], sole: [14, 60] };
      const through: Leg = { knee: [19, 46], sole: [13, 53], tilt: 0.4 };
      const fwd: Arm = { elbow: [21, 28 + up], hand: [25, 24 + up] };
      const back: Arm = { elbow: [8, 28 + up], hand: [4, 32 + up] };
      const mid: Arm = { elbow: [12, 30 + up], hand: [14, 37 + up] };
      const body = { head: [17, 10 + up] as Pt, look: 'ahead' as Look, sh: [15, 21 + up] as Pt, hip: [13, 38 + up] as Pt, tail: 'back' as const };
      if (f === 0) return { ...body, near: back, far: fwd, nearLeg: reach, farLeg: push };
      if (f === 1) return { ...body, near: mid, far: mid, nearLeg: stand, farLeg: through };
      if (f === 2) return { ...body, near: fwd, far: back, nearLeg: push, farLeg: reach };
      return { ...body, near: mid, far: mid, nearLeg: through, farLeg: stand };
    }
    case 'rise':
      return {
        head: [17, 10], look: 'up', sh: [15, 21], hip: [13, 38],
        near: { elbow: [21, 23], hand: [25, 15] }, far: { elbow: [8, 26], hand: [3, 23] },
        nearLeg: { knee: [21, 44], sole: [23, 54], tilt: -0.2 }, farLeg: { knee: [9, 48], sole: [3, 56], tilt: 0.7 }, tail: 'back',
      };
    case 'fall':
      return {
        head: [15, 10], look: 'ahead', sh: [14, 21], hip: [13, 38],
        near: { elbow: [21, 21], hand: [26, 16] }, far: { elbow: [6, 21], hand: [1, 16] },
        nearLeg: { knee: [17, 49], sole: [19, 60] }, farLeg: { knee: [10, 49], sole: [7, 59], tilt: 0.2 }, tail: 'up',
      };
    case 'hit':
      return {
        head: [9, 11], look: 'shut', sh: [11, 22], hip: [14, 38],
        near: { elbow: [18, 19], hand: [23, 12] }, far: { elbow: [4, 19], hand: [-1, 13] },
        nearLeg: { knee: [21, 44], sole: [28, 50], tilt: -0.6 }, farLeg: { knee: [18, 47], sole: [24, 56], tilt: -0.4 }, tail: 'up',
      };
  }
}

function drawHead(g: Ctx, cx: number, cy: number, look: Look, goggles: boolean): void {
  ell(g, C.skinLo, cx - 8, cy + 2, 2.4, 3.2); // ear, behind
  ell(g, C.skin, cx, cy, 9, 10);
  ell(g, C.skinLo, cx + 1, cy + 6.5, 7.2, 4); // jaw in shade
  ell(g, C.skin, cx + 1, cy + 4.5, 7.2, 3.8);
  ell(g, C.skinHi, cx - 3, cy - 5.5, 4, 2.4); // shine on the scalp
  px(g, C.white, cx - 5, cy - 7, 2, 1);
  // Goatee and moustache round the mouth.
  ell(g, C.beard, cx + 3, cy + 6.5, 4.8, 3.8);
  ell(g, C.skin, cx + 3, cy + 4.2, 3.2, 1.4);
  px(g, C.beardLo, cx + 1, cy + 5, 5, 1);
  px(g, look === 'shut' ? C.white : C.skinLo, cx + 2, cy + 6, 3, 1); // a grin when his eyes are shut
  ell(g, C.beard, cx + 3, cy + 8.6, 3, 1.8);
  px(g, C.skinLo, cx + 4, cy + 1, 2, 3); // nose
  px(g, C.skinHi, cx + 3, cy + 1, 1, 2);
  if (goggles) {
    // Safety goggles: strap right round, one wide lens over both eyes.
    px(g, C.strap, cx - 9, cy - 3, 18, 4);
    px(g, C.cyanLo, cx - 4, cy - 5, 13, 8);
    px(g, C.cyan, cx - 3, cy - 4, 11, 6);
    px(g, C.glass, cx - 2, cy - 3, 4, 3);
    px(g, C.glass, cx + 4, cy - 3, 3, 3);
    px(g, C.white, cx - 2, cy - 3, 2, 1);
    return;
  }
  px(g, C.beardLo, cx - 3, cy - 4, 4, 1); // brows
  px(g, C.beardLo, cx + 4, cy - 4, 4, 1);
  if (look === 'shut') {
    px(g, C.eye, cx - 3, cy - 1, 4, 1);
    px(g, C.eye, cx + 4, cy - 1, 4, 1);
    px(g, C.eye, cx - 3, cy - 2, 1, 1);
    px(g, C.eye, cx + 7, cy - 2, 1, 1);
    return;
  }
  const lift = look === 'up' ? -1 : 0;
  px(g, C.white, cx - 3, cy - 2, 4, 3);
  px(g, C.white, cx + 4, cy - 2, 4, 3);
  px(g, C.eye, cx - 1, cy - 2 + lift, 2, 2 - lift);
  px(g, C.eye, cx + 6, cy - 2 + lift, 2, 2 - lift);
  px(g, C.white, cx - 1, cy - 2 + lift, 1, 1);
  px(g, C.white, cx + 6, cy - 2 + lift, 1, 1);
}

function drawLeg(g: Ctx, hip: Pt, leg: Leg, near: boolean): void {
  const t = leg.tilt ?? 0;
  const cs = Math.cos(t);
  const sn = Math.sin(t);
  const at = (x: number, y: number): Pt => [leg.sole[0] + x * cs - y * sn, leg.sole[1] + x * sn + y * cs];
  const cloth = near ? C.pants : C.pantsLo;
  limb(g, cloth, hip, leg.knee, 3.6);
  limb(g, cloth, leg.knee, at(0, -4), 3.1);
  if (near) limb(g, C.pantsHi, [hip[0] + 1, hip[1] + 2], [leg.knee[0] + 1, leg.knee[1] - 2], 0.7);
  poly(g, C.shoe, [at(-4, -5), at(3, -5), at(9, -2), at(9, 0), at(-4, 0)]);
  if (near) limb(g, C.pantsHi, at(3, -3), at(7, -2), 0.6); // a glint, so the shoe has a shape
}

function drawArm(g: Ctx, shoulder: Pt, arm: Arm, near: boolean): void {
  const cloth = near ? C.coat : C.coatLo;
  if (near) {
    // A darker edge first, so a white sleeve reads against the white coat.
    limb(g, C.coatLine, shoulder, arm.elbow, 3.9);
    limb(g, C.coatLine, arm.elbow, arm.hand, 3.5);
  }
  limb(g, cloth, shoulder, arm.elbow, 3.1);
  limb(g, cloth, arm.elbow, arm.hand, 2.7);
  ell(g, near ? C.skin : C.skinLo, arm.hand[0], arm.hand[1], 2.7, 2.7);
}

function build(pose: ZornPose, frame: number, goggles: boolean): Ctx {
  const g = blank(SHEET_W, SHEET_H);
  g.translate(PAD_X, PAD_Y);
  const r = rigFor(pose, frame);
  const [sx, sy] = r.sh;
  const [hx, hy] = r.hip;

  drawArm(g, [sx + 2, sy + 3], r.far, false);
  drawLeg(g, [hx - 2, hy + 3], r.farLeg, false);

  // Coat tail: hanging, streaming behind a run or a jump, or lifting on the way down.
  if (r.tail === 'back') {
    poly(g, C.coatLo, [[hx - 5, sy + 9], [hx - 16, hy + 3], [hx - 21, hy + 11], [hx - 13, hy + 9], [hx - 15, hy + 16], [hx - 3, hy + 10]]);
    poly(g, C.coat, [[hx - 5, sy + 8], [hx - 15, hy + 1], [hx - 19, hy + 8], [hx - 12, hy + 6], [hx - 12, hy + 11], [hx - 3, hy + 7]]);
  } else if (r.tail === 'up') {
    poly(g, C.coatLo, [[hx - 5, hy + 7], [hx - 14, hy - 1], [hx - 21, hy - 9], [hx - 14, hy - 7], [hx - 17, hy - 15], [hx - 5, hy - 7]]);
    poly(g, C.coat, [[hx - 5, hy + 5], [hx - 13, hy - 3], [hx - 18, hy - 9], [hx - 12, hy - 8], [hx - 14, hy - 13], [hx - 5, hy - 7]]);
  }

  drawLeg(g, [hx + 1, hy + 3], r.nearLeg, true);

  // Coat body, open at the front over the shirt and belt.
  poly(g, C.coat, [[sx - 7, sy], [sx + 6, sy], [hx + 7, hy + 7], [hx - 7, hy + 7]]);
  poly(g, C.coatLo, [[sx - 7, sy], [sx - 4, sy], [hx - 4, hy + 7], [hx - 7, hy + 7]]);
  if (r.tail === 'down') {
    poly(g, C.coat, [[hx - 7, hy + 6], [hx + 2, hy + 6], [hx + 1, hy + 14], [hx - 8, hy + 14]]);
    poly(g, C.coatLo, [[hx - 7, hy + 6], [hx - 4, hy + 6], [hx - 5, hy + 14], [hx - 8, hy + 14]]);
  }
  poly(g, C.shirt, [[sx + 1, sy], [sx + 6, sy], [hx + 7, hy + 3], [hx + 2, hy + 3]]);
  poly(g, C.shirtLo, [[sx + 4, sy + 1], [sx + 6, sy], [hx + 7, hy + 3], [hx + 5, hy + 3]]);
  poly(g, C.shoe, [[hx + 2, hy + 3], [hx + 7, hy + 3], [hx + 7, hy + 5], [hx + 2, hy + 5]]); // belt
  limb(g, C.coatLine, [sx + 1, sy + 1], [hx + 2, hy + 6], 0.6); // lapel edge
  px(g, C.skinLo, sx - 2, sy - 3, 6, 4); // neck

  drawArm(g, [sx - 2, sy + 3], r.near, true);
  if (r.prop === 'thumb') {
    px(g, C.skin, r.near.hand[0] - 1, r.near.hand[1] - 7, 3, 5);
    px(g, C.skinHi, r.near.hand[0] - 1, r.near.hand[1] - 7, 1, 3);
  } else if (r.prop === 'phone') {
    px(g, C.shoe, r.near.hand[0] - 2, r.near.hand[1] - 13, 7, 12);
    px(g, C.cyanHi, r.near.hand[0] - 1, r.near.hand[1] - 12, 2, 9);
  }
  drawHead(g, r.head[0], r.head[1], r.look, goggles);
  g.setTransform(1, 0, 0, 1, 0, 0);
  outline(g, C.outline);
  return g;
}

/**
 * Draw Mr. Zorn with the top-left of his 14 x 30 collision box at logical x, y.
 * `goggles` puts the Safety Goggles on his face.
 */
export function drawZorn(ctx: Ctx, x: number, y: number, facing: -1 | 1, pose: ZornPose, frame = 0, goggles = false): void {
  const f = pose === 'run' ? frame & 3 : pose === 'idle' ? frame & 1 : 0;
  const s = sprite(`zorn:${pose}:${f}:${goggles ? 1 : 0}`, () => build(pose, f, goggles));
  put(ctx, s, x - PAD_X / ART, y - PAD_Y / ART, facing === -1);
}

/** The top of his head, as logical offsets from the box's top-left, for effects that sit on it. */
export function zornHead(facing: -1 | 1, pose: ZornPose, frame = 0): { x: number; y: number } {
  const r = rigFor(pose, frame);
  const hx = facing === 1 ? r.head[0] : BOX_W - r.head[0];
  return { x: hx / ART, y: (r.head[1] - 10) / ART };
}
