// The gymnasium (Level 6): a painted block wall over blue wall padding,
// a hardwood court, bleacher tiers, pull-out seats, the scoreboard balcony,
// ball launchers, their catch nets, rings and painted safe boxes. The
// launchers, ball, rings, tiers, seats, balcony, scoreboard, hoops, padding,
// floor and backstage door are the Level 6 sprite pack's frames, cut for the
// game at art density (two sprite pixels to a logical pixel, so they are
// stamped with put) by scripts/cut-level6.py. What the pack has no art for is
// drawn in code here, in the pack's colours: the wall, the safe boxes, the
// stands under the nets and launchers, the seat mounts and their lamps, the
// signs and the scene backdrop. All of it is original art for the fictional
// Fair Verona High School; no real team, mascot or banner.

import { drawTextCentred, textWidth } from './font';
import { BARREL_UP, GYM_WORDS, RETICLE, SAFE_BOX, TIER } from './gym';
import { GYM_ANCHORS } from './gympack';
import {
  ballLandings,
  ballRect,
  ballSpan,
  launcherWarning,
  ledgeRect,
  reticleLit,
  safeBoxes,
  type BallLauncherDef,
  type Level,
  type TopDef,
} from './level';
import { pack } from './pack';
import { C, rect, type Ctx } from './palette';
import { blank, put, put1, sprite, wash, type Sprite } from './pix';
import type { LedgeState } from './sim';
import { VIEW, type Tunables } from './tunables';

const W = VIEW.width;

/** The pack's colours, for the pieces drawn in code. */
export const K = {
  wall: '#c9cfd3', // painted block
  wallHi: '#d7dcdf',
  wallLo: '#b3babf',
  mortar: '#a9b0b5',
  ceiling: '#2c3540',
  ceilingLo: '#1e252d',
  beam: '#3b4652',
  ink: '#0d0f1c',
  teal: '#1f4d55',
  tealHi: '#3f7a7c',
  courtBlue: '#25497b',
  courtGold: '#e8c461',
  wood: '#d79a52',
  amber: '#ffb637',
  amberHi: '#fff0b0',
  safe: '#57c7e3', // the painted boxes: the game's cyan, which means "here is safe"
  safeLo: '#2f8aa3',
  steel: '#5d6b77',
  steelHi: '#8a98a3',
  maroon: '#7a2a3a',
  stand: '#46525e', // the grandstand under a bleacher row, behind him
  standLo: '#38424c',
  seat: '#8a6140',
  seatLo: '#5e412b',
  trackRed: '#b5483a', // the running track's rubber surface
  trackHi: '#d0705e',
  spent: '#8a98a8',
  shade: 'rgba(20, 20, 40, 0.3)',
  lit: '#5fe08a',
} as const;

/** How the room is set out, in px above the floor unless they say otherwise. */
export const ROOM = {
  padding: 36, // the wall padding's height
  hoop: 150, // a wall hoop's top
  scoreboard: 282, // a wall scoreboard's top: high on the wall, over the running track
  sign: 196,
  stripe: 232, // the blue and gold band along the wall, over the track's rail
  lapSign: 300, // over the gold atoms on the track
  pennant: { w: 22, h: 40 }, // hangs from the ceiling
  rail: 24, // the track's rail, over its deck
  beamEvery: 160,
} as const;

function on(x: number, w: number): boolean {
  return x < W + 8 && x + w > -8;
}

function wrap(x: number, period: number): number {
  return ((x % period) + period) % period;
}

/** A sign board with one line in each language. */
function board(words: readonly [string, string], fill: string = K.teal): Sprite {
  return sprite(`gym:board:${words[0]}:${fill}`, () => {
    const one = words[0] === words[1];
    const w = Math.max(textWidth(words[0]), textWidth(words[1])) + 10;
    const h = one ? 14 : 23;
    const g = blank(w, h);
    rect(g, K.ink, 0, 0, w, h);
    rect(g, fill, 1, 1, w - 2, h - 2);
    rect(g, K.tealHi, 1, 1, w - 2, 1);
    drawTextCentred(g, words[0], w / 2, 4, C.signText);
    if (!one) drawTextCentred(g, words[1], w / 2, 13, C.signTextLo);
    return g;
  });
}

