// Composes a frame: the lab, the furniture, the hazards, the pickups and
// Mr. Zorn. Positions here are in logical pixels (480 x 270); the canvas
// carries a 2x transform and the detailed art comes from sprites built at
// art density (see pix.ts, props.ts, labart.ts, zorn.ts).
//
// No words for the player are drawn here: captions and status live in the
// page so they stay legible when the playfield is scaled down on a phone.

import { coffeeRect, gogglesRect, plumeRect, type Level, type Point, type ProjectorDef, type Solid, type VentDef } from './level';
import { projectorRect, ventFrames, type ProjectorState, type SimState, type VentState } from './sim';
import { GAG, thumbsUp, type GagState } from './gags';
import { cartOsdRect, drawCartOsd, drawDecor, drawFloorTiles, drawWall, type ScreenWords } from './labart';
import { C, rect, type Ctx } from './palette';
import { ART, put } from './pix';
import {
  ATOM_FRAMES,
  CART_PAD,
  PLUME_FRAMES,
  atom,
  cart,
  chevron,
  cone,
  door,
  furniture,
  goggles as gogglesSprite,
  grate,
  mug,
  plume as plumeSprite,
  station,
  type CartLamp,
  type CartPose,
} from './props';
import { VIEW, frames, type Tunables } from './tunables';
import { drawZorn, zornHead, type ZornPose } from './zorn';

export { C, rect, type Ctx } from './palette';

export interface RenderOptions {
  boxes: boolean; // draw collision and hazard boxes
  gags: GagState; // jokes and small effects for this attempt
  words: ScreenWords; // equipment screen text in the player's language
}

const H = 1 / ART; // one art pixel

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** A rectangle with a one-art-pixel dark edge. */
function edged(ctx: Ctx, color: string, x: number, y: number, w: number, h: number, edge: string = C.outline): void {
  rect(ctx, edge, x - H, y - H, w + 1, h + 1);
  rect(ctx, color, x, y, w, h);
}

function hazardStripe(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  rect(ctx, C.hazardB, x, y, w, h);
  ctx.fillStyle = C.hazardA;
  for (let i = 0; i < w; i += 8) ctx.fillRect(x + i, y, Math.min(4, w - i), h);
}

export function drawSolid(ctx: Ctx, s: Solid, floorY: number, camX: number): void {
  const x = s.x - camX;
  if (x > VIEW.width || x + s.w < 0) return;
  if (s.kind === 'floor' || s.kind === 'wall') return;
  // A soft shadow on the floor under anything that stands on it.
  if (s.kind !== 'ledge') rect(ctx, C.tileShade, x - 2, floorY - 1, s.w + 4, 3);
  put(ctx, furniture(s.kind, s.w, s.h), x - H, s.y - H);
}

function drawVent(ctx: Ctx, v: VentDef, vs: VentState, level: Level, tune: Tunables, camX: number): void {
  const x = v.x - camX;
  if (x > VIEW.width + 80 || x + v.w < -80) return;
  const floorY = level.floorY;
  const plume = plumeRect(level, v);
  const px = plume.x - camX;
  const len = ventFrames(tune);
  const { phase, t } = vs;

  // Waiting area (first vent only) and hazard markings on the floor.
  const z = v.waitZone;
  if (z) {
    edged(ctx, C.wait, z.x - camX, floorY, z.w, 3);
    edged(ctx, C.wait, z.x - camX + z.w / 2 - 7, floorY + 22, 5, 9, C.ledgeLo);
    edged(ctx, C.wait, z.x - camX + z.w / 2 + 2, floorY + 22, 5, 9, C.ledgeLo);
  }
  hazardStripe(ctx, x - 16, floorY, 16, 3);
  hazardStripe(ctx, x + v.w, floorY, 16, 3);

  // Grate. It rattles during the warning.
  const rattle = phase === 'warn' ? (Math.floor(t / 3) % 2 === 0 ? -1 : 1) : 0;
  put(ctx, grate(v.w), x + rattle - H, floorY - 3);

  if (phase === 'warn') {
    // Chevrons stack up one by one until they span the plume's full height,
    // so the warning also shows how much time is left and where it will hit.
    const count = Math.max(4, Math.round(plume.h / 18));
    const shown = Math.min(count, 1 + Math.floor((t / len.warn) * count));
    const rise = Math.floor(t / 4) % 3;
    const spacing = (plume.h - 14) / (count - 1);
    const mark = chevron();
    const cx = px + plume.w / 2;
    for (let i = 0; i < shown; i++) put(ctx, mark, cx - mark.width / ART / 2, floorY - 14 - i * spacing - rise);
    // Wisps of gas.
    for (let i = 0; i < 3; i++) {
      const wy = floorY - 6 - ((t * 2 + i * 13) % 34);
      edged(ctx, C.gasB, px + 5 + i * 9, wy, 2, 2.5, C.gasD);
    }
  } else if (phase === 'active') {
    // Solid plume. Its drawn footprint is exactly the damaging rectangle.
    put(ctx, plumeSprite(plume.w, plume.h, Math.floor(t / 8) % PLUME_FRAMES), px, plume.y);
  }
}

