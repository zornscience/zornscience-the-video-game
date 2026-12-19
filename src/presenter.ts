// The Instructional Playbook presenter, Dr. Riley (Nick, Dec 18): one man in a dark quarter-zip, once in the
// auditorium. He stands on a low stage in a curtain bay, with a pull-down projector screen centred on the curtain
// behind him (Nick, Dec 19), its blue and gold title slide reading INSTRUCTIONAL PLAYBOOK.
// He runs through his talk in place: presenting the slide, pointing at it, turning to the house with his arms
// folded, a thumbs up, two steps along and back. Like Mr. Hoyt he is scenery: drawn with the room, behind
// everything in play, and nothing in the game touches him. His sheet loads beside the auditorium's but is never
// waited on: if it fails, the screen still hangs and the level plays without him.
// Where he is comes from the tick, so every run sees the same talk. When Mr. Zorn comes by he is startled for a
// moment, then turns and waves to him, and his talk waits for him (PresenterClock).

import { drawTextCentred, textWidth } from './font';
import type { Level } from './level';
import { pack, sheetReady, type PackId } from './pack';
import { rect, type Ctx } from './palette';
import { ART, blank, put, put1, sprite, type Sprite } from './pix';
import { PRESENTER_ANCHOR } from './presenterpack';
import { VIEW } from './tunables';

export type PresenterPose = 'stand' | 'present' | 'point' | 'arms' | 'thumbs';

/** One step of his talk: walk to `to` px from his spot (0 = his spot), or hold a pose facing the screen or the house. */
type Step = { walk: number } | { pose: PresenterPose; ticks: number; face: 'screen' | 'house' };

/** How he walks: px per tick, and ticks per walk frame (two frames). */
export const PRESENTER_WALK = { speed: 0.5, frameTicks: 12 } as const;

/** The talk, from his spot round to it again. The screen is on his right: facing it is facing right. */
export const PRESENTER_SCRIPT: readonly Step[] = [
  { pose: 'present', ticks: 150, face: 'screen' }, // "this is our Instructional Playbook"
  { pose: 'point', ticks: 100, face: 'screen' }, // "this part here"
  { pose: 'stand', ticks: 40, face: 'house' },
  { pose: 'arms', ticks: 130, face: 'house' }, // waiting for a hand to go up
  { walk: 12 },
  { pose: 'point', ticks: 80, face: 'screen' },
  { walk: 0 },
  { pose: 'thumbs', ticks: 80, face: 'house' }, // "you've got this"
  { pose: 'stand', ticks: 40, face: 'screen' },
];

export interface PresenterView {
  x: number; // world x of his hips
  frame: PackId;
  flip: boolean; // true: facing left
}

interface Leg {
  start: number;
  ticks: number;
  from: number; // px from his spot at its start
  to: number;
  step: Step;
}

function plan(): { legs: Leg[]; loop: number } {
  const legs: Leg[] = [];
  let x = 0;
  let t = 0;
  for (const step of PRESENTER_SCRIPT) {
    if ('walk' in step) {
      const ticks = Math.max(1, Math.round(Math.abs(step.walk - x) / PRESENTER_WALK.speed));
      legs.push({ start: t, ticks, from: x, to: step.walk, step });
      t += ticks;
      x = step.walk;
    } else {
      legs.push({ start: t, ticks: step.ticks, from: x, to: x, step });
      t += step.ticks;
    }
  }
  return { legs, loop: t };
}

const PLAN = plan();
/** Ticks in one run of his talk. */
export const PRESENTER_LOOP = PLAN.loop;
/** The furthest he walks from his spot, px (to the right, toward the screen). */
export const PRESENTER_REACH = Math.max(0, ...PRESENTER_SCRIPT.map((s) => ('walk' in s ? s.walk : 0)));

/** Where the presenter is and what he is doing at `tick`, his spot at world x `spot`. */
export function presenterAt(spot: number, tick: number): PresenterView {
  const { legs, loop } = PLAN;
  const t = ((tick % loop) + loop) % loop;
  const leg = legs.find((l) => t < l.start + l.ticks) ?? legs[legs.length - 1]!;
  const into = t - leg.start;
  if ('walk' in leg.step) {
    const x = spot + leg.from + (leg.to - leg.from) * (into / leg.ticks);
    const n = Math.floor(into / PRESENTER_WALK.frameTicks) % 2;
    return { x, frame: `presenter-walk-${n}` as PackId, flip: leg.to < leg.from };
  }
  return { x: spot + leg.from, frame: `presenter-${leg.step.pose}` as PackId, flip: leg.step.face === 'house' };
}

/** How close Mr. Zorn's centre comes (px from his hips) before he stops to greet him, and how long the start lasts. */
export const PRESENTER_GREET = { near: 72, startle: 30 } as const;

