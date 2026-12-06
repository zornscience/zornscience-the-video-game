// The Brassman, drawn from rectangles so it can be any size: in the cutscenes,
// and on the school's BRASSMEN poster in the locker hall.

import { C, rect, type Ctx } from './palette';

export const BRASS = {
  mid: '#c9a04a',
  light: '#ecd08a',
  dark: '#8a6a2c',
  patina: '#4f9a86',
  red: '#d8574b',
} as const;

/** The Brassman: stocky cast-brass statue, bell shoulders, big boots, a round recess in the chest. */
export function brassman(ctx: Ctx, x: number, feetY: number, s: number, withDial: boolean, stride: number): void {
  const u = (n: number): number => n * s;
  const y = feetY - u(34);
  // Outline block.
  rect(ctx, C.outline, x - u(1), y + u(7), u(24), u(27));
  rect(ctx, C.outline, x + u(6), y - u(1), u(10), u(9));
  // Boots.
  rect(ctx, BRASS.dark, x + u(1) + stride, y + u(28), u(9), u(6));
  rect(ctx, BRASS.dark, x + u(12) - stride, y + u(28), u(9), u(6));
  rect(ctx, BRASS.light, x + u(1) + stride, y + u(28), u(9), u(1));
  rect(ctx, BRASS.light, x + u(12) - stride, y + u(28), u(9), u(1));
  // Legs and chest.
  rect(ctx, BRASS.mid, x + u(3), y + u(22), u(6), u(6));
  rect(ctx, BRASS.mid, x + u(13), y + u(22), u(6), u(6));
  rect(ctx, BRASS.mid, x + u(2), y + u(10), u(18), u(12));
  rect(ctx, BRASS.light, x + u(2), y + u(10), u(18), u(1));
  // Bell shoulders.
  rect(ctx, BRASS.mid, x, y + u(8), u(6), u(7));
  rect(ctx, BRASS.mid, x + u(16), y + u(8), u(6), u(7));
  rect(ctx, BRASS.dark, x, y + u(14), u(6), u(1));
  rect(ctx, BRASS.dark, x + u(16), y + u(14), u(6), u(1));
  // Head.
  rect(ctx, BRASS.mid, x + u(7), y, u(8), u(8));
  rect(ctx, BRASS.dark, x + u(7), y + u(3), u(8), u(1));
  rect(ctx, C.outline, x + u(12), y + u(4), u(1), u(1));
  // Rivets and patina.
  ctx.fillStyle = BRASS.dark;
  for (const [rx, ry] of [[3, 12], [18, 12], [3, 20], [18, 20]] as const) ctx.fillRect(x + u(rx), y + u(ry), u(1), u(1));
  rect(ctx, BRASS.patina, x + u(4), y + u(16), u(3), u(2));
  rect(ctx, BRASS.patina, x + u(15), y + u(24), u(3), u(2));
  rect(ctx, BRASS.patina, x + u(8), y + u(1), u(2), u(1));
  // Badge recess, holding the Return Dial once it has it.
  rect(ctx, C.outline, x + u(8), y + u(12), u(6), u(6));
  if (withDial) {
    rect(ctx, C.paper, x + u(9), y + u(13), u(4), u(4));
    rect(ctx, BRASS.red, x + u(10), y + u(14), u(2), u(2));
  }
}
