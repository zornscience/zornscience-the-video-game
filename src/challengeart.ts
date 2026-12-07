// The unlock challenges and the lights-out stretch, drawn in code until their
// sprite sheets arrive (see the art prompts in the project files):
//   Level 1  three HDMI input switches on the wall, and the projector screen by the door
//   Level 3  the construction zone: scaffold, hoist switch, beam, pit and site dressing
//   Level 4  the four soup ingredients and the pot by the service door
//   Level 1  the dark stretch over the burners, with the flames glowing in it
// Nothing here is collision. What can be touched is in the level's task (level.ts).

import { drawTextCentred, textWidth } from './font';
import { flameRect, plumeRect, type Level, type Rect, type TaskDef } from './level';
import { rect, type Ctx } from './palette';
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
    // The cable runs down the wall to the dado.
    rect(ctx, INK, x + r.w / 2, r.y + r.h + 2, 2, Math.max(0, level.floorY - 40 - (r.y + r.h)));
    rect(ctx, '#565c6e', x + r.w / 2, r.y + r.h + 2, 1, Math.max(0, level.floorY - 40 - (r.y + r.h)));
    // The box: dark steel with two buttons and a lamp over each.
    const bx = x - 3;
    const by = r.y - 2;
    if (lit) rect(ctx, '#f2b632', bx - 3, by - 3, r.w + 12, r.h + 10); // a steady amber frame: this is the next one
    boxed(ctx, '#3a3f4a', bx, by, r.w + 6, r.h + 4);
    rect(ctx, '#565c6e', bx, by, r.w + 6, 1);
    const lampL = got ? '#2c2f38' : lit ? '#ffb02e' : '#5a4630';
    const lampR = got ? '#5fe07a' : '#2c3a30';
    boxed(ctx, lampL, bx + 4, by + 3, 4, 3);
    boxed(ctx, lampR, bx + r.w - 2, by + 3, 4, 3);
    boxed(ctx, '#c9ced8', bx + 3, by + 9, 7, 6);
    boxed(ctx, got ? '#7f8696' : '#c9ced8', bx + r.w - 3, by + 9 + (got ? 1 : 0), 7, got ? 5 : 6);
    // Its number tag over the box.
    const tag = got ? '✓' : String(i + 1);
    boxed(ctx, lit ? '#f2b632' : got ? '#3d8f52' : '#4b4a52', x + r.w / 2 - 4, by - 12, 9, 9);
    drawTextCentred(ctx, tag, x + r.w / 2 + 1, by - 11, lit ? INK : '#e8edf2');
    if (lit && Math.floor(t / 30) % 2 === 0) drawTextCentred(ctx, 'HDMI', x + r.w / 2, by - 21, '#2a2e46');
  }
  // The pull-down screen by the door: NO SIGNAL, then each input as it is switched, then the demo.
  const sx = Math.round(level.exit.x - 104 - camX);
  if (!on(sx, 100)) return;
  const sy = 14;
  const sw = 96;
  const sh = 54;
  rect(ctx, INK, sx - 3, sy - 5, sw + 6, 6); // the roller case
  rect(ctx, '#8a90a0', sx - 2, sy - 4, sw + 4, 4);
  boxed(ctx, '#111318', sx, sy, sw, sh);
  rect(ctx, '#8a90a0', sx + sw / 2 - 3, sy + sh + 1, 6, 3); // the pull handle
  if (state.task.done) {
    rect(ctx, '#f7f7f2', sx + 2, sy + 2, sw - 4, sh - 4);
    // The demo slide: an atom.
    const cx = sx + sw / 2;
    const cy = sy + sh / 2;
    ctx.strokeStyle = '#2aa7d6';
    ctx.lineWidth = 1;
    for (const a of [0, Math.PI / 3, -Math.PI / 3]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 18, 6, a, 0, Math.PI * 2);
      ctx.stroke();
    }
    rect(ctx, '#e0543a', cx - 2, cy - 2, 5, 5);
    const k = (t / 20) % (Math.PI * 2);
    rect(ctx, '#2aa7d6', Math.round(cx + Math.cos(k) * 18) - 1, Math.round(cy + Math.sin(k) * 6) - 1, 3, 3);
    return;
  }
  rect(ctx, '#2346c8', sx + 2, sy + 2, sw - 4, sh - 4);
  const n = state.task.n;
  drawTextCentred(ctx, n === 0 ? words.noSignal : `HDMI ${n}`, sx + sw / 2, sy + 14, '#e8edf2');
  if (n > 0) drawTextCentred(ctx, words.noSignal, sx + sw / 2, sy + 26, '#9fb3ff');
  // How long before the projector gives up: a bar that empties.
  const left = taskWindowLeft(state, level);
  if (left !== null && task.window) {
    const k = left / task.window;
    rect(ctx, '#0f1d66', sx + 8, sy + sh - 12, sw - 16, 5);
    rect(ctx, k < 0.34 ? '#ff5a4a' : '#ffd24a', sx + 8, sy + sh - 12, Math.round((sw - 16) * k), 5);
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
    const thrown = state.task.done;
    rect(ctx, INK, x + 5, sw.y + 12, 4, sw.h - 12); // the post
    rect(ctx, '#6b7486', x + 6, sw.y + 12, 2, sw.h - 12);
    boxed(ctx, '#f2c232', x, sw.y, sw.w, 13);
    caution(ctx, x, sw.y + 10, sw.w, 3);
    boxed(ctx, thrown ? '#5fe07a' : '#e0402e', x + 2, sw.y + 2, 4, 4); // the lamp
    // The lever: up until he throws it, then down.
    if (thrown) {
      rect(ctx, INK, x + sw.w - 2, sw.y + 6, 6, 3);
      boxed(ctx, '#e0402e', x + sw.w + 3, sw.y + 6, 3, 3);
    } else {
      rect(ctx, INK, x + sw.w - 5, sw.y - 8, 3, 10);
      boxed(ctx, '#e0402e', x + sw.w - 6, sw.y - 11, 5, 4);
      if (Math.floor(t / 30) % 2 === 0) rect(ctx, '#ffd24a', x + 2, sw.y - 3, 3, 1);
    }
  }
  // The beam on its chains.
  const b = task.bridge;
  if (!b) return;
  const bx = Math.round(b.x - camX);
  if (!on(bx, b.w)) return;
  const y = beamY(state, task);
  const down = taskBridge(state, level) !== null;
  const sway = state.task.done ? 0 : Math.round(Math.sin(t / 40) * 1.5);
  for (const cx of [bx + 10, bx + b.w - 12]) {
    const from = level.top - 10;
    const len = y - from - (down ? 8 : 0);
    for (let cy = 0; cy < len; cy += 4) rect(ctx, cy % 8 === 0 ? '#8a90a0' : '#5d6372', cx + sway, from + cy, 2, 3);
    if (down) rect(ctx, '#5d6372', cx + sway - 3, y - 8, 2, 6); // slack
  }
  const by = y;
  rect(ctx, INK, bx + sway - 1, by - 1, b.w + 2, b.h + 2);
  rect(ctx, '#e8781e', bx + sway, by, b.w, b.h);
  rect(ctx, '#ffd08a', bx + sway, by, b.w, 2); // the top he walks on
  rect(ctx, '#b4531a', bx + sway, by + b.h - 2, b.w, 2);
  for (let k = 12; k < b.w - 6; k += 16) rect(ctx, '#c45f17', bx + sway + k, by + 3, 1, b.h - 5); // web stiffeners
}