// ---- Atoms and pickups -------------------------------------------------------

/** A 2 px thick octagon outline, for the ring that collapses when an atom is collected. */
function popRing(ctx: Ctx, cx: number, cy: number, r: number, color: string): void {
  const k = Math.round(r * 0.45);
  ctx.fillStyle = color;
  ctx.fillRect(cx - k, cy - r, k * 2, 2);
  ctx.fillRect(cx - k, cy + r - 2, k * 2, 2);
  ctx.fillRect(cx - r, cy - k, 2, k * 2);
  ctx.fillRect(cx + r - 2, cy - k, 2, k * 2);
  for (let i = 1; i < r - k; i++) {
    ctx.fillRect(cx - k - i - 1, cy - r + i, 2, 2);
    ctx.fillRect(cx + k + i - 1, cy - r + i, 2, 2);
    ctx.fillRect(cx - k - i - 1, cy + r - i - 2, 2, 2);
    ctx.fillRect(cx + k + i - 1, cy + r - i - 2, 2, 2);
  }
}

/** Main-route atom: gold, one orbit. Detour atom: violet, two crossed orbits. Centred on cx, cy. */
export function drawAtom(ctx: Ctx, cx: number, cy: number, kind: 'main' | 'bonus', frame = 0): void {
  const s = atom(kind, frame);
  put(ctx, s, cx - s.width / ART / 2, cy - s.height / ART / 2);
}

export function drawGoggles(ctx: Ctx, cx: number, cy: number): void {
  const s = gogglesSprite();
  put(ctx, s, cx - s.width / ART / 2, cy - s.height / ART / 2);
}

/** Mug with a handle. `level` is how full it is drawn, 0 to 1. */
export function drawMug(ctx: Ctx, cx: number, cy: number, level: number, steamTick: number | null): void {
  const s = mug(Math.ceil(Math.max(0, Math.min(1, level)) * 4));
  put(ctx, s, cx - 6, cy - s.height / ART / 2);
  if (steamTick !== null) {
    const a = Math.floor(steamTick / 12) % 2;
    edged(ctx, C.white, cx - 3 + a, cy - 11, 1.5, 3, C.steelLo);
    edged(ctx, C.white, cx + 1 - a, cy - 13, 1.5, 3, C.steelLo);
  }
}

function drawCheckpoint(ctx: Ctx, level: Level, stamped: boolean, camX: number): void {
  const x = Math.round(level.checkpoint.x - camX);
  if (x > VIEW.width + 30 || x < -30) return;
  const floorY = level.floorY;
  // Floor marker so the respawn spot is obvious once it is stamped.
  if (stamped) edged(ctx, C.stamp, level.checkpoint.spawnX - camX - 4, floorY, 22, 3);
  put(ctx, station(stamped), x - 15, floorY - 72.5);
}

// ---- Runaway Projector -------------------------------------------------------

