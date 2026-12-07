import { describe, expect, it } from 'vitest';
import { DROP_GAP, type Level, type StaticlingDef } from '../src/level';
import { VIEW } from '../src/tunables';
import { LEVELS } from '../src/levels';
import { createState, placePlayer, staticlingPresent, step, type SimState } from '../src/sim';
import { TUNE, frames } from '../src/tunables';
import { FLOOR, record, rig } from './helpers';

const W = TUNE.playerWidth;

/** A flat floor with one ceiling Staticling over x = 400, set off when his centre reaches 240. */
function dropRig(trigger = 240): { level: Level; def: StaticlingDef } {
  const def: StaticlingDef = { id: 'D', y: FLOOR, xMin: 360, xMax: 460, startX: 400, dir: -1, drop: { from: 18, trigger, portal: false } };
  const level = rig({});
  level.staticlings = [def];
  return { level, def };
}

/** The same level with every hazard but its ceiling Staticlings taken out: for timing the drops alone. */
function onlyDrops(level: Level): Level {
  return {
    ...level,
    vents: [],
    projectors: [],
    burners: [],
    spills: [],
    doors: [],
    bookCarts: [],
    jets: [],
    launchers: [],
    trays: [],
    staticlings: level.staticlings.filter((z) => z.drop),
  };
}

describe('Staticlings that drop from the ceiling', () => {
  it('are not there until he reaches the trigger: nothing to touch, nothing drawn but the ceiling', () => {
    const { level } = dropRig(2000);
    const state = createState(level, TUNE);
    expect(state.staticlings[0]).toMatchObject({ drop: 'wait', feet: 18 });
    expect(staticlingPresent(state.staticlings[0]!)).toBe(false);
    // Standing right under it is safe while it waits.
    state.player.x = state.player.prevX = 400;
    for (let i = 0; i < 120; i++) step(state, { dir: 0, jumpHeld: false, jumpPressed: false }, level, TUNE);
    expect(state.events).not.toContain('hurt');
    expect(state.hp).toBe(TUNE.health);
  });

  it('rattle the tile for the cue, fall, land on their surface, and then walk their beat', () => {
    const { level, def } = dropRig();
    const state = createState(level, TUNE);
    const log = record(state, level, TUNE, 400, (_, s) => ({ dir: s.player.x + W / 2 < 250 ? 1 : 0 }), (s) => s.events.includes('dropLand'));
    const cue = log.find((e) => e.event === 'dropCue')!;
    const land = log.find((e) => e.event === 'dropLand')!;
    const fall = Math.sqrt((2 * (def.y - 18)) / TUNE.dropGravity) * 60;
    expect(land.tick - cue.tick).toBeGreaterThanOrEqual(frames(TUNE.dropCue) + Math.floor(fall));
    expect(land.tick - cue.tick).toBeLessThanOrEqual(frames(TUNE.dropCue) + Math.ceil(fall) + 1);
    expect(state.staticlings[0]).toMatchObject({ drop: 'none', feet: def.y });
    const x0 = state.staticlings[0]!.x;
    for (let i = 0; i < 30; i++) step(state, { dir: 0, jumpHeld: false, jumpPressed: false }, level, TUNE);
    expect(state.staticlings[0]!.x).toBeLessThan(x0); // walking its beat
  });

  it('a falling one hurts, and one landed on is grounded like any other', () => {
    const { level } = dropRig();
    // Under it as it falls.
    const under = createState(level, TUNE);
    under.player.x = under.player.prevX = 240;
    const log = record(under, level, TUNE, 300, (_, s) => ({ dir: s.player.x < 396 ? 1 : 0 }), (s) => s.events.includes('hurt'));
    expect(log.map((e) => e.event)).toContain('hurt');
    // Waiting for it to land, then jumping onto it.
    const stomp = createState(level, TUNE);
    stomp.player.x = stomp.player.prevX = 240;
    run(stomp, level, 300, (s) => s.staticlings[0]!.drop === 'none' && !s.staticlings[0]!.grounded && s.tick > 5 && s.staticlings[0]!.x < 380);
    stomp.player.x = stomp.player.prevX = stomp.staticlings[0]!.x;
    stomp.player.y = stomp.player.prevY = FLOOR - 16 - TUNE.playerHeight - 10;
    stomp.player.vy = 100;
    stomp.player.grounded = false;
    run(stomp, level, 30, (s) => s.events.includes('stomp'));
    expect(stomp.staticlings[0]!.grounded).toBe(true);
  });

  it('are back up in the ceiling after a respawn', () => {
    const { level } = dropRig();
    const state = createState(level, TUNE);
    state.player.x = state.player.prevX = 240;
    run(state, level, 300, (s) => s.staticlings[0]!.drop === 'none');
    state.hp = 1;
    state.player.x = state.player.prevX = state.staticlings[0]!.x;
    run(state, level, 300, (s) => s.events.includes('respawn'));
    expect(state.staticlings[0]).toMatchObject({ drop: 'wait', feet: 18 });
  });
});

