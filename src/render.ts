// Composes a frame: the lab, the furniture, the hazards, the pickups and
// Mr. Zorn. Positions here are in logical pixels (480 x 270); the canvas
// carries a 2x transform. The bitmap art is the sprite pack's, at logical
// density (see pack.ts, props.ts, labart.ts, zorn.ts); whole-pixel positions
// keep it crisp.
//
// No words for the player are drawn here: captions and status live in the
// page so they stay legible when the playfield is scaled down on a phone.

import { surgeHurtRect } from './surges';
import { chaseView, drawChase } from './chase';
import { drawCoach } from './fieldhouseart';
import { drawCool } from './tint';
import { drawText } from './font';
import {
  bookCartRect,
  coffeeRect,
  doorRect,
  flameRect,
  gogglesRect,
  ledgeRect,
  liftRect,
  trayRect,
  ballRect,
  boomHurtRects,
  plumeRect,
  crewRects,
  volleyBallRect,
  proteinRect,
  riderRect,
  spillRect,
  DROP_GAP,
  LOCKER,
  type BurnerDef,
  type Level,
  type LockerDoorDef,
  type Point,
  type Rect,
  type Solid,
  type SpillDef,
  type StaticlingDef,
  type StaticlingThrow,
  type VentDef,
  type BookCartDef,
} from './level';
import { DROP_SETTLE, ventFrames, doorFrames, flatNow, exitLocked, projectorRect, staticlingPresent, staticlingRect, staticlingTaunting, trayRiderLive, type BookCartState, type ProjectorState, type SimState, type StaticlingState, type VentState } from './sim';
import { drawChallengeArt, drawTask } from './challengeart';
import { exitTarget, goalTargets, nearestGoal } from './goals';
import { CHALLENGE_ANCHORS } from './challengepack';
import { ANCHOR } from './hallart';
import { steamed } from './lunchart';
import { HALL_BENCH } from './hall';
import { drawFileCart, drawJet } from './officeart';
import { pack } from './pack';
import { STATIC_ART_HEIGHT, drawPortalArt, drawProteinArt, drawStaticArt, drawTileArt, staticWalk } from './staticart';
import { GAG, thumbsUp, type GagState } from './gags';
import { type ScreenWords } from './labart';
import { C, rect, type Ctx } from './palette';
import { ART, halo, put, put1, sprite, type Sprite } from './pix';
import { SHARED_ANCHORS } from './sharedpack';
import {
  PLUME_FRAMES,
  SPILL_FRAMES,
  atom,
  cart,
  door,
  furniture,
  goggles as gogglesSprite,
  grate,
  groundMark,
  mug,
  plume as plumeSprite,
  spill as spillSprite,
  spillGlass,
  SPILL_GLASS,
  staticlingProp,
  foodSplat,
  station,
  type CartPose,
} from './props';
import { VIEW, frames, type Tunables } from './tunables';
import { drawZorn, drawZornGlow, zornHead, type ZornPose } from './zorn';
import { BRASS_TIME, fightIntro } from './brassfight';
import { COFFEE_GLOW_COLOR, coffeeGlowAlpha } from './coffeeglow';
import { drawPhoneStudents, drawTeachers } from './students';
import { drawHoyt } from './hoyt';
import { drawPresenter } from './presenter';
import { drawTeacher } from './physicsteacher';

export { C, rect, type Ctx } from './palette';

export interface RenderOptions {
  boxes: boolean; // draw collision and hazard boxes
  gags: GagState; // jokes and small effects for this attempt
  words: ScreenWords; // equipment screen text in the player's language
  look: LevelLook; // how this level draws its own room (see looks.ts)
  reducedEffects?: boolean; // player preference: keep meaningful cues, reduce decorative motion
  warm?: boolean; // an off-screen warm-up draw (warm.ts): its ticks are made up, so nothing that keeps time across frames may advance
}

/** Everything a level's own drawing needs for one frame. */
export interface Frame {
  ctx: Ctx;
  state: SimState;
  level: Level;
  tune: Tunables;
  camX: number;
  camY: number;
  alpha: number;
  gags: GagState;
  words: ScreenWords;
}

/**
 * The parts of a frame that differ from level to level. Everything else
 * (hazards, pickups, Mr. Zorn) is drawn the same way everywhere. Each level's
 * look is in looks.ts; a part left out falls back to the lab's.
 */