function sawhorse(ctx: Ctx, x: number, floor: number): void {
  if (!on(x, 22)) return;
  rect(ctx, INK, x + 2, floor - 12, 2, 12);
  rect(ctx, INK, x + 18, floor - 12, 2, 12);
  boxed(ctx, '#ffffff', x, floor - 16, 22, 5);
  ctx.fillStyle = '#f08a24';
  for (let i = 0; i < 22; i += 6) ctx.fillRect(x + i, floor - 16, 3, 5);
}

function drawScaffold(ctx: Ctx, s: Rect, camX: number): void {
  const x = Math.round(s.x - camX);
  if (!on(x, s.w)) return;
  const tube = '#8f98aa';
  // Standards at each end and in the middle, ledgers every 18 px, a brace in each bay.
  for (const sx of [x + 2, x + s.w / 2 - 1, x + s.w - 5]) {
    rect(ctx, INK, sx - 1, s.y + 4, 5, s.h - 4);
    rect(ctx, tube, sx, s.y + 4, 3, s.h - 4);
    rect(ctx, '#d0d6e2', sx, s.y + 4, 1, s.h - 4);
  }
  for (let ly = s.y + 22; ly < s.y + s.h - 4; ly += 18) {
    rect(ctx, INK, x + 2, ly - 1, s.w - 4, 4);
    rect(ctx, tube, x + 2, ly, s.w - 4, 2);
  }
  ctx.fillStyle = '#6f7889';
  for (let i = 0; i < s.h - 10; i++) {
    const k = i / (s.h - 10);
    ctx.fillRect(Math.round(x + 4 + k * (s.w / 2 - 6)), s.y + 6 + i, 2, 1);
    ctx.fillRect(Math.round(x + s.w - 6 - k * (s.w / 2 - 6)), s.y + 6 + i, 2, 1);
  }
  // Base plates, and the plank deck on top with its pale walking edge.
  rect(ctx, INK, x, s.y + s.h - 3, s.w, 3);
  boxed(ctx, '#b77a3a', x - 2, s.y, s.w + 4, 6);
  rect(ctx, '#e8b878', x - 2, s.y, s.w + 4, 2);
  for (let k = 10; k < s.w; k += 14) rect(ctx, '#8a5a28', x - 2 + k, s.y + 2, 1, 4);
  // A strip of caution tape tied round the tower.
  caution(ctx, x + 1, s.y + 12, s.w - 2, 3);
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
    rect(ctx, INK, x + 4, lamp.y - 30, 1, 30);
    boxed(ctx, '#ffe28a', x, lamp.y, 9, 7);
    rect(ctx, INK, x + 2, lamp.y, 1, 7);
    rect(ctx, INK, x + 6, lamp.y, 1, 7);
  }
  for (const c of d.cones) {
    const x = Math.round(c.x - camX);
    if (!on(x, 12)) continue;
    if (c.kind === 'cone') {
      rect(ctx, INK, x - 1, c.y - 13, 12, 13);
      for (let i = 0; i < 11; i++) {
        const half = Math.round(1 + (i * 4) / 11);
        rect(ctx, i === 4 || i === 5 ? '#ffffff' : '#f07a1c', x + 5 - half, c.y - 12 + i, half * 2, 1);
      }
      rect(ctx, '#d0601a', x - 1, c.y - 2, 12, 2);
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
    rect(ctx, '#7a5530', x, sh.y - 4, 40, 4);
    boxed(ctx, '#e4e0d6', x + 1, sh.y - 13, 38, 8);
    rect(ctx, '#c8c2b4', x + 1, sh.y - 9, 38, 1);
    boxed(ctx, '#c99a5a', x + 4, sh.y - 18, 34, 4);
    rect(ctx, '#e8b878', x + 4, sh.y - 18, 34, 1);
  }
}