/**
 * The presenter's place in his talk. While Mr. Zorn is near he stops and turns to him: startled for a moment, then a
 * wave. `held` counts the ticks his talk waited, so he picks up exactly where he left off. Only drawing uses it.
 */
export class PresenterClock {
  held = 0;
  private last = -1;
  private nearFor = 0;

  view(spot: number, tick: number, zornX: number): PresenterView {
    if (tick < this.last) {
      this.held = 0; // a new attempt: the tick started again
      this.nearFor = 0;
    }
    const step = this.last < 0 || tick < this.last ? 0 : tick - this.last;
    this.last = tick;
    const here = presenterAt(spot, tick - this.held);
    if (Math.abs(zornX - here.x) > PRESENTER_GREET.near) {
      this.nearFor = 0;
      return here;
    }
    this.held += step;
    this.nearFor += step;
    const v = presenterAt(spot, tick - this.held);
    const pose = this.nearFor < PRESENTER_GREET.startle ? 'surprise' : 'wave';
    return { x: v.x, frame: `presenter-${pose}` as PackId, flip: zornX < v.x };
  }
}

// ---- The screen ---------------------------------------------------------------------------

/** The slide's words. A test keeps them inside what the pixel font can draw. */
export const PLAYBOOK_WORDS = ['INSTRUCTIONAL', 'PLAYBOOK'] as const;

/** The pull-down screen: its size in logical px, and the y of the top of its case. */
export const SCREEN = { w: 100, h: 64, top: 86 } as const;

/** The slide theme: navy and royal blue with gold. */
const S = {
  case: '#2b2a30',
  caseHi: '#5d5a62',
  frame: '#e9e6dc',
  navy: '#13275c',
  blue: '#1f4196',
  blueHi: '#3a63c4',
  gold: '#f2b84a',
  goldHi: '#ffe08a',
  goldLo: '#a8741f',
  white: '#f4f1e6',
  rule: '#8fa8e0',
} as const;

function screenArt(): Sprite {
  return sprite('aud:playbook-screen', () => {
    const w = SCREEN.w;
    const h = SCREEN.h + 10;
    const g = blank(w * ART, h * ART);
    g.scale(ART, ART);
    // The roller case across the top, with its end caps.
    rect(g, S.case, 0, 0, w, 6);
    rect(g, S.caseHi, 1, 1, w - 2, 1);
    rect(g, '#141318', 0, 5, w, 1);
    rect(g, S.case, 0, 0, 3, 7);
    rect(g, S.case, w - 3, 0, 3, 7);
    // The screen: a pale border around the projected slide.
    const sx = 3;
    const sy = 6;
    const sw = w - 6;
    const sh = SCREEN.h - 2;
    rect(g, S.frame, sx, sy, sw, sh);
    rect(g, '#c9c5b8', sx, sy + sh - 1, sw, 1);
    // The slide, inside the border.
    const x0 = sx + 2;
    const y0 = sy + 2;
    const iw = sw - 4;
    const ih = sh - 5;
    rect(g, S.navy, x0, y0, iw, ih);
    // A royal-blue band behind the title, with a gold rule above and below.
    rect(g, S.blue, x0, y0 + 6, iw, 22);
    rect(g, S.blueHi, x0, y0 + 6, iw, 1);
    rect(g, S.gold, x0, y0 + 4, iw, 2);
    rect(g, S.goldLo, x0, y0 + 28, iw, 1);
    rect(g, S.gold, x0, y0 + 29, iw, 1);
    // The title, two lines in gold with a dark drop shadow.
    const cx = x0 + iw / 2;
    for (const [i, line] of PLAYBOOK_WORDS.entries()) {
      drawTextCentred(g, line, cx + 1, y0 + 9 + i * 10 + 1, S.navy);
      drawTextCentred(g, line, cx, y0 + 9 + i * 10, i === 0 ? S.goldHi : S.gold);
    }
    // Three bullet points of slide text, too small to read: gold bullets and pale blue lines.
    const lines = [52, 40, 46];
    lines.forEach((len, i) => {
      const ly = y0 + 34 + i * 6;
      rect(g, S.gold, x0 + 8, ly, 2, 2);
      rect(g, S.rule, x0 + 13, ly, len, 1);
      rect(g, S.rule, x0 + 13, ly + 2, Math.round(len * 0.6), 1);
    });
    // A gold footer bar with a small gold-and-blue seal in the corner.
    rect(g, S.gold, x0, y0 + ih - 4, iw, 1);
    rect(g, S.goldLo, x0 + iw - 12, y0 + ih - 13, 9, 9);
    rect(g, S.gold, x0 + iw - 11, y0 + ih - 12, 7, 7);
    rect(g, S.blue, x0 + iw - 10, y0 + ih - 11, 5, 5);
    rect(g, S.goldHi, x0 + iw - 8, y0 + ih - 9, 1, 1);
    // The pull tab hanging from the bottom bar.
    rect(g, S.case, sx, sy + sh, sw, 2);
    rect(g, S.caseHi, w / 2 - 1, sy + sh + 2, 2, 3);
    rect(g, S.case, w / 2 - 3, sy + sh + 5, 6, 2);
    return g;
  });
}

