// The shared pack's painted frames: the Staticling, the ceiling tile it breaks
// through, the portal it drops out of and the protein bar. The frames are cut
// by scripts/cut-shared.py at art density and placed here by their anchors.

import { pack, type PackId } from './pack';
import type { Ctx } from './palette';
import { ART } from './pix';
import { SHARED_ANCHORS } from './sharedpack';

export type StaticFrame = 'walk-a' | 'walk-b' | 'fall-a' | 'fall-b' | 'land' | 'smug' | 'out' | 'out-sparks';

/** The walking frame for this tick. */
export function staticWalk(tick: number, every = 8): StaticFrame {
  return Math.floor(tick / every) % 2 ? 'walk-b' : 'walk-a';
}

/**
 * Draw a shared-pack frame with its anchor at (ax, ay). The art faces right;
 * flip mirrors it about the anchor. scale draws it larger or smaller.
 */
function drawAnchored(ctx: Ctx, id: PackId, anchor: { x: number; y: number }, ax: number, ay: number, flip: boolean, scale: number): void {
  const s = pack(id);
  const w = (s.width / ART) * scale;
  const h = (s.height / ART) * scale;
  const left = flip ? ax - (w - anchor.x * scale) : ax - anchor.x * scale;
  const x = Math.round(left * ART) / ART;
  const y = Math.round((ay - anchor.y * scale) * ART) / ART;
  if (flip) {
    ctx.save();
    ctx.translate(x + w, y);
    ctx.scale(-1, 1);
    ctx.drawImage(s, 0, 0, w, h);
    ctx.restore();
  } else ctx.drawImage(s, x, y, w, h);
}

/** A Staticling with the middle of its body at cx and its feet on `feet`. Faces right unless flipped. */
export function drawStaticArt(ctx: Ctx, frame: StaticFrame, cx: number, feet: number, flip = false, scale = 1): void {
  drawAnchored(ctx, `staticling-${frame}`, SHARED_ANCHORS.staticling, cx, feet, flip, scale);
}

/** How tall a walking Staticling is drawn, spikes to feet, in logical px. */
export const STATIC_ART_HEIGHT = 22;

export type TileFrame = 'intact' | 'cracked' | 'hinged' | 'empty';

/** A ceiling grid cell, centred on cx, with the top of its rails on `top`. */
export function drawTileArt(ctx: Ctx, frame: TileFrame, cx: number, top: number): void {
  drawAnchored(ctx, `tile-${frame}`, SHARED_ANCHORS.tile, cx, top, false, 1);
}

export type PortalFrame = 'slit' | 'half' | 'open-a' | 'open-b' | 'collapse';

/** The static portal, centred on (cx, cy). */
export function drawPortalArt(ctx: Ctx, frame: PortalFrame, cx: number, cy: number): void {
  drawAnchored(ctx, `portal-${frame}`, SHARED_ANCHORS.portal, cx, cy, false, 1);
}

/** The protein bar, centred on (cx, cy). It shimmers for a moment every couple of seconds. */
export function drawProteinArt(ctx: Ctx, cx: number, cy: number, tick: number): void {
  drawAnchored(ctx, tick % 120 < 8 ? 'protein-shimmer' : 'protein-rest', SHARED_ANCHORS.protein, cx, cy, false, 1);
}
