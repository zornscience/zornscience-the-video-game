// Mr. Zorn. The frames come from the sprite pack: an open white lab coat, blue
// polo, black trousers, a rounded bald head and a light goatee. Each gameplay
// frame is a 48 x 40 tile with the feet anchored at (24, 35); the collision
// box is 14 x 30, so the coat, fists and shoes may reach past it.
//
// The safety goggles are a small overlay fitted to the head of each frame.

import { C, rect, type Ctx } from './palette';
import { pack, type PackId } from './pack';
import { put1 } from './pix';

export type ZornPose = 'idle' | 'run' | 'rise' | 'fall' | 'hit' | 'thumb' | 'selfie' | 'lower';

const TILE_W = 48;
const ANCHOR = { x: 24, y: 35 };
const BOX = { w: 14, h: 30 };

function frameId(pose: ZornPose, frame: number): PackId {
  switch (pose) {
    case 'idle':
      return frame & 1 ? 'idle-1' : 'idle-0';
    case 'run':
      return (['run-0', 'run-1', 'run-2', 'run-3'] as const)[frame & 3]!;
    case 'lower':
      return 'selfie-lower';
    default:
      return pose;
  }
}

// Where the head is in each tile, facing right: left and right columns, top row, eye row.
const HEAD: Partial<Record<PackId, readonly [number, number, number, number]>> = {
  'idle-0': [20, 26, 5, 9],
  'idle-1': [21, 27, 5, 9],
  'run-0': [22, 29, 5, 10],
  'run-1': [22, 30, 6, 9],
  'run-2': [22, 29, 5, 10],
  'run-3': [23, 30, 5, 9],
  rise: [21, 28, 6, 10],
  fall: [21, 28, 5, 10],
  hit: [17, 25, 5, 9],
  thumb: [20, 27, 5, 9],
  selfie: [19, 26, 3, 6],
  'selfie-lower': [20, 27, 5, 9],
};

/**
 * Draw Mr. Zorn. x, y are the top-left of his 14 x 30 collision box, in
 * logical pixels. `goggles` adds the safety goggles to his face.
 */
export function drawZorn(ctx: Ctx, x: number, y: number, facing: -1 | 1, pose: ZornPose, frame = 0, goggles = false): void {
  const id = frameId(pose, frame);
  // The tile is mirrored about its foot anchor, which is its own centre line.
  const tx = Math.round(x) + BOX.w / 2 - ANCHOR.x;
  const ty = Math.round(y) + BOX.h - ANCHOR.y;
  put1(ctx, pack(id), tx, ty, facing === -1);
  if (!goggles) return;
  const [lo, hi, , eye] = HEAD[id]!;
  // A lens over the eyes at the front of the head, a strap round the back.
  const at = (col: number, w: number): number => (facing === 1 ? tx + col : tx + TILE_W - col - w);
  rect(ctx, C.strap, at(lo, hi - 4 - lo), ty + eye, hi - 4 - lo, 1);
  rect(ctx, C.cyanLo, at(hi - 4, 6), ty + eye - 1, 6, 3);
  rect(ctx, C.cyan, at(hi - 3, 4), ty + eye - 1, 4, 2);
  rect(ctx, C.cyanHi, at(hi - 1, 2), ty + eye - 1, 2, 1);
}

/** Offsets of the centre of the top of his head from the top-left of the collision box, in logical pixels. */
export function zornHead(facing: -1 | 1, pose: ZornPose, frame = 0): { x: number; y: number } {
  const [lo, hi, top] = HEAD[frameId(pose, frame)]!;
  const centre = (lo + hi + 1) / 2;
  const col = facing === 1 ? centre : TILE_W - centre;
  return { x: col + BOX.w / 2 - ANCHOR.x, y: top + BOX.h - ANCHOR.y };
}