/** The cart at body position x (left edge), standing on floorY. */
export function drawProjector(
  ctx: Ctx,
  x: number,
  floorY: number,
  tune: Tunables,
  pr: Pick<ProjectorState, 'dir' | 'phase' | 't' | 'stop'>,
  tick: number,
  screenText: string | null = null, // shown above a recovering cart
  screenLeft: number | null = null, // left edge of that screen, when furniture pushes it off centre
): void {
  const w = tune.projectorWidth;
  const top = floorY - tune.projectorHeight;
  const d = pr.dir;
  const pose: CartPose = pr.phase === 'warn' ? 'back' : pr.phase === 'charge' ? 'fwd' : pr.phase === 'recover' ? 'slump' : 'up';
  const lamp: CartLamp = pr.phase === 'warn' || pr.phase === 'charge' ? 'lit' : pr.phase === 'recover' ? 'off' : 'idle';
  const spin = pr.phase === 'roll' || pr.phase === 'charge' ? Math.floor(tick / (pr.phase === 'charge' ? 2 : 6)) % 2 : 0;

  rect(ctx, C.tileShade, x - 1, floorY - 1, w + 2, 3);
  if (pr.phase === 'warn' || pr.phase === 'charge') {
    // Light spilling from the lamp, in front of the cart.
    const light = cone();
    put(ctx, light, d === 1 ? x + w - 1 : x + 1 - light.width / ART, top + 13 - light.height / ART / 2, d === -1);
  }
  put(ctx, cart(pose, lamp, spin), x - CART_PAD / ART, top - CART_PAD / ART, d === -1);

  if (pr.phase === 'charge') {
    // Speed lines trailing behind.
    const bx = d === 1 ? x - 16 : x + w + 3;
    for (let i = 0; i < 3; i++) edged(ctx, C.white, bx + ((tick + i * 3) % 4), top + 5 + i * 8, 12 - i * 3, 1.5, C.steelLo);
  }
  if (pr.phase === 'recover') {
    // Countdown pips: one disappears per quarter of the recovery.
    const total = frames(tune.projectorRecover);
    const left = Math.max(1, Math.ceil(((total - pr.t) / total) * 4));
    if (screenText) {
      drawCartOsd(ctx, screenLeft ?? cartOsdRect([], x, w, top, screenText).x, top - 2, screenText, left);
    } else {
      for (let i = 0; i < left; i++) edged(ctx, C.chalk, x + 3 + i * 6, top - 8, 4, 4);
    }
    // Chalk snapshot of the stop, cleared when the recovery ends.
    if (pr.stop === 'wall') {
      // Contact force from the obstacle on the cart: a burst at the contact
      // point and an arrow pointing away from the obstacle.
      const ex = d === 1 ? x + w + 1 : x - 3;
      for (const [bx, by] of [[ex, top + 8], [ex - d * 3, top + 3], [ex - d * 3, top + 13], [ex, top + 17]] as const) edged(ctx, C.chalk, bx, by, 2, 2);
      const ay = screenText ? top - 27 : top - 19;
      const tail = d === 1 ? x + w - 2 : x + 2; // starts over the contact side
      const tip = tail - d * 20;
      rect(ctx, C.outline, Math.min(tail, tip) - H, ay - H, 21, 3);
      for (let i = 0; i < 4; i++) {
        rect(ctx, C.outline, tip + d * i * 2 - H, ay - i * 2 - H, 3, 3);
        rect(ctx, C.outline, tip + d * i * 2 - H, ay + i * 2 - H, 3, 3);
      }
      rect(ctx, C.chalk, Math.min(tail, tip), ay, 20, 2);
      for (let i = 0; i < 4; i++) {
        rect(ctx, C.chalk, tip + d * i * 2, ay - i * 2, 2, 2);
        rect(ctx, C.chalk, tip + d * i * 2, ay + i * 2, 2, 2);
      }
      // Dashed drop line from the arrow to the contact point.
      if (!screenText) for (let dy = 12; dy < 24; dy += 4) edged(ctx, C.chalk, tail, ay + dy, 1, 2);
    } else {
      // Stopped by itself at the end of its lane: braking marks behind the wheels.
      ctx.fillStyle = C.steelDark;
      const sx = d === 1 ? x - 18 : x + w + 2;
      ctx.fillRect(sx, floorY + 1, 16, 1);
      ctx.fillRect(sx + (d === 1 ? 0 : 4), floorY + 4, 12, 1);
      for (let i = 0; i < 3; i++) ctx.fillRect(sx + i * 6, floorY + 7, 3, 1);
    }
  }
}