// ---- The stage ----------------------------------------------------------------------------

/** The low stage he stands on: how high its top is above the auditorium floor, in logical px. */
export const STAGE_DECK = { h: 12 } as const;

// Muted on purpose: bright gold edges mark what Mr. Zorn can stand on, and this stage is only scenery behind him.
export const STAGE_DECK_COLOURS = {
  edge: '#6f5440',
  edgeLo: '#4a3628',
  top: '#3a2a1f',
  face: '#4b3424',
  faceHi: '#5a3e2b',
  seam: '#3c281b',
  base: '#24170f',
  lamp: '#2b2a30',
  glow: '#ffd98a',
} as const;

function stageArt(w: number): Sprite {
  return sprite(`aud:playbook-stage:${w}`, () => {
    const h = STAGE_DECK.h;
    const g = blank(w * ART, h * ART);
    g.scale(ART, ART);
    // The deck's top, seen from in front and set back in shadow: a dull back edge, then the dark boards toward the
    // front. No bright lip, so it never reads as a platform.
    rect(g, STAGE_DECK_COLOURS.edge, 0, 0, w, 1);
    rect(g, STAGE_DECK_COLOURS.top, 0, 1, w, 1);
    rect(g, STAGE_DECK_COLOURS.edgeLo, 0, 2, w, 1);
    // The front: dark boards with seams, a lighter rail across the top and a shadow at the floor.
    rect(g, STAGE_DECK_COLOURS.face, 0, 3, w, h - 3);
    rect(g, STAGE_DECK_COLOURS.faceHi, 0, 3, w, 1);
    for (let x = 16; x < w; x += 16) rect(g, STAGE_DECK_COLOURS.seam, x, 4, 1, h - 5);
    rect(g, STAGE_DECK_COLOURS.base, 0, h - 1, w, 1);
    // Footlights along the front: small hoods with a steady warm glow (no flicker).
    for (let x = 24; x < w - 16; x += 40) {
      rect(g, STAGE_DECK_COLOURS.lamp, x - 3, 4, 6, 3);
      rect(g, STAGE_DECK_COLOURS.glow, x - 1, 5, 2, 1);
    }
    // Square ends.
    rect(g, STAGE_DECK_COLOURS.seam, 0, 3, 1, h - 3);
    rect(g, STAGE_DECK_COLOURS.seam, w - 1, 3, 1, h - 3);
    return g;
  });
}

/** Whether the slide's words fit across it. */
export function playbookFits(): boolean {
  return Math.max(...PLAYBOOK_WORDS.map((l) => textWidth(l))) + 4 <= SCREEN.w - 10;
}

const clocks = new WeakMap<Level, PresenterClock>();

/**
 * What the presenter shows this frame in `level`. A live draw goes through the level's PresenterClock, so he
 * greets Mr. Zorn; `warm` marks an off-screen warm-up draw (warm.ts), whose ticks are made up: it shows his talk
 * at that tick and leaves the live clock alone.
 */
export function presenterView(level: Level, tick: number, zornX: number, warm = false): PresenterView | null {
  const p = level.auditorium?.presenter;
  if (!p) return null;
  if (warm) return presenterAt(p.spot, tick);
  let clock = clocks.get(level);
  if (!clock) clocks.set(level, (clock = new PresenterClock()));
  return clock.view(p.spot, tick, zornX);
}

/** Draw the screen and the presenter if this level has them and they are on screen. Call it with the room. */
export function drawPresenter(ctx: Ctx, level: Level, camX: number, tick: number, zornX: number, warm = false): void {
  const p = level.auditorium?.presenter;
  if (!p) return;
  // The stage in front of the curtain, then the screen hanging in front of the curtain above it.
  const dx = Math.round(p.stage.x - camX);
  if (dx + p.stage.w > -8 && dx < VIEW.width + 8) put(ctx, stageArt(p.stage.w), dx, level.floorY - STAGE_DECK.h);
  const sx = Math.round(p.screen - SCREEN.w / 2 - camX);
  if (sx + SCREEN.w > -8 && sx < VIEW.width + 8) put(ctx, screenArt(), sx, SCREEN.top);
  // His sheet is scenery (pack.ts SCENERY): the auditorium starts without it, and he is left out until it is in.
  if (!sheetReady('presenter')) return;
  const v = presenterView(level, tick, zornX, warm)!;
  const A = PRESENTER_ANCHOR;
  const x = Math.round(v.x - camX) - A.x;
  if (x + A.w < 0 || x > VIEW.width) return;
  put1(ctx, pack(v.frame), x, level.floorY - STAGE_DECK.h - A.y, v.flip);
}
