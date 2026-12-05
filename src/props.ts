// Sprites for the things in play: furniture, atoms, pickups, vents, the cart,
// the attendance station and the exit. The bitmap art is the sprite pack's,
// fitted to the level's collision boxes where a box is a different size; the
// few pieces the pack has no art for are drawn here to the same pixel size.
//
// Every sprite in this file is at logical density. Stamp it with put1.

import type { AtomKind, SolidKind } from './level';
import { C, type Ctx } from './palette';
import { pack } from './pack';
import { blank, fitLines, limb, outline, poly, px, refit, sprite, type Sprite } from './pix';

/** How far a ledge's brackets hang below it, in logical px. */
export const BRACKET_DROP = 5;

function lines(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i);
}

function furnitureSprite(kind: SolidKind, w: number, h: number): Ctx {
  switch (kind) {
    case 'table': {
      // The open-leg lab table, 92 x 32 in the pack. Width changes come out of the plain middle of the top.
      const src = pack('lab-table');
      return refit(src, fitLines(src.width, w, [40]), fitLines(src.height, h, [20]));
    }
    case 'stool': {
      // The metal stool, widened into a bench the width of its collision box and shortened in the legs.
      const src = pack('stool');
      const cols = fitLines(18, w, [9]).map((c) => c + 3);
      return refit(src, cols, fitLines(src.height, h, [7, 17]));
    }
    case 'counter': {
      // The lower cabinet without its kick-board. Width changes come out of the two plain doors.
      const src = pack('cabinet-lower');
      return refit(src, fitLines(src.width, w, [36, 62]), fitLines(48, h, [30]));
    }
    case 'ledge': {
      // A wall shelf: the lab table's black worktop on two metal brackets.
      const src = pack('lab-table');
      const top = refit(src, fitLines(src.width, w, [40]), lines(8));
      const g = blank(w, h + BRACKET_DROP);
      g.drawImage(top.canvas, 0, 0);
      px(g, C.woodLo, 2, 8, w - 4, h - 9);
      px(g, C.outline, 2, h - 1, w - 4, 1);
      px(g, C.outline, 2, 8, 1, h - 9);
      px(g, C.outline, w - 3, 8, 1, h - 9);
      for (const bx of [8, w - 13]) {
        poly(g, C.steelLo, [[bx, h], [bx + 5, h], [bx + 1, h + BRACKET_DROP], [bx, h + BRACKET_DROP]]);
        px(g, C.outline, bx, h, 1, BRACKET_DROP);
      }
      return g;
    }
    case 'floor':
    case 'wall':
      return blank(1, 1);
  }
}

/** Furniture fitted to a w x h collision box, top-left at the box's top-left. */
export function furniture(kind: SolidKind, w: number, h: number): Sprite {
  return sprite(`solid:${kind}:${w}:${h}`, () => furnitureSprite(kind, w, h));
}

// ---- Atoms and pickups --------------------------------------------------------

/** Main-route atom: small and blue. Detour atom: larger and gold. Each has a dark edge so it reads on any wall. */
export function atom(kind: AtomKind): Sprite {
  return sprite(`atom:${kind}`, () => {
    const src = pack(kind === 'main' ? 'atom-main' : 'atom-bonus');
    const g = blank(src.width + 2, src.height + 2);
    g.drawImage(src, 1, 1);
    outline(g, kind === 'main' ? '#0d4a6b' : '#6b3d08');
    return g;
  });
}

export function goggles(): Sprite {
  return pack('goggles');
}

export function mug(): Sprite {
  return pack('coffee');
}

// ---- Vents ----------------------------------------------------------------------

export function grate(): Sprite {
  return pack('vent-grate');
}

export function wisps(): Sprite {
  return pack('vent-warning-wisps');
}

export const PLUME_FRAMES = 2;

/**
 * The active plume, w x h logical px. The pack's cloud is drawn over a solid
 * column of gas with a firm edge, so the whole rectangle that hurts is filled:
 * the drawn plume is exactly the damaging area, for the tall vent as well.
 */