export interface LevelLook {
  /** false: no EXIT sign over the way out (the basement's chamber, where the way out is the fight). */
  exitSign?: boolean;
  /** true: the level's own door art shows when it is locked, so no padlock is hung on it. */
  doorShowsLock?: boolean;
  /** Wall, floor and wall decor, behind everything. */
  backdrop(f: Frame): void;
  /** The furniture and the room's own fixtures. Absent: every solid as lab furniture. */
  furniture?(f: Frame): void;
  /** One check-in at screen x, standing on `surface`. Absent: the lab's attendance station. */
  checkpoint?(ctx: Ctx, x: number, surface: number, floorY: number, stamped: boolean, index: number): void;
  /** The way out, centred at screen x. Absent: the lab's door. */
  exit?(ctx: Ctx, x: number, level: Level, open: boolean, locked: boolean, tick: number): void;
  /** One spill. Absent: the lab's puddle. */
  spill?(ctx: Ctx, sp: SpillDef, level: Level, camX: number, tick: number): void;
  /** Vents breathe steam instead of gas. */
  steam?: boolean;
  /** One vent, drawn the level's own way. Absent: the lab's grille and gas, or steam. */
  vent?(ctx: Ctx, v: VentDef, vs: VentState, level: Level, camX: number, tick: number, tune: Tunables): void;
  /** One cart, drawn the level's own way. Absent: a book cart, or a file cart when it stops. */
  cart?(ctx: Ctx, cs: BookCartState, def: BookCartDef, level: Level, tune: Tunables, alpha: number, camX: number, tick: number): void;
  /** One locker door, drawn the level's own way (the basement's service hatches). Absent: the hall's locker. */
  door?(ctx: Ctx, d: LockerDoorDef, ds: VentState, level: Level, tune: Tunables, camX: number): void;
  /** In front of the hazards and behind the pickups, such as balls in flight. */
  front?(f: Frame): void;
  /** In front of Mr. Zorn and everything in play, such as the frames of the doorways he walks through. */
  over?(f: Frame): void;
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

function drawVent(ctx: Ctx, v: VentDef, vs: VentState, level: Level, camX: number, look: LevelLook): void {
  const x = v.x - camX;
  if (x > VIEW.width + 80 || x + v.w < -80) return;
  const floorY = v.baseY ?? level.floorY; // the surface the grille is set in
  const plume = plumeRect(level, v);
  const px = plume.x - camX;
  const { phase, t } = vs;

  // No marks on the floor around it: where to wait, and how far it reaches, are learned by watching it.
  // Grate. It gives nothing away before it blows: the warning part of its
  // cycle looks just like the quiet part, so the rhythm has to be learned.
  const g = grate();
  put1(ctx, g, x + v.w / 2 - g.width / 2, floorY - g.height);

  if (phase === 'active') {
    const frame = Math.floor(t / 12) % PLUME_FRAMES;
    const cloud = plumeSprite(plume.w, plume.h, frame);
    put1(ctx, look.steam ? steamed(cloud, `plume:${plume.w}:${plume.h}:${frame}`) : cloud, px, plume.y);
  }
}

// ---- Burner, Staticling, spill ------------------------------------------------

function drawBurner(ctx: Ctx, b: BurnerDef, bs: VentState, tune: Tunables, camX: number): void {
  const cx = Math.round(b.x - camX);
  if (cx > VIEW.width + 20 || cx < -20) return;
  const { phase, t } = bs;
  // Nick's burner (scripts/cut-challenges.py). No pilot flame before it flares: the warning part of its cycle looks like the quiet part.
  const top = drawChallengeArt(ctx, 'burner-body', b.x - camX, b.baseY, CHALLENGE_ANCHORS.burner).y;
  if (phase === 'active') {
    // Every lit frame reaches from the nozzle to the top of the flame box, so the flame is as tall as what hurts.
    const frame = t < 8 ? 'tall' : Math.floor(t / 6) % 2 ? 'left' : 'right';
    const A = CHALLENGE_ANCHORS.flame[frame];
    const nozzle = top + 1;
    drawChallengeArt(ctx, `flame-${frame}`, b.x - camX, nozzle, A, (nozzle - flameRect(tune, b).y) / A.y);
  }
}

function drawSpill(ctx: Ctx, sp: SpillDef, level: Level, camX: number, tick: number, look: LevelLook): void {
  const x = sp.x - camX;
  if (x > VIEW.width + 16 || x + sp.w < -16) return;
  if (look.spill) {
    look.spill(ctx, sp, level, camX, tick);
    return;
  }
  const s = spillSprite(sp.w, Math.floor(tick / 24) % SPILL_FRAMES);
  put(ctx, s, x, level.floorY - 3);
  // The flask or beaker it poured out of lies tipped over at the puddle's far end, inside its width.
  // Scenery only: what hurts is still spillRect.
  const glass = spillGlass(SPILL_GLASS[glassIndex(sp.id)]!);
  put(ctx, glass, x + sp.w - glass.width / ART, level.floorY - 7);
}

/** Which glassware a spill gets: fixed by its id, so neighbours differ and it never changes. */
function glassIndex(id: string): number {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h) % SPILL_GLASS.length;
}

function drawStaticling(ctx: Ctx, def: StaticlingDef, st: StaticlingState, tune: Tunables, alpha: number, camX: number, tick: number): void {
  const x = Math.round(lerp(st.prevX, st.x, alpha)) - camX;
  if (x > VIEW.width + 20 || x + tune.staticWidth < -20) return;
  if (def.drop && st.drop !== 'wait') drawDropHole(ctx, def.drop, def.startX - camX, tune, st, tick);
  if (!staticlingPresent(st)) return;
  const cx = x + tune.staticWidth / 2;
  const flip = st.dir === -1;
  if (st.grounded) {
    // Discharged: sparks crackle off it for a moment, then it sleeps.
    drawStaticArt(ctx, st.t < 40 && Math.floor(st.t / 6) % 2 === 0 ? 'out-sparks' : 'out', cx, def.y, flip);
    // The ground symbol rises out of it and then stays.
    const mark = groundMark();
    const lift = Math.min(10, Math.floor(st.t / 2));
    put(ctx, mark, cx - mark.width / ART / 2, def.y - 13 - lift);
    return;
  }
  if (st.drop === 'fall') {
    drawStaticArt(ctx, Math.floor(st.t / 6) % 2 ? 'fall-b' : 'fall-a', cx, Math.round(st.feet), flip);
    return;
  }
  // Just landed from the ceiling: a squash, then a smug look before it sets off.
  if (def.drop && st.t < DROP_SETTLE) {
    drawStaticArt(ctx, st.t < 8 ? 'land' : 'smug', cx, def.y, flip);
    return;
  }
  if (st.windup > 0 && def.throws) {
    // Holds the next throw over its head.
    drawStaticArt(ctx, 'walk-a', cx, def.y, flip);
    const food = foodArt(def.throws, 0);
    if (food) put(ctx, food, cx - food.width / ART / 2 + (flip ? -3 : 3), def.y - STATIC_ART_HEIGHT - food.height / ART - 1, flip);
    else {
      const prop = staticlingProp(def.throws);
      put1(ctx, prop, cx - prop.width / 2 + (flip ? -3 : 3), def.y - STATIC_ART_HEIGHT - prop.height - 1, flip);
    }
    const bang = flip ? cx + 9 : cx - 11;
    rect(ctx, C.outline, bang, def.y - STATIC_ART_HEIGHT - 10, 3, 8);
    rect(ctx, C.white, bang + 1, def.y - STATIC_ART_HEIGHT - 9, 1, 4);
    rect(ctx, C.white, bang + 1, def.y - STATIC_ART_HEIGHT - 4, 1, 1);
    return;
  }
  if (def.speed && def.speed > tune.staticSpeed) {
    // A runner: quick strides with a bounce, leaning into the run.
    const stride = Math.floor(tick / 4) % 2;
    drawStaticArt(ctx, stride ? 'walk-b' : 'walk-a', cx, def.y - stride, flip);
    return;
  }
  drawStaticArt(ctx, def.throws && staticlingTaunting(st) ? 'smug' : staticWalk(tick), cx, def.y, flip);
}

