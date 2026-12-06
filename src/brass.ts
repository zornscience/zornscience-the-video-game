// The same mascot silhouette on the hall poster, in the gallery, and in the cutscenes.

import { pack } from './pack';
import { put1 } from './pix';
import type { Ctx } from './palette';

export const BRASS = {
  mid: '#c9a04a',
  light: '#ecd08a',
  dark: '#8a6a2c',
} as const;

/** The chest carries the same sealed plutonium capsule stolen from the demonstrator. */
export function brassman(ctx: Ctx, x: number, feetY: number, height: number, carrying: boolean): void {
  const art = pack(carrying ? 'intro-brass-running' : 'intro-brass-dormant');
  const scale = height / art.height;
  const top = feetY - height;
  put1(ctx, art, x, top, false, scale);
  if (carrying && height >= 95) {
    ctx.fillStyle = '#161b22';
    ctx.font = 'bold 6px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Pu', Math.round(x + 79 * scale), Math.round(top + 61 * scale));
  }
}