/** A folded bleacher bank against the wall: rows of seat ends, w px wide and h px high. */
function bank(w: number, h: number): Sprite {
  return sprite(`gym:bank:${w}:${h}`, () => {
    const g = blank(w, h);
    rect(g, K.ink, 0, 0, w, h);
    rect(g, '#7b5636', 1, 1, w - 2, h - 2);
    for (let y = 4; y < h - 2; y += 8) {
      rect(g, '#b07a45', 2, y, w - 4, 3);
      rect(g, '#5a3e27', 2, y + 3, w - 4, 1);
    }
    return g;
  });
}

function bluePadding(): Sprite {
  return sprite('gym:blue-padding', () => {
    const src = pack('wall-padding');
    const g = blank(src.width, src.height);
    g.drawImage(src, 0, 0);
    wash(g, '#164780', 0.82);
    return g;
  });
}

// ---- Room ---------------------------------------------------------------------------------

export function drawGymWall(ctx: Ctx, level: Level, camX: number, camY = 0): void {
  const d = level.gym;
  if (!d) return;
  const floorY = level.floorY;
  const ceil = level.ceiling ?? level.top;
  const roof = Math.min(level.top, ceil);
  const viewTop = camY;
  rect(ctx, K.wall, 0, ceil, W, floorY - ceil);
  // Block courses: a joint every 12 px, the vertical joints staggered every other course. Only the courses in view.
  for (let y = ceil, row = 0; y < floorY; y += 12, row++) {
    if (y + 12 < viewTop || y > viewTop + VIEW.height) continue;
    if (y > ceil) rect(ctx, K.mortar, 0, y, W, 1);
    for (let x = -wrap(camX + (row % 2) * 16, 32); x < W; x += 32) rect(ctx, K.mortar, x, y, 1, 12);
  }
  // A blue and gold band, like the court markings, over the track's rail.
  rect(ctx, K.courtBlue, 0, floorY - ROOM.stripe, W, 4);
  rect(ctx, K.courtGold, 0, floorY - ROOM.stripe + 4, W, 2);
  // The roof: steel beams and high bay lights over the ceiling line.
  rect(ctx, K.ceiling, 0, roof, W, ceil - roof);
  rect(ctx, K.ceilingLo, 0, ceil - 2, W, 2);
  for (let x = -wrap(camX, ROOM.beamEvery) + 40; x < W + 20; x += ROOM.beamEvery) {
    rect(ctx, K.beam, x - 6, ceil, 12, 4);
    rect(ctx, '#f6f0d8', x - 4, ceil + 4, 8, 2); // a high bay light
  }
  // Pennants hanging from the ceiling.
  const P = ROOM.pennant;
  d.banners.forEach((bx, i) => {
    const sx = Math.round(bx - P.w / 2 - camX);
    if (!on(sx, P.w)) return;
    put1(ctx, pennant(GYM_WORDS.pennants[i % GYM_WORDS.pennants.length]!, i % 2 === 0 ? K.courtBlue : K.maroon), sx, ceil + 6);
  });

  // Wall padding along the bottom of the wall, where the plan has it.
  const pad = bluePadding();
  const step = pad.width / 2 - 1;
  for (const p of d.pads) {
    rect(ctx, K.courtGold, p.x - camX, floorY - ROOM.padding - 3, p.w, 3);
    for (let x = p.x; x < p.x + p.w; x += step) {
      const sx = x - camX;
      if (on(sx, step)) put(ctx, pad, sx, floorY - ROOM.padding);
    }
  }
  // Folded bleacher banks: what the pull-out seats come out of.
  for (const b of d.banks) {
    const sx = b.x - camX;
    if (on(sx, b.w)) put1(ctx, bank(b.w, 80), sx, floorY - 80);
  }
  const hoop = pack('basketball-hoop');
  ctx.save();
  ctx.globalAlpha = 0.55; // wall hoops are scenery: subdued, so the catch nets read as the ones that matter
  for (const x of d.hoops) if (on(x - camX - hoop.width / 4, hoop.width / 2)) put(ctx, hoop, x - camX - hoop.width / 4, floorY - ROOM.hoop);
  ctx.restore();
  const score = pack('scoreboard');
  for (const x of d.scoreboards) if (on(x - camX - score.width / 4, score.width / 2)) put(ctx, score, x - camX - score.width / 4, floorY - ROOM.scoreboard);
  // Signs.
  const gym = board(GYM_WORDS.gym, K.courtBlue);
  const gx = Math.round(d.entry + 80 - gym.width / 2 - camX);
  if (on(gx, gym.width)) put1(ctx, gym, gx, floorY - ROOM.sign);
  const school = board(GYM_WORDS.school, K.teal);
  const sx = Math.round(d.school - school.width / 2 - camX);
  if (on(sx, school.width)) put1(ctx, school, sx, floorY - ROOM.sign);
  const laps = board(GYM_WORDS.laps, K.maroon);
  for (const x of d.lapSigns) {
    const lx = Math.round(x - laps.width / 2 - camX);
    if (on(lx, laps.width)) put1(ctx, laps, lx, floorY - ROOM.lapSign);
  }
  // The PA horn over the equipment room.
  const px = Math.round(d.pa - camX);
  if (on(px - 8, 16)) {
    rect(ctx, K.ink, px - 7, floorY - 190, 14, 10);
    rect(ctx, K.steelHi, px - 6, floorY - 189, 12, 8);
    rect(ctx, K.ink, px - 1, floorY - 180, 2, 8);
  }
  // The door he came in by: the office's service door, from this side.
  const door = pack('auditorium-exit');
  const ex = d.entry - door.width / 4 - camX;
  if (on(ex, door.width / 2)) {
    ctx.save();
    ctx.globalAlpha = 0.8;
    put(ctx, door, ex, floorY - door.height / 2);
    ctx.restore();
  }
}

