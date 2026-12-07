// Sprites for the things in play: furniture, atoms, pickups, vents, the cart,
// the attendance station and the exit. The bitmap art is the sprite pack's,
// fitted to the level's collision boxes where a box is a different size; the
// few pieces the pack has no art for are drawn here to the same pixel size.
//
// Every sprite in this file is at logical density. Stamp it with put1.

import type { AtomKind, SolidKind, StaticlingThrow } from './level';
import { C, type Ctx } from './palette';
import { pack } from './pack';
import { blank, ell, fitLines, limb, outline, poly, px, refit, sprite, type Sprite } from './pix';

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
    case 'bench': {
      // The pack's hall bench. Its frame is one pixel bigger all round than the seat he stands on (see drawSolid).
      const src = pack('hall-bench');
      const g = blank(src.width, src.height);
      g.drawImage(src, 0, 0);
      return g;
    }
    case 'bin': {
      // A lidded steel recycling bin.
      const g = blank(w, h);
      px(g, C.steelLo, 3, 5, w - 6, h - 6);
      px(g, C.steel, 5, 5, w - 12, h - 6);
      px(g, C.steelHi, 5, 5, 2, h - 6);
      px(g, C.steelDark, 3, 12, w - 6, 1);
      px(g, C.steelDark, 3, h - 6, w - 6, 1);
      // The recycling mark: three small arrows as a triangle of dots.
      px(g, C.exitSign, w / 2 - 1, 16, 2, 2);
      px(g, C.exitSign, w / 2 - 4, 21, 2, 2);
      px(g, C.exitSign, w / 2 + 2, 21, 2, 2);
      px(g, C.steelDark, 1, 1, w - 2, 4);
      px(g, C.lip, 1, 1, w - 2, 1);
      outline(g, C.outline);
      return g;
    }
    case 'case': {
      // A trophy case: a wooden cabinet with a glass front.
      const g = blank(w, h);
      px(g, C.woodLo, 1, 1, w - 2, h - 2);
      px(g, C.wood, 1, 1, w - 2, 5);
      px(g, C.lip, 1, 1, w - 2, 1);
      px(g, C.woodDark, 1, h - 6, w - 2, 5);
      px(g, C.exitDark, 4, 8, w - 8, h - 16);
      px(g, C.blindC, 5, 9, w - 10, h - 18);
      px(g, C.blindA, 5, 9, w - 10, 2);
      px(g, C.woodDark, 5, 9 + Math.floor((h - 18) / 2), w - 10, 1); // the shelf inside
      // Trophies on both shelves.
      const shelf = 9 + Math.floor((h - 18) / 2);
      for (let x = 10, i = 0; x < w - 12; x += 13, i++) {
        const base = i % 2 === 0 ? shelf : h - 10;
        px(g, C.goldLo, x + 1, base - 2, 4, 2);
        px(g, C.gold, x + 2, base - 5, 2, 3);
        px(g, C.gold, x, base - 9, 6, 4);
        px(g, C.goldHi, x + 1, base - 9, 1, 3);
      }
      px(g, C.skyHi, 7, 11, 1, h - 24); // a glint on the glass
      outline(g, C.outline);
      return g;
    }
    case 'floor':
    case 'wall':
    case 'locker': // drawn with its door, by drawLocker in render.ts
    case 'planter': // the galleria's furniture and stonework are drawn by galleriaart.ts
    case 'pedestal':
    case 'deck':
    case 'barrier':
    case 'belt': // the cafeteria's machines and furniture are drawn by lunchart.ts
    case 'steel':
    case 'cabinet':
    case 'stack':
    case 'copier': // the staff office's furniture is drawn by officeart.ts
    case 'filer':
    case 'launcher': // the gymnasium's launchers are drawn by gymart.ts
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