/**
 * Where a ceiling Staticling comes through: a ceiling tile that rattles and
 * cracks for the cue, then swings down on its hinge and leaves a dark hole; or,
 * in a tall room, a static portal in midair that opens for the cue and
 * collapses once it has dropped through.
 */
function drawDropHole(ctx: Ctx, drop: NonNullable<StaticlingDef['drop']>, left: number, tune: Tunables, st: StaticlingState, tick: number): void {
  const cx = Math.round(left + tune.staticWidth / 2);
  const top = drop.from - DROP_GAP;
  const cue = st.drop === 'cue';
  const cueLen = frames(tune.dropCue);
  if (drop.portal) {
    if (cue) {
      const k = st.t / cueLen;
      drawPortalArt(ctx, k < 0.3 ? 'slit' : k < 0.6 ? 'half' : Math.floor(tick / 5) % 2 ? 'open-b' : 'open-a', cx, top);
    } else if (st.drop === 'fall') {
      if (st.t < 20) drawPortalArt(ctx, Math.floor(tick / 5) % 2 ? 'open-b' : 'open-a', cx, top);
      else if (st.t < 30) drawPortalArt(ctx, 'collapse', cx, top);
    }
    return;
  }
  if (cue) {
    // Rattling: it shifts a pixel each way, cracks half way through, and grit sifts down.
    const jig = Math.floor(st.t / 3) % 2 === 0 ? -1 : 1;
    drawTileArt(ctx, st.t < cueLen / 3 ? 'intact' : 'cracked', cx + jig, top);
    for (let g = 0; g < 3; g++) rect(ctx, C.ceilEdge, cx - 8 + g * 7, top + 12 + ((st.t * 2 + g * 9) % 24), 1, 2);
    return;
  }
  drawTileArt(ctx, st.drop === 'fall' && st.t < 24 ? 'hinged' : 'empty', cx, top);
}

// ---- Locker doors, book carts, the Hall Pass -------------------------------------

/**
 * A locker in play: the pack's four frames, placed by the frame's anchor so
 * the body is exactly its solid and the open door exactly doorRect. Shut, it
 * is furniture. It rattles through the warning, then the door swings out to
 * the right.
 */
function drawLocker(ctx: Ctx, d: LockerDoorDef, ds: VentState, level: Level, tune: Tunables, camX: number): void {
  const x = d.x - camX;
  if (x > VIEW.width + 40 || x + 60 < -40) return;
  const floorY = level.floorY;
  const { phase, t } = ds;
  const len = doorFrames(tune);
  const fx = x + 3 - ANCHOR.locker.x;
  const fy = floorY - ANCHOR.locker.y;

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
  // The pack's yellow cue mark over the cap is not shown: no warning symbols (Nick, Dec 14).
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
  if (level.lunch) {
    const frame = Math.floor(tick / 7) % 2 === 0 ? 'lunch-cart-0' : 'lunch-cart-1';
    put(ctx, pack(frame), x, r.y, cs.dir === -1);
  } else {
    // The hall cart is anchored at the middle of its wheels, and faces right.
    put1(ctx, pack(cartFrame(tick, rush)), x + r.w / 2 - 1 - ANCHOR.cart.x, level.floorY - ANCHOR.cart.y, cs.dir === -1);
  }
  drawCartRim(ctx, x, r.y, r.w);
  if (cs.rider === 'none') return;
  const rr = riderRect(level, tune, wx);
  const rx = rr.x - camX;
  const cx = rx + rr.w / 2;
  if (cs.rider === 'grounded') {
    drawStaticArt(ctx, cs.riderT < 40 && Math.floor(cs.riderT / 6) % 2 === 0 ? 'out-sparks' : 'out', cx, r.y, cs.dir === -1);
    const mark = groundMark();
    const lift = Math.min(10, Math.floor(cs.riderT / 2));
    put(ctx, mark, cx - mark.width / ART / 2, r.y - 13 - lift);
    return;
  }
  const frame = staticWalk(tick);
  if (cs.rider === 'gather') {
    // The rider's shape firms up. No warning chevron over it (Nick, Dec 14).
    const k = Math.min(1, cs.riderT / frames(tune.riderGather));
    ctx.globalAlpha = 0.25 + 0.5 * k;
    drawStaticArt(ctx, frame, cx, r.y, cs.dir === -1);
    ctx.globalAlpha = 1;
    return;
  }
  drawStaticArt(ctx, frame, cx, r.y, cs.dir === -1);
}