/** The lane the cart is about to take. Dashed edges and arrowheads, so it reads without colour. */
function drawBeam(ctx: Ctx, def: ProjectorDef, pr: ProjectorState, level: Level, tune: Tunables, camX: number): void {
  if (pr.phase !== 'warn' && pr.phase !== 'charge') return;
  const floorY = level.floorY;
  const top = floorY - tune.projectorHeight;
  const from = pr.dir === 1 ? pr.x + tune.projectorWidth : pr.x;
  const to = pr.dir === 1 ? def.xMax : def.xMin;
  const length = Math.abs(to - from);
  if (length < 2) return;
  const x0 = Math.round(Math.min(from, to) - camX);
  ctx.globalAlpha = 0.22;
  rect(ctx, C.beam, x0, top + 2, length, tune.projectorHeight - 2);
  ctx.globalAlpha = 1;
  for (let dx = 0; dx < length; dx += 12) {
    const seg = Math.min(6, length - dx);
    edged(ctx, C.red, x0 + dx, top + 1, seg, 1.5, C.redLo);
    rect(ctx, C.redLo, x0 + dx, floorY - 1, seg, 1);
  }
  // Arrowheads along the lane, pointing the way it will go.
  for (let dx = 20; dx < length - 8; dx += 40) {
    const ax = pr.dir === 1 ? x0 + dx : x0 + length - dx;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < 8; i++) {
        const sx = ax - pr.dir * i;
        if (pass === 0) {
          rect(ctx, C.redLo, sx - H, top + 12 - i - H, 3, 3);
          rect(ctx, C.redLo, sx - H, top + 13 + i - H, 3, 3);
        } else {
          rect(ctx, C.white, sx, top + 12 - i, 2, 2);
          rect(ctx, C.white, sx, top + 13 + i, 2, 2);
        }
      }
    }
  }
}

function drawExit(ctx: Ctx, level: Level, camX: number, tick: number): void {
  const e = level.exit;
  const x = e.x - camX;
  if (x > VIEW.width + 16 || x + e.w < -16) return;
  put(ctx, door(e.w, e.h), x - 5.5, e.y - 5.5);
  // Lit sign with a moving arrow.
  edged(ctx, C.exitSign, x - 1, e.y - 21, e.w + 2, 11);
  rect(ctx, C.white, x - 1, e.y - 21, e.w + 2, H);
  const slide = Math.floor(tick / 10) % 3;
  ctx.fillStyle = C.white;
  for (let i = 0; i < 2; i++) {
    const ax = x + 5 + i * 11 + slide * 2;
    for (let k = 0; k < 4; k++) {
      ctx.fillRect(ax + k, e.y - 19 + k, 2, 1.5);
      ctx.fillRect(ax + k, e.y - 12.5 - k, 2, 1.5);
    }
  }
}

function drawStart(ctx: Ctx, level: Level, camX: number): void {
  const m = level.startMat;
  edged(ctx, C.exitSign, m.x - camX, m.y, m.w, 3);
}

/** Hollow frame around the figure: steady, never flashing. */
function outlineFrame(ctx: Ctx, x: number, y: number, color: string, dashed: boolean): void {
  const x0 = x - 4;
  const y0 = y - 4;
  const w = 22;
  const h = 37;
  const bar = (bx: number, by: number, bw: number, bh: number): void => edged(ctx, color, bx, by, bw, bh);
  if (!dashed) {
    bar(x0, y0, w, 2);
    bar(x0, y0 + h - 2, w, 2);
    bar(x0, y0, 2, h);
    bar(x0 + w - 2, y0, 2, h);
    rect(ctx, color, x0, y0, w, 2);
    rect(ctx, color, x0, y0 + h - 2, w, 2);
    return;
  }
  for (let i = 0; i < w; i += 6) {
    bar(x0 + i, y0, 3, 2);
    bar(x0 + i, y0 + h - 2, 3, 2);
  }
  for (let i = 0; i < h; i += 6) {
    bar(x0, y0 + i, 2, 3);
    bar(x0 + w - 2, y0 + i, 2, 3);
  }
}

