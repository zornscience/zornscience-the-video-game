// Mr. Zorn's sprites: bald head, light goatee, blue polo, white lab coat,
// black trousers and shoes. Each pose is a short list of rectangles drawn
// once into a small off-screen canvas, outlined in dark so the white coat
// stays readable against windows and pale furniture, then stamped each frame.
//
// The figure is drawn facing right in a 14 x 30 box (the collision box). A
// few pixels of coat, arm, and nose may reach outside it.

import { C, type Ctx } from './palette';

export type ZornPose = 'idle' | 'run' | 'rise' | 'fall' | 'hit' | 'thumb' | 'selfie';

type Put = (color: string, x: number, y: number, w: number, h: number) => void;

const PAD_X = 7; // room around the box for arms, coat tail and outline
const PAD_Y = 5;
const SHEET_W = 14 + PAD_X * 2;
const SHEET_H = 30 + PAD_Y * 2;

const SKIN_SHADE = '#c98f69';
const PHONE = '#20242c';
const PHONE_GLOW = '#9fd8ff';

function head(put: Put, dx: number, dy: number, look: 'ahead' | 'up' | 'shut' = 'ahead'): void {
  // Bald, rounded, with a shine on top. Nose and goatee on the facing side.
  put(C.skin, 4 + dx, 0 + dy, 7, 1);
  put(C.skin, 3 + dx, 1 + dy, 9, 7);
  put(C.skin, 4 + dx, 8 + dy, 7, 1);
  put(C.skinLight, 5 + dx, 0 + dy, 4, 1);
  put(C.skinLight, 4 + dx, 1 + dy, 3, 2);
  put(SKIN_SHADE, 3 + dx, 4 + dy, 1, 2); // ear
  put(C.skin, 12 + dx, 4 + dy, 1, 2); // nose
  if (look === 'shut') put(C.outline, 8 + dx, 4 + dy, 3, 1);
  else put(C.outline, 9 + dx, (look === 'up' ? 2 : 3) + dy, 1, 2); // eye
  put(C.goatee, 8 + dx, 7 + dy, 4, 1); // goatee
  put(C.goatee, 9 + dx, 8 + dy, 2, 2);
}

function torso(put: Put, dx: number, dy: number, tail: 'down' | 'back' | 'up'): void {
  put(SKIN_SHADE, 6 + dx, 9 + dy, 3, 1); // neck
  // Coat body with the blue polo showing down the front.
  put(C.coat, 2 + dx, 10 + dy, 10, 11);
  put(C.coatShade, 2 + dx, 10 + dy, 2, 11);
  put(C.polo, 8 + dx, 10 + dy, 3, 7);
  put(C.coatShade, 7 + dx, 10 + dy, 1, 11); // open front edge
  put(C.coat, 11 + dx, 11 + dy, 1, 9);
  // Coat tail.
  if (tail === 'down') {
    put(C.coat, 2 + dx, 21 + dy, 6, 3);
    put(C.coatShade, 2 + dx, 21 + dy, 2, 3);
  } else if (tail === 'back') {
    put(C.coat, 0 + dx, 18 + dy, 4, 4);
    put(C.coat, -2 + dx, 20 + dy, 3, 3);
    put(C.coatShade, -2 + dx, 22 + dy, 5, 1);
    put(C.coat, 3 + dx, 21 + dy, 4, 2);
  } else {
    put(C.coat, -1 + dx, 15 + dy, 4, 4);
    put(C.coat, -3 + dx, 13 + dy, 3, 4);
    put(C.coatShade, -3 + dx, 13 + dy, 1, 4);
    put(C.coat, 3 + dx, 21 + dy, 4, 1);
  }
}

/** An arm as two short segments: sleeve from the shoulder, then the hand. */
function arm(put: Put, sx: number, sy: number, ex: number, ey: number, near: boolean): void {
  const sleeve = near ? C.coat : C.coatShade;
  const steps = Math.max(Math.abs(ex - sx), Math.abs(ey - sy), 1);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(sx + ((ex - sx) * i) / steps);
    const y = Math.round(sy + ((ey - sy) * i) / steps);
    put(sleeve, x, y, 3, 3);
  }
  if (near) put(C.coatShade, Math.min(sx, ex), Math.max(sy, ey) + 2, 1, 1);
  put(C.skin, ex + (ex >= sx ? 1 : 0), ey + (ey >= sy ? 2 : -1), 2, 2);
}

function leg(put: Put, hipX: number, kneeX: number, kneeY: number, footX: number, footY: number): void {
  // Thigh, shin, shoe. footY is the sole.
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    put(C.pants, Math.round(hipX + ((kneeX - hipX) * i) / steps), Math.round(21 + ((kneeY - 21) * i) / steps), 3, 2);
    put(C.pants, Math.round(kneeX + ((footX - kneeX) * i) / steps), Math.round(kneeY + ((footY - 3 - kneeY) * i) / steps), 3, 2);
  }
  put(C.shoe, footX, footY - 3, 5, 3);
  put('#3a4250', footX + 3, footY - 3, 2, 1); // a glint so black shoes read on the dark floor
}

