// The unlock challenges and the lights-out stretch. The objects are Nick's
// December 7 art, cut by scripts/cut-challenges.py; the tags, words, cables,
// chains, pit, timer bar, signs and the dark itself are drawn here:
//   Level 1  three HDMI input switches on the wall, and the projector screen by the door
//   Level 3  the construction zone: scaffold, hoist switch, beam, pit and site dressing
//   Level 4  the four soup ingredients and the pot by the service door
//   Level 1  the dark stretch over the burners, with the flames glowing in it
// Nothing here is collision. What can be touched is in the level's task (level.ts).

import { CHALLENGE_ANCHORS } from './challengepack';
import { drawTextCentred, textWidth } from './font';
import { flameRect, plumeRect, type Level, type Rect, type TaskDef } from './level';
import { pack, type PackId } from './pack';
import { rect, type Ctx } from './palette';
import { ART } from './pix';
import type { Frame } from './render';
import { projectorRect, staticlingRect, taskBridge, taskWindowLeft, type SimState } from './sim';
import { VIEW, frames, type Tunables } from './tunables';

const W = VIEW.width;
const INK = '#1b1d2a';

function on(x: number, w: number): boolean {
  return x + w > -40 && x < W + 40;
}

/** A rectangle with a one-pixel outline. */
function boxed(ctx: Ctx, fill: string, x: number, y: number, w: number, h: number, edge = INK): void {
  rect(ctx, edge, x - 1, y - 1, w + 2, h + 2);
  rect(ctx, fill, x, y, w, h);
}

/** Yellow-and-black caution stripes along a strip. */
function caution(ctx: Ctx, x: number, y: number, w: number, h: number, phase = 0): void {
  rect(ctx, '#2a2420', x, y, w, h);
  ctx.fillStyle = '#f2c232';
  for (let i = -8 + (phase % 8); i < w; i += 8) {
    const a = Math.max(0, i);
    const b = Math.min(w, i + 4);
    if (b > a) ctx.fillRect(x + a, y, b - a, h);
  }
}

/**
 * Draw a challenge frame with its anchor at (ax, ay), snapped to the art grid.
 * Returns where it went, in logical px.
 */
export function drawChallengeArt(ctx: Ctx, id: PackId, ax: number, ay: number, anchor: { x: number; y: number }, scale = 1): Rect {
  const s = pack(id);
  const w = (s.width / ART) * scale;
  const h = (s.height / ART) * scale;
  const x = Math.round((ax - anchor.x * scale) * ART) / ART;
  const y = Math.round((ay - anchor.y * scale) * ART) / ART;
  ctx.drawImage(s, x, y, w, h);
  return { x, y, w, h };
}

// ---- Everything a task draws --------------------------------------------------------

/** The level's challenge, behind the player and the hazards. */
export function drawTask(f: Frame): void {
  const task = f.level.task;
  if (!task) return;
  if (task.kind === 'hdmi') drawHdmi(f, task);
  else if (task.kind === 'hoist') drawHoist(f, task);
  else drawSoup(f, task);
}

// ---- Level 1: the HDMI switches and the screen -----------------------------------------

