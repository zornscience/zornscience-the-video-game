// The Field House (Level 8): the indoor track seen from the infield, a long
// atrium wall of windows behind it, mezzanine decks on steel, hurdle islands,
// the equipment carts with their Staticling riders, the ball machines and
// their volleyballs over the mezzanine gaps, the custodian's keys, the lap-timer posts (the
// check-ins) and the maintenance hatch. The cart, grate, plume, volleyball,
// island, deck and its end caps, track floor, timer post, hatch, windows and
// racks are the Level 8 sprite pack's frames, cut at art density by
// scripts/cut-level8.py (stamp them with put). What the pack has no art for is
// drawn in code here, in the pack's colours: the wall, the roof trusses, the
// stairs, the ball machines, the keys and their hooks, the padlocks, the cart's
// speed lines and the signs. The riders are the shared Staticling frames. All of it is original art for the fictional Fair Verona High School.
//
// No hazard gives a warning: a volleyball is drawn only while it is in the air
// (and only the ball hurts), and a cart does not rattle before it goes. There
// are no floor vents on the track (Nick, Dec 11).

import { DECK, FIELDHOUSE_WORDS, STAIR } from './fieldhouse';
import { FIELDHOUSE_ANCHORS } from './fieldhousepack';
import { drawTextCentred, textWidth } from './font';
import { bookCartRect, crewRects, volleyBallAt, CREW, VOLLEY_BALL, type BookCartDef, type Level, type Rect, type TaskDef, type TopDef, type VentDef } from './level';
import { pack } from './pack';
import { C, rect, type Ctx } from './palette';
import { ART, blank, put, refit, sprite, type Sprite } from './pix';
import type { Frame } from './render';
import { ventFrames, type BookCartState, type VentState } from './sim';
import { drawStaticArt, staticWalk } from './staticart';
import { VIEW, type Tunables } from './tunables';

const W = VIEW.width;
const A = FIELDHOUSE_ANCHORS;

/** The pack's colours, for the pieces drawn in code. */
export const K = {
  roof: '#0d1424', // up in the trusses
  wall: '#1b2740', // the atrium wall
  wallHi: '#26365a',
  wallLo: '#141d31',
  ink: '#070b14',
  steel: '#3b4d74',
  steelHi: '#6c86b8',
  cyan: '#45e0f0',
  track: '#a8322e',
  brass: '#e8b84a',
  brassHi: '#ffe28a',
  brassLo: '#a8782a',
  red: '#d8433a',
  green: '#5fe08a',
  sign: '#24304e',
  streak: 'rgba(190, 120, 255, 0.55)',
  orange: '#e8742a', // the ball machine's sports-kit orange
  orangeHi: '#ffa64d',
  puff: 'rgba(235, 240, 255, 0.7)',
} as const;

/** How far below the top of the track-floor frame its top edge is, logical px: that edge is the floor. */
const FLOOR_EDGE = 1;

function on(x: number, w: number): boolean {
  return x < W + 8 && x + w > -8;
}

function wrap(x: number, period: number): number {
  return ((x % period) + period) % period;
}

/** A sign board with one line in each language. */
function board(words: readonly [string, string]): Sprite {
  return sprite(`fh:board:${words[0]}`, () => {
    const one = words[0] === words[1];
    const w = Math.max(textWidth(words[0]), textWidth(words[1])) + 10;
    const h = one ? 14 : 23;
    const g = blank(w, h);
    rect(g, K.ink, 0, 0, w, h);
    rect(g, K.sign, 1, 1, w - 2, h - 2);
    rect(g, K.cyan, 1, 1, w - 2, 1);
    drawTextCentred(g, words[0], w / 2, 4, C.signText);
    if (!one) drawTextCentred(g, words[1], w / 2, 13, C.signTextLo);
    return g;
  });
}

// ---- Room ---------------------------------------------------------------------------------