/** A pennant: a felt banner with two letters, its point at the bottom. */
function pennant(text: string, fill: string): Sprite {
  return sprite(`gym:pennant:${text}:${fill}`, () => {
    const { w, h } = ROOM.pennant;
    const g = blank(w, h);
    const body = h - 12;
    rect(g, K.ink, 0, 0, w, body);
    rect(g, fill, 1, 1, w - 2, body - 1);
    // The point: rows narrowing to the middle.
    for (let r = 0; r < 12; r++) {
      const inset = Math.round(((r + 1) * w) / 2 / 12);
      rect(g, K.ink, inset - 1, body + r, w - 2 * inset + 2, 1);
      if (w - 2 * inset > 0) rect(g, fill, inset, body + r, w - 2 * inset, 1);
    }
    rect(g, K.courtGold, 1, 3, w - 2, 2);
    drawTextCentred(g, text, w / 2, 9, K.courtGold);
    rect(g, K.courtGold, 1, body - 5, w - 2, 1);
    return g;
  });
}

/** The hardwood court, length after length, lapped a pixel so no seam shows. */
export function drawGymFloor(ctx: Ctx, level: Level, camX: number): void {
  const floor = pack('hardwood-floor');
  const step = floor.width / 2 - 1;
  for (let x = -wrap(camX, step) - step; x < W; x += step) put(ctx, floor, x, level.floorY);
}

/** The room behind a scene, with the floor at floorY. */
export function drawGymBackdrop(ctx: Ctx, floorY: number): void {
  rect(ctx, K.wall, 0, 0, W, floorY);
  for (let y = 12; y < floorY; y += 12) rect(ctx, K.mortar, 0, y, W, 1);
  const pad = bluePadding();
  for (let x = 0; x < W; x += pad.width / 2 - 1) put(ctx, pad, x, floorY - ROOM.padding);
  const floor = pack('hardwood-floor');
  for (let x = 0; x < W; x += floor.width / 2 - 1) put(ctx, floor, x, floorY);
  rect(ctx, '#10151c', 0, floorY + floor.height / 2, W, VIEW.height);
}

// ---- Tiers, the balcony, the pull-out seats -------------------------------------------------

/** A steel post from y down to the floor, behind whatever stands on it. */
function post(ctx: Ctx, x: number, y: number, floorY: number): void {
  rect(ctx, K.ink, x - 2, y, 4, floorY - y);
  rect(ctx, K.steel, x - 1, y, 2, floorY - y);
}

export function drawGymTops(ctx: Ctx, level: Level, camX: number): void {
  const balcony = pack('balcony');
  const tops = level.tops ?? [];
  // The grandstand behind the bleacher rows first, the highest row's at the back, so a lower row stands in front of a higher one.
  const rows = tops.filter((t) => t.kind === 'tier' && on(t.x - camX, t.w)).sort((a, b) => a.y - b.y);
  for (const t of rows) drawStand(ctx, t, t.x - camX, level.floorY);
  for (const t of rows) drawSeat(ctx, t, t.x - camX);
  for (const t of tops) {
    const x = t.x - camX;
    if (t.kind === 'track' && on(x - 8, t.w + 16)) drawTrack(ctx, t, x);
    else if (t.kind === 'balcony' && on(x, t.w)) {
      post(ctx, x + 10, t.y + 20, level.floorY);
      post(ctx, x + t.w - 10, t.y + 20, level.floorY);
      put(ctx, balcony, x, t.y);
    }
  }
}