function drawHdmi({ ctx, state, level, camX, words }: Frame, task: TaskDef): void {
  const t = state.tick;
  const next = state.task.done ? -1 : state.task.n;
  for (let i = 0; i < task.targets.length; i++) {
    const r = task.targets[i]!;
    const x = Math.round(r.x - camX);
    if (!on(x, r.w)) continue;
    const got = state.task.got[i]!;
    // In order, only the next one is lit; in any order, every one still to hit is.
    const lit = task.ordered ? i === next : !got && !state.task.done;
    // The box (lamp amber until switched, then green), with its cable on down the wall to the dado.
    const cx = x + r.w / 2;
    const by = r.y - 2;
    if (lit) rect(ctx, '#f2b632', cx - 16, by - 3, 32, 24); // a steady amber frame: a switch still to hit
    const box = drawChallengeArt(ctx, got ? 'hdmi-on' : 'hdmi-wait', cx, by, CHALLENGE_ANCHORS.hdmi);
    const cable = box.y + box.h;
    rect(ctx, INK, cx - 1, cable, 2, Math.max(0, level.floorY - 40 - cable));
    rect(ctx, '#565c6e', cx - 1, cable, 1, Math.max(0, level.floorY - 40 - cable));
    // Its number tag over the box.
    const tag = got ? '✓' : String(i + 1);
    boxed(ctx, lit ? '#f2b632' : got ? '#3d8f52' : '#4b4a52', x + r.w / 2 - 4, by - 12, 9, 9);
    drawTextCentred(ctx, tag, x + r.w / 2 + 1, by - 11, lit ? INK : '#e8edf2');
    if (lit && Math.floor(t / 30) % 2 === 0) drawTextCentred(ctx, 'HDMI', x + r.w / 2, by - 21, '#2a2e46');
  }
  // The pull-down screen by the door: NO SIGNAL, then each input as it is switched, then the demo.
  const A = CHALLENGE_ANCHORS.screen;
  const sx = Math.round(level.exit.x - 112 - camX);
  if (!on(sx, 100)) return;
  const n = state.task.n;
  const done = state.task.done;
  // A burst of static as each input comes in, every second or so, until the last.
  const fuzz = !done && n > 0 && t % 50 < 6;
  const frame = done ? 'screen-atom' : fuzz ? 'screen-static' : 'screen-blue';
  const at = drawChallengeArt(ctx, frame, sx, 6, { x: 0, y: 0 });
  if (done || fuzz) return;
  const px = at.x + A.x;
  const py = at.y + A.y;
  drawTextCentred(ctx, n === 0 ? words.noSignal : `HDMI ${n}`, px + A.w / 2, py + 14, '#e8edf2');
  if (n > 0) drawTextCentred(ctx, words.noSignal, px + A.w / 2, py + 26, '#9fb3ff');
  // How long before the projector gives up: a bar that empties.
  const left = taskWindowLeft(state, level);
  if (left !== null && task.window) {
    const k = left / task.window;
    rect(ctx, '#0f1d66', px + 6, py + A.h - 12, A.w - 12, 5);
    rect(ctx, k < 0.34 ? '#ff5a4a' : '#ffd24a', px + 6, py + A.h - 12, Math.round((A.w - 12) * k), 5);
  }
}

// ---- Level 3: the construction zone ----------------------------------------------------

/** The beam's height over the pit: hanging high until the switch is thrown, then swinging down into place. */
function beamY(state: SimState, task: TaskDef): number {
  const b = task.bridge!;
  const up = b.y - 96;
  if (!state.task.done) return up;
  const k = Math.min(1, state.task.t / frames(task.bridgeAfter ?? 0.01));
  const ease = 1 - (1 - k) * (1 - k);
  return Math.round(up + (b.y - up) * ease);
}

function drawHoist({ ctx, state, level, camX }: Frame, task: TaskDef): void {
  const t = state.tick;
  // The pit: no floor, a drop to the rebar on the concourse.
  for (const p of task.pits ?? []) {
    const x = Math.round(p.x - camX);
    if (!on(x, p.w)) continue;
    const top = (task.bridge?.y ?? p.y) - 1;
    rect(ctx, '#17120f', x, top, p.w, level.floorY - top);
    rect(ctx, '#2b221b', x, top, p.w, 14);
    // Rebar standing up out of the concrete at the bottom.
    for (let rx = x + 4; rx < x + p.w - 2; rx += 7) {
      rect(ctx, '#b4532a', rx, level.floorY - 18 - ((rx * 7) % 9), 2, 18 + ((rx * 7) % 9));
      rect(ctx, '#e07a42', rx, level.floorY - 18 - ((rx * 7) % 9), 1, 2);
    }
    rect(ctx, '#6b6158', x, level.floorY - 3, p.w, 3);
    // Caution stripes on the cut edges of the gallery floor, and a sawhorse each side.
    caution(ctx, x - 12, top + 1, 12, 4);
    caution(ctx, x + p.w, top + 1, 12, 4);
    sawhorse(ctx, x - 30, top);
    sawhorse(ctx, x + p.w + 8, top);
  }
  // The scaffold tower and the hoist's switch box on top.
  const sc = level.solids.find((s) => s.kind === 'scaffold');
  if (sc) drawScaffold(ctx, sc, camX);
  const sw = task.targets[0]!;
  const x = Math.round(sw.x - camX);
  if (on(x, sw.w)) {
    // The switch on its post: lever up and red lamp until he throws it, then over to green.
    const k = state.task.done ? state.task.t : -1;
    const lever = k < 0 ? 'lever-up' : k < 4 ? 'lever-mid-a' : k < 8 ? 'lever-mid-b' : 'lever-down';
    drawChallengeArt(ctx, lever, x + sw.w / 2, sw.y + sw.h, CHALLENGE_ANCHORS.lever);
  }
  // The beam under its hoist, on one chain from the roof.
  const b = task.bridge;
  if (!b) return;
  const bx = Math.round(b.x - camX);
  if (!on(bx, b.w)) return;
  const y = beamY(state, task);
  const down = taskBridge(state, level) !== null;
  // Hanging, it turns a little in the draught; lowered, its slings go slack.
  const turn = Math.sin(t / 40);
  const frame = down ? 'beam-slack' : state.task.done ? 'beam-still' : turn > 0.6 ? 'beam-left' : turn < -0.6 ? 'beam-right' : 'beam-still';
  // Each frame has its own deck anchor; the flat ones are fitted to the bridge exactly, bank to bank.
  const A = CHALLENGE_ANCHORS.beam[frame.slice(5) as keyof typeof CHALLENGE_ANCHORS.beam];
  const fit = frame === 'beam-slack' || frame === 'beam-still' ? b.w / A.w : 1;
  const art = drawChallengeArt(ctx, frame, bx, y, A, fit);
  const cx = Math.round(art.x + art.w / 2);
  const from = level.top - 10;
  for (let cy = from; cy < art.y + 2; cy += 4) rect(ctx, (cy - from) % 8 === 0 ? '#8a90a0' : '#5d6372', cx - 1, cy, 2, 3);
}