export function plume(w: number, h: number, frame: number): Sprite {
  return sprite(`plume:${w}:${h}:${frame}`, () => {
    const cloud = pack('vent-active-plume');
    const g = blank(w, h);
    px(g, '#b7e85a', 0, 0, w, h);
    const dx = Math.round((w - cloud.width) / 2);
    const flip = frame === 1;
    const stamp = (y: number): void => {
      if (flip) {
        g.save();
        g.translate(w, 0);
        g.scale(-1, 1);
      }
      g.drawImage(cloud, dx, y);
      if (flip) g.restore();
    };
    // Clouds stacked from the top down; the lowest is drawn last, so each one's crown covers the stem above it.
    for (let y = (h - cloud.height) % 40; y <= h - cloud.height; y += 40) stamp(y);
    // A firm dark edge, so the limit of the danger is a line that survives without colour.
    px(g, '#1d5a16', 0, 0, 2, h);
    px(g, '#1d5a16', w - 2, 0, 2, h);
    px(g, '#1d5a16', 0, 0, w, 2);
    return g;
  });
}

/** A hollow "^" as wide as a plume, with a dark edge. */
export function chevron(): Sprite {
  return sprite('chevron', () => {
    const g = blank(26, 12);
    limb(g, C.warn, [3, 9], [13, 3], 1.4);
    limb(g, C.warn, [13, 3], [23, 9], 1.4);
    outline(g, C.warnEdge);
    return g;
  });
}

// ---- Runaway Projector ------------------------------------------------------------

export type CartPose = 'roll' | 'warn' | 'charge' | 'recover';

/** The cart, facing right; flip it for left. Stand it on the floor, centred on its collision box. */
export function cart(pose: CartPose): Sprite {
  return pack(`projector-${pose}`);
}

// ---- Checkpoint and exit -----------------------------------------------------------

/** The attendance station: a post with a clipboard and a lamp. The post stands 16 px in from the sprite's left edge. */
export function station(stamped: boolean): Sprite {
  return sprite(`station:${stamped ? 1 : 0}`, () => {
    const g = blank(32, 74);
    g.translate(1, 1);
    px(g, C.steelLo, 14, 28, 3, 43);
    px(g, C.steelHi, 14, 28, 1, 43);
    px(g, C.steelLo, 8, 70, 14, 2);
    px(g, C.steelHi, 8, 70, 14, 1);
    px(g, C.woodLo, 3, 9, 24, 21);
    px(g, C.paper, 4, 11, 22, 18);
    for (let i = 0; i < 4; i++) px(g, C.paperLine, 7, 15 + i * 4, 16, 1);
    px(g, C.steel, 10, 6, 10, 5);
    px(g, C.steelHi, 10, 6, 10, 1);
    px(g, C.steelDark, 11, 1, 8, 6);
    px(g, stamped ? C.stamp : C.steelLo, 12, 2, 6, 4);
    if (stamped) {
      limb(g, C.stamp, [8, 20], [12, 25], 1.2);
      limb(g, C.stamp, [12, 25], [23, 14], 1.2);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    outline(g, C.outline);
    return g;
  });
}

/** An open doorway into the blue-locker hall, in a wooden frame. The opening is w x h logical and starts 6 px in. */
export function door(w: number, h: number): Sprite {
  return sprite(`door:${w}:${h}`, () => {
    const g = blank(w + 12, h + 7);
    px(g, C.exitFrame, 1, 1, w + 10, h + 5);
    px(g, C.woodHi, 1, 1, w + 10, 1);
    px(g, C.woodLo, 1, 1, 2, h + 5);
    px(g, C.exitDark, 6, 6, w, h);
    // Lockers down the hall, and light on the floor.
    for (let i = 0; i < 3; i++) {
      px(g, C.exitHall, 8 + i * 8, 10, 6, h - 10);
      px(g, C.winFrameHi, 8 + i * 8, 10, 6, 1);
      px(g, C.exitDark, 10 + i * 8, 14, 3, 1);
      px(g, C.steel, 12 + i * 8, 25, 1, 3);
    }
    px(g, C.winFrame, 6, h, w, 6);
    px(g, C.winFrameHi, 6, h, w, 1);
    outline(g, C.outline);
    return g;
  });
}