/** A four-point glint, growing then shrinking. k runs 0 to 1. */
function sparkle(ctx: Ctx, cx: number, cy: number, k: number): void {
  const r = Math.max(1, Math.round(Math.sin(Math.min(1, k) * Math.PI) * 5));
  rect(ctx, C.goldLo, cx - r - H, cy - H, r * 2 + 2, 2);
  rect(ctx, C.goldLo, cx - H, cy - r - H, 2, r * 2 + 2);
  rect(ctx, C.white, cx - r, cy, r * 2 + 1, 1);
  rect(ctx, C.white, cx, cy - r, 1, r * 2 + 1);
  if (r > 2) rect(ctx, C.white, cx - 1, cy - 1, 3, 3);
}

function pickupVisible(p: Point, camX: number): boolean {
  return p.x - camX > -20 && p.x - camX < VIEW.width + 20;
}

export function render(
  ctx: Ctx,
  state: SimState,
  level: Level,
  tune: Tunables,
  alpha: number,
  options: RenderOptions,
): void {
  // The camera settles on the art grid, half a logical pixel at a time.
  const camX = Math.round(lerp(state.camera.prevX, state.camera.x, alpha) * ART) / ART;
  const p = state.player;
  const bob = Math.floor(state.tick / 20) % 2;

  const gags = options.gags;
  drawWall(ctx, level, camX);
  drawDecor(ctx, level, gags, options.words, camX);
  drawFloorTiles(ctx, level.floorY, camX);
  drawExit(ctx, level, camX, state.tick);
  drawStart(ctx, level, camX);
  drawCheckpoint(ctx, level, state.checkpoint, camX);
  for (const s of level.solids) drawSolid(ctx, s, level.floorY, camX);
  for (let i = 0; i < level.vents.length; i++) drawVent(ctx, level.vents[i]!, state.vents[i]!, level, tune, camX);

  // Beams go under the carts and the player; carts go under the pickups.
  for (let i = 0; i < level.projectors.length; i++) drawBeam(ctx, level.projectors[i]!, state.projectors[i]!, level, tune, camX);
  for (let i = 0; i < level.projectors.length; i++) {
    const pr = state.projectors[i]!;
    const x = Math.round(lerp(pr.prevX, pr.x, alpha) * ART) / ART - camX;
    if (x > VIEW.width + 20 || x + tune.projectorWidth < -20) continue;
    // From the racks on, a stopped cart's screen asks for its input. It keeps off the furniture beside the cart.
    const word = i >= 1 ? options.words.input : null;
    const screenLeft = word ? cartOsdRect(level.solids, pr.x, tune.projectorWidth, level.floorY - tune.projectorHeight, word).x - pr.x + x : null;
    drawProjector(ctx, x, level.floorY, tune, pr, state.tick, word, screenLeft);
  }

  const turn = Math.floor(state.tick / 7);
  for (let i = 0; i < level.atoms.length; i++) {
    if (state.atoms[i]) continue;
    const a = level.atoms[i]!;
    const x = a.x - camX;
    if (x < -14 || x > VIEW.width + 14) continue;
    drawAtom(ctx, x, a.y + ((i + bob) % 2), a.kind, (turn + i * 3) % ATOM_FRAMES);
  }
  // A collected atom's ring collapses inward once.
  for (const pop of gags.pops) {
    const k = pop.t / frames(GAG.popTime);
    const r = Math.max(1, Math.round(10 * (1 - k)));
    popRing(ctx, Math.round(pop.x - camX), pop.y, r + 1, C.outline);
    popRing(ctx, Math.round(pop.x - camX), pop.y, r, pop.kind === 'main' ? C.gold : C.violet);
  }
  if (level.goggles && state.goggles.available && pickupVisible(level.goggles, camX)) {
    drawGoggles(ctx, level.goggles.x - camX, level.goggles.y + bob);
  }
  if (level.coffee && state.coffee.available && pickupVisible(level.coffee, camX)) {
    drawMug(ctx, level.coffee.x - camX, level.coffee.y + bob, 1, state.tick);
  }

  if (state.mode === 'hit' || state.mode === 'gameover') {
    // Non-flashing feedback: the figure lifts and fades where the wipeout happened.
    const total = frames(tune.respawnDelay);
    const k = state.mode === 'hit' ? 1 - state.hitTimer / total : 1;
    ctx.globalAlpha = Math.max(0.25, 1 - k);
    drawZorn(ctx, state.hitAt.x - camX, state.hitAt.y - k * 26, p.facing, 'hit');
    ctx.globalAlpha = 1;
  } else {
    const x = Math.round(lerp(p.prevX, p.x, alpha) * ART) / ART - camX;
    const y = Math.round(lerp(p.prevY, p.y, alpha) * ART) / ART;
    const pose: ZornPose = !p.grounded
      ? p.vy < 0
        ? 'rise'
        : 'fall'
      : Math.abs(p.vx) > 20
        ? 'run'
        : thumbsUp(gags, state, level, tune)
          ? 'thumb'
          : 'idle';
    // Run frames follow distance covered, so the feet match the ground speed.
    const frame = pose === 'run' ? Math.floor(Math.abs(p.x) / 11) & 3 : pose === 'idle' ? Math.floor(state.tick / 36) & 1 : 0;
    rect(ctx, C.tileShade, x + 1, level.floorY - 1, tune.playerWidth - 2, 2);
    drawZorn(ctx, x, y, p.facing, pose, frame, state.goggles.worn);
    if (gags.scalp === 'found' && gags.scalpT < frames(GAG.shineTime)) {
      // The autofocus has found the shiniest thing in the room.
      const h = zornHead(p.facing, pose, frame);
      sparkle(ctx, Math.round(x + h.x) - 2, Math.round(y + h.y) - 1, gags.scalpT / frames(GAG.shineTime));
    }
    if (state.coffee.timer > 0) {
      // Warm frame for the whole effect; it turns dashed for the last two
      // seconds and is gone on the exact step protection ends.
      const total = frames(tune.coffeeTime);
      outlineFrame(ctx, x, y, C.warm, state.coffee.timer <= 120);
      drawMug(ctx, x + 6, y - 15, Math.ceil((state.coffee.timer / total) * 4) / 4, null);
    } else if (state.shieldTimer > 0) {
      outlineFrame(ctx, x, y, C.shield, false);
    }
  }

  if (gags.fly) {
    // The goggles fly off, with one thin glint.
    const k = gags.fly.t / frames(GAG.flyTime);
    const fx = gags.fly.x - camX + gags.fly.dir * k * 26;
    const fy = gags.fly.y - Math.sin(k * Math.PI) * 18 + k * 10;
    drawGoggles(ctx, fx, fy);
    if (k > 0.3 && k < 0.6) rect(ctx, C.white, fx - 3, fy - 12, 1, 5);
  }

  if (options.boxes) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#ff3bd4';
    ctx.strokeRect(Math.round(p.x - camX) + 0.5, Math.round(p.y) + 0.5, tune.playerWidth - 1, tune.playerHeight - 1);
    for (const v of level.vents) {
      const pr = plumeRect(level, v);
      ctx.strokeRect(pr.x - camX + 0.5, pr.y + 0.5, pr.w - 1, pr.h - 1);
    }
    for (const pr of state.projectors) {
      const b = projectorRect(level, tune, pr.x);
      ctx.strokeRect(Math.round(b.x - camX) + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
    }
    ctx.strokeStyle = '#3bff8a';
    ctx.strokeRect(level.exit.x - camX + 0.5, level.exit.y + 0.5, level.exit.w - 1, level.exit.h - 1);
    ctx.strokeRect(level.checkpoint.x - camX + 0.5, 0.5, 0, level.floorY);
    ctx.strokeStyle = '#ffe14d';
    const half = tune.atomHalf;
    for (let i = 0; i < level.atoms.length; i++) {
      if (state.atoms[i]) continue;
      const a = level.atoms[i]!;
      ctx.strokeRect(a.x - half - camX + 0.5, a.y - half + 0.5, half * 2 - 1, half * 2 - 1);
    }
    for (const r of [level.goggles && gogglesRect(level.goggles), level.coffee && coffeeRect(level.coffee)]) {
      if (r) ctx.strokeRect(r.x - camX + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    }
    ctx.strokeStyle = '#ffffff';
    for (const s of level.solids) ctx.strokeRect(s.x - camX + 0.5, s.y + 0.5, s.w - 1, s.h - 1);
  }
}