/** The active plume, w x h logical px, with the sprite pack's transparent cloud silhouette. */
export function plume(w: number, h: number, frame: number): Sprite {
  return sprite(`plume:${w}:${h}:${frame}`, () => {
    const cloud = pack('vent-active-plume');
    const g = blank(w, h);
    const cloudHeight = Math.min(h, cloud.height);
    if (frame === 1) {
      g.translate(w, 0);
      g.scale(-1, 1);
    }
    // Overlap the upper clouds with the next crown so tall vents have a continuous plume.
    const base = h - cloudHeight;
    for (let y = 0; y < base; y += 40) g.drawImage(cloud, 0, y, w, cloudHeight);
    g.drawImage(cloud, 0, base, w, cloudHeight);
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

/** A right-pointing chevron for the projector's charge lane. */
export function chargeMark(warning: boolean): Sprite {
  return sprite(`charge-mark:${warning}`, () => {
    const g = blank(14, 22);
    const color = warning ? C.warn : C.white;
    limb(g, color, [3, 3], [11, 11], 1.5);
    limb(g, color, [11, 11], [3, 19], 1.5);
    outline(g, warning ? C.warnEdge : C.redLo);
    return g;
  });
}

// ---- Bunsen burner, Staticling, spill ----------------------------------------------
// The pack has no art for these three yet. They are drawn here at the pack's
// pixel size as stand-ins, each with a dark edge so its limit reads without colour.

/** The burner itself: a base, a tube and a gas tap. 12 x 9, standing on its surface, centred on the flame. */
export function burner(): Sprite {
  return sprite('burner', () => {
    const g = blank(12, 9);
    px(g, C.steelDark, 1, 6, 10, 2);
    px(g, C.steelHi, 1, 6, 10, 1);
    px(g, C.steelLo, 4, 1, 4, 5);
    px(g, C.steelHi, 4, 1, 1, 5);
    px(g, C.redLo, 8, 4, 2, 1);
    outline(g, C.outline);
    return g;
  });
}

/** The small blue flame that warns. 6 x 8; two frames. */
export function pilot(frame: number): Sprite {
  return sprite(`pilot:${frame}`, () => {
    const g = blank(6, 8);
    poly(g, C.strap, [[1, 7], [3, frame ? 1 : 2], [5, 7]]);
    px(g, C.cyanHi, 2, 5, 2, 2);
    outline(g, C.exitDark);
    return g;
  });
}

/** A small hollow "^", as wide as the flame. */
export function flameMark(): Sprite {
  return sprite('flameMark', () => {
    const g = blank(12, 7);
    limb(g, C.warn, [2, 5], [6, 2], 0.9);
    limb(g, C.warn, [6, 2], [10, 5], 0.9);
    outline(g, C.warnEdge);
    return g;
  });
}

export const FLAME_FRAMES = 2;

/** The lit flame, w x h, with a flickering tip and a blue base. */
export function flame(w: number, h: number, frame: number): Sprite {
  return sprite(`flame:${w}:${h}:${frame}`, () => {
    const g = blank(w, h);
    const mid = w / 2;
    const tip = mid + (frame === 0 ? -1 : 1);
    poly(g, C.warm, [
      [tip, 1], [tip + 1, 1], [mid + 2, h * 0.28],
      [w - 2, h * 0.53], [w - 1, h * 0.8], [w - 2, h - 1],
      [2, h - 1], [1, h * 0.8], [2, h * 0.53], [mid - 2, h * 0.28],
    ]);
    // Keep all the interior colors inside the pixel silhouette.
    g.globalCompositeOperation = 'source-atop';
    for (let y = 4; y < h - 4; y++) {
      const lean = Math.round(Math.sin((y + frame * 5) / 4) * 1.2);
      const half = y < 10 ? 1 : 2;
      px(g, C.gold, mid - half + lean, y, half * 2, 1);
      if (y > 12) px(g, C.goldHi, mid - 1 + lean, y, 2, 1);
    }
    px(g, C.strap, 2, h - 5, w - 4, 4);
    px(g, C.cyanHi, 3, h - 3, w - 6, 2);
    g.globalCompositeOperation = 'source-over';
    outline(g, C.redLo);
    return g;
  });
}

/**
 * A Staticling: a ball of static with spikes, eyes and feet. 24 x 20;
 * its 18 x 16 body box starts 3 px in and 4 px down. Two walking frames.
 */
export function staticling(frame: number): Sprite {
  return sprite(`staticling:${frame}`, () => {
    const g = blank(24, 20);
    const j = frame ? 1 : 0;
    // Spikes first, then the body over their roots.
    for (const [ax, ay, bx, by, cx, cy] of [
      [6, 8, 8 + j, 1, 11, 7],
      [12, 7, 15 - j, 1, 17, 8],
      [4, 10, 1, 6 + j, 7, 8],
      [19, 10, 22, 6 + j, 16, 8],
      [4, 14, 1, 15 - j, 5, 11],
      [19, 14, 22, 15 - j, 18, 11],
    ] as const) {
      poly(g, C.gold, [[ax, ay], [bx, by], [cx, cy]]);
    }
    ell(g, C.gold, 12, 12, 8, 6.2);
    ell(g, C.goldHi, 11, 10.5, 5.5, 3.6);
    px(g, C.eye, 8, 10, 2, 4);
    px(g, C.eye, 14, 10, 2, 4);
    px(g, C.white, 8, 10, 1, 1);
    px(g, C.white, 14, 10, 1, 1);
    px(g, C.goldLo, 10, 15, 4, 1);
    px(g, C.goldLo, 6 + j, 18, 4, 1);
    px(g, C.goldLo, 14 - j, 18, 4, 1);
    outline(g, C.outline);
    return g;
  });
}

/** The prop is drawn at its actual flight size, with a transparent silhouette. */
export function staticlingProp(kind: StaticlingThrow): Sprite {
  return sprite(`staticling:prop:${kind}`, () => {
    const g = blank(kind === 'stopper' ? 10 : 16, 8);
    if (kind === 'stopper') {
      poly(g, C.outline, [[2, 0], [8, 0], [10, 6], [8, 8], [1, 8], [0, 6]]);
      px(g, C.steel, 2, 1, 6, 2);
      px(g, C.steelDark, 2, 3, 7, 3);
      px(g, C.steelHi, 3, 2, 2, 1);
    } else {
      poly(g, C.outline, [[0, 0], [16, 4], [7, 6], [4, 8], [4, 5]]);
      poly(g, C.white, [[2, 1], [13, 4], [5, 5]]);
      poly(g, C.sky, [[6, 5], [12, 4], [5, 7]]);
      px(g, C.inkRed, 5, 3, 3, 1);
    }
    return g;
  });
}

/** Holds the next throw above its head, then gives a smug wave. Faces right. */
export function staticlingAct(kind: StaticlingThrow, windup: boolean): Sprite {
  return sprite(`staticling:${kind}:${windup ? 'windup' : 'wave'}`, () => {
    const g = blank(32, 32);
    g.drawImage(staticling(0), 4, 12);
    poly(g, C.outline, [[19, 25], [25, 18], [27, 15], [30, 17], [29, 22], [23, 26]]);
    poly(g, C.goldHi, [[21, 24], [26, 18], [28, 17], [28, 21], [23, 24]]);
    px(g, C.eye, 13, 26, 8, 2);
    px(g, C.eye, 19, 25, 2, 1);
    px(g, C.white, 14, 26, 5, 1);
    if (windup) {
      const prop = staticlingProp(kind);
      g.drawImage(prop, Math.min(21, 31 - prop.width), 3);
      px(g, C.outline, 8, 2, 3, 8);
      px(g, C.white, 9, 3, 1, 4);
      px(g, C.white, 9, 8, 1, 1);
    }
    return g;
  });
}

/** A grounded Staticling: discharged, flat and asleep. 24 x 9, standing on its surface. */
export function staticlingGrounded(): Sprite {
  return sprite('staticling:grounded', () => {
    const g = blank(24, 9);
    ell(g, C.steel, 12, 8, 10, 5.5);
    px(g, C.steelHi, 7, 4, 9, 1);
    px(g, C.steelDark, 7, 6, 4, 1);
    px(g, C.steelDark, 13, 6, 4, 1);
    g.clearRect(0, 8, 24, 1);
    outline(g, C.outline);
    return g;
  });
}

/** The electrical ground symbol: a stem and three bars, each shorter than the last. 13 x 11. */
export function groundMark(): Sprite {
  return sprite('groundMark', () => {
    const g = blank(13, 11);
    px(g, C.chalk, 6, 1, 1, 3);
    px(g, C.chalk, 1, 4, 11, 1);
    px(g, C.chalk, 3, 6, 7, 1);
    px(g, C.chalk, 5, 8, 3, 1);
    outline(g, C.outline);
    return g;
  });
}

export const SPILL_FRAMES = 2;

/** A puddle w wide lying on the floor line: 3 px of it stand above the floor, the rest lies on the tiles. w x 9. */
export function spill(w: number, frame: number): Sprite {
  return sprite(`spill:${w}:${frame}`, () => {
    const g = blank(w, 9);
    // Body, with a ragged edge at both ends.
    px(g, C.purple, 3, 1, w - 6, 7);
    px(g, C.purple, 1, 3, w - 2, 4);
    px(g, C.purpleHi, 4, 1, w - 8, 1);
    px(g, C.violetLo, 2, 6, w - 4, 1);
    // Bubbles along the top, rising and popping in turn.
    for (let x = 6; x < w - 6; x += 11) {
      const up = (Math.floor(x / 11) + frame) % 2;
      px(g, C.violetHi, x, up ? 0 : 2, 3, 2);
      px(g, C.white, x, up ? 0 : 2, 1, 1);
    }
    outline(g, C.violetLo);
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
export function station(stamped: boolean, again = false): Sprite {
  return sprite(`station:${stamped ? 1 : 0}:${again ? 1 : 0}`, () => {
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
    if (stamped && again) {
      // The second station stamps twice.
      limb(g, C.stamp, [6, 19], [9, 23], 1.1);
      limb(g, C.stamp, [9, 23], [15, 14], 1.1);
      limb(g, C.stamp, [14, 21], [17, 25], 1.1);
      limb(g, C.stamp, [17, 25], [24, 16], 1.1);
    } else if (stamped) {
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

// ---- Locker hall ---------------------------------------------------------------
// The lockers, book carts, bench, check-in and galleria doors come from the
// Level 2 sprite pack (see render.ts and hallart.ts). What is left here is the
// art the pack does not have, drawn at the pack's pixel size.

/** One bar of the door's warning: as wide as the open door. */
export function doorMark(w: number): Sprite {
  return sprite(`doorMark:${w}`, () => {
    const g = blank(w, 5);
    px(g, C.warn, 1, 1, w - 2, 3);
    outline(g, C.warnEdge);
    return g;
  });
}

/** A protein bar: a wrapped bar with a bite of the bar showing at one end. 18 x 9. */
export function proteinBar(): Sprite {
  return sprite('proteinBar', () => {
    const g = blank(18, 9);
    px(g, C.red, 1, 1, 13, 7);
    px(g, C.redHi, 1, 1, 13, 1);
    px(g, C.redLo, 1, 7, 13, 1);
    // A crimped end, and the bar itself showing where the wrapper is torn back.
    px(g, C.steelHi, 0, 2, 1, 5);
    px(g, C.woodLo, 14, 2, 3, 5);
    px(g, C.wood, 14, 2, 3, 2);
    // A white band with a strong-arm mark.
    px(g, C.white, 4, 3, 7, 3);
    px(g, C.redLo, 5, 4, 2, 1);
    px(g, C.redLo, 8, 4, 2, 1);
    outline(g, C.outline);
    return g;
  });
}

/** A fold-out wet-floor sign with a warning mark. 14 x 20, standing on the floor. */
export function wetSign(): Sprite {
  return sprite('wetSign', () => {
    const g = blank(14, 20);
    poly(g, C.signYellow, [[5, 1], [9, 1], [13, 19], [1, 19]]);
    px(g, C.goldHi, 5, 1, 4, 1);
    px(g, C.outline, 6, 6, 2, 6);
    px(g, C.outline, 6, 14, 2, 2);
    px(g, C.goldLo, 2, 18, 10, 1);
    outline(g, C.outline);
    return g;
  });
}