/** The roof trusses, the atrium wall, its windows, the equipment racks and the signs: all scenery. */
export function drawFhWall(ctx: Ctx, level: Level, camX: number): void {
  const d = level.fieldhouse;
  if (!d) return;
  const floorY = level.floorY;
  const roof = level.top;
  rect(ctx, K.roof, 0, roof, W, floorY - roof);
  // Roof trusses, slower than the track so the depth reads.
  for (let x = -wrap(camX * 0.6, 96); x < W; x += 96) {
    const rx = Math.round(x);
    rect(ctx, K.ink, rx, roof, 4, 34 - roof);
    for (let i = 0; i < 4; i++) rect(ctx, '#18233a', rx + 4 + i * 11, 6 + (i % 2) * 10, 12, 2);
  }
  rect(ctx, '#18233a', 0, 30, W, 3);
  // The wall: panels below the trusses.
  rect(ctx, K.wall, 0, 34, W, floorY - 34);
  rect(ctx, K.wallHi, 0, 34, W, 1);
  for (let x = -wrap(camX * 0.9, 48); x < W; x += 48) rect(ctx, K.wallLo, Math.round(x), 35, 1, floorY - 35);
  rect(ctx, K.wallLo, 0, 150, W, 1);
  // Windows onto the courtyard.
  const win = pack('fh-window');
  for (const wx of d.windows) {
    const x = wx - camX;
    if (on(x, win.width / ART)) put(ctx, win, x, 44);
  }
  // Equipment racks against the wall, standing on the floor.
  const rack = pack('fh-rack');
  for (const rx of d.racks) {
    const x = rx - camX;
    if (on(x, rack.width / ART)) put(ctx, rack, x, floorY - rack.height / ART);
  }
  for (const s of d.banners) {
    const b = board(FIELDHOUSE_WORDS[s.words]);
    const x = s.x - camX - b.width / 2;
    if (on(x, b.width)) ctx.drawImage(b, Math.round(x), BANNER_Y);
  }
}

/** Banners hang high between the windows, clear of the atom line. */
const BANNER_Y = 64;

/** The track floor: the pack's strip, repeated, its top edge on the line he walks on. */
export function drawFhFloor(ctx: Ctx, level: Level, camX: number): void {
  const floor = sprite('fh:track-floor', () => {
    const src = pack('fh-floor');
    const g = blank(src.width, src.height);
    const tread = 72; // Rows before the steel structure under the lane.
    const inset = 8; // Crop the vertical end caps from the tread only.
    g.drawImage(src, 0, 0);
    g.drawImage(src, inset, 0, src.width - 2 * inset, tread, 0, 0, src.width, tread);
    return g;
  });
  const step = floor.width / ART;
  rect(ctx, K.ink, 0, level.floorY, W, VIEW.height - level.floorY);
  for (let x = -wrap(camX, step); x < W; x += step) put(ctx, floor, x, level.floorY - FLOOR_EDGE);
}

/** Part of a sprite, `w` logical px from its left, at x, y. */
function putPart(ctx: Ctx, s: Sprite, x: number, y: number, w: number): void {
  const sw = Math.min(s.width, Math.round(w * ART));
  if (sw <= 0) return;
  ctx.drawImage(s, 0, 0, sw, s.height, Math.round(x * ART) / ART, Math.round(y * ART) / ART, sw / ART, s.height / ART);
}

/**
 * Where a deck's legs stand, in world px: one per section, leaving out any that would stand in a stair (`clear` is
 * [from, to] spans): the stair's own post holds the deck up there.
 */
export function deckLegs(t: TopDef, clear: readonly (readonly [number, number])[]): number[] {
  const legs: number[] = [];
  for (let lx = 20; lx < t.w - 10; lx += DECK.section) {
    const at = t.x + lx;
    if (!clear.some(([from, to]) => at + LEG > from && at < to)) legs.push(at);
  }
  return legs;
}

/** A deck leg's width, px. */
const LEG = 6;

