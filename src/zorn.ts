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

export type ZornPose = 'idle' | 'run' | 'sprint' | 'rise' | 'fall' | 'hit' | 'thumb' | 'selfie' | 'lower' | 'kick' | 'guard' | 'change';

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
    case 'kick':
    case 'guard':
    case 'change':
      return 'idle-0';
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

// The Lab poses used outside gameplay have no matching dobok frames.
function spriteId(pose: ZornPose, frame: number, dobok: boolean): PackId {
  if (pose === 'change') return (['dobok-change-0', 'dobok-change-1', 'dobok-change-2'] as const)[frame]!;
  const id = frameId(pose, frame);
  if (!dobok) return id;
  if (pose === 'kick') return frame === 0 ? 'dobok-chamber' : 'dobok-kick';
  if (pose === 'guard' || id === 'thumb' || id === 'selfie' || id === 'selfie-lower') return 'dobok-guard';
  return `dobok-${id}`;
}

const FIGHT_HEADS: Partial<Record<PackId, readonly [number, number, number, number]>> = {
  'dobok-chamber': [33, 50, 12, 21],
  'dobok-kick': [27, 44, 12, 21],
  'dobok-guard': [39, 55, 12, 21],
  'dobok-change-0': [40, 55, 28, 38],
  'dobok-change-1': [45, 61, 28, 38],
  'dobok-change-2': [42, 58, 28, 38],
};

function footAnchor(pose: ZornPose): number {
  return pose === 'change' ? 86 : ANCHOR.y;
}

/**
 * Draw Mr. Zorn. x, y are the top-left of his 20 x 58 collision box, in
 * logical pixels. `goggles` adds safety goggles and `rim` traces his sprite.
 * `dobok` draws him in his taekwondo dobok (Level 9's fight); only then is the 'kick' pose drawn as a kick.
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
  dobok = false,
): void {
  const id = spriteId(pose, frame, dobok);
  // The tile is mirrored about its foot anchor, which is its own centre line.
  const tx = Math.round(x) + BOX.w / 2 - ANCHOR.x;
  const ty = Math.round(y) + BOX.h - footAnchor(pose);
  const body = pack(id);
  const art = rim ? sprite(`zorn:rim:${id}:${rim}`, () => {
    const g = blank(body.width, body.height);
    g.drawImage(body, 0, 0);
    outline(g, rim);
    return g;
  }) : body;
  put1(ctx, art, tx, ty, facing === -1);
  if (!goggles) return;
  const [lo, hi, , eye] = FIGHT_HEADS[id] ?? HEAD[frameId(pose, frame)];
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
const GLOW_R = GLOW.length;
/** Offsets within the glow's reach, nearest first, each with its ring (rounded distance, 1 to GLOW_R). */
const GLOW_OFFSETS = (() => {
  const out: { dx: number; dy: number; ring: number }[] = [];
  for (let dy = -GLOW_R; dy <= GLOW_R; dy++) {
    for (let dx = -GLOW_R; dx <= GLOW_R; dx++) {
      const ring = Math.round(Math.hypot(dx, dy));
      if (ring >= 1 && ring <= GLOW_R) out.push({ dx, dy, ring });
    }
  }
  return out.sort((p, q) => p.ring - q.ring);
})();

/** The poses he can be drawn in during play, so the Coffee glow is built before it is first needed. */
export const PLAY_POSES: readonly [ZornPose, number][] = [
  ['idle', 0], ['idle', 1], ['run', 0], ['run', 1], ['run', 2], ['run', 3],
  ['sprint', 0], ['sprint', 1], ['sprint', 2], ['sprint', 3], ['rise', 0], ['fall', 0], ['hit', 0], ['thumb', 0],
];

function glowSprite(pose: ZornPose, frame: number, color: string, dobok = false) {
  const id = spriteId(pose, frame, dobok);
  return sprite(`zorn:glow:${id}:${color}`, () => {
    // One read-back of the frame, then one write: a few milliseconds, not a stamp per pixel.
    const body = pack(id);
    const w = body.width + GLOW_R * 2;
    const h = body.height + GLOW_R * 2;
    const g = blank(w, h);
    g.drawImage(body, GLOW_R, GLOW_R);
    const img = g.getImageData(0, 0, w, h);
    const d = img.data;
    const solid = new Uint8Array(w * h);
    for (let i = 0; i < solid.length; i++) solid[i] = d[i * 4 + 3]! > 0 ? 1 : 0;
    const r = parseInt(color.slice(1, 3), 16);
    const gr = parseInt(color.slice(3, 5), 16);
    const b = parseInt(color.slice(5, 7), 16);
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const i = py * w + px;
        d[i * 4 + 3] = 0;
        if (solid[i]) continue;
        for (const o of GLOW_OFFSETS) {
          const x = px + o.dx;
          const y = py + o.dy;
          if (x < 0 || y < 0 || x >= w || y >= h || !solid[y * w + x]) continue;
          d[i * 4] = r;
          d[i * 4 + 1] = gr;
          d[i * 4 + 2] = b;
          d[i * 4 + 3] = Math.round(GLOW[o.ring - 1]! * 255);
          break;
        }
      }
    }
    g.putImageData(img, 0, 0);
    return g;
  });
}

/** Build the Coffee glow for one pose now (see PLAY_POSES), so it is not built mid-sprint. */
export function warmZornGlow(color: string, pose: ZornPose, frame: number): void {
  glowSprite(pose, frame, color);
}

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
  dobok = false,
): void {
  if (alpha <= 0) return;
  const art = glowSprite(pose, frame, color, dobok);
  const tx = Math.round(x) + BOX.w / 2 - ANCHOR.x - GLOW_R;
  const ty = Math.round(y) + BOX.h - footAnchor(pose) - GLOW_R;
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
