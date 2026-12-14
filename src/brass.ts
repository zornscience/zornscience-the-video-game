// The same mascot silhouette on the hall poster, in the gallery, and in the cutscenes.

import { CHAMBER } from './basement';
import { BASEMENT_ANCHORS, BASEMENT_FRAMES } from './basementpack';
import { FIGHT_BRASS } from './fightpack';
import { pack } from './pack';
import { ART, put, put1 } from './pix';
import type { Ctx } from './palette';

export const BRASS = {
  mid: '#c9a04a',
  light: '#ecd08a',
  dark: '#8a6a2c',
} as const;

/** The chest carries the same sealed plutonium capsule stolen from the demonstrator. */
export function brassman(ctx: Ctx, x: number, feetY: number, height: number, carrying: boolean): void {
  const art = pack(carrying ? 'intro-brass-running' : 'intro-brass-dormant');
  const scale = height / art.height;
  const top = feetY - height;
  put1(ctx, art, x, top, false, scale);
  if (carrying && height >= 95) {
    ctx.fillStyle = '#161b22';
    ctx.font = 'bold 6px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Pu', Math.round(x + 79 * scale), Math.round(top + 61 * scale));
  }
}

/** The Level 9 pack's poses for the Brassman in its chamber. They face left in the pack. */
export type BrassPose = 'stand' | 'turn' | 'scrape' | 'lean' | 'dash0' | 'dash1' | 'strike' | 'recover' | 'frozen';

/**
 * Each pose is drawn exactly as tall as what hurts (76 px at scale 1), so a jump
 * that clears the drawing clears the Brassman too. The art's poses differ in
 * height (the lean is 59.5 px at one scale), so each gets its own factor.
 */
export function brassPoseFit(pose: BrassPose): number {
  return CHAMBER.brass.h / (BASEMENT_FRAMES[`bs-brass-${pose}`][4] / ART);
}

/** The box the pose is drawn in, at scale 1: centred as brassPose draws it. */
export function brassPoseBox(pose: BrassPose, cx: number, feetY: number, facing: -1 | 1): { x: number; y: number; w: number; h: number } {
  const f = brassPoseFit(pose);
  const fr = BASEMENT_FRAMES[`bs-brass-${pose}`];
  const w = (fr[3] / ART) * f;
  const h = (fr[4] / ART) * f;
  const ax = BASEMENT_ANCHORS.brass[pose].x * f;
  return { x: facing === -1 ? cx - ax : cx - w + ax, y: feetY - h, w, h };
}

export function brassChest(pose: BrassPose, cx: number, feetY: number, facing: -1 | 1, scale: number): { x: number; y: number } {
  const a = BASEMENT_ANCHORS.brass[pose];
  const fit = scale * brassPoseFit(pose);
  return { x: cx - facing * a.chestX * fit, y: feetY - a.chestY * fit };
}

/**
 * One of the Brassman's chamber poses, its body centred on cx with its feet on
 * feetY, facing -1 (left, as drawn) or 1. `scale` is 1 at its 76 px in play.
 * With `capsule`, the sealed capsule shows in its chest window.
 */
export function brassPose(ctx: Ctx, pose: BrassPose, cx: number, feetY: number, facing: -1 | 1, capsule: boolean, scale = 1): void {
  const art = pack(`bs-brass-${pose}`);
  const a = BASEMENT_ANCHORS.brass[pose];
  const fit = scale * brassPoseFit(pose);
  const w = (art.width / ART) * fit;
  const h = (art.height / ART) * fit;
  const left = facing === -1 ? cx - a.x * fit : cx - w + a.x * fit;
  const top = feetY - h;
  const x = Math.round(left * ART) / ART;
  const y = Math.round(top * ART) / ART;
  if (facing === 1) {
    ctx.save();
    ctx.translate(x + w, y);
    ctx.scale(-1, 1);
    ctx.drawImage(art, 0, 0, w, h);
    ctx.restore();
  } else ctx.drawImage(art, x, y, w, h);
  if (!capsule) return;
  const cap = pack('bs-capsule');
  const cw = 7 * fit;
  const ch = (cap.height / cap.width) * cw;
  const chest = brassChest(pose, cx, feetY, facing, scale);
  ctx.drawImage(cap, Math.round((chest.x - cw / 2) * ART) / ART, Math.round((chest.y - ch / 2) * ART) / ART, cw, ch);
}

export type BrassFightPose = keyof typeof FIGHT_BRASS;

/** The arena frames share a horizontal body anchor and boots baseline, facing left. */
export function brassFightPose(ctx: Ctx, pose: BrassFightPose, cx: number, feetY: number, facing: -1 | 1, capsule: boolean): void {
  const art = pack(`bs-fight-${pose}`);
  const flip = facing === 1;
  const left = cx - art.width / ART / 2;
  const top = feetY - 184 / ART;
  put(ctx, art, left, top, flip);
  if (!capsule) return;
  const [x, y] = FIGHT_BRASS[pose].chest;
  const cap = pack('bs-capsule');
  const width = 7;
  const height = width * cap.height / cap.width;
  const chestX = left + (flip ? art.width - x : x) / ART;
  ctx.drawImage(cap, Math.round(chestX - width / 2), Math.round(top + y / ART - height / 2), width, height);
}

/**
 * The Brassman knocked flat on its back (art 37), 80 x 40, boots at feetX and head toward `head` (1: to the right, as
 * drawn). `twitch` is the frame with one arm jerked up. With the capsule still in it, the capsule sits in its chest window.
 */
export function brassDown(ctx: Ctx, feetX: number, floorY: number, head: -1 | 1, capsule: boolean, twitch = false): void {
  const art = pack(twitch ? 'bs-kit-brassman-twitch' : 'bs-kit-brassman-down');
  const w = art.width / ART;
  const h = art.height / ART;
  const left = head === 1 ? feetX : feetX - w;
  put(ctx, art, left, floorY - h, head === -1);
  if (capsule) {
    const cap = pack('bs-capsule');
    const cw = 7 * brassPoseFit('stand');
    const ch = (cap.height / cap.width) * cw;
    const chestX = head === 1 ? DOWN_CHEST.x : w - DOWN_CHEST.x;
    ctx.drawImage(cap, Math.round(left + chestX - cw / 2), Math.round(floorY - h + DOWN_CHEST.y - ch / 2), cw, ch);
  }
}
/** The chest window of the knocked-out art, logical px from its top left, head to the right. */
const DOWN_CHEST = { x: 46, y: 19.5 } as const;