/** One mezzanine: deck sections, with a striped end cap where it stops at a gap or ends. */
function drawDeck(ctx: Ctx, t: TopDef, x: number, floorY: number, clear: readonly (readonly [number, number])[]): void {
  const deck = pack('fh-deck');
  const y = t.y;
  // Its steel legs down to the track (stopping at it), clear of the stairs.
  const top = y + A.deck.h - 2;
  for (const lx of deckLegs(t, clear)) {
    const X = Math.round(lx - t.x + x);
    rect(ctx, K.ink, X, top, LEG, floorY - top);
    rect(ctx, K.steel, X + 1, top, LEG - 2, floorY - top);
  }
  for (let sx = 0; sx < t.w; sx += DECK.section) putPart(ctx, deck, x + sx, y, t.w - sx);
  const left = pack('fh-edge-left');
  const right = pack('fh-edge-right');
  putPart(ctx, left, x, y, Math.min(A['edge-left'].w, t.w / 2));
  const rw = Math.min(A['edge-right'].w, t.w / 2);
  // The right cap's striped end, its last rw px.
  const sw = Math.round(rw * ART);
  ctx.drawImage(right, right.width - sw, 0, sw, right.height, Math.round((x + t.w - rw) * ART) / ART, y, rw, right.height / ART);
}

/** How far a stair's flight reaches left of its landing, px. */
export const FLIGHT = 40;

/**
 * A stair (art 36): a flight of three treads on a steel stringer rising from the track on its left to a landing on a
 * post. He jumps to the landing; the flight is scenery. The art's landing is lower and shorter than the stair's
 * (40 x 19 px against 52 x 48), so its rows are spread evenly over the height, every third one repeated, and the
 * landing's plain right end is repeated to the landing's width: at art density each repeat is half a logical pixel.
 */
function stairArt(t: TopDef, floorY: number): Sprite {
  const up = floorY - t.y;
  return sprite(`fh:stair:${t.w}:${up}`, () => {
    const src = pack('fh-kit-stair-flight');
    const A = STAIR_ART;
    // Columns: the flight to the landing's left edge, widened to FLIGHT; then the landing, widened at its plain right end.
    const cols: number[] = [];
    const flightW = FLIGHT * ART;
    for (let i = 0; i < flightW; i++) cols.push(Math.min(A.landingX - 1, Math.floor((i * A.landingX) / flightW)));
    const landW = t.w * ART;
    const extra = landW - (src.width - A.landingX);
    for (let c: number = A.landingX; c < src.width; c++) {
      cols.push(c);
      if (c === A.deckEnd) for (let k = 0; k < extra; k++) cols.push(c);
    }
    // Rows: above the landing as drawn, then the rest spread to the landing's height above the track.
    const rows: number[] = [];
    for (let r = 0; r < A.landingY; r++) rows.push(r);
    const below = src.height - A.landingY;
    const want = up * ART;
    for (let i = 0; i < want; i++) rows.push(A.landingY + Math.min(below - 1, Math.floor((i * below) / want)));
    return refit(src, cols, rows);
  });
}
/** Where the stair art's landing starts, art px: its top row, its left column and a plain column of its deck. */
const STAIR_ART = { landingY: 32, landingX: 74, deckEnd: 108 } as const;

function drawStair(ctx: Ctx, t: TopDef, x: number, floorY: number): void {
  const art = stairArt(t, floorY);
  put(ctx, art, Math.round(x) - FLIGHT, t.y - STAIR_ART.landingY / ART);
}

/** The stretches of track each stair takes up, flight and landing, for keeping deck legs out of them. */
function stairSpans(level: Level): [number, number][] {
  return (level.tops ?? []).filter((t) => t.kind === 'stair').map((t) => [t.x - FLIGHT - 2, t.x + t.w + 2]);
}

/** Hurdle islands, stairs and the mezzanines. */
export function drawFhFurniture(ctx: Ctx, level: Level, camX: number): void {
  const clear = stairSpans(level);
  for (const t of level.tops ?? []) {
    const x = t.x - camX;
    if (!on(x - FLIGHT, t.w + FLIGHT)) continue;
    if (t.kind === 'stair') drawStair(ctx, t, x, level.floorY);
    else if (t.kind === 'mezzanine') drawDeck(ctx, t, x, level.floorY, clear);
  }
  const island = pack('fh-island');
  for (const s of level.solids) {
    if (s.kind !== 'island') continue;
    const x = s.x - camX;
    if (on(x, s.w)) put(ctx, island, x, s.y);
  }
}

