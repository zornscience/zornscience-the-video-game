// Builds a level's sprites before they are needed.
//
// Most of the art is cut or painted into small sprites the first time it is
// drawn (pix.ts sprite()). Done in the middle of play, on a phone, that is a
// hitch: a new canvas, sometimes a read-back of its pixels, then an upload to
// the GPU, all inside one frame, just as something new scrolls into view.
//
// Instead, while the level's objective card is up (and in the first moments of
// play), the whole level is drawn off screen, a slice at a time, at a handful
// of animation ticks. Each frame spends at most a small budget on it. Drawing
// is read-only: the state is copied with only its camera and tick changed.

import { render, type RenderOptions } from './render';
import type { Level } from './level';
import type { SimState } from './sim';
import type { Tunables } from './tunables';
import { ART } from './pix';
import { VIEW } from './tunables';
import { frameReady, pack, type PackId } from './pack';

/** Animation ticks drawn at each place: enough to cover the props' frame cycles (up to two seconds). */
export const WARM_TICKS = [0, 5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 90, 105, 120] as const;

export interface WarmJob {
  level: Level;
  /** Sprite-pack frames still to cut, before any drawing: every pose and frame, whether or not it is on screen yet. */
  frames: PackId[];
  /** Other sprites to build before any drawing, one call each (the Coffee glow round each of his poses). */
  builds?: (() => void)[];
  /** Camera positions still to draw, each with every tick. */
  queue: { x: number; tick: number }[];
  total: number;
}

/** The places and ticks to draw for a level: the view stepped across its whole width, half a view at a time. */
export function warmPlan(level: Level): { x: number; tick: number }[] {
  const out: { x: number; tick: number }[] = [];
  const last = Math.max(0, level.width - VIEW.width);
  const step = VIEW.width / 2;
  for (let x = 0; ; x = Math.min(last, x + step)) {
    for (const tick of WARM_TICKS) out.push({ x, tick });
    if (x >= last) break;
  }
  return out;
}

let scratch: CanvasRenderingContext2D | null = null;

function scratchCtx(): CanvasRenderingContext2D {
  if (!scratch) {
    const c = document.createElement('canvas');
    // The same size as the playfield, so the browser treats it the same way (on the GPU on a phone).
    c.width = VIEW.width * ART;
    c.height = VIEW.height * ART;
    scratch = c.getContext('2d', { alpha: false })!;
    scratch.imageSmoothingEnabled = false;
  }
  scratch.setTransform(ART, 0, 0, ART, 0, 0);
  return scratch;
}

/**
 * Draw queued slices of the level off screen until `budgetMs` is spent.
 * Returns true once the whole level has been drawn.
 */
export function warmStep(job: WarmJob, state: SimState, tune: Tunables, options: RenderOptions, budgetMs: number, now: () => number = () => performance.now()): boolean {
  const t0 = now();
  while (job.frames.length > 0) {
    // A frame from a sheet that is not in (scenery that failed or is still loading, the borrowed Brassman) is
    // dropped: cutting it would only make a blank canvas. It is cut when it is first drawn instead.
    const id = job.frames.shift()!;
    if (frameReady(id)) pack(id);
    if (now() - t0 >= budgetMs) return false;
  }
  while (job.builds && job.builds.length > 0) {
    job.builds.shift()!();
    if (now() - t0 >= budgetMs) return false;
  }
  if (job.queue.length === 0) return true;
  const ctx = scratchCtx();
  do {
    const { x, tick } = job.queue.shift()!;
    const camera = { ...state.camera, x, prevX: x };
    render(ctx, { ...state, camera, tick }, job.level, tune, 1, { ...options, boxes: false, warm: true });
  } while (job.queue.length > 0 && now() - t0 < budgetMs);
  return job.queue.length === 0;
}