/** The grandstand under a bleacher row: rows of wooden seats stepping down to the floor, behind him, as gym bleachers look pulled out. */
function drawStand(ctx: Ctx, t: TopDef, x: number, floorY: number): void {
  const top = t.y + TIER.thick;
  rect(ctx, K.ink, x, top, t.w, floorY - top);
  rect(ctx, K.stand, x + 1, top, t.w - 2, floorY - top);
  // A seat plank and the footboard under it every 12 px down, the lower rows a shade darker (further from the lights).
  for (let y = top + 6, k = 0; y < floorY - 6; y += 12, k++) {
    rect(ctx, K.ink, x + 1, y - 1, t.w - 2, 6);
    rect(ctx, k % 2 === 0 ? K.wood : K.seat, x + 2, y, t.w - 4, 3);
    rect(ctx, K.amberHi, x + 2, y, t.w - 4, 1);
    rect(ctx, K.seatLo, x + 2, y + 3, t.w - 4, 1);
    rect(ctx, K.standLo, x + 2, y + 5, t.w - 4, 6);
  }
  // Steel aisle rails at each end, and the mid-row support.
  rect(ctx, K.steel, x + 2, top, 3, floorY - top);
  rect(ctx, K.steel, x + t.w - 5, top, 3, floorY - top);
  if (t.w >= 64) rect(ctx, K.steelHi, x + Math.round(t.w / 2) - 1, top, 2, floorY - top);
}

/** The bleacher row he stands on: a wooden seat plank on a steel nosing. */
function drawSeat(ctx: Ctx, t: TopDef, x: number): void {
  rect(ctx, K.ink, x - 1, t.y - 1, t.w + 2, TIER.thick + 2);
  rect(ctx, K.wood, x, t.y, t.w, 3);
  rect(ctx, K.amberHi, x, t.y, t.w, 1);
  rect(ctx, K.steelHi, x, t.y + 3, t.w, TIER.thick - 3);
  for (let s = 8; s < t.w - 4; s += 16) rect(ctx, K.ink, x + s, t.y + 4, 1, 1); // bolts
}

/**
 * A piece of the running track: a red rubber deck with a lane line, a steel fascia, a rail behind him
 * and knee braces back to the wall. Its ends get a post; a gap between pieces is open.
 */
function drawTrack(ctx: Ctx, t: TopDef, x: number): void {
  const w = t.w;
  const y = t.y;
  // Steel gussets under the deck, bolted to the wall.
  for (let b = 24; b < w - 12; b += 64) {
    for (let k = 0; k < 10; k++) rect(ctx, K.ink, x + b - 5 + Math.floor(k / 2), y + 14 + k, 11 - k, 1);
    for (let k = 0; k < 8; k++) rect(ctx, K.steel, x + b - 4 + Math.floor(k / 2), y + 14 + k, 9 - k, 1);
  }
  // The rail, behind him: posts every 32 px, a top rail and a mid rail.
  const R = ROOM.rail;
  for (let p = 2; p < w; p += 32) {
    rect(ctx, K.ink, x + p - 1, y - R, 4, R);
    rect(ctx, K.steelHi, x + p, y - R, 2, R);
  }
  rect(ctx, K.ink, x, y - R - 1, w, 4);
  rect(ctx, K.steelHi, x, y - R, w, 2);
  rect(ctx, K.steel, x, y - R / 2, w, 2);
  // End posts, so a gap reads as a gap.
  for (const ex of [x, x + w - 4]) {
    rect(ctx, K.ink, ex, y - R - 3, 4, R + 3);
    rect(ctx, K.courtGold, ex + 1, y - R - 2, 2, R + 1);
  }
  // The deck and its fascia.
  rect(ctx, K.ink, x - 1, y - 1, w + 2, 16);
  rect(ctx, K.trackRed, x, y, w, 5);
  rect(ctx, K.trackHi, x, y, w, 1);
  for (let d = 4; d < w - 8; d += 12) rect(ctx, '#f4efe6', x + d, y + 2, 6, 1); // the lane line, dashed
  rect(ctx, K.steel, x, y + 5, w, 9);
  rect(ctx, K.steelHi, x, y + 5, w, 1);
  // Chevrons on the fascia: the way the joggers run.
  for (let c = 20; c < w - 20; c += 64) {
    for (let k = 0; k < 3; k++) {
      rect(ctx, K.courtGold, x + c + k, y + 7 + k, 2, 1);
      rect(ctx, K.courtGold, x + c + k, y + 11 - k, 2, 1);
    }
  }
}