// ---- Hazards ----------------------------------------------------------------------------

/**
 * The ball machine (art 36): a pitching machine clamped upside-down under a deck's lip, its barrel angled up over the
 * gap. Drawn at 1.5x its art (33 x 30), with its mouth at (21, 12): the ball leaves from there.
 */
export const MACHINE = { w: 33, h: 30, mouthX: 21, mouthY: 12 } as const;

/**
 * Where the ball machine stands: clamped under the left lip of the gap, its mouth just over the deck line where the
 * ball's flight starts, so every ball is seen leaving it.
 */
export function machineSpot(v: VentDef, level: Level): { x: number; y: number } {
  const start = volleyBallAt(v, v.baseY ?? level.floorY, 0);
  return { x: start.x + VOLLEY_BALL / 2 - MACHINE.mouthX, y: start.y + VOLLEY_BALL - MACHINE.mouthY };
}

/**
 * A volley zone: the ball machine under the gap's left lip, always there; while the zone is active, a volleyball
 * lobbed from its mouth arcs over the gap to the far lip. Only the ball hurts. No box, no trail, nothing before it
 * fires: a puff at the mouth as the ball leaves is the only extra.
 */
export function drawFhVent(ctx: Ctx, v: VentDef, vs: VentState, level: Level, camX: number, tune: Tunables): void {
  const x = v.x - camX;
  if (!on(x - MACHINE.w, v.w + MACHINE.w)) return;
  if (!v.volley) return; // the Field House has no floor vents
  const m = machineSpot(v, level);
  const mx = Math.round(m.x - camX);
  // As it fires, the frame with the puff at its mouth and the body kicked back.
  const firing = vs.phase === 'active' && vs.t < 8;
  ctx.drawImage(pack(firing ? 'fh-kit-ball-machine-fire' : 'fh-kit-ball-machine-idle'), mx, Math.round(m.y), MACHINE.w, MACHINE.h);
  if (vs.phase !== 'active') return;
  const k = Math.min(1, vs.t / ventFrames(tune).active);
  const b = volleyBallAt(v, v.baseY ?? level.floorY, k);
  put(ctx, pack('fh-ball'), b.x - camX, b.y);
}

/** How a rider is drawn: the shared Staticling frames, a little smaller than one on foot. */
export const CREW_SCALE = 0.8;

/**
 * An equipment cart, facing the way it is rolling, with speed lines behind it while it moves and its Staticlings
 * riding on top. The pack's cart is drawn at its hurt box's size (1.5x its cut size).
 */
export function drawFhCart(ctx: Ctx, cs: BookCartState, def: BookCartDef, level: Level, tune: Tunables, alpha: number, camX: number): void {
  const wx = cs.prevX + (cs.x - cs.prevX) * alpha;
  const r = bookCartRect(level, tune, wx, def);
  const x = r.x - camX;
  if (!on(x - 24, r.w + 48)) return;
  const moving = cs.x !== cs.prevX;
  // While moving, dir is the way it rolls; standing, it already faces the way it will go.
  const right = cs.dir === 1;
  if (moving) {
    const tail = right ? x - 4 : x + r.w + 4;
    for (const [dy, len] of [[9, 20], [16, 28], [24, 16]] as const) {
      ctx.fillStyle = K.streak;
      ctx.fillRect(Math.round(right ? tail - len : tail), r.y + dy, len, 2);
    }
  }
  const tick = Math.floor(wx / 4); // the riders bob with the wheels, so a stopped cart's riders stand still
  drawCrew(ctx, crewRects(level, tune, wx, def), camX, right, moving, tick, r.y);
  const art = pack(right ? 'fh-cart-right' : 'fh-cart-left');
  ctx.drawImage(art, Math.round(x * ART) / ART, Math.round(r.y * ART) / ART, r.w, r.h);
}