function build(pose: ZornPose, frame: number, put: Put): void {
  switch (pose) {
    case 'idle': {
      const b = frame % 2; // breathing: the shoulders settle one pixel
      leg(put, 3, 3, 24, 2, 30);
      leg(put, 7, 7, 24, 7, 30);
      torso(put, 0, b, 'down');
      arm(put, 4, 11 + b, 4, 17 + b, true);
      head(put, 0, b);
      break;
    }
    case 'thumb': {
      leg(put, 3, 3, 24, 2, 30);
      leg(put, 7, 7, 24, 7, 30);
      torso(put, 0, 0, 'down');
      head(put, 0, 0, 'shut');
      // Arm out front, fist with the thumb up.
      arm(put, 9, 12, 13, 12, true);
      put(C.skin, 15, 11, 3, 3);
      put(C.skin, 15, 8, 2, 3);
      break;
    }
    case 'selfie': {
      leg(put, 3, 3, 24, 2, 30);
      leg(put, 7, 7, 24, 7, 30);
      torso(put, 0, 0, 'down');
      head(put, 0, 0, 'shut');
      // Arm up and out, phone held high.
      arm(put, 9, 11, 14, 5, true);
      put(PHONE, 15, 0, 4, 7);
      put(PHONE_GLOW, 15, 1, 1, 5);
      break;
    }
    case 'run': {
      const f = frame % 4;
      const up = f % 2 === 1 ? -1 : 0; // passing frames ride a pixel higher
      // Far arm first, so the body covers its shoulder.
      if (f === 0) arm(put, 8, 12 + up, 12, 15 + up, false);
      if (f === 2) arm(put, 4, 12 + up, 0, 14 + up, false);
      if (f === 0 || f === 2) {
        // Contact: one leg reaching forward, one pushing off behind.
        leg(put, 4, 2, 24, -2, 29);
        leg(put, 7, 10, 24, 10, 30);
      } else {
        // Passing: support leg under the body, the other knee coming through.
        leg(put, 5, 8, 23, 4, 27);
        leg(put, 6, 6, 25, 6, 30);
      }
      torso(put, 1, up, 'back');
      if (f === 0) arm(put, 5, 12 + up, 1, 15 + up, true);
      else if (f === 2) arm(put, 6, 12 + up, 10, 15 + up, true);
      else arm(put, 5, 12 + up, 5, 16 + up, true);
      head(put, 2, up);
      break;
    }
    case 'rise': {
      // Knees tucked, arms up and forward, coat streaming down.
      arm(put, 8, 11, 12, 7, false);
      leg(put, 4, 4, 24, 1, 28);
      leg(put, 7, 10, 23, 8, 27);
      torso(put, 0, 0, 'back');
      arm(put, 6, 11, 10, 6, true);
      head(put, 1, 0, 'up');
      break;
    }
    case 'fall': {
      // Legs reaching for the ground, arms out, coat lifting behind.
      arm(put, 8, 11, 13, 9, false);
      leg(put, 3, 2, 25, 0, 30);
      leg(put, 7, 9, 25, 9, 30);
      torso(put, 0, 0, 'up');
      arm(put, 4, 11, 0, 8, true);
      head(put, 1, 0);
      break;
    }
    case 'hit': {
      // Knocked back: arms flung up, feet off the ground.
      arm(put, 8, 11, 13, 6, false);
      leg(put, 4, 6, 24, 10, 27);
      leg(put, 7, 10, 23, 13, 25);
      torso(put, -1, 0, 'up');
      arm(put, 3, 11, -2, 6, true);
      head(put, -2, 0, 'shut');
      break;
    }
  }
}

const cache = new Map<string, HTMLCanvasElement>();

function sprite(pose: ZornPose, frame: number, facing: -1 | 1): HTMLCanvasElement {
  const key = `${pose}:${frame}:${facing}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = SHEET_W;
  canvas.height = SHEET_H;
  const g = canvas.getContext('2d')!;
  build(pose, frame, (color, x, y, w, h) => {
    g.fillStyle = color;
    const px = facing === 1 ? PAD_X + x : PAD_X + 14 - x - w;
    g.fillRect(px, PAD_Y + y, w, h);
  });
  // Dark outline: every empty pixel that touches a filled one.
  const img = g.getImageData(0, 0, SHEET_W, SHEET_H);
  const a = (x: number, y: number): number => (x < 0 || y < 0 || x >= SHEET_W || y >= SHEET_H ? 0 : img.data[(y * SHEET_W + x) * 4 + 3]!);
  g.fillStyle = C.outline;
  for (let y = 0; y < SHEET_H; y++) {
    for (let x = 0; x < SHEET_W; x++) {
      if (a(x, y) === 0 && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) g.fillRect(x, y, 1, 1);
    }
  }
  cache.set(key, canvas);
  return canvas;
}

/** Draw Mr. Zorn with the top-left of his 14 x 30 collision box at x, y. */
export function drawZorn(ctx: Ctx, x: number, y: number, facing: -1 | 1, pose: ZornPose, frame = 0): void {
  ctx.drawImage(sprite(pose, frame, facing), x - PAD_X, y - PAD_Y);
}

/** Where the top of his head is, for effects that sit on it. Offsets from the box's top-left. */
export function zornHead(facing: -1 | 1, pose: ZornPose): { x: number; y: number } {
  const dx = pose === 'run' ? 2 : pose === 'rise' || pose === 'fall' ? 1 : pose === 'hit' ? -2 : 0;
  const left = 3 + dx;
  return { x: facing === 1 ? left : 14 - left - 9, y: 0 };
}
