// Opening-only sprites are packed at logical pixel density. Each cell has its
// own bottom-center anchor at the floor, edge of a prop, or a character's feet.
import { pack, type PackId } from './pack';
import type { Ctx } from './palette';
import { put1 } from './pix';

export function openingSprite(ctx: Ctx, id: Extract<PackId, `opening-${string}`>, cx: number, bottom: number, flip = false): void {
  const art = pack(id);
  put1(ctx, art, cx - art.width / 2, bottom - art.height, flip);
}