function sawhorse(ctx: Ctx, x: number, floor: number): void {
  if (!on(x, 26)) return;
  drawChallengeArt(ctx, 'barricade', x + 11, floor, CHALLENGE_ANCHORS.barricade);
}

/** Nick's scaffold: the plank deck on the solid's top, the frame below it stretched to the floor. */
function drawScaffold(ctx: Ctx, s: Rect, camX: number): void {
  const x = Math.round(s.x - camX);
  if (!on(x, s.w)) return;
  const img = pack('scaffold');
  const A = CHALLENGE_ANCHORS.scaffold;
  const w = img.width / ART;
  const left = x - 2 - A.x;
  const cut = A.y * ART; // sheet px: the rail above the deck, then the deck and frame
  ctx.drawImage(img, 0, 0, img.width, cut, left, s.y - A.y, w, A.y);
  ctx.drawImage(img, 0, cut, img.width, img.height - cut, left, s.y, w, s.h);
}

/** Site dressing across the galleria: cones, barrels, dust sheets, tape and signs. Behind everything in play. */
export function drawConstructionDecor(ctx: Ctx, level: Level, camX: number, words: { sign: readonly [string, string] }): void {
  const d = level.galleria?.construction;
  if (!d) return;
  for (const sh of d.sheets) {
    const x = Math.round(sh.x - camX);
    if (!on(x, sh.w)) continue;
    // A translucent plastic dust sheet hung from the gallery rail or the roof, with folds.
    ctx.fillStyle = 'rgba(232, 236, 240, 0.55)';
    ctx.fillRect(x, sh.y, sh.w, sh.h);
    ctx.fillStyle = 'rgba(160, 170, 182, 0.45)';
    for (let k = 6; k < sh.w; k += 11) ctx.fillRect(x + k, sh.y, 1, sh.h);
    rect(ctx, '#7f8696', x, sh.y, sh.w, 2);
  }
  for (const tape of d.tape) {
    const x = Math.round(tape.x - camX);
    if (on(x, tape.w)) caution(ctx, x, tape.y, tape.w, 3);
  }
  for (const sg of d.signs) {
    const x = Math.round(sg.x - camX);
    if (!on(x - 60, 120)) continue;
    const [a, b] = words.sign;
    const w = Math.max(textWidth(a), textWidth(b)) + 10;
    const left = Math.round(x - w / 2);
    rect(ctx, INK, x - 1, sg.y - 20, 1, 20);
    boxed(ctx, '#f08a24', left, sg.y, w, 24);
    rect(ctx, '#ffb060', left, sg.y, w, 1);
    drawTextCentred(ctx, a, x, sg.y + 4, INK);
    drawTextCentred(ctx, b, x, sg.y + 14, INK);
  }
  for (const lamp of d.lamps) {
    const x = Math.round(lamp.x - camX);
    if (!on(x, 12)) continue;
    const art = drawChallengeArt(ctx, 'lamp', x + 5, lamp.y + 9, CHALLENGE_ANCHORS.lamp);
    rect(ctx, INK, x + 4, art.y - 30, 1, 30);
  }
  for (const c of d.cones) {
    const x = Math.round(c.x - camX);
    if (!on(x, 12)) continue;
    if (c.kind === 'cone') {
      drawChallengeArt(ctx, 'cone', x + 5, c.y, CHALLENGE_ANCHORS.cone);
    } else {
      boxed(ctx, '#f07a1c', x, c.y - 18, 12, 18);
      rect(ctx, '#ffffff', x, c.y - 14, 12, 3);
      rect(ctx, '#ffffff', x, c.y - 7, 12, 3);
      rect(ctx, '#ffb060', x + 2, c.y - 18, 2, 18);
    }
  }
  for (const sh of d.stacks) {
    const x = Math.round(sh.x - camX);
    if (!on(x, 40)) continue;
    // Drywall sheets and lumber on a pallet.
    drawChallengeArt(ctx, 'pallet', x + 20, sh.y, CHALLENGE_ANCHORS.pallet);
  }
}