/** A protein bar, centred on cx, cy. */
export function drawProtein(ctx: Ctx, cx: number, cy: number, tick: number): void {
  drawProteinArt(ctx, cx, cy, tick);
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
  const s = gogglesSprite(); // twice logical density
  put(ctx, s, cx - s.width / ART / 2, cy - s.height / ART / 2);
}

/** The pickups' halo: its opacity at each step out from the outline, in the art's own pixels. */
const PICKUP_HALO = { goggles: [0.95, 0.85, 0.5, 0.25], protein: [0.95, 0.85, 0.5, 0.25], coffee: [0.9, 0.4] } as const;

/**
 * A thin gold halo behind a pickup, the same on every level, so the three things worth a detour stand off pale
 * walls, blue windows and busy decor alike. Its centre is where the pickup itself is drawn.
 */
function drawPickupHalo(ctx: Ctx, kind: keyof typeof PICKUP_HALO, cx: number, cy: number): void {
  const steps = PICKUP_HALO[kind];
  const body = kind === 'goggles' ? gogglesSprite() : kind === 'protein' ? pack('protein-rest') : mug();
  const art = sprite(`pickup:halo:${kind}`, () => halo(body, C.gold, steps));
  const r = steps.length;
  if (kind === 'coffee') put1(ctx, art, cx - 8 - r, cy - 9 - r);
  else if (kind === 'goggles') put(ctx, art, cx - art.width / ART / 2, cy - art.height / ART / 2);
  else put(ctx, art, cx - SHARED_ANCHORS.protein.x - r / ART, cy - SHARED_ANCHORS.protein.y - r / ART);
}

/** The steaming mug, centred on cx, cy. */
export function drawMug(ctx: Ctx, cx: number, cy: number): void {
  put1(ctx, mug(), cx - 8, cy - 9);
}