const SEAT_STAND = 8; // px the mount box is wide

/** Pull-out seats: a mount on a stand, and the seat sliding out of it. A lamp on the mount lights while one is about to come out. */
export function drawGymPulls(ctx: Ctx, level: Level, ledges: readonly LedgeState[], camX: number): void {
  const bench = pack('bench');
  for (let i = 0; i < level.ledges.length; i++) {
    const def = level.ledges[i]!;
    const ls = ledges[i]!;
    const x = def.x - camX;
    if (!on(x - 20, 100)) continue;
    // The mount: a steel box on a post, its face toward the way the seat comes out. Up at the track it is bolted to the wall instead.
    if (def.y > level.floorY - 120) post(ctx, x - SEAT_STAND / 2, def.y + 10, level.floorY);
    else rect(ctx, K.ink, x - SEAT_STAND / 2 - 2, def.y + 14, 4, 12);
    rect(ctx, K.ink, x - SEAT_STAND - 1, def.y - 3, SEAT_STAND + 2, 18);
    rect(ctx, K.teal, x - SEAT_STAND, def.y - 2, SEAT_STAND, 16);
    // Its lamp: steady amber in the cue (no flashing), green while the seat is out, dark while it is in.
    const lamp = ls.phase === 1 ? K.amber : ls.phase >= 2 ? K.lit : '#3a3f48';
    rect(ctx, K.ink, x - SEAT_STAND, def.y - 10, SEAT_STAND, 7);
    rect(ctx, lamp, x - SEAT_STAND + 1, def.y - 9, SEAT_STAND - 2, 5);
    const r = ledgeRect(def, ls.phase);
    if (!r) continue;
    // The seat is the bench frame cut to how far it is out.
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, def.y - 2, r.w + 1, 30);
    ctx.clip();
    put(ctx, bench, x + r.w - bench.width / 2, def.y);
    ctx.restore();
  }
}

// ---- Launchers, nets, rings, boxes, balls -------------------------------------------------------

/** Paint on the floor first: the safe boxes and the rings, lit when a landing is coming. */
export function drawCourtMarks(ctx: Ctx, level: Level, tune: Tunables, camX: number, tick: number): void {
  const floorY = level.floorY;
  const ring = pack('reticle');
  const seen = new Set<number>();
  for (const def of level.launchers ?? []) {
    const first = !seen.has(def.x);
    seen.add(def.x);
    if (!on(Math.min(def.x, def.x + def.dir * ballSpan(tune)) - camX, ballSpan(tune))) continue;
    if (first) {
      for (const at of safeBoxes(tune)) {
        const cx = Math.round(def.x + def.dir * at - camX);
        // The box: a cyan outline painted on the boards, and a pale wash so it reads at a glance.
        rect(ctx, 'rgba(87, 199, 227, 0.22)', cx - SAFE_BOX / 2, floorY - 1, SAFE_BOX, 5);
        rect(ctx, K.safe, cx - SAFE_BOX / 2, floorY - 1, SAFE_BOX, 2);
        rect(ctx, K.safe, cx - SAFE_BOX / 2, floorY - 1, 2, 6);
        rect(ctx, K.safe, cx + SAFE_BOX / 2 - 2, floorY - 1, 2, 6);
        // Chevrons up the wall behind it: the column over the box is where the ball goes over.
        for (let k = 0; k < 3; k++) {
          const y = floorY - 14 - k * 10;
          rect(ctx, 'rgba(87, 199, 227, 0.35)', cx - 6 + k, y, 12 - 2 * k, 2);
        }
      }
    }
    ballLandings(tune).forEach((land, i) => {
      const cx = def.x + def.dir * land.at - camX;
      const lit = reticleLit(def, tune, tick, i);
      ctx.save();
      ctx.globalAlpha = lit ? 1 : 0.4;
      put(ctx, ring, Math.round(cx - RETICLE / 2), floorY - ring.height / 4);
      ctx.restore();
      if (lit) {
        // Lit: a steady amber rim around the ring, for the whole warning (no flashing).
        rect(ctx, K.ink, Math.round(cx - RETICLE / 2) - 3, floorY - 5, RETICLE + 6, 4);
        rect(ctx, K.amber, Math.round(cx - RETICLE / 2) - 2, floorY - 4, RETICLE + 4, 2);
      }
    });
  }
}

