// Mr. Zorn: an open white lab coat, blue polo, black trousers, a rounded bald
// head and a light goatee. He stands 60 px tall in play. Each gameplay frame
// is a 96 x 80 tile with the feet anchored at (48, 70); the collision box is
// 20 x 58, so the coat, fists and shoes may reach past it.
//
// The run and Coffee sprint have separate four-frame cycles. Goggles and
// the autofocus sparkle follow the corresponding head coordinates below.

import { C, rect, type Ctx } from './palette';
import { pack, type PackId } from './pack';
import { blank, outline, put1, sprite } from './pix';

export type ZornPose = 'idle' | 'run' | 'sprint' | 'rise' | 'fall' | 'hit' | 'thumb' | 'selfie' | 'lower';

const TILE_W = 96;
const ANCHOR = { x: 48, y: 70 };
const BOX = { w: 20, h: 58 };

function frameId(pose: ZornPose, frame: number): keyof typeof HEAD {
  switch (pose) {
    case 'idle':
      return frame & 1 ? 'idle-1' : 'idle-0';
    case 'run':
      return (['run-0', 'run-1', 'run-2', 'run-3'] as const)[frame & 3]!;
    case 'sprint':
      return (['sprint-0', 'sprint-1', 'sprint-2', 'sprint-3'] as const)[frame & 3]!;
    case 'lower':
      return 'selfie-lower';
    default:
      return pose;
  }
}

// Where the head is in each tile, facing right: left and right columns, top row, eye row.
const HEAD = {
  'idle-0': [38, 54, 10, 19],
  'idle-1': [38, 54, 11, 20],
  'run-0': [46, 63, 11, 21],
  'run-1': [48, 65, 12, 22],
  'run-2': [46, 63, 11, 21],
  'run-3': [47, 63, 12, 22],
  rise: [45, 62, 10, 20],
  fall: [41, 57, 11, 21],
  hit: [25, 42, 11, 19],
  thumb: [38, 55, 10, 19],
  selfie: [37, 54, 8, 17],
  'selfie-lower': [40, 56, 10, 20],
  'sprint-0': [54, 71, 18, 28],
  'sprint-1': [56, 73, 18, 28],
  'sprint-2': [56, 73, 18, 28],
  'sprint-3': [58, 76, 18, 28],
} as const satisfies Partial<Record<PackId, readonly [number, number, number, number]>>;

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
  const body = pack(id);
  const art = rim ? sprite(`zorn:rim:${id}:${rim}`, () => {
    const g = blank(body.width, body.height);
    g.drawImage(body, 0, 0);
    outline(g, rim);
    return g;
  }) : body;
  put1(ctx, art, tx, ty, facing === -1);
  if (!goggles) return;
  const [lo, hi, , eye] = HEAD[id];
  // A lens over the eyes at the front of the head, a strap round the back.
  const at = (col: number, w: number): number => (facing === 1 ? tx + col : tx + TILE_W - col - w);
  const strap = hi - 8 - lo;
  rect(ctx, C.outline, at(lo + 1, strap), ty + eye - 1, strap, 3);
  rect(ctx, C.strap, at(lo + 1, strap), ty + eye, strap, 1);
  rect(ctx, C.outline, at(hi - 8, 11), ty + eye - 3, 11, 7);
  rect(ctx, C.cyanLo, at(hi - 7, 9), ty + eye - 2, 9, 5);
  rect(ctx, C.cyan, at(hi - 6, 7), ty + eye - 2, 7, 4);
  rect(ctx, C.cyanHi, at(hi - 3, 3), ty + eye - 2, 3, 2);
}

/** How far the Coffee glow reaches past his outline, in logical pixels, and its opacity at each step out. */
const GLOW = [0.9, 0.6, 0.34, 0.14];

/**
 * A soft stepped halo around Mr. Zorn's outline, drawn behind him while the
 * Coffee lasts. Same position arguments as drawZorn; `alpha` scales it.
 */
export function drawZornGlow(
  ctx: Ctx,
  x: number,
  y: number,
  facing: -1 | 1,
  pose: ZornPose,
  frame: number,
  color: string,
  alpha: number,
): void {
  if (alpha <= 0) return;
  const id = frameId(pose, frame);
  const r = GLOW.length;
  const art = sprite(`zorn:glow:${id}:${color}`, () => {
    const body = pack(id);
    const w = body.width + r * 2;
    const h = body.height + r * 2;
    const g = blank(w, h);
    g.drawImage(body, r, r);
    const src = g.getImageData(0, 0, w, h).data;
    const solid = (px: number, py: number): boolean => px >= 0 && py >= 0 && px < w && py < h && src[(py * w + px) * 4 + 3]! > 0;
    g.clearRect(0, 0, w, h);
    g.fillStyle = color;
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        if (solid(px, py)) continue;
        // Nearest drawn pixel within r, by a rounded distance: the halo steps out in rings.
        let d = r + 1;
        for (let oy = -r; oy <= r && d > 1; oy++) {
          for (let ox = -r; ox <= r; ox++) {
            const dd = Math.round(Math.hypot(ox, oy));
            if (dd >= 1 && dd < d && solid(px + ox, py + oy)) d = dd;
          }
        }
        if (d > r) continue;
        g.globalAlpha = GLOW[d - 1]!;
        g.fillRect(px, py, 1, 1);
      }
    }
    g.globalAlpha = 1;
    return g;
  });
  const tx = Math.round(x) + BOX.w / 2 - ANCHOR.x - r;
  const ty = Math.round(y) + BOX.h - ANCHOR.y - r;
  const was = ctx.globalAlpha;
  ctx.globalAlpha = was * Math.min(1, alpha);
  put1(ctx, art, tx, ty, facing === -1);
  ctx.globalAlpha = was;
}

/** Offsets of the centre of the top of his head from the top-left of the collision box, in logical pixels. */
export function zornHead(facing: -1 | 1, pose: ZornPose, frame = 0): { x: number; y: number } {
  const [lo, hi, top] = HEAD[frameId(pose, frame)];
  const centre = (lo + hi + 1) / 2;
  const col = facing === 1 ? centre : TILE_W - centre;
  return { x: col + BOX.w / 2 - ANCHOR.x, y: top + BOX.h - ANCHOR.y };
}