function run(state: SimState, level: Level, steps: number, until: (s: SimState) => boolean): void {
  for (let i = 0; i < steps; i++) {
    step(state, { dir: 0, jumpHeld: false, jumpPressed: false }, level, TUNE);
    if (until(state)) return;
  }
}

describe('ceiling Staticlings in the levels', () => {
  it('every level has at least two, and none of them throws', () => {
    for (const { level } of LEVELS) {
      const drops = level.staticlings.filter((z) => z.drop);
      expect(drops.length, level.id).toBeGreaterThanOrEqual(2);
      for (const z of drops) expect(z.throws, z.id).toBeUndefined();
    }
  });

  it('each comes through a ceiling tile or a portal that is in view from its surface', () => {
    for (const { level } of LEVELS) {
      for (const z of level.staticlings.filter((s) => s.drop)) {
        const top = z.drop!.from - DROP_GAP;
        const viewTop = Math.max(level.top, Math.min(0, z.y - level.floorY));
        expect(top, `${level.id} ${z.id}`).toBeGreaterThanOrEqual(viewTop);
        expect(z.y - top, `${level.id} ${z.id}`).toBeLessThan(VIEW.height);
        expect(top, `${level.id} ${z.id}`).toBeGreaterThanOrEqual(level.top);
        expect(z.drop!.trigger, `${level.id} ${z.id}`).toBeLessThan(z.xMin);
      }
    }
  });

  it('fair: running in at full speed, or with the Coffee, he can stop when the tile rattles and is not hit by the fall', () => {
    for (const speed of [TUNE.maxSpeed, TUNE.coffeeSpeed]) {
      for (const { level: real } of LEVELS) {
        const level = onlyDrops(real);
        for (let k = 0; k < level.staticlings.length; k++) {
          const z = level.staticlings[k]!;
          const one: Level = { ...level, staticlings: [z] };
          const state = createState(one, TUNE);
          // Running at that speed on the dropper's surface, a step before the trigger.
          const x = z.drop!.trigger - W / 2 - speed / 60;
          // On whatever he would be standing on there: the floor, or a table over it.
          const under = [...one.solids, ...(one.tops ?? [])].filter((r) => r.x < x + W && r.x + r.w > x && r.y <= z.y && r.y > z.y - 70);
          placePlayer(state, one, TUNE, x, Math.min(z.y, ...under.map((r) => r.y)));
          state.player.vx = speed;
          if (speed > TUNE.maxSpeed) state.coffee.timer = frames(TUNE.coffeeTime);
          let stop = false;
          let hurt = false;
          for (let i = 0; i < 240 && state.staticlings[0]!.drop !== 'none'; i++) {
            step(state, { dir: stop ? 0 : 1, jumpHeld: false, jumpPressed: false }, one, TUNE);
            if (state.staticlings[0]!.drop !== 'wait') stop = true;
            hurt ||= state.events.includes('hurt');
          }
          expect(stop, `${real.id} ${z.id}`).toBe(true);
          expect(hurt, `${real.id} ${z.id} at ${speed}`).toBe(false);
          expect(state.staticlings[0]!.drop, `${real.id} ${z.id}`).toBe('none');
        }
      }
    }
  });
});