/** The catch net at the end of each span: a hoop on a post, its ring where the ball comes in at the top of its last arc. Drawn behind the tiers. */
export function drawNets(ctx: Ctx, level: Level, tune: Tunables, camX: number): void {
  const floorY = level.floorY;
  const hoop = pack('basketball-hoop');
  const seen = new Set<number>();
  for (const def of level.launchers ?? []) {
    if (seen.has(def.x)) continue;
    seen.add(def.x);
    const netX = def.x + def.dir * ballSpan(tune) - camX;
    if (!on(netX - 60, 120)) continue;
    post(ctx, netX - 18, floorY - BARREL_UP + 10, floorY);
    put(ctx, hoop, netX - 51, floorY - BARREL_UP - 29);
  }
}

/** The launchers on their stands. */
export function drawLaunchers(ctx: Ctx, level: Level, tune: Tunables, camX: number, tick: number): void {
  const floorY = level.floorY;
  const A = GYM_ANCHORS.launcher;
  const seen = new Set<number>();
  for (const def of level.launchers ?? []) {
    const twin = seen.has(def.x);
    seen.add(def.x);
    const x = def.x - camX;
    if (!on(x, A.w + 20)) continue;
    const frame = pack(launcherWarning(def, tune, tick) ? 'launcher-warning' : 'launcher-idle');
    const top = floorY - BARREL_UP - A.mouthY;
    // A twin sits behind and above its partner on the same stand.
    const dx = twin ? 14 : 0;
    const dy = twin ? -12 : 0;
    if (!twin) post(ctx, x + A.w / 2, top + frame.height / 2 - 2, floorY);
    ctx.save();
    if (twin) ctx.globalAlpha = 0.9;
    put(ctx, frame, x + dx, top + dy);
    ctx.restore();
  }
}

/** The balls, with a shadow on the floor under each so its height reads. */
export function drawBalls(ctx: Ctx, level: Level, tune: Tunables, camX: number, tick: number): void {
  const ball = pack('ball');
  const floorY = level.floorY;
  for (const def of level.launchers ?? []) {
    const r = ballRect(def, tune, floorY, tick);
    const x = Math.round(r.x - camX);
    if (!on(x, r.w)) continue;
    const up = floorY - (r.y + r.h);
    const sw = Math.max(4, Math.round(14 - up / 12));
    rect(ctx, K.shade, x + r.w / 2 - sw / 2, floorY - 1, sw, 2);
    put(ctx, ball, x, Math.round(r.y));
  }
}

// ---- Check-ins and the door ----------------------------------------------------------------------

/** A check-in: the scoreboard with its cyan lamp, standing on `surfaceY`. Its lamp turns green once he has checked in. */
export function drawGymCheckpoint(ctx: Ctx, x: number, surfaceY: number, stamped: boolean): void {
  const score = pack('scoreboard');
  put(ctx, score, x - score.width / 4, surfaceY - score.height / 2 - 10);
  rect(ctx, K.ink, x - 6, surfaceY - 10, 12, 10);
  rect(ctx, K.steel, x - 5, surfaceY - 10, 10, 10);
  if (stamped) rect(ctx, K.lit, x - 4, surfaceY - score.height / 2 - 6, 8, 3);
}

/** The backstage door, centred on cx, standing on surfaceY. */
export function drawGymDoor(ctx: Ctx, cx: number, surfaceY: number): void {
  const door = pack('auditorium-exit');
  put(ctx, door, cx - door.width / 4, surfaceY - door.height / 2);
}

/** For tests and the scene art: the launcher with its barrel's mouth at (x, barrelY). */
export function launcherTop(barrelY: number): number {
  return barrelY - GYM_ANCHORS.launcher.mouthY;
}

export type { BallLauncherDef };
