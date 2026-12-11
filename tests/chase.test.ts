// The Brassman runs out through each level's exit ahead of Mr. Zorn (Levels 1 to 8), and nowhere else before Level 9.
import { describe, expect, it } from 'vitest';
import { ROUTES, botStep, newBotMemory } from '../src/bot';
import { CHASE, chaseLength, chaseView, type ChaseRun } from '../src/chase';
import { Game } from '../src/game';
import { LEVELS } from '../src/levels';
import { TUNE, VIEW } from '../src/tunables';
import { memoryStorage } from './helpers';

interface Seen {
  starts: number; // gagBrass events
  run: ChaseRun | null;
  ahead: number; // the least distance, over the whole run, from his centre to the Brassman's while it shows
  inView: boolean; // the Brassman was inside the view every frame it showed
  cleared: boolean;
}

function watch(start: number, pick: 'zero' | 'main' | 'all'): Seen {
  const game = new Game(LEVELS, TUNE, memoryStorage(), { intro: false, start });
  const mem = newBotMemory();
  const route = ROUTES[game.level.id][pick];
  const seen: Seen = { starts: 0, run: null, ahead: Infinity, inView: true, cleared: false };
  for (let i = 0; i < 60 * 240 && game.phase === 'play'; i++) {
    game.step(botStep(game.sim, mem, game.level, TUNE, route));
    seen.starts += game.events.filter((e) => e === 'gagBrass').length;
    const v = chaseView(game.gags.chase);
    if (game.gags.chase) seen.run = game.gags.chase;
    if (v && v.alpha > 0) {
      const centre = game.sim.player.x + TUNE.playerWidth / 2;
      seen.ahead = Math.min(seen.ahead, v.x - centre);
      const camX = game.sim.camera.x;
      if (v.x < camX || v.x > camX + VIEW.width) seen.inView = false;
    }
  }
  seen.cleared = game.phase !== 'play';
  return seen;
}

const last = LEVELS.length - 1;

describe('the Brassman leaves each level ahead of him', () => {
  for (let i = 0; i < last; i++) {
    const id = LEVELS[i]!.level.id;
    it(`Level ${i + 1} (${id}): it runs out through the exit once, ahead of him and in view, on every scripted route`, () => {
      for (const pick of ['zero', 'main', 'all'] as const) {
        const s = watch(i, pick);
        expect(s.cleared, pick).toBe(true);
        expect(s.starts, pick).toBe(1);
        const run = s.run!;
        const exit = LEVELS[i]!.level.exit;
        expect(run.to, pick).toBe(exit.x + exit.w / 2);
        expect(run.feetY, pick).toBe(exit.y + exit.h);
        // Long enough to be seen: at least most of a second of running before the door.
        expect(run.to - run.from, pick).toBeGreaterThanOrEqual(48);
        expect(run.to - run.from, pick).toBeLessThanOrEqual(CHASE.run);
        expect(chaseLength(run), pick).toBeGreaterThanOrEqual(22);
        expect(s.ahead, `${pick}: ${s.ahead}`).toBeGreaterThan(16);
        expect(s.inView, pick).toBe(true);
        expect(run.t, pick).toBe(chaseLength(run)); // it finished: gone through before the results
      }
    }, 30_000);
  }

  it('Level 9: it never runs; the Brassman waits in its chamber', () => {
    const s = watch(last, 'main');
    expect(s.starts).toBe(0);
    expect(s.run).toBeNull();
  });

});