// ---- Level 4: the soup ---------------------------------------------------------------

type Food = 'carrot' | 'cheese' | 'meatball' | 'tomato';

function drawFood(ctx: Ctx, kind: Food, cx: number, cy: number, dim = false, scale = 1): void {
  const a = ctx.globalAlpha;
  if (dim) ctx.globalAlpha = a * 0.35;
  drawChallengeArt(ctx, `food-${kind}`, cx, cy, CHALLENGE_ANCHORS[`food-${kind}`], scale);
  ctx.globalAlpha = a;
}

function drawSoup({ ctx, state, camX }: Frame, task: TaskDef): void {
  const t = state.tick;
  const bob = Math.floor(t / 20) % 2;
  for (let i = 0; i < task.targets.length; i++) {
    if (state.task.got[i]) continue;
    const r = task.targets[i]!;
    const x = Math.round(r.x + r.w / 2 - camX);
    if (!on(x - 8, 16)) continue;
    const cy = r.y + r.h / 2 + bob;
    // A pale disc behind it, so it reads against the wall as something to grab. (The art has its own sparkles.)
    ctx.fillStyle = 'rgba(255, 250, 225, 0.45)';
    ctx.beginPath();
    ctx.arc(x, cy, 11, 0, Math.PI * 2);
    ctx.fill();
    drawFood(ctx, r.id as Food, x, cy);
  }
  const pot = task.finish;
  if (!pot) return;
  const px = Math.round(pot.x - camX);
  if (!on(px, pot.w)) return;
  const bottom = pot.y + pot.h;
  // The pot on its ring: empty, filling as the four go in, bubbling once it is soup.
  const n = state.task.n;
  const frame = state.task.done ? 'pot-full' : n > 0 ? 'pot-half' : 'pot-empty';
  const art = drawChallengeArt(ctx, frame, px + pot.w / 2, bottom, CHALLENGE_ANCHORS.pot);
  // Which of the four are in: their pictures over the pot, faint until he has them.
  const icons = art.y - 4;
  for (let i = 0; i < task.targets.length; i++) {
    drawFood(ctx, task.targets[i]!.id as Food, px + pot.w / 2 - 21 + i * 14, icons, !state.task.got[i], 0.7);
  }
}

// ---- Level 1: lights out over the burners ----------------------------------------------

let shade: HTMLCanvasElement | null = null;

/**
 * The dark stretch: everything in it is dimmed nearly to black, except round
 * the lit flames, the pilot lights, Mr. Zorn himself, the atoms, the
 * Staticlings' own crackle and a charging projector's lamp. Its edges fade
 * over a few tiles, so the dark is seen coming.
 */