function drawCheckpoints(ctx: Ctx, level: Level, reached: number, camX: number, look: LevelLook): void {
  const floorY = level.floorY;
  for (let i = 0; i < level.checkpoints.length; i++) {
    const c = level.checkpoints[i]!;
    const x = Math.round(c.x - camX);
    if (x > VIEW.width + 30 || x < -30) continue;
    const stamped = i <= reached;
    const surface = c.surfaceY ?? floorY;
    if (look.checkpoint) {
      look.checkpoint(ctx, x, surface, floorY, stamped, i);
      continue;
    }
    put(ctx, station(stamped, i > 0), x - 16, floorY - 74);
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
  drawProjectorRiders(ctx, x + w / 2, floorY - body.height - jolt, pr, tick);

  if (pr.phase === 'charge') {
    // Speed lines trailing behind.
    const bx = d === 1 ? x - 16 : x + w + 3;
    for (let i = 0; i < 3; i++) edged(ctx, C.white, bx + ((tick + i * 3) % 4), top + 5 + i * 8, 12 - i * 3, 1, C.steelLo);
  }
  // Nick, Dec 18: no chalk pips, contact arrow or burst over a recovering cart, where the riders sit (superseded in
  // ZornScience-Revised-Game-Plan.md). Recovery reads from the dark recover pose, the dazed riders and, at a lane's end, braking marks.
  if (pr.phase === 'recover' && pr.stop !== 'wall') {
    // Stopped by itself at the end of its lane: braking marks behind the wheels, on the floor.
    ctx.fillStyle = C.steelDark;
    const sx = d === 1 ? x - 18 : x + w + 2;
    ctx.fillRect(sx, floorY + 1, 16, 1);
    ctx.fillRect(sx + (d === 1 ? 0 : 4), floorY + 4, 12, 1);
    for (let i = 0; i < 3; i++) ctx.fillRect(sx + i * 6, floorY + 7, 3, 1);
  }
}

/**
 * Two small Staticlings riding on top of the projector cart, facing the way it
 * rolls. Scenery: what hurts is still the charging cart itself. They hop while
 * it moves, lean into a charge, and sit dazed while it recovers.
 */
export const PROJECTOR_RIDER_SCALE = 0.85;
function drawProjectorRiders(ctx: Ctx, cx: number, top: number, pr: Pick<ProjectorState, 'dir' | 'phase' | 't'>, tick: number): void {
  const flip = pr.dir === -1;
  const moving = pr.phase === 'roll' || pr.phase === 'charge';
  for (let i = 0; i < 2; i++) {
    const off = (i === 0 ? -8 : 8) * pr.dir;
    const hop = moving ? (Math.floor((tick + i * 7) / (pr.phase === 'charge' ? 4 : 8)) % 2) : 0;
    const lean = pr.phase === 'charge' ? pr.dir * 2 : 0;
    const frame = pr.phase === 'recover' ? 'out' : moving ? staticWalk(tick + i * 5) : 'smug';
    drawStaticArt(ctx, frame, Math.round(cx + off + lean), top + 5 - hop, flip, PROJECTOR_RIDER_SCALE);
  }
}

/** How near the galleria doors he has to be, in px, for them to stand open. */
const EXIT_OPENS = 112;

function drawExit(ctx: Ctx, level: Level, camX: number, tick: number, open: boolean, locked: boolean, look: LevelLook): void {
  const e = level.exit;
  const x = e.x - camX;
  if (x > VIEW.width + 16 || x + e.w < -16) return;
  if (look.exit) look.exit(ctx, x + e.w / 2, level, open, locked, tick);
  else put(ctx, door(), x - 6, e.y + e.h - 71);
  if (look.exitSign !== false) exitSign(ctx, Math.round(x + e.w / 2), e.y - 21);
  if (locked && !look.doorShowsLock && look.exitSign !== false) doorPadlock(ctx, Math.round(x + e.w / 2), e.y + e.h - 42);
}

/** A padlock hung on a locked door, centred on cx with its top at y: a steel shackle over a brass body, 12 x 16. */
function doorPadlock(ctx: Ctx, cx: number, y: number): void {
  const x = cx - 6;
  rect(ctx, C.outline, x + 2, y, 8, 8);
  rect(ctx, C.steelHi, x + 3, y + 1, 6, 7);
  rect(ctx, C.outline, x + 4, y + 2, 4, 6);
  rect(ctx, C.outline, x - 1, y + 6, 14, 11);
  rect(ctx, C.goldHi, x, y + 7, 12, 9);
  rect(ctx, C.goldLo, x, y + 14, 12, 2);
  rect(ctx, C.outline, x + 5, y + 9, 2, 4);
}

/**
 * A school EXIT sign centred on cx, its top at y: red letters on a pale lit panel in a dark case, 27 x 11.
 * It is the only thing over a door (Nick, Dec 17): no bar, arrows or lock icon. Whether the way out is locked
 * shows on the door itself and in the caption.
 */
export function exitSign(ctx: Ctx, cx: number, y: number): void {
  const w = 27;
  const left = cx - Math.floor(w / 2);
  rect(ctx, C.outline, left - 1, y - 1, w + 2, 13);
  rect(ctx, EXIT_SIGN.case, left, y, w, 11);
  rect(ctx, EXIT_SIGN.panel, left + 1, y + 1, w - 2, 9);
  rect(ctx, EXIT_SIGN.glow, left + 1, y + 9, w - 2, 1);
  drawText(ctx, 'EXIT', left + 3, y + 2, EXIT_SIGN.letters);
}

/** The EXIT sign's colours. */
const EXIT_SIGN = { case: '#3b3f46', panel: '#f4efe4', glow: '#e3d8c4', letters: '#d4202a' } as const;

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
  // The canvas is never cleared between frames, so a backdrop that misses a row would keep last frame's pixels there
  // (his sprite smeared into the Field House roof, Dec 14). Ground the whole view first; the backdrop paints over it.
  ctx.fillStyle = '#10151c';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.save();
  ctx.translate(0, -camY);
  const p = state.player;
  const bob = Math.floor(state.tick / 20) % 2;

  const gags = options.gags;
  const look = options.look;
  const f: Frame = { ctx, state, level, tune, camX, camY, alpha, gags, words: options.words };
  // The dark classroom draws its room in the cool palette (tint.ts); what is in play stays in full colour.
  drawCool(ctx, level.cool, 'back', camX, VIEW.width, (c) => look.backdrop({ ...f, ctx: c }));
  // Students on their phones, oblivious to all of it: part of the room, behind everything in play.
  drawPhoneStudents(ctx, level, camX, state.tick);
  drawTeachers(ctx, level, camX, state.tick); // the staff office has teachers instead (Nick, Dec 18)
  // Mr. Hoyt rehearsing on the auditorium stage: scenery too. He stops to applaud Mr. Zorn as he passes.
  drawHoyt(ctx, level, camX, state.tick, p.x + tune.playerWidth / 2, options.warm === true);
  // The Instructional Playbook presenter and his screen, once in the auditorium: scenery. He waves to Mr. Zorn.
  drawPresenter(ctx, level, camX, state.tick, p.x + tune.playerWidth / 2, options.warm === true);
  const centreX = p.x + tune.playerWidth / 2;
  // The Brassman at the exit (Levels 1 to 8): once it is off, the exit shows open.
  const chase = chaseView(gags.chase);
  const leaving = chase !== null && chase.leaving && chase.alpha > 0;
  drawExit(ctx, level, camX, state.tick, state.mode === 'cleared' || centreX >= level.exit.x - EXIT_OPENS || leaving, exitLocked(state, level), look);
  drawChase(ctx, gags.chase, camX);
  drawCheckpoints(ctx, level, state.checkpointAt, camX, look);
  for (const sp of level.spills) drawSpill(ctx, sp, level, camX, state.tick, look);
  drawCoach(f); // the Field House race: the coach in the track's back lane, behind the furniture
  drawCool(ctx, level.cool, 'front', camX, VIEW.width, (c) => {
    if (look.furniture) look.furniture({ ...f, ctx: c });
    else for (const s of level.solids) drawSolid(c, s, level.floorY, camX);
  });
  // The physics teacher pacing his lab table: scenery, on the table top, behind everything in play.
  drawTeacher(ctx, level, camX, state.tick);
  drawTask(f); // the level's challenge: switches, the hoist and its beam, the soup
  for (let i = 0; i < level.doors.length; i++) {
    if (look.door) look.door(ctx, level.doors[i]!, state.doors[i]!, level, tune, camX);
    else drawLocker(ctx, level.doors[i]!, state.doors[i]!, level, tune, camX);
  }
  for (let i = 0; i < level.vents.length; i++) {
    if (look.vent) look.vent(ctx, level.vents[i]!, state.vents[i]!, level, camX, state.tick, tune);
    else drawVent(ctx, level.vents[i]!, state.vents[i]!, level, camX, look);
  }
  for (let i = 0; i < level.burners.length; i++) drawBurner(ctx, level.burners[i]!, state.burners[i]!, tune, camX);
  for (let i = 0; i < level.staticlings.length; i++) drawStaticling(ctx, level.staticlings[i]!, state.staticlings[i]!, tune, alpha, camX, state.tick);
  for (const { splat } of state.staticlings) {
    if (!splat) continue;
    const x = Math.round(splat.x - 7) - camX;
    if (x + 14 < 0 || x > VIEW.width) continue;
    const art = splatArt(splat.kind);
    if (art) put(ctx, art, Math.round(splat.x - camX - art.width / ART / 2), Math.round(splat.y) + 1 - art.height / ART);
    else put1(ctx, foodSplat(splat.kind), x, Math.round(splat.y) - 5);
  }
  for (const { shot } of state.staticlings) {
    if (!shot) continue;
    const x = Math.round(lerp(shot.prevX, shot.x, alpha)) - camX;
    if (x + shot.w < 0 || x > VIEW.width) continue;
    const y = Math.round(lerp(shot.prevY, shot.y, alpha));
    const food = foodArt(shot.kind, shot.ticks, shot.vy);
    if (food) put(ctx, food, x + shot.w / 2 - food.width / ART / 2, y + shot.h / 2 - food.height / ART / 2, shot.dir === -1);
    else put1(ctx, staticlingProp(shot.kind), x, y, shot.dir === -1);
  }

  // Carts go under the pickups.
  for (let i = 0; i < level.projectors.length; i++) {
    const pr = state.projectors[i]!;
    const x = Math.round(lerp(pr.prevX, pr.x, alpha)) - camX;
    if (x > VIEW.width + 20 || x + tune.projectorWidth < -20) continue;
    // No NO SIGNAL box over a stopped cart (Nick, Dec 17), and no arrow or countdown pips either (Dec 18): only the cart and its riders.
    drawProjector(ctx, x, level.floorY, tune, pr, state.tick);
  }
  for (let i = 0; i < state.carts.length; i++) {
    const cs = state.carts[i]!;
    const def = level.bookCarts[i]!;
    if (look.cart) look.cart(ctx, cs, def, level, tune, alpha, camX, state.tick);
    else if (def.stops) drawFileCart(ctx, cs, def, level, tune, alpha, camX, state.tick);
    else drawBookCart(ctx, cs, level, tune, alpha, camX, state.tick, state.rush);
  }
  // Paper goes in front of the desks and carts it flies past.
  for (let i = 0; i < (level.jets ?? []).length; i++) drawJet(ctx, level.jets![i]!, state.jets[i]!, tune, camX, state.tick, level.floorY);
  look.front?.(f);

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
  level.goggles.forEach((g, i) => {
    if (!state.goggles.available[i] || !pickupVisible(g, camX)) return;
    drawPickupHalo(ctx, 'goggles', g.x - camX, g.y + bob);
    drawGoggles(ctx, g.x - camX, g.y + bob);
  });
  level.proteins.forEach((g, i) => {
    if (!state.proteins[i] || !pickupVisible(g, camX)) return;
    drawPickupHalo(ctx, 'protein', g.x - camX, g.y + bob);
    drawProtein(ctx, g.x - camX, g.y + bob, state.tick);
  });
  if (level.coffee && state.coffee.available && pickupVisible(level.coffee, camX)) {
    drawPickupHalo(ctx, 'coffee', level.coffee.x - camX, level.coffee.y + bob);
    drawMug(ctx, level.coffee.x - camX, level.coffee.y + bob);
  }

  if (state.mode === 'hit' || state.mode === 'gameover') {
    // Non-flashing feedback: the figure lifts and fades where the wipeout happened.
    const total = frames(tune.respawnDelay);
    const k = state.mode === 'hit' ? 1 - state.hitTimer / total : 1;
    ctx.globalAlpha = Math.max(0.25, 1 - k);
    drawZorn(ctx, state.hitAt.x - camX, state.hitAt.y - k * 30, p.facing, 'hit', 0, false, undefined, state.dobok);
    ctx.globalAlpha = 1;
  } else {
    const x = Math.round(lerp(p.prevX, p.x, alpha)) - camX;
    const y = Math.round(lerp(p.prevY, p.y, alpha));
    const fast = state.coffee.timer > 0;
    const fight = state.brass;
    const changeProgress = fight && fightIntro(fight) && fight.intro < fight.fightAt ? fight.intro / fight.fightAt : undefined;
    const facing = p.facing;
    const pose: ZornPose = changeProgress !== undefined
      ? 'change'
      : state.flinch > 0
      ? 'hit'
      : state.dobok && fight && fight.kick > 0
      ? 'kick'
      : !p.grounded
      ? p.vy < 0
        ? 'rise'
        : 'fall'
      : Math.abs(p.vx) > 20
        ? fast
          ? 'sprint'
          : 'run'
        : state.dobok && fight && fight.intro >= 0 && fight.phase !== 'down'
          ? 'guard'
          : thumbsUp(gags, state, level, tune)
          ? 'thumb'
          : 'idle';
    // Run frames follow distance covered, so the feet match the ground speed.
    const running = pose === 'run' || pose === 'sprint';
    let frame = 0;
    if (changeProgress !== undefined) frame = changeProgress < 0.28 ? 0 : changeProgress < 0.62 ? 1 : 2;
    else if (pose === 'kick' && fight) frame = Number(fight.kick <= frames(BRASS_TIME.kickPose) - 2);
    else if (running) frame = Math.floor(Math.abs(p.x) / 16) & 3;
    else if (pose === 'idle') frame = Math.floor(state.tick / 36) & 1;
    if (!options.reducedEffects && fast && Math.abs(p.vx) > tune.maxSpeed * 0.75) {
      // Speed lines trail behind him for as long as the Coffee lasts. They thin out in its last two seconds.
      const back = p.facing === 1 ? x - 4 : x + tune.playerWidth + 4;
      const count = state.coffee.timer <= 120 ? 2 : 4;
      for (let i = 0; i < count; i++) {
        const len = 16 - ((i * 5) % 9);
        const off = (state.tick * 2 + i * 7) % 8;
        const lx = p.facing === 1 ? back - len - off : back + off;
        edged(ctx, C.signYellow, lx, y + 10 + i * 11, len, 1, C.goldLo);
      }
    }
    // The Coffee: a warm glow round him instead of a mug and pips; it blinks and fades in its last 1.5 s.
    drawZornGlow(ctx, x, y, facing, pose, frame, COFFEE_GLOW_COLOR, options.reducedEffects ? Math.min(0.85, state.coffee.timer / 60) : coffeeGlowAlpha(state.coffee.timer, state.tick), state.dobok);
    const rim = state.shieldTimer > 0 ? C.shield : undefined;
    drawZorn(ctx, x, y, facing, pose, frame, state.goggles.worn, rim, state.dobok);
    if (gags.scalp === 'found' && gags.scalpT < frames(GAG.shineTime)) {
      // The autofocus has found the shiniest thing in the room.
      const h = zornHead(p.facing, pose, frame);
      sparkle(ctx, Math.round(x + h.x) - 2, Math.round(y + h.y) - 1, gags.scalpT / frames(GAG.shineTime));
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

  look.over?.(f);
  if (state.mode === 'play') drawGoalPointers(ctx, state, level, tune, camX, camY, options.reducedEffects);

  if (options.boxes) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#ff3bd4';
    ctx.strokeRect(Math.round(p.x - camX) + 0.5, Math.round(p.y) + 0.5, tune.playerWidth - 1, tune.playerHeight - 1);
    for (let i = 0; i < level.vents.length; i++) {
      const v = level.vents[i]!;
      const vs = state.vents[i]!;
      if (v.volley && vs.phase !== 'active') continue;
      const pr = v.volley ? volleyBallRect(level, v, vs.t / ventFrames(tune).active) : plumeRect(level, v);
      ctx.strokeRect(pr.x - camX + 0.5, pr.y + 0.5, pr.w - 1, pr.h - 1);
    }
    for (const pr of state.projectors) {
      const b = projectorRect(level, tune, pr.x);
      ctx.strokeRect(Math.round(b.x - camX) + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
    }
    const hurts = [
      ...level.burners.map((b) => flameRect(tune, b)),
      ...level.spills.map((sp) => spillRect(level, tune, sp)),
      ...level.staticlings.filter((_, i) => staticlingPresent(state.staticlings[i]!)).map((def) => {
        const st = state.staticlings[level.staticlings.indexOf(def)]!;
        return staticlingRect(def, tune, st.x, st.feet);
      }),
      ...level.doors.filter((_, i) => state.doors[i]!.phase === 'active').map((d) => doorRect(level, tune, d)),
      ...(level.jets ?? []).filter((_, i) => state.jets[i]!.phase === 'active'),
      ...state.carts.map((c, i) => bookCartRect(level, tune, c.x, level.bookCarts[i])),
      ...state.carts.filter((c) => c.rider !== 'none').map((c) => riderRect(level, tune, c.x)),
      ...state.carts.flatMap((c, i) => crewRects(level, tune, c.x, level.bookCarts[i]!).filter((_, k) => (c.crewDown[k] ?? -1) < 0)),
      ...(level.launchers ?? []).flatMap((def) => ballRect(def, tune, level.floorY, state.tick) ?? []),
      ...(level.flats ?? []).map((_, i) => flatNow(state, level, tune, i)),
      ...(level.booms ?? []).flatMap((def, i) => boomHurtRects(def, tune, state.booms[i]!.x, state.booms[i]!.dir, state.booms[i]!.downAt >= 0)),
      ...(level.trays ?? []).flatMap((def, i) => {
        const tray = trayRect(level.belts![def.belt]!, tune, def, state.tick);
        const rider = trayRiderLive(state, level, tune, i);
        return [tray, rider].filter((r) => r !== null);
      }),
    ];
    hurts.push(...state.surges.map((sg) => surgeHurtRect(sg.y, sg.x)));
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
    for (const r of [...level.goggles.map(gogglesRect), ...level.proteins.map(proteinRect), level.coffee && coffeeRect(level.coffee)]) {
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

/** Cafeteria food in flight from the food fight sheet (art prompt 17): it spins or wobbles every 6 steps. Null for other throws. */
function foodArt(kind: StaticlingThrow, ticks: number, vy = 0): Sprite | null {
  const alt = Math.floor(ticks / 6) % 2 === 1;
  if (kind === 'meatball') return pack(alt ? 'thrown-meatball-spin' : 'thrown-meatball');
  if (kind === 'jello') return pack(alt ? 'thrown-jello-wobble' : 'thrown-jello');
  // The Level 1 stopper tumbles; the Level 2 paper plane tips its nose down once it starts to fall.
  if (kind === 'stopper') return pack(alt ? 'kit-stopper-vertical' : 'kit-stopper-horizontal');
  if (kind === 'paper-plane') return pack(vy > 40 ? 'kit-paper-plane-down' : 'kit-paper-plane-flat');
  return null;
}

/** Where cafeteria food landed, from the same sheet. Null for other throws. */
function splatArt(kind: StaticlingThrow): Sprite | null {
  if (kind === 'meatball') return pack('thrown-splat-meatball');
  if (kind === 'jello') return pack('thrown-splat-jello');
  return null;
}

// ---- Goal pointers -----------------------------------------------------------
// A bobbing arrow over each thing still to do for the exit to open (a switch, a
// key, the next latch), and an arrow at the edge of the view towards the
// nearest one when none is in view. They point at goals only, never at hazards.

const POINTER = '#ffd84a';
const POINTER_EDGE = '#3a2200';
const POINTER_HI = '#fff4b8';
/** How far above a goal's top the arrow's tip sits, px, where the goal's art stands taller than its touch box. */
const POINTER_LIFT: Partial<Record<string, number>> = { spot: 8, keys: 6, hoist: 8, soup: 8 };
/** Goals whose art has no room above it (the HDMI switch sits under the projector screen) are pointed at from the left. */
const POINTER_SIDE: Partial<Record<string, number>> = { hdmi: 19 };

/** How big the pointers are drawn: over a goal, and at the view's edge (Nick, Dec 14: bigger and easier to spot). */
const POINTER_SCALE = 1.2;
const EDGE_SCALE = 1.35;
const POINTER_BADGE = 'rgba(12, 16, 24, 0.36)';

/** A solid arrow, outlined, with its tip at (x, y), pointing down, up, left or right, `scale` times the base size. */
function arrow(ctx: Ctx, x: number, y: number, dir: 'down' | 'up' | 'left' | 'right', scale = POINTER_SCALE, badge = false): void {
  ctx.save();
  ctx.globalAlpha *= 0.92;
  // Drawn pointing down from (0, 0), then turned: a head 14 wide and 7 tall on a shaft 6 wide and 7 tall, times scale.
  const base: [number, number][] = [[0, 0], [7, -7], [3, -7], [3, -14], [-3, -14], [-3, -7], [-7, -7]];
  const pts = base.map(([px, py]): [number, number] => [px * scale, py * scale]);
  const turn = (px: number, py: number): [number, number] =>
    dir === 'down' ? [x + px, y + py] : dir === 'up' ? [x + px, y - py] : dir === 'left' ? [x - py, y + px] : [x + py, y - px];
  if (badge) {
    // A dark rounded patch behind an edge arrow, so it stands out on a pale wall as well as a dark one.
    const [cx, cy] = turn(0, -7 * scale);
    const r = 11 * scale;
    ctx.fillStyle = POINTER_BADGE;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const path = (): void => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => {
      const [tx, ty] = turn(px, py);
      if (i === 0) ctx.moveTo(tx, ty);
      else ctx.lineTo(tx, ty);
    });
    ctx.closePath();
  };
  path();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = POINTER_EDGE;
  ctx.stroke();
  ctx.fillStyle = POINTER;
  ctx.fill();
  // A light rim along the head's upper edges, so the shape reads as a solid arrow at a glance.
  ctx.lineWidth = 1;
  ctx.strokeStyle = POINTER_HI;
  ctx.beginPath();
  const [ax, ay] = turn(pts[6]![0] + 1, pts[6]![1] + 1);
  const [bx, by] = turn(pts[2]![0] - 1, pts[2]![1] + 1);
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.restore();
}

function drawGoalPointers(ctx: Ctx, state: SimState, level: Level, tune: Tunables, camX: number, camY: number, reduced = false): void {
  const goals = goalTargets(state, level);
  const bob = reduced ? 0 : Math.round(Math.sin(state.tick / 9) * 2);
  if (goals.length === 0) {
    // The task is done: the way out, until it is in view.
    const out = exitTarget(state, level, tune);
    if (!out) return;
    if (out.x + out.w <= camX || out.x >= camX + VIEW.width) edgeArrow(ctx, out, camX, camY, bob);
    // The galleria's lift back up does not show for itself: an arrow above it.
    else if (out !== level.exit) arrow(ctx, Math.round(out.x + out.w / 2 - camX), out.y + 36 + bob, 'up');
    return;
  }
  const lift = POINTER_LIFT[level.task?.kind ?? ''] ?? 6;
  let shown = false;
  for (const g of goals) {
    const cx = Math.round(g.x + g.w / 2 - camX);
    if (cx < 4 || cx > VIEW.width - 4) continue;
    shown = true;
    const side = POINTER_SIDE[level.task?.kind ?? ''];
    const tip = Math.round(g.y) - lift;
    // Off screen is judged by the goal's own box, never by the arrow's size: a goal just inside the top edge is in view.
    if (g.y + g.h <= camY) arrow(ctx, cx, camY + 4 - bob, 'up', EDGE_SCALE, true); // above the view: an arrow at its top edge, pointing up
    else if (g.y >= camY + VIEW.height) arrow(ctx, cx, camY + VIEW.height - 4 + bob, 'down', EDGE_SCALE, true); // below it
    else if (side !== undefined) arrow(ctx, cx - side + bob, Math.round(g.y) + 8, 'right');
    else if (tip - 14 * POINTER_SCALE - 3 >= camY) arrow(ctx, cx, tip + bob, 'down');
    else if (tip - 14 - 3 >= camY) arrow(ctx, cx, tip + bob, 'down', 1); // little room above it: the base-size arrow
    else arrow(ctx, Math.round(g.x - camX) - 4 + bob, Math.round(g.y + g.h / 2), 'right'); // none: pointed at from its left
  }
  if (shown) return;
  // None in view: one arrow at the edge, towards the nearest, at its height where the view allows.
  const centre = state.player.x + 9;
  const near = nearestGoal(goals, centre);
  if (!near) return;
  edgeArrow(ctx, near, camX, camY, bob);
}

/** Lowest an edge arrow sits, in px below the top of the view: over the floor's own hazards, which come in from that same edge. */
const EDGE_LOWEST = 126;

/** An arrow at the side of the view towards `goal`, at its height where the view allows. */
function edgeArrow(ctx: Ctx, goal: Rect, camX: number, camY: number, bob: number): void {
  const left = goal.x + goal.w / 2 < camX;
  const y = Math.max(camY + 44, Math.min(camY + EDGE_LOWEST, Math.round(goal.y + goal.h / 2)));
  arrow(ctx, left ? 6 - bob : VIEW.width - 7 + bob, y, left ? 'left' : 'right', EDGE_SCALE, true);
}
