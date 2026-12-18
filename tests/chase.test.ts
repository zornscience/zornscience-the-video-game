// The Brassman waits at each level's exit and dashes out through it as Mr. Zorn nears (Levels 1 to 8), and shows nowhere else before Level 9.
import { describe, expect, it } from 'vitest';
import { ROUTES, botStep, newBotMemory } from '../src/bot';
import { CHASE, chaseLength, chaseView, chaseWaiting, type ChaseRun } from '../src/chase';
import { NO_INPUT, exitLocked } from '../src/sim';
import { Game } from '../src/game';
import { LEVELS } from '../src/levels';
import { TUNE, VIEW } from '../src/tunables';
import { memoryStorage } from './helpers';

interface Seen {
  starts: number; // gagBrass events
  run: ChaseRun | null;
  ahead: number; // the least distance, over the whole run, from his centre to the Brassman's while it shows
  inView: boolean; // the Brassman was inside the view every frame it ran
  waitedFrom: number; // steps it stood at the exit before it went
  lockedOff: boolean; // it set off while the exit was still locked
  near: number; // his distance from it when it set off
  cleared: boolean;
}

function watch(start: number, pick: 'zero' | 'main' | 'all'): Seen {
  const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: false, start });
  const mem = newBotMemory();
  const route = ROUTES[game.level.id][pick];
  const seen: Seen = { starts: 0, run: null, ahead: Infinity, inView: true, waitedFrom: 0, lockedOff: false, near: -1, cleared: false };
  for (let i = 0; i < 60 * 240 && game.phase === 'play'; i++) {
    game.step(botStep(game.sim, mem, game.level, TUNE, route));
    const off = game.events.filter((e) => e === 'gagBrass').length;
    seen.starts += off;
    const v = chaseView(game.gags.chase);
    if (game.gags.chase) seen.run = game.gags.chase;
    if (game.gags.chase && game.gags.chase.t < 0) seen.waitedFrom += 1;
    if (off > 0) {
      seen.lockedOff = exitLocked(game.sim, game.level);
      seen.near = Math.abs(game.gags.chase!.from - (game.sim.player.x + TUNE.playerWidth / 2));
    }
    if (v && v.leaving && v.alpha > 0) {
      const centre = game.sim.player.x + TUNE.playerWidth / 2;
      // Dropping through the Field House hatch it is half below the floor already: it need only stay ahead of him.
      if (v.feetY > game.gags.chase!.feetY) seen.ahead = Math.min(seen.ahead, v.x - centre + 16);
      else seen.ahead = Math.min(seen.ahead, v.x - centre);
      const camX = game.sim.camera.x;
      if (v.x < camX || v.x > camX + VIEW.width) seen.inView = false;
    }
  }
  seen.cleared = game.phase !== 'play';
  return seen;
}

const last = LEVELS.length - 1;

describe('the Brassman waits at each exit and dashes out ahead of him', () => {
  for (let i = 0; i < last; i++) {
    const id = LEVELS[i]!.level.id;
    it(`Level ${i + 1} (${id}): it waits by the exit, then dashes out once as he nears, ahead of him and in view, on every scripted route`, () => {
      // The Field House's zero-atom route is too slow to beat the coach (Dec 18), so it never reaches the door there.
      const picks = id === 'fieldhouse' ? (['main', 'all'] as const) : (['zero', 'main', 'all'] as const);
      for (const pick of picks) {
        const s = watch(i, pick);
        expect(s.cleared, pick).toBe(true);
        expect(s.starts, pick).toBe(1);
        const run = s.run!;
        const exit = LEVELS[i]!.level.exit;
        expect(run.to, pick).toBe(exit.x + exit.w / 2);
        expect(run.feetY, pick).toBe(exit.y + exit.h);
        // It stands just short of the door (only beside the frame where the cafeteria's soup pot takes the usual spot).
        expect(run.to - run.from, pick).toBeGreaterThanOrEqual(i === 3 ? CHASE.close : CHASE.wait);
        expect(run.to - run.from, pick).toBeLessThanOrEqual(CHASE.wait);
        expect(chaseLength(run), pick).toBeGreaterThanOrEqual(22);
        expect(s.waitedFrom, pick).toBeGreaterThan(60); // it was there, waiting, well before he came
        expect(s.lockedOff, pick).toBe(false); // a locked exit keeps it standing there
        expect(s.near, pick).toBeLessThanOrEqual(CHASE.near);
        expect(s.ahead, `${pick}: ${s.ahead}`).toBeGreaterThan(16);
        expect(s.inView, pick).toBe(true);
        expect(run.t, pick).toBe(chaseLength(run)); // it finished: gone through before the results
      }
    }, 30_000);
  }

  it('waiting, it stands facing out; set off, it turns, then dashes; the exit shows open only once it goes', () => {
    const run = chaseWaiting(LEVELS[0]!.level)!;
    expect(run.t).toBe(-1);
    expect(chaseView(run)).toMatchObject({ x: run.from, pose: 'stand', leaving: false, alpha: 1 });
    run.t = 0;
    run.startle = CHASE.startle;
    expect(chaseView(run)).toMatchObject({ x: run.from, pose: 'turn', leaving: true });
    run.t = CHASE.startle + 1;
    expect(chaseView(run)!.pose).toMatch(/^dash/);
    expect(chaseView(run)!.x).toBeGreaterThan(run.from);
    run.t = chaseLength(run);
    expect(chaseView(run)).toBeNull();
  });

  it('Level 9: it never waits or runs at an exit; the Brassman waits in its chamber', () => {
    expect(chaseWaiting(LEVELS[last]!.level)).toBeNull();
    const s = watch(last, 'main');
    expect(s.starts).toBe(0);
    expect(s.run).toBeNull();
  });

  // Review of PR 63: the Field House's last key picked up on the deck past the waiting Brassman cleared the
  // level mid-escape. However late the exit opens, the whole escape now ends by the time he can reach the door.
  // (The Field House has no keys since Dec 18, so this is checked on the auditorium, whose door waits on its spotlights.)
  for (const [label, past, coffee] of [
    ['just past it', 8, false],
    ['well past it, on coffee', 40, true],
  ] as const) {
    it(`auditorium: a lock that opens with him ${label} still lets it finish through the door before the clear`, () => {
      const start = LEVELS.findIndex((e) => e.level.id === 'auditorium');
      const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: false, start });
      const level = game.level;
      const run = game.gags.chase!;
      const p = game.sim.player;
      p.x = run.from + past - TUNE.playerWidth / 2;
      p.prevX = p.x;
      p.y = run.feetY - TUNE.playerHeight;
      p.prevY = p.y;
      p.vx = 0;
      p.vy = 0;
      p.grounded = true;
      if (coffee) game.sim.coffee.timer = 5;
      game.sim.task.done = false;
      for (let i = 0; i < 30; i++) game.step(NO_INPUT);
      expect(run.t, 'locked: it stays').toBe(-1);
      game.sim.task.done = true;
      let steps = 0;
      while (game.phase === 'play' && steps < 600) {
        game.step({ dir: 1, jumpHeld: false, jumpPressed: false });
        steps += 1;
      }
      expect(game.phase).not.toBe('play');
      expect(exitLocked(game.sim, level)).toBe(false);
      expect(run.t, `escape ${chaseLength(run)} steps, cleared at step ${run.t}`).toBeGreaterThanOrEqual(chaseLength(run));
    });
  }

  it('each attempt starts with it waiting at the exit', () => {
    const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: false, start: 0 });
    expect(game.gags.chase!.t).toBe(-1);
    expect(chaseView(game.gags.chase)!.pose).toBe('stand');
  });
});