export function drawDark(f: Frame): void {
  const { ctx, level, state, tune, camX, camY } = f;
  const z = level.dark;
  if (!z) return;
  const FADE = 56;
  const from = z.from - camX;
  const to = z.to - camX;
  if (to + FADE < 0 || from - FADE > W) return;
  const canvas = ctx.canvas;
  if (!shade) shade = document.createElement('canvas');
  if (shade.width !== canvas.width || shade.height !== canvas.height) {
    shade.width = canvas.width;
    shade.height = canvas.height;
  }
  const g = shade.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, shade.width, shade.height);
  g.setTransform(ctx.getTransform());
  g.globalCompositeOperation = 'source-over';
  const DARK = 'rgba(6, 8, 22, 0.9)';
  const grad = g.createLinearGradient(from - FADE, 0, to + FADE, 0);
  const span = to - from + 2 * FADE;
  grad.addColorStop(0, 'rgba(6, 8, 22, 0)');
  grad.addColorStop(FADE / span, DARK);
  grad.addColorStop(1 - FADE / span, DARK);
  grad.addColorStop(1, 'rgba(6, 8, 22, 0)');
  g.fillStyle = grad;
  g.fillRect(from - FADE, camY - 20, span, VIEW.height + 40);

  // Holes in the dark where there is light.
  g.globalCompositeOperation = 'destination-out';
  const hole = (x: number, y: number, r: number, k = 1): void => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, `rgba(0,0,0,${k})`);
    rg.addColorStop(0.55, `rgba(0,0,0,${k * 0.6})`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const flames = litFlames(level, state, tune);
  for (const fl of flames) hole(fl.x - camX, fl.y, fl.r, fl.k);
  const p = state.player;
  hole(p.x + tune.playerWidth / 2 - camX, p.y + tune.playerHeight / 2, 44, 0.75);
  for (let i = 0; i < level.atoms.length; i++) {
    if (state.atoms[i]) continue;
    const a = level.atoms[i]!;
    hole(a.x - camX, a.y, 12, 0.8);
  }
  for (let i = 0; i < level.staticlings.length; i++) {
    const st = state.staticlings[i]!;
    if (st.grounded) continue;
    const r = staticlingRect(level.staticlings[i]!, tune, st.x);
    hole(r.x + r.w / 2 - camX, r.y + r.h / 2, 18, 0.7);
  }
  // The vent gas glows while it pours out, so the whole plume that hurts can be seen. Nothing shows before it does.
  for (let i = 0; i < level.vents.length; i++) {
    if (state.vents[i]!.phase !== 'active') continue;
    const r = plumeRect(level, level.vents[i]!);
    for (let y = r.y + 8; y < r.y + r.h; y += 16) hole(r.x + r.w / 2 - camX, y, 22, 0.75);
  }
  // Spills glow faintly where they lie, so a jump can be judged.
  for (const sp of level.spills) {
    for (let x = sp.x + 8; x < sp.x + sp.w; x += 12) hole(x - camX, level.floorY - 2, 14, 0.6);
  }
  for (const pr of state.projectors) {
    if (pr.phase === 'idle') continue;
    const r = projectorRect(level, tune, pr.x);
    hole(r.x + r.w / 2 - camX, r.y + 8, pr.phase === 'warn' || pr.phase === 'charge' ? 30 : 16, 0.8);
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(shade, 0, 0);
  ctx.restore();

  // The flames glow: a warm halo over the dark, added on.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const fl of flames) {
    if (fl.warm <= 0) continue;
    const x = fl.x - camX;
    const rg = ctx.createRadialGradient(x, fl.y, 0, x, fl.y, fl.r * 0.8);
    rg.addColorStop(0, `rgba(255, 150, 40, ${0.45 * fl.warm})`);
    rg.addColorStop(0.5, `rgba(255, 90, 20, ${0.18 * fl.warm})`);
    rg.addColorStop(1, 'rgba(255, 60, 0, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(x - fl.r, fl.y - fl.r, fl.r * 2, fl.r * 2);
  }
  ctx.restore();
}

/** Where the burners give light: a lit flame brightly, with a warm glow; a burner between flames, faintly. */
function litFlames(level: Level, state: SimState, tune: Tunables): { x: number; y: number; r: number; k: number; warm: number }[] {
  const out: { x: number; y: number; r: number; k: number; warm: number }[] = [];
  for (let i = 0; i < level.burners.length; i++) {
    const b = level.burners[i]!;
    const phase = state.burners[i]!.phase;
    const fr = flameRect(tune, b);
    const flicker = ((state.tick * 7 + i * 13) % 5) - 2;
    if (phase === 'active') out.push({ x: b.x, y: fr.y + fr.h / 2, r: 78 + flicker, k: 1, warm: 1 });
    else out.push({ x: b.x, y: b.baseY - 6, r: 14, k: 0.45, warm: 0 });
  }
  return out;
}
