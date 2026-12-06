// Mr. Zorn: an open white lab coat, blue polo, black trousers, a rounded bald
// head and a light goatee. He stands 60 px tall in play. Each gameplay frame
// is a 96 x 80 tile with the feet anchored at (48, 70); the collision box is
// 20 x 58, so the coat, fists and shoes may reach past it.
//
// The sprite pack draws him at 30 px and, for close shots, at 90 px, so the
// 60 px sheet is a stand-in built from those frames: the standing, jumping and
// selfie frames are the close shots at two thirds, and the running, falling,
// hit and thumbs-up frames are the 30 px ones at twice the size with a dark
// edge added. They are softer than drawn frames would be.
//
// The safety goggles are a small overlay fitted to the head of each frame.

import { C, rect, type Ctx } from './palette';
import { pack, type PackId } from './pack';
import { blank, outline, put1, sprite, type Sprite } from './pix';

export type ZornPose = 'idle' | 'run' | 'sprint' | 'rise' | 'fall' | 'hit' | 'thumb' | 'selfie' | 'lower';

const TILE_W = 96;
const ANCHOR = { x: 48, y: 70 };
const BOX = { w: 20, h: 58 };

function frameId(pose: ZornPose, frame: number): PackId {
  switch (pose) {
    case 'idle':
      return frame & 1 ? 'idle-1' : 'idle-0';
    case 'run':
    case 'sprint':
      return (['run-0', 'run-1', 'run-2', 'run-3'] as const)[frame & 3]!;
    case 'lower':
      return 'selfie-lower';
    default:
      return pose;
  }
}

// The Hall Pass sprint has no drawn frames yet. As a stand-in, each run frame
// is leaned forward: every band of rows is shifted a little further toward the
// front the higher it is, with the feet left where they were.
const LEAN_BAND = 6; // rows per one-pixel step
const LEAN_MAX = 7;

function leanAt(row: number): number {
  return Math.max(0, Math.min(LEAN_MAX, Math.floor((ANCHOR.y - 8 - row) / LEAN_BAND)));
}

function leaned(id: PackId): Sprite {
  return sprite(`zorn:lean:${id}`, () => {
    const src = pack(id);
    const g = blank(src.width, src.height);
    for (let row = 0; row < src.height; row++) g.drawImage(src, 0, row, src.width, 1, leanAt(row), row, src.width, 1);
    return g;
  });
}

// Where the head is in each tile, facing right: left and right columns, top row, eye row.
const HEAD: Partial<Record<PackId, readonly [number, number, number, number]>> = {
  'idle-0': [41, 54, 10, 18],
  'idle-1': [41, 54, 11, 19],
  'run-0': [44, 59, 10, 20],
  'run-1': [44, 61, 12, 19],
  'run-2': [44, 59, 10, 20],
  'run-3': [46, 61, 10, 19],
  rise: [43, 58, 10, 19],
  fall: [41, 59, 9, 20],
  hit: [33, 52, 9, 18],
  thumb: [40, 57, 9, 19],
  selfie: [37, 53, 5, 13],
  'selfie-lower': [41, 56, 10, 19],
};

/**
 * Draw Mr. Zorn. x, y are the top-left of his 20 x 58 collision box, in
 * logical pixels. `goggles` adds safety goggles and `rim` traces his sprite.
 */
export function drawZorn(
  ctx: Ctx,
  x: number,
  y: number,
  facing: -1 | 1,
  pose: ZornPose,
  frame = 0,
  goggles = false,
  rim?: string,
): void {
  const id = frameId(pose, frame);
  // The tile is mirrored about its foot anchor, which is its own centre line.
  const tx = Math.round(x) + BOX.w / 2 - ANCHOR.x;
  const ty = Math.round(y) + BOX.h - ANCHOR.y;
  const sprinting = pose === 'sprint';
  const body = sprinting ? leaned(id) : pack(id);
  const art = rim ? sprite(`zorn:rim:${id}:${sprinting}:${rim}`, () => {
    const g = blank(body.width, body.height);
    g.drawImage(body, 0, 0);
    outline(g, rim);
    return g;
  }) : body;
  put1(ctx, art, tx, ty, facing === -1);
  if (!goggles) return;
  const [lo, hi, , eye] = HEAD[id]!;
  // A lens over the eyes at the front of the head, a strap round the back.
  const lean = sprinting ? leanAt(eye) : 0;
  const at = (col: number, w: number): number => (facing === 1 ? tx + col + lean : tx + TILE_W - col - lean - w);
  const strap = hi - 8 - lo;
  rect(ctx, C.outline, at(lo + 1, strap), ty + eye - 1, strap, 3);
  rect(ctx, C.strap, at(lo + 1, strap), ty + eye, strap, 1);
  rect(ctx, C.outline, at(hi - 8, 11), ty + eye - 3, 11, 7);
  rect(ctx, C.cyanLo, at(hi - 7, 9), ty + eye - 2, 9, 5);
  rect(ctx, C.cyan, at(hi - 6, 7), ty + eye - 2, 7, 4);
  rect(ctx, C.cyanHi, at(hi - 3, 3), ty + eye - 2, 3, 2);
}

/** Offsets of the centre of the top of his head from the top-left of the collision box, in logical pixels. */
export function zornHead(facing: -1 | 1, pose: ZornPose, frame = 0): { x: number; y: number } {
  const [lo, hi, top] = HEAD[frameId(pose, frame)]!;
  const centre = (lo + hi + 1) / 2 + (pose === 'sprint' ? leanAt(top) : 0);
  const col = facing === 1 ? centre : TILE_W - centre;
  return { x: col + BOX.w / 2 - ANCHOR.x, y: top + BOX.h - ANCHOR.y };
}
