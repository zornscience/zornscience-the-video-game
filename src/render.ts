// Composes a frame: the lab, the furniture, the hazards, the pickups and
// Mr. Zorn. Positions here are in logical pixels (480 x 270); the canvas
// carries a 2x transform. The bitmap art is the sprite pack's, at logical
// density (see pack.ts, props.ts, labart.ts, zorn.ts); whole-pixel positions
// keep it crisp.
//
// No words for the player are drawn here: captions and status live in the
// page so they stay legible when the playfield is scaled down on a phone.

import {
  bookCartRect,
  coffeeRect,
  doorRect,
  flameRect,
  gogglesRect,
  ledgeRect,
  liftRect,
  trayRect,
  trayRiderRect,
  ballRect,
  passRect,
  plumeRect,
  puffRect,
  riderRect,
  spillRect,
  LOCKER,
  type BurnerDef,
  type Level,
  type LockerDoorDef,
  type Point,
  type Solid,
  type SpillDef,
  type StaticlingDef,
  type VentDef,
} from './level';
import { burnerFrames, doorFrames, exitLocked, projectorRect, staticlingRect, staticlingTaunting, ventFrames, type BookCartState, type ProjectorState, type SimState, type StaticlingState, type VentState } from './sim';
import { BOARD_UP, drawCafeteriaBoard, drawCafeteriaDoors, drawGalleriaCheckpoint, drawGalleriaFloor, drawGalleriaSolid, drawGalleriaWall, drawLedges, drawLifts, drawPendulum } from './galleriaart';
import { ANCHOR, drawHallFloor, drawHallWall } from './hallart';
import { drawLunchBelts, drawLunchFloor, drawLunchSolid, drawLunchTops, drawLunchWall, drawMilk, drawServiceDoor, steamed } from './lunchart';
import { HALL_BENCH } from './hall';
import { drawBalls, drawCourtMarks, drawGymCheckpoint, drawGymDoor, drawGymFloor, drawGymPulls, drawGymTops, drawGymWall, drawLaunchers, drawNets } from './gymart';
import { drawFileCart, drawJet, drawOfficeCheckpoint, drawOfficeDoor, drawOfficeFloor, drawOfficeSolid, drawOfficeTops, drawOfficeWall } from './officeart';
import { pack } from './pack';
import { GAG, thumbsUp, type GagState } from './gags';
import { cartOsdRect, drawCartOsd, drawDecor, drawFloorTiles, drawWall, type ScreenWords } from './labart';
import { C, rect, type Ctx } from './palette';
import { put1 } from './pix';
import {
  FLAME_FRAMES,
  PLUME_FRAMES,
  SPILL_FRAMES,
  atom,
  burner as burnerSprite,
  cart,
  chargeMark,
  chevron,
  door,
  doorMark,
  flame as flameSprite,
  flameMark,
  furniture,
  goggles as gogglesSprite,
  grate,
  groundMark,
  hallPass,
  mug,
  pilot,
  plume as plumeSprite,
  spill as spillSprite,
  staticling as staticlingSprite,
  staticlingAct,
  staticlingGrounded,
  staticlingProp,
  station,
  wisps,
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

const H = 1; // edge width: one logical pixel, the sprite art's own pixel size
const SHADE = 'rgba(70, 40, 20, 0.22)'; // a soft shadow on the floor

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** A rectangle with a one-pixel dark edge. */
function edged(ctx: Ctx, color: string, x: number, y: number, w: number, h: number, edge: string = C.outline): void {
  rect(ctx, edge, x - H, y - H, w + 2 * H, h + 2 * H);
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
  if (s.kind === 'locker') return; // drawn with its door, by drawLocker
  if (s.kind !== 'ledge') rect(ctx, SHADE, x - 2, floorY - 1, s.w + 4, 3);
  if (s.kind === 'bench') {
    // The pack's bench frame is one pixel bigger all round than the seat.
    put1(ctx, furniture(s.kind, s.w, s.h), x - HALL_BENCH.inset, s.y - 1);
    return;
  }
  put1(ctx, furniture(s.kind, s.w, s.h), x, s.y);
}

function drawVent(ctx: Ctx, v: VentDef, vs: VentState, level: Level, tune: Tunables, camX: number): void {
  const x = v.x - camX;
  if (x > VIEW.width + 80 || x + v.w < -80) return;
  const floorY = v.baseY ?? level.floorY; // the surface the grille is set in
  const plume = plumeRect(level, v);
  const px = plume.x - camX;
  const len = ventFrames(tune);
  const { phase, t } = vs;

  // Waiting area and hazard markings on the floor. The footprints go in the floor's face, where there is one.
  const z = v.waitZone;
  if (z) {
    edged(ctx, C.wait, z.x - camX, floorY, z.w, 3);
    if (floorY === level.floorY && level.id !== 'galleria') {
      edged(ctx, C.wait, z.x - camX + z.w / 2 - 7, floorY + 17, 5, 8, C.cyanLo);
      edged(ctx, C.wait, z.x - camX + z.w / 2 + 2, floorY + 17, 5, 8, C.cyanLo);
    }
  }
  hazardStripe(ctx, x - 16, floorY, 16, 3);
  hazardStripe(ctx, x + v.w, floorY, 16, 3);

  // Grate. It rattles during the warning.
  const rattle = phase === 'warn' ? (Math.floor(t / 3) % 2 === 0 ? -1 : 1) : 0;
  const g = grate();
  put1(ctx, g, x + v.w / 2 - g.width / 2 + rattle, floorY - g.height);

  if (phase === 'warn') {
    // Chevrons stack up one by one until they span the plume's full height,
    // so the warning also shows how much time is left and where it will hit.
    const count = Math.max(4, Math.round(plume.h / 18));
    const shown = Math.min(count, 1 + Math.floor((t / len.warn) * count));
    const rise = Math.floor(t / 4) % 3;
    const spacing = (plume.h - 14) / (count - 1);
    const mark = chevron();
    const cx = px + plume.w / 2;
    // Wisps of gas curl up from the grate, behind the chevrons.
    const gas = level.id === 'lunch' ? steamed(wisps(), 'wisps') : wisps();
    put1(ctx, gas, cx - gas.width / 2, floorY - 4 - gas.height - (Math.floor(t / 10) % 2), Math.floor(t / 20) % 2 === 1);
    for (let i = 0; i < shown; i++) put1(ctx, mark, cx - mark.width / 2, floorY - 14 - i * spacing - rise);
  } else if (phase === 'active') {
    const frame = Math.floor(t / 12) % PLUME_FRAMES;
    const cloud = plumeSprite(plume.w, plume.h, frame);
    put1(ctx, level.id === 'lunch' ? steamed(cloud, `plume:${plume.w}:${plume.h}:${frame}`) : cloud, px, plume.y);
  }
}

// ---- Burner, Staticling, spill ------------------------------------------------

function drawBurner(ctx: Ctx, b: BurnerDef, bs: VentState, tune: Tunables, camX: number): void {
  const cx = Math.round(b.x - camX);
  if (cx > VIEW.width + 20 || cx < -20) return;
  const f = flameRect(tune, b);
  const fx = f.x - camX;
  const body = burnerSprite();
  const { phase, t } = bs;
  if (phase === 'active') {
    // Draw behind the burner so the flame meets the nozzle.
    put1(ctx, flameSprite(f.w, f.h, Math.floor(t / 6) % FLAME_FRAMES), fx, f.y);
  }
  put1(ctx, body, cx - body.width / 2, b.baseY - body.height);
  if (phase === 'warn') {
    // A small blue flame, and marks stacking up to the height the flame will reach.
    const len = burnerFrames(tune);
    const small = pilot(Math.floor(t / 5) % 2);
    put1(ctx, small, cx - small.width / 2, b.baseY - body.height - small.height + 2);
    const mark = flameMark();
    const count = 3;
    const shown = Math.min(count, 1 + Math.floor((t / len.warn) * count));
    for (let i = 0; i < shown; i++) put1(ctx, mark, cx - mark.width / 2, b.baseY - 22 - i * 9 - (Math.floor(t / 4) % 2));
  }
}

function drawSpill(ctx: Ctx, sp: SpillDef, level: Level, camX: number, tick: number): void {
  const x = sp.x - camX;
  if (x > VIEW.width + 16 || x + sp.w < -16) return;
  if (level.id === 'lunch') {
    drawMilk(ctx, sp, level, camX, tick);
    return;
  }
  const s = spillSprite(sp.w, Math.floor(tick / 24) % SPILL_FRAMES);
  put1(ctx, s, x, level.floorY - 3);
}

function drawStaticling(ctx: Ctx, def: StaticlingDef, st: StaticlingState, tune: Tunables, alpha: number, camX: number, tick: number): void {
  const x = Math.round(lerp(st.prevX, st.x, alpha)) - camX;
  if (x > VIEW.width + 20 || x + tune.staticWidth < -20) return;
  if (st.grounded) {
    const flat = staticlingGrounded();
    put1(ctx, flat, x - 3, def.y - flat.height);
    // The ground symbol rises out of it and then stays.
    const mark = groundMark();
    const lift = Math.min(10, Math.floor(st.t / 2));
    put1(ctx, mark, x + tune.staticWidth / 2 - mark.width / 2, def.y - flat.height - 4 - lift);
    return;
  }
  const acting = st.windup > 0 || staticlingTaunting(st) ? def.throws : undefined;
  const s = acting ? staticlingAct(acting, st.windup > 0) : staticlingSprite(Math.floor(tick / 8) % 2);
  put1(ctx, s, x - (acting ? 7 : 3), def.y - s.height, st.dir === -1);
}

// ---- Locker doors, book carts, the Hall Pass -------------------------------------

/**
 * A locker in play: the pack's four frames, placed by the frame's anchor so
 * the body is exactly its solid and the open door exactly doorRect. Shut, it
 * is furniture. It rattles through the warning, with marks stacking up where
 * the door will stand, then the door swings out to the right.
 */
function drawLocker(ctx: Ctx, d: LockerDoorDef, ds: VentState, level: Level, tune: Tunables, camX: number): void {
  const r = doorRect(level, tune, d);
  const x = d.x - camX;
  if (x > VIEW.width + 40 || x + 60 < -40) return;
  const floorY = level.floorY;
  const { phase, t } = ds;
  const len = doorFrames(tune);
  const fx = x + 3 - ANCHOR.locker.x;
  const fy = floorY - ANCHOR.locker.y;
  const dx = r.x - camX;

  // The floor under the door's swing is marked the whole time, like the floor beside a vent.
  hazardStripe(ctx, dx, floorY, r.w, 3);
  rect(ctx, SHADE, x - 2, floorY - 1, LOCKER.w + 4, 3);

  // The half-open frame is only ever shown while the door cannot hurt: at the
  // very end of the rattle and just after it shuts.
  const SWING = 5;
  if (phase === 'active') {
    put1(ctx, pack('locker-open'), fx, fy);
    return;
  }
  if (phase === 'safe') {
    put1(ctx, pack(t < SWING ? 'locker-opening' : 'locker-closed'), fx, fy);
    return;
  }
  if (t >= len.warn - SWING) put1(ctx, pack('locker-opening'), fx, fy);
  else put1(ctx, pack('locker-rattle'), fx + (Math.floor(t / 4) % 2 === 0 ? 0 : 1), fy);
  // The pack's cue above the cap, and bars stacking up from the floor until
  // they span the open door: how long is left, and exactly where it will stand.
  const cue = pack('locker-cue');
  put1(ctx, cue, x + LOCKER.w / 2 - cue.width / 2, floorY - LOCKER.h - 9 - (Math.floor(t / 6) % 2));
  const count = 4;
  const shown = Math.min(count, 1 + Math.floor((t / len.warn) * count));
  const spacing = (r.h - 5) / (count - 1);
  const mark = doorMark(r.w);
  for (let i = 0; i < shown; i++) put1(ctx, mark, dx, floorY - 5 - Math.round(i * spacing));
}

/** Which of the pack's cart frames to show: an easy roll, or the quicker, wobblier one of the late rush. */
export function cartFrame(tick: number, rush: boolean): 'cart-roll-0' | 'cart-roll-1' | 'cart-panic' {
  if (rush) return Math.floor(tick / 5) % 2 === 0 ? 'cart-roll-1' : 'cart-panic'; // about 80 ms a frame
  return Math.floor(tick / 7) % 2 === 0 ? 'cart-roll-0' : 'cart-roll-1'; // about 110 ms a frame
}

/**
 * The landing edge of a book cart. The pack's cart is a dark trolley whose books
 * and handle break up its outline, so the height he lands at is marked the way
 * every other surface he can stand on is: a pale lip, here with a dark line
 * round it so it holds against the blue lockers and the white wall alike. It
 * is exactly as wide as the cart's box and its top row is the box's top.
 */
export const CART_RIM = { h: 3 } as const;
function drawCartRim(ctx: Ctx, x: number, top: number, w: number): void {
  rect(ctx, C.outline, x - 1, top - 1, w + 2, CART_RIM.h + 2);
  rect(ctx, C.lip, x, top, w, CART_RIM.h);
  rect(ctx, C.white, x, top, w, 1);
}

function drawBookCart(ctx: Ctx, cs: BookCartState, level: Level, tune: Tunables, alpha: number, camX: number, tick: number, rush: boolean): void {
  const wx = Math.round(lerp(cs.prevX, cs.x, alpha));
  const x = wx - camX;
  if (x > VIEW.width + 40 || x + tune.bookCartWidth < -40) return;
  const r = bookCartRect(level, tune, wx);
  rect(ctx, SHADE, x - 1, level.floorY - 1, r.w + 2, 3);
  // The frame's anchor is the middle of the cart on the floor. As painted it rolls right, pushed from its handle.
  put1(ctx, pack(cartFrame(tick, rush)), x + r.w / 2 - 1 - ANCHOR.cart.x, level.floorY - ANCHOR.cart.y, cs.dir === -1);
  drawCartRim(ctx, x, r.y, r.w);
  if (cs.rider === 'none') return;
  const rr = riderRect(level, tune, wx);
  const rx = rr.x - camX;
  if (cs.rider === 'grounded') {
    const flat = staticlingGrounded();
    put1(ctx, flat, rx - 3, r.y - flat.height);
    const mark = groundMark();
    const lift = Math.min(10, Math.floor(cs.riderT / 2));
    put1(ctx, mark, rx + rr.w / 2 - mark.width / 2, r.y - flat.height - 4 - lift);
    return;
  }
  const s = staticlingSprite(Math.floor(tick / 8) % 2);
  if (cs.rider === 'gather') {
    // The warning chevron rises as the rider's shape firms up.
    const k = Math.min(1, cs.riderT / frames(tune.riderGather));
    ctx.globalAlpha = 0.25 + 0.5 * k;
    put1(ctx, s, rx - 3, r.y - s.height, cs.dir === -1);
    ctx.globalAlpha = 1;
    const mark = chevron();
    put1(ctx, mark, rx + (rr.w - mark.width) / 2, r.y - s.height - mark.height - Math.round(k * 5));
    return;
  }
  put1(ctx, s, rx - 3, r.y - s.height, cs.dir === -1);
}

/** The Express Hall Pass, centred on cx, cy. */
export function drawPass(ctx: Ctx, cx: number, cy: number): void {
  const s = hallPass();
  put1(ctx, s, cx - s.width / 2, cy - s.height / 2);
}

/** The Dry-Ice Puff's jar, centred on cx, cy. */
export function drawJar(ctx: Ctx, cx: number, cy: number): void {
  put1(ctx, pack('dry-ice-pickup'), cx - ANCHOR.jar.x, cy - ANCHOR.jar.y);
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

/** Main-route atom: small and blue. Detour atom: larger and gold. Centred on cx, cy. */
export function drawAtom(ctx: Ctx, cx: number, cy: number, kind: 'main' | 'bonus'): void {
  const s = atom(kind);
  put1(ctx, s, cx - s.width / 2, cy - s.height / 2);
}

export function drawGoggles(ctx: Ctx, cx: number, cy: number): void {
  const s = gogglesSprite();
  put1(ctx, s, cx - s.width / 2, cy - s.height / 2);
}

/** The steaming mug, centred on cx, cy. */
export function drawMug(ctx: Ctx, cx: number, cy: number): void {
  put1(ctx, mug(), cx - 8, cy - 9);
}

function drawCheckpoints(ctx: Ctx, level: Level, reached: number, camX: number): void {
  const floorY = level.floorY;
  for (let i = 0; i < level.checkpoints.length; i++) {
    const c = level.checkpoints[i]!;
    const x = Math.round(c.x - camX);
    if (x > VIEW.width + 30 || x < -30) continue;
    const stamped = i <= reached;
    const surface = c.surfaceY ?? floorY;
    // Floor marker so the respawn spot is obvious once it is stamped.
    if (stamped) edged(ctx, C.stamp, c.spawnX - camX - 4, surface, 22, 3);
    if (level.id === 'galleria') {
      drawGalleriaCheckpoint(ctx, x, surface, stamped);
      continue;
    }
    if (level.id === 'office') {
      drawOfficeCheckpoint(ctx, x, floorY, stamped);
      continue;
    }
    if (level.id === 'gym') {
      drawGymCheckpoint(ctx, x, surface, stamped);
      continue;
    }
    if (level.id === 'hall') {
      // The pack's hall check-in: a wooden stand whose lamp turns green once it is set.
      put1(ctx, pack(stamped ? 'checkpoint-active' : 'checkpoint-idle'), x - ANCHOR.checkpoint.x, floorY - ANCHOR.checkpoint.y);
      continue;
    }
    put1(ctx, station(stamped, i > 0), x - 16, floorY - 73);
  }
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
  // The lens tells the state: red while it rolls, amber for the warning, tipped forward for the charge, dark while it recovers.
  const pose: CartPose = pr.phase === 'warn' ? 'warn' : pr.phase === 'charge' ? 'charge' : pr.phase === 'recover' ? 'recover' : 'roll';
  const body = cart(pose);
  // Centred on the collision box and standing on the floor. It jolts a pixel while it moves.
  const jolt = pr.phase === 'roll' || pr.phase === 'charge' ? Math.floor(tick / (pr.phase === 'charge' ? 4 : 9)) % 2 : 0;
  const half = Math.floor(body.width / 2);
  rect(ctx, SHADE, x - 1, floorY - 1, w + 2, 3);
  put1(ctx, body, Math.round(x) + w / 2 - (d === 1 ? half : body.width - half), floorY - body.height - jolt, d === -1);

  if (pr.phase === 'charge') {
    // Speed lines trailing behind.
    const bx = d === 1 ? x - 16 : x + w + 3;
    for (let i = 0; i < 3; i++) edged(ctx, C.white, bx + ((tick + i * 3) % 4), top + 5 + i * 8, 12 - i * 3, 1, C.steelLo);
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
      rect(ctx, C.outline, Math.min(tail, tip) - H, ay - H, 22, 4);
      for (let i = 0; i < 4; i++) {
        rect(ctx, C.outline, tip + d * i * 2 - H, ay - i * 2 - H, 4, 4);
        rect(ctx, C.outline, tip + d * i * 2 - H, ay + i * 2 - H, 4, 4);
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

/** Mark the cart's remaining charge path with directional chevrons. */
function drawChargePath(ctx: Ctx, pr: ProjectorState, level: Level, tune: Tunables, camX: number): void {
  if (pr.phase !== 'warn' && pr.phase !== 'charge') return;
  const from = pr.dir === 1 ? pr.x + tune.projectorWidth : pr.x;
  const to = pr.targetX + (pr.dir === 1 ? tune.projectorWidth : 0);
  const length = Math.abs(to - from);
  const mark = chargeMark(pr.phase === 'warn');
  if (length < mark.width) return;
  const y = level.floorY - (tune.projectorHeight + mark.height) / 2;
  // Anchor the arrows to the stopping point so they stay put as the cart passes them.
  for (let distance = 0; distance + mark.width <= length; distance += 32) {
    const x = to - pr.dir * (distance + mark.width / 2) - camX - mark.width / 2;
    put1(ctx, mark, x, y, pr.dir === -1);
  }
}

/** How near the galleria doors he has to be, in px, for them to stand open. */
const EXIT_OPENS = 112;

function drawExit(ctx: Ctx, level: Level, camX: number, tick: number, open: boolean, locked = false): void {
  const e = level.exit;
  const x = e.x - camX;
  if (x > VIEW.width + 16 || x + e.w < -16) return;
  if (level.id === 'hall') {
    // The pack's galleria doors, centred on the exit: shut from a distance, open by the time he reaches them.
    put1(ctx, pack(open ? 'exit-open' : 'exit-closed'), x + e.w / 2 - ANCHOR.exit.x, level.floorY - ANCHOR.exit.y);
  } else if (level.id === 'galleria') {
    drawCafeteriaDoors(ctx, x + e.w / 2, e.y + e.h, open);
    drawCafeteriaBoard(ctx, x + e.w / 2, e.y + e.h - BOARD_UP);
  } else if (level.id === 'lunch') {
    drawServiceDoor(ctx, x + e.w / 2, level.floorY);
  } else if (level.id === 'office') {
    drawOfficeDoor(ctx, x + e.w / 2, level.floorY, locked, tick);
  } else if (level.id === 'gym') {
    drawGymDoor(ctx, x + e.w / 2, e.y + e.h);
  } else put1(ctx, door(e.w, e.h), x - 6, e.y - 6);
  // Lit sign with a moving arrow.
  edged(ctx, C.exitSign, x - 1, e.y - 21, e.w + 2, 11);
  rect(ctx, C.white, x - 1, e.y - 21, e.w + 2, H);
  const slide = Math.floor(tick / 10) % 3;
  ctx.fillStyle = C.white;
  for (let i = 0; i < 2; i++) {
    const ax = x + 5 + i * 11 + slide * 2;
    for (let k = 0; k < 4; k++) {
      ctx.fillRect(ax + k, e.y - 19 + k, 2, 1);
      ctx.fillRect(ax + k, e.y - 12 - k, 2, 1);
    }
  }
}

function drawStart(ctx: Ctx, level: Level, camX: number): void {
  const m = level.startMat;
  edged(ctx, C.exitSign, m.x - camX, m.y, m.w, 3);
}

/** A four-point glint, growing then shrinking. k runs 0 to 1. */
function sparkle(ctx: Ctx, cx: number, cy: number, k: number): void {
  const r = Math.max(1, Math.round(Math.sin(Math.min(1, k) * Math.PI) * 5));
  rect(ctx, C.goldLo, cx - r - 1, cy - 1, r * 2 + 3, 3);
  rect(ctx, C.goldLo, cx - 1, cy - r - 1, 3, r * 2 + 3);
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
  // The camera settles on whole logical pixels, so the bitmap art never lands between them.
  const camX = Math.round(lerp(state.camera.prevX, state.camera.x, alpha));
  // In a tall room the view also follows him up and down. Everything below is drawn at its world height.
  const camY = Math.round(lerp(state.camera.prevY, state.camera.y, alpha));
  ctx.save();
  ctx.translate(0, -camY);
  const p = state.player;
  const bob = Math.floor(state.tick / 20) % 2;

  const gags = options.gags;
  if (level.id === 'galleria') {
    drawGalleriaWall(ctx, level, camX, camY, state.tick, gags.brass);
    drawGalleriaFloor(ctx, level, camX, camY);
  } else if (level.id === 'hall') {
    drawHallWall(ctx, level, camX, state.tick, state.rush, options.words);
    drawHallFloor(ctx, level.floorY, camX);
  } else if (level.id === 'lunch') {
    drawLunchWall(ctx, level, tune, camX, state.tick);
    drawLunchFloor(ctx, level, camX);
  } else if (level.id === 'office') {
    drawOfficeWall(ctx, level, camX, state.tick);
    drawOfficeFloor(ctx, level, camX);
  } else if (level.id === 'gym') {
    drawGymWall(ctx, level, camX);
    drawGymFloor(ctx, level, camX);
    drawCourtMarks(ctx, level, tune, camX, state.tick);
  } else {
    drawWall(ctx, level, camX);
    drawDecor(ctx, level, gags, options.words, camX);
    drawFloorTiles(ctx, level.floorY, camX);
  }
  const centreX = p.x + tune.playerWidth / 2;
  drawExit(ctx, level, camX, state.tick, state.mode === 'cleared' || centreX >= level.exit.x - EXIT_OPENS, exitLocked(state, level));
  drawStart(ctx, level, camX);
  drawCheckpoints(ctx, level, state.checkpointAt, camX);
  for (const sp of level.spills) drawSpill(ctx, sp, level, camX, state.tick);
  if (level.id === 'galleria') {
    for (const s of level.solids) drawGalleriaSolid(ctx, s, level, camX, camY);
    drawLedges(ctx, level, state.ledges, tune, camX);
    drawLifts(ctx, level, state.lifts, alpha, camX, camY, state.tick);
  } else if (level.id === 'lunch') {
    for (const s of level.solids) drawLunchSolid(ctx, s, level, camX);
    drawLunchTops(ctx, level, camX);
    drawLunchBelts(ctx, level, tune, state.tick, camX);
    // Mark the edges of each cart patrol before the player commits to the aisle.
    for (const cart of level.bookCarts) {
      if (cart.xMax < camX || cart.xMin > camX + VIEW.width) continue;
      hazardStripe(ctx, cart.xMin - camX, level.floorY, 16, 3);
      hazardStripe(ctx, cart.xMax - camX - 16, level.floorY, 16, 3);
    }
  } else if (level.id === 'office') {
    for (const s of level.solids) drawOfficeSolid(ctx, s, level, state, camX, state.tick);
    drawOfficeTops(ctx, level, state, camX);
  } else if (level.id === 'gym') {
    drawNets(ctx, level, tune, camX);
    drawGymTops(ctx, level, camX);
    drawGymPulls(ctx, level, state.ledges, camX);
    drawLaunchers(ctx, level, tune, camX, state.tick);
  } else for (const s of level.solids) drawSolid(ctx, s, level.floorY, camX);
  // Floor warning stripes sit above furniture shadows, even in narrow gaps.
  for (const sp of level.spills) {
    const x = sp.x - camX;
    if (x > VIEW.width + 8 || x + sp.w < -8) continue;
    hazardStripe(ctx, x - 8, level.floorY, 8, 3);
    hazardStripe(ctx, x + sp.w, level.floorY, 8, 3);
  }
  for (let i = 0; i < level.doors.length; i++) drawLocker(ctx, level.doors[i]!, state.doors[i]!, level, tune, camX);
  for (let i = 0; i < level.vents.length; i++) drawVent(ctx, level.vents[i]!, state.vents[i]!, level, tune, camX);
  for (let i = 0; i < level.burners.length; i++) drawBurner(ctx, level.burners[i]!, state.burners[i]!, tune, camX);
  for (let i = 0; i < level.staticlings.length; i++) drawStaticling(ctx, level.staticlings[i]!, state.staticlings[i]!, tune, alpha, camX, state.tick);
  for (const { shot } of state.staticlings) {
    if (!shot) continue;
    const x = Math.round(lerp(shot.prevX, shot.x, alpha)) - camX;
    if (x + shot.w < 0 || x > VIEW.width) continue;
    const y = Math.round(lerp(shot.prevY, shot.y, alpha));
    put1(ctx, staticlingProp(shot.kind), x, y, shot.dir === -1);
  }

  // Charge arrows go under the carts and the player; carts go under the pickups.
  for (let i = 0; i < level.projectors.length; i++) drawChargePath(ctx, state.projectors[i]!, level, tune, camX);
  for (let i = 0; i < level.projectors.length; i++) {
    const pr = state.projectors[i]!;
    const x = Math.round(lerp(pr.prevX, pr.x, alpha)) - camX;
    if (x > VIEW.width + 20 || x + tune.projectorWidth < -20) continue;
    // The stopped screen keeps clear of the furniture beside the cart.
    const word = pr.phase !== 'recover' ? null : i === 0 ? options.words.noSignal : options.words.input;
    const screenLeft = word ? cartOsdRect(level.solids, pr.x, tune.projectorWidth, level.floorY - tune.projectorHeight, word).x - pr.x + x : null;
    drawProjector(ctx, x, level.floorY, tune, pr, state.tick, word, screenLeft);
  }
  for (let i = 0; i < state.carts.length; i++) {
    const cs = state.carts[i]!;
    const def = level.bookCarts[i]!;
    if (def.stops) drawFileCart(ctx, cs, def, level, tune, alpha, camX, state.tick);
    else drawBookCart(ctx, cs, level, tune, alpha, camX, state.tick, state.rush);
  }
  // Paper goes in front of the desks and carts it flies past.
  for (let i = 0; i < (level.jets ?? []).length; i++) drawJet(ctx, level.jets![i]!, state.jets[i]!, tune, camX, state.tick, level.floorY);
  if (level.id === 'gym') drawBalls(ctx, level, tune, camX, state.tick);

  for (let i = 0; i < level.atoms.length; i++) {
    if (state.atoms[i]) continue;
    const a = level.atoms[i]!;
    const x = a.x - camX;
    if (x < -14 || x > VIEW.width + 14) continue;
    drawAtom(ctx, x, a.y + ((i + bob) % 2), a.kind);
  }
  // A collected atom's ring collapses inward once.
  for (const pop of gags.pops) {
    const k = pop.t / frames(GAG.popTime);
    const r = Math.max(1, Math.round(10 * (1 - k)));
    popRing(ctx, Math.round(pop.x - camX), pop.y, r + 1, C.outline);
    popRing(ctx, Math.round(pop.x - camX), pop.y, r, pop.kind === 'main' ? C.cyan : C.gold);
  }
  if (level.goggles && state.goggles.available && pickupVisible(level.goggles, camX)) {
    drawGoggles(ctx, level.goggles.x - camX, level.goggles.y + bob);
  }
  if (level.coffee && state.coffee.available && pickupVisible(level.coffee, camX)) {
    drawMug(ctx, level.coffee.x - camX, level.coffee.y + bob);
  }
  if (level.pass && state.pass.available && pickupVisible(level.pass, camX)) {
    drawPass(ctx, level.pass.x - camX, level.pass.y + bob);
  }
  if (level.puff && state.puff.available && pickupVisible(level.puff, camX)) {
    drawJar(ctx, level.puff.x - camX, level.puff.y + bob);
  }
  if (gags.burst) {
    // The Dry-Ice Puff going off: three frames of cloud under where his feet were, trailing behind him.
    const n = Math.min(2, Math.floor(gags.burst.t / frames(GAG.puffFrame)));
    const cloud = pack(`dry-ice-burst-${n as 0 | 1 | 2}`);
    const bx = Math.round(gags.burst.x - camX);
    const left = gags.burst.dir === 1 ? bx - ANCHOR.burst.x : bx - (cloud.width - 1 - ANCHOR.burst.x);
    put1(ctx, cloud, left, gags.burst.y - ANCHOR.burst.y, gags.burst.dir === -1);
  }

  if (state.mode === 'hit' || state.mode === 'gameover') {
    // Non-flashing feedback: the figure lifts and fades where the wipeout happened.
    const total = frames(tune.respawnDelay);
    const k = state.mode === 'hit' ? 1 - state.hitTimer / total : 1;
    ctx.globalAlpha = Math.max(0.25, 1 - k);
    drawZorn(ctx, state.hitAt.x - camX, state.hitAt.y - k * 30, p.facing, 'hit');
    ctx.globalAlpha = 1;
  } else {
    const x = Math.round(lerp(p.prevX, p.x, alpha)) - camX;
    const y = Math.round(lerp(p.prevY, p.y, alpha));
    const passOn = state.pass.timer > 0;
    const pose: ZornPose = state.flinch > 0
      ? 'hit'
      : !p.grounded
      ? p.vy < 0
        ? 'rise'
        : 'fall'
      : Math.abs(p.vx) > 20
        ? passOn
          ? 'sprint'
          : 'run'
        : thumbsUp(gags, state, level, tune)
          ? 'thumb'
          : 'idle';
    // Run frames follow distance covered, so the feet match the ground speed.
    const running = pose === 'run' || pose === 'sprint';
    const frame = running ? Math.floor(Math.abs(p.x) / 16) & 3 : pose === 'idle' ? Math.floor(state.tick / 36) & 1 : 0;
    if (passOn && Math.abs(p.vx) > tune.maxSpeed * 0.75) {
      // Speed lines trail behind him for as long as the Hall Pass lasts. They thin out in its last two seconds.
      const back = p.facing === 1 ? x - 4 : x + tune.playerWidth + 4;
      const count = state.pass.timer <= 120 ? 2 : 4;
      for (let i = 0; i < count; i++) {
        const len = 16 - ((i * 5) % 9);
        const off = (state.tick * 2 + i * 7) % 8;
        const lx = p.facing === 1 ? back - len - off : back + off;
        edged(ctx, C.signYellow, lx, y + 10 + i * 11, len, 1, C.goldLo);
      }
    }
    const rim = state.coffee.timer > 0 ? C.warm : state.shieldTimer > 0 ? C.shield : undefined;
    drawZorn(ctx, x, y, p.facing, pose, frame, state.goggles.worn, rim);
    if (gags.scalp === 'found' && gags.scalpT < frames(GAG.shineTime)) {
      // The autofocus has found the shiniest thing in the room.
      const h = zornHead(p.facing, pose, frame);
      sparkle(ctx, Math.round(x + h.x) - 2, Math.round(y + h.y) - 1, gags.scalpT / frames(GAG.shineTime));
    }
    if (state.coffee.timer > 0) {
      const total = frames(tune.coffeeTime);
      // Move the mug and pips below his feet on jumps that reach the top of the view.
      const mid = x + tune.playerWidth / 2;
      const mugY = y - camY >= 33 ? y - 24 : y + tune.playerHeight + 14;
      drawMug(ctx, mid, mugY);
      const left = Math.ceil((state.coffee.timer / total) * 4);
      for (let i = 0; i < left; i++) edged(ctx, C.warm, mid - 11 + i * 6, mugY + 12, 4, 2);
    }
    // After a clean hop from one lift to the other: a thought about pendulums.
    if (gags.bubble > 0) drawPendulum(ctx, x + tune.playerWidth, y, state.tick);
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
    const hurts = [
      ...level.burners.map((b) => flameRect(tune, b)),
      ...level.spills.map((sp) => spillRect(level, tune, sp)),
      ...level.staticlings.map((def, i) => staticlingRect(def, tune, state.staticlings[i]!.x)),
      ...level.doors.filter((_, i) => state.doors[i]!.phase === 'active').map((d) => doorRect(level, tune, d)),
      ...(level.jets ?? []).filter((_, i) => state.jets[i]!.phase === 'active'),
      ...state.carts.map((c) => bookCartRect(level, tune, c.x)),
      ...state.carts.filter((c) => c.rider !== 'none').map((c) => riderRect(level, tune, c.x)),
      ...(level.launchers ?? []).map((def) => ballRect(def, tune, level.floorY, state.tick)),
      ...(level.trays ?? []).flatMap((def) => {
        const tray = trayRect(level.belts![def.belt]!, tune, def, state.tick);
        const rider = tray && def.rider ? trayRiderRect(level.belts![def.belt]!, tray, tune) : null;
        return [tray, rider].filter((r) => r !== null);
      }),
    ];
    for (const r of hurts) ctx.strokeRect(Math.round(r.x - camX) + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    ctx.strokeStyle = '#3bff8a';
    ctx.strokeRect(level.exit.x - camX + 0.5, level.exit.y + 0.5, level.exit.w - 1, level.exit.h - 1);
    for (const c of level.checkpoints) ctx.strokeRect(c.x - camX + 0.5, level.top + 0.5, 0, level.floorY - level.top);
    ctx.strokeStyle = '#ffe14d';
    const half = tune.atomHalf;
    for (let i = 0; i < level.atoms.length; i++) {
      if (state.atoms[i]) continue;
      const a = level.atoms[i]!;
      ctx.strokeRect(a.x - half - camX + 0.5, a.y - half + 0.5, half * 2 - 1, half * 2 - 1);
    }
    for (const r of [level.goggles && gogglesRect(level.goggles), level.coffee && coffeeRect(level.coffee), level.pass && passRect(level.pass), level.puff && puffRect(level.puff)]) {
      if (r) ctx.strokeRect(r.x - camX + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    }
    ctx.strokeStyle = '#ffffff';
    for (const s of level.solids) ctx.strokeRect(s.x - camX + 0.5, s.y + 0.5, s.w - 1, s.h - 1);
    const stands = [
      ...level.lifts.map((def, i) => liftRect(def, state.lifts[i]!.y)),
      ...level.ledges.map((def, i) => ledgeRect(def, state.ledges[i]!.phase)).filter((r) => r !== null),
      ...(level.tops ?? []),
    ];
    for (const r of stands) ctx.strokeRect(r.x - camX + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  }
  ctx.restore();
}