/** The riders, drawn behind the cart's front so they sit in it: walking frames as it rolls, smug while it stops. */
function drawCrew(ctx: Ctx, crew: Rect[], camX: number, right: boolean, moving: boolean, tick: number, top: number): void {
  for (let i = 0; i < crew.length; i++) {
    const c = crew[i]!;
    const hop = moving ? Math.floor((tick + i * 3) / 2) % 2 : 0;
    const feet = top + CREW.sink + 2 - hop;
    drawStaticArt(ctx, moving ? staticWalk(tick * 2 + i * 5) : 'smug', c.x + c.w / 2 - camX, feet, !right, CREW_SCALE);
  }
}

// ---- The challenge: three keys -------------------------------------------------------------

/** The keys still on their hooks, each on a bracket over its deck. A taken key leaves its empty hook. */
export function drawKeys({ ctx, state, camX }: Frame, task: TaskDef): void {
  const tick = state.tick;
  for (let i = 0; i < task.targets.length; i++) {
    const r = task.targets[i]!;
    const x = Math.round(r.x - camX);
    if (!on(x - 10, r.w + 20)) continue;
    // The bracket: a post from the deck up past the key, an arm over it.
    const deckY = r.y + r.h + 30;
    rect(ctx, K.ink, x + r.w + 4, r.y - 16, 3, deckY - (r.y - 16));
    rect(ctx, K.steel, x + r.w + 5, r.y - 15, 1, deckY - (r.y - 15));
    rect(ctx, K.ink, x + 4, r.y - 16, r.w + 3, 3);
    rect(ctx, K.steelHi, x + 5, r.y - 15, r.w + 1, 1);
    rect(ctx, K.ink, x + 5, r.y - 13, 2, 3);
    // The key on its hook and cord (art 36), 12 x 22; a taken key leaves the hook and cord.
    if (state.task.got[i]) {
      put(ctx, pack('fh-kit-hook-empty'), x, r.y - 10);
      continue;
    }
    const sway = Math.round(Math.sin(tick / 30 + i) * 0.6);
    put(ctx, pack('fh-kit-hook-with-key'), x + sway, r.y - 10);
  }
}

// ---- Check-ins and the hatch ---------------------------------------------------------------

/** A check-in: the lap-timer post on the track, its lamp green once he has checked in. */
export function drawFhCheckpoint(ctx: Ctx, x: number, floorY: number, stamped: boolean): void {
  const post = pack('fh-timer');
  const w = post.width / ART;
  const h = post.height / ART;
  put(ctx, post, x - w / 2, floorY - h);
  rect(ctx, K.ink, x - 6, floorY - h - 6, 12, 6);
  rect(ctx, stamped ? K.green : '#3a3f48', x - 5, floorY - h - 5, 10, 4);
}

/** The maintenance hatch, set into the track and centred on cx. While locked, three padlocks hold its lid down. */
export function drawFhHatch(ctx: Ctx, cx: number, floorY: number, locked: boolean): void {
  const hatch = pack('fh-hatch');
  const w = hatch.width / ART;
  const h = hatch.height / ART;
  put(ctx, hatch, cx - w / 2, floorY - h + 6);
  if (!locked) return;
  // The lid (art 36), shut over the opening, as wide as the hatch, and three padlocks along its front edge.
  put(ctx, pack('fh-kit-closed-hatch'), cx - w / 2, floorY - 6);
  const lock = pack('fh-kit-padlock-closed');
  for (let i = 0; i < 3; i++) put(ctx, lock, Math.round(cx - 18 + i * 18) - 3, floorY - 4);
}

/** The track behind a scene, with the floor at floorY. */
export function drawFhBackdrop(ctx: Ctx, floorY: number): void {
  rect(ctx, K.roof, 0, 0, W, floorY);
  rect(ctx, K.wall, 0, 30, W, floorY - 30);
  for (let x = 0; x < W; x += 48) rect(ctx, K.wallLo, x, 31, 1, floorY - 31);
  const win = pack('fh-window');
  for (let x = 10; x < W; x += 110) put(ctx, win, x, 40);
  const floor = pack('fh-floor');
  rect(ctx, K.ink, 0, floorY, W, VIEW.height - floorY);
  for (let x = 0; x < W; x += floor.width / ART) put(ctx, floor, x, floorY - FLOOR_EDGE);
}

/** The stair's landing height, for a test. */
export const STAIR_UP = STAIR.on;