// ---- Level 4: the soup ---------------------------------------------------------------

type Food = 'carrot' | 'cheese' | 'meatball' | 'tomato';

function drawFood(ctx: Ctx, kind: Food, cx: number, cy: number, dim = false): void {
  const a = ctx.globalAlpha;
  if (dim) ctx.globalAlpha = a * 0.35;
  if (kind === 'carrot') {
    for (let i = 0; i < 12; i++) {
      const half = Math.max(1, Math.round(4 - i / 3));
      rect(ctx, INK, cx - half - 1, cy - 4 + i, half * 2 + 2, 1);
      rect(ctx, i % 4 === 1 ? '#c85a14' : '#f08a24', cx - half, cy - 4 + i, half * 2, 1);
    }
    rect(ctx, '#3f8a2c', cx - 3, cy - 8, 2, 4);
    rect(ctx, '#5fae38', cx, cy - 9, 2, 5);
    rect(ctx, '#3f8a2c', cx + 2, cy - 7, 2, 3);
  } else if (kind === 'cheese') {
    for (let i = 0; i < 10; i++) {
      const w = 2 + i;
      rect(ctx, INK, cx - 6, cy - 5 + i, w + 2, 1);
      rect(ctx, i === 0 ? '#fff0a0' : '#f6c937', cx - 5, cy - 5 + i, w, 1);
    }
    rect(ctx, INK, cx - 6, cy + 5, 13, 1);
    rect(ctx, '#d8a420', cx - 4, cy + 1, 2, 2);
    rect(ctx, '#d8a420', cx + 1, cy + 3, 2, 1);
  } else {
    const fill = kind === 'meatball' ? '#8a4a26' : '#e0402e';
    const hi = kind === 'meatball' ? '#b8703e' : '#ff8a72';
    rect(ctx, INK, cx - 5, cy - 6, 10, 12);
    rect(ctx, INK, cx - 6, cy - 5, 12, 10);
    rect(ctx, fill, cx - 4, cy - 5, 8, 10);
    rect(ctx, fill, cx - 5, cy - 4, 10, 8);
    rect(ctx, hi, cx - 3, cy - 4, 3, 2);
    if (kind === 'tomato') {
      rect(ctx, '#3f8a2c', cx - 3, cy - 7, 6, 2);
      rect(ctx, '#5fae38', cx - 1, cy - 9, 2, 3);
    } else {
      rect(ctx, '#5e2e14', cx + 1, cy + 1, 2, 2);
      rect(ctx, '#5e2e14', cx - 3, cy + 2, 1, 1);
    }
  }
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
    // A faint sparkle so it reads as a pickup, not as scenery.
    if (Math.floor((t + i * 17) / 24) % 3 === 0) {
      rect(ctx, '#ffffff', x + 7, cy - 9, 1, 3);
      rect(ctx, '#ffffff', x + 6, cy - 8, 3, 1);
    }
    // A pale disc behind it, so it reads against the wall as something to grab.
    ctx.fillStyle = 'rgba(255, 250, 225, 0.55)';
    ctx.beginPath();
    ctx.arc(x, cy, 10, 0, Math.PI * 2);
    ctx.fill();
    drawFood(ctx, r.id as Food, x, cy);
  }
  const pot = task.finish;
  if (!pot) return;
  const px = Math.round(pot.x - camX);
  if (!on(px, pot.w)) return;
  const bottom = pot.y + pot.h;
  const w = Math.min(pot.w, 40);
  const x = px + Math.round((pot.w - w) / 2);
  // The burner ring and its legs.
  rect(ctx, INK, x + 4, bottom - 8, 2, 8);
  rect(ctx, INK, x + w - 6, bottom - 8, 2, 8);
  boxed(ctx, '#3a3f4a', x + 2, bottom - 10, w - 4, 3);
  if (state.task.done) {
    rect(ctx, '#4aa0ff', x + 6, bottom - 12, w - 12, 2);
  }
  // The pot: dented steel, filling with orange soup as the four go in.
  const top = bottom - 34;
  boxed(ctx, '#aab3c2', x, top, w, 24);
  rect(ctx, '#dfe5ee', x + 2, top + 2, 2, 20);
  rect(ctx, '#6b7486', x + w - 4, top + 2, 2, 20);
  rect(ctx, INK, x - 4, top + 6, 4, 3); // handles
  rect(ctx, INK, x + w, top + 6, 4, 3);
  rect(ctx, '#3a3f4a', x + 1, top, w - 2, 3); // the rim, seen a little from above
  const n = state.task.n;
  if (n > 0) {
    rect(ctx, '#e8781e', x + 2, top + 1, w - 4, 2);
    if (state.task.done) rect(ctx, '#ffb060', x + 6 + (Math.floor(t / 8) % 3) * 8, top + 1, 4, 1);
  }
  // Steam once it is made.
  if (state.task.done) {
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let k = 0; k < 3; k++) {
      const sy = top - 6 - ((t / 2 + k * 9) % 22);
      ctx.fillRect(x + 10 + k * 9 + Math.round(Math.sin((t + k * 30) / 12) * 2), Math.round(sy), 3, 3);
    }
  }
  // Which of the four are in: their pictures over the pot, grey until he has them.
  for (let i = 0; i < task.targets.length; i++) {
    drawFood(ctx, task.targets[i]!.id as Food, x - 8 + i * 18, top - 16, !state.task.got[i]);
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
