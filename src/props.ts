// Sprites for the things in play: furniture, atoms, pickups, vents, the cart,
// the attendance station and the exit. The bitmap art is the sprite pack's,
// fitted to the level's collision boxes where a box is a different size; the
// few pieces the pack has no art for are drawn here to the same pixel size.
//
// Every sprite in this file is at logical density. Stamp it with put1.

import type { AtomKind, SolidKind } from './level';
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
      // A hallway bench: a slatted wooden seat on a steel frame.
      const g = blank(w, h);
      px(g, C.steelLo, 3, 5, 2, h - 5);
      px(g, C.steelLo, w - 5, 5, 2, h - 5);
      px(g, C.steelDark, 3, 9, w - 6, 1);
      px(g, C.woodLo, 1, 1, w - 2, 5);
      px(g, C.wood, 1, 1, w - 2, 3);
      for (let x = 8; x < w - 4; x += 9) px(g, C.woodLo, x, 2, 1, 3);
      px(g, C.lip, 1, 1, w - 2, 1); // the pale edge that marks a surface he can stand on
      outline(g, C.outline);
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

/** The lit flame, w x h: the whole rectangle that hurts, with a firm dark edge. */
export function flame(w: number, h: number, frame: number): Sprite {
  return sprite(`flame:${w}:${h}:${frame}`, () => {
    const g = blank(w, h);
    px(g, C.redLo, 0, 0, w, h);
    px(g, C.warm, 1, 1, w - 2, h - 1);
    // A lighter core that leans one way, then the other.
    for (let y = 3; y < h - 2; y++) {
      const lean = Math.round(Math.sin((y + frame * 5) / 4) * 1.2);
      const half = y < 10 ? 1 : 2;
      px(g, C.gold, w / 2 - half + lean, y, half * 2, 1);
      if (y > 12) px(g, C.goldHi, w / 2 - 1 + lean, y, 2, 1);
    }
    px(g, C.strap, 2, h - 5, w - 4, 4);
    px(g, C.cyanHi, 3, h - 3, w - 6, 2);
    // Licks at the top.
    px(g, C.redLo, frame ? 1 : w - 3, 0, 2, 2);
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

// ---- Locker hall: doors, book carts, the Hall Pass --------------------------------
// The pack has no art for the hall yet. These are drawn here at the pack's
// pixel size as stand-ins, each with a dark edge so its limit reads without colour.

/** A live locker's door, shut: the in-play blue with a dark edge and a yellow tag. w x h is the locker's face. */
export function lockerShut(w: number, h: number): Sprite {
  return sprite(`locker:shut:${w}:${h}`, () => {
    const g = blank(w, h);
    px(g, C.doorLo, 1, 1, w - 2, h - 2);
    px(g, C.doorFace, 2, 1, w - 4, h - 3);
    px(g, C.doorHi, 2, 1, w - 4, 1);
    for (let i = 0; i < 3; i++) px(g, C.doorLo, 4, 6 + i * 3, w - 8, 1);
    px(g, C.steelHi, w - 5, 26, 2, 6);
    // A hazard tag: this one opens.
    px(g, C.hazardB, 4, 17, w - 8, 5);
    px(g, C.hazardA, 5, 18, w - 10, 3);
    outline(g, C.outline);
    return g;
  });
}

/** The same locker standing open: its dark inside, seen once the door has swung out. */
export function lockerInside(w: number, h: number): Sprite {
  return sprite(`locker:inside:${w}:${h}`, () => {
    const g = blank(w, h);
    px(g, C.lockerDark, 1, 1, w - 2, h - 2);
    px(g, C.lockerLine, 2, 14, w - 4, 1); // a shelf
    px(g, C.inkRed, 4, 9, 3, 5); // a book
    px(g, C.gold, 8, 8, 2, 6);
    px(g, C.steelLo, 5, 22, 6, 12); // a jacket on a hook
    outline(g, C.outline);
    return g;
  });
}

/** The open door standing in the route, w x h: the whole rectangle that hurts, with a firm dark edge. */
export function lockerDoor(w: number, h: number): Sprite {
  return sprite(`locker:door:${w}:${h}`, () => {
    const g = blank(w, h);
    px(g, C.outline, 0, 0, w, h);
    px(g, C.doorFace, 1, 1, w - 2, h - 2);
    px(g, C.doorHi, 1, 1, 2, h - 2);
    px(g, C.doorLo, w - 3, 1, 2, h - 2);
    for (let i = 0; i < 4; i++) px(g, C.doorLo, 4, 7 + i * 3, w - 8, 1);
    px(g, C.steelHi, 4, 30, 2, 7);
    // Hazard bands at head and knee height, so the slab reads as a thing to stay out of.
    for (const y of [22, h - 16]) {
      px(g, C.hazardB, 1, y, w - 2, 5);
      for (let x = 1; x < w - 1; x += 4) px(g, C.hazardA, x, y + 1, 2, 3);
    }
    return g;
  });
}

/** One bar of the door's warning: as wide as the open door. */
export function doorMark(w: number): Sprite {
  return sprite(`doorMark:${w}`, () => {
    const g = blank(w, 5);
    px(g, C.warn, 1, 1, w - 2, 3);
    outline(g, C.warnEdge);
    return g;
  });
}

/**
 * A book cart, w x h: a steel library cart with two shelves of books. Its flat
 * top carries the pale edge that marks a surface he can stand on. Two frames
 * turn the wheels.
 */
export function bookCart(w: number, h: number, frame: number): Sprite {
  return sprite(`bookCart:${w}:${h}:${frame}`, () => {
    const g = blank(w, h);
    const spines = [C.inkRed, C.exitSign, C.gold, C.purple, C.shirt, C.warm, C.cyanLo, C.inkRed, C.gold, C.exitSign];
    px(g, C.steelDark, 1, 1, w - 2, h - 5);
    px(g, C.steelLo, 1, 1, 2, h - 5);
    px(g, C.steelLo, w - 3, 1, 2, h - 5);
    px(g, C.steel, 1, 1, w - 2, 3);
    px(g, C.lip, 1, 1, w - 2, 1);
    // Two shelves of books, spines out, some leaning short.
    for (const [top, tall] of [[5, 7], [14, 6]] as const) {
      for (let x = 4, i = top; x < w - 5; x += 3, i++) {
        const short = (i * 7) % 5 === 0 ? 2 : (i * 3) % 4 === 0 ? 1 : 0;
        px(g, spines[(i * 3) % spines.length]!, x, top + short, 2, tall - short);
      }
      px(g, C.steel, 3, top + tall, w - 6, 1);
    }
    // Wheels.
    for (const x of [5, w - 9]) {
      px(g, C.shoe, x, h - 4, 4, 3);
      px(g, C.steelHi, x + (frame ? 2 : 1), h - 3, 1, 1);
    }
    outline(g, C.outline);
    return g;
  });
}

/** The Express Hall Pass: a yellow card on a lanyard, with a double arrow. 18 x 14. */
export function hallPass(): Sprite {
  return sprite('hallPass', () => {
    const g = blank(18, 14);
    px(g, C.strap, 7, 1, 4, 3);
    px(g, C.signYellow, 1, 3, 16, 10);
    px(g, C.goldHi, 1, 3, 16, 1);
    px(g, C.goldLo, 1, 12, 16, 1);
    // Two arrowheads pointing the way.
    for (const x of [4, 9]) {
      limb(g, C.outline, [x, 5], [x + 3, 8], 0.6);
      limb(g, C.outline, [x + 3, 8], [x, 11], 0.6);
    }
    outline(g, C.outline);
    return g;
  });
}

/** The galleria doors: a steel frame, glass, and daylight past it. The opening is w x h and starts 6 px in. */
export function galleriaDoor(w: number, h: number): Sprite {
  return sprite(`galleria:${w}:${h}`, () => {
    const g = blank(w + 12, h + 7);
    px(g, C.steelLo, 1, 1, w + 10, h + 5);
    px(g, C.steelHi, 1, 1, w + 10, 1);
    px(g, C.skyHi, 6, 6, w, h);
    px(g, C.sky, 6, 6, w, Math.floor(h * 0.45));
    // A planter and a tree in the light.
    px(g, C.leafB, 6 + w - 16, 16, 12, 14);
    px(g, C.leafA, 6 + w - 14, 14, 8, 8);
    px(g, C.potLo, 6 + w - 11, 30, 2, h - 30);
    px(g, C.pot, 6 + w - 15, h - 6, 10, 12);
    // The mullion between the two doors, and their push bars.
    px(g, C.steelLo, 6 + Math.floor(w / 2) - 1, 6, 2, h);
    px(g, C.steel, 8, Math.floor(h * 0.55) + 6, Math.floor(w / 2) - 5, 2);
    px(g, C.steel, 6 + Math.floor(w / 2) + 3, Math.floor(h * 0.55) + 6, Math.floor(w / 2) - 5, 2);
    px(g, C.hallFloorHi, 6, h, w, 6);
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
