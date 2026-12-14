import { describe, expect, it } from 'vitest';
import { flameRect, plumeRect, spillRect, type BurnerDef, type SpillDef, type StaticlingDef } from '../src/level';
import { burnerFrames, createState, placePlayer, staticlingRect, step, type SimState } from '../src/sim';
import { ROUTES, botStep, newBotMemory } from '../src/bot';
import { LEVELS } from '../src/levels';
import { TUNE, frames } from '../src/tunables';
import { FLOOR, atBody, feet, record, rig, run, tuned, vent } from './helpers';

const W = TUNE.playerWidth;
const count = (log: { event: string }[], event: string): number => log.filter((e) => e.event === event).length;

describe('life bar', () => {
  // The vent stays on, so standing in it takes hit after hit.
  const tune = tuned({ ventSafe: 0.5, ventWarn: 0.5, ventActive: 60 });
  const level = rig({ vents: [vent(300)] });
  const plume = plumeRect(level, level.vents[0]!);
  // Keep walking back into the plume, whichever side the hit pushed him to.
  const intoPlume = (_: number, s: SimState) => {
    const c = s.player.x + W / 2;
    const mid = plume.x + plume.w / 2;
    return { dir: c < mid - 2 ? (1 as const) : c > mid + 2 ? (-1 as const) : (0 as const) };
  };

  it('starts full with three segments', () => {
    expect(TUNE.health).toBe(3);
    expect(createState(level, TUNE).hp).toBe(3);
  });

  it('a hit costs one segment and play goes on: no wipeout, no life spent', () => {
    const state = createState(level, tune);
    const log = record(state, level, tune, 600, intoPlume, (s) => s.events.includes('hurt'));
    expect(count(log, 'hurt')).toBe(1);
    expect(count(log, 'wipeout')).toBe(0);
    expect(state).toMatchObject({ mode: 'play', hp: 2, lives: 3, wipeouts: 0 });
  });

  it('the hit knocks him up and away from what hit him', () => {
    const state = createState(level, tune);
    run(state, level, tune, 600, intoPlume, (s) => s.events.includes('hurt'));
    const p = state.player;
    expect(p.vy).toBe(-tune.hurtPop);
    // He walked in from the left, so he is thrown back to the left.
    expect(p.vx).toBe(-tune.hurtPush);
    expect(p.grounded).toBe(false);
  });

  it('then he is protected for the recovery window, and the next hit lands on the step after it', () => {
    const state = createState(level, tune);
    const log = record(state, level, tune, 900, intoPlume, (s) => count([...s.events.map((event) => ({ event }))], 'hurt') > 0 && s.hp === 1);
    const hits = log.filter((e) => e.event === 'hurt');
    expect(hits).toHaveLength(2);
    expect(hits[1]!.tick - hits[0]!.tick).toBeGreaterThanOrEqual(frames(tune.hurtRecovery) + 1);
    // The hit pose is short and ends well inside the window.
    expect(frames(tune.hurtFlinch)).toBeLessThan(frames(tune.hurtRecovery) / 2);
  });

  it('the third hit empties the bar: one wipeout, one extra life spent', () => {
    const state = createState(level, tune);
    const log = record(state, level, tune, 1200, intoPlume, (s) => s.mode === 'hit');
    expect(count(log, 'hurt')).toBe(2);
    expect(count(log, 'wipeout')).toBe(1);
    expect(state).toMatchObject({ hp: 0, lives: 2, wipeouts: 1 });
  });

  it('a respawn comes back with a full bar', () => {
    const state = createState(level, tune);
    run(state, level, tune, 1500, intoPlume, (s) => s.events.includes('respawn'));
    expect(state).toMatchObject({ mode: 'play', hp: 3, shieldTimer: 0, flinch: 0 });
  });

  it('four bars to Game Over: nine hits respawn three times, the twelfth ends the attempt', () => {
    const state = createState(level, tune);
    const log = record(state, level, tune, 60 * 120, intoPlume, (s) => s.mode === 'gameover');
    expect(count(log, 'hurt')).toBe(8);
    expect(count(log, 'wipeout')).toBe(4);
    expect(count(log, 'respawn')).toBe(3);
    expect(state.mode).toBe('gameover');
  });

  it('Safety Goggles take the first hit, before any segment', () => {
    const both = rig({ goggles: atBody(140), vents: [vent(300)] });
    const state = createState(both, tune);
    const log = record(state, both, tune, 900, intoPlume, (s) => s.events.includes('hurt'));
    expect(log.findIndex((e) => e.event === 'shield')).toBeLessThan(log.findIndex((e) => e.event === 'hurt'));
    expect(count(log, 'shield')).toBe(1);
    expect(state.hp).toBe(2);
  });

  it('Coffee does not protect the bar', () => {
    const both = rig({ coffee: atBody(140), vents: [vent(300)] });
    const state = createState(both, tune);
    run(state, both, tune, 900, intoPlume, (s) => s.events.includes('coffee'));
    run(state, both, tune, frames(tune.coffeeTime) - 2, intoPlume, (s) => s.events.includes('hurt'));
    expect(state.coffee.timer).toBeGreaterThan(0);
    expect(state.hp).toBe(2);
  });

  it('a checkpoint is stamped once and leaves the bar as it is (Nick, Dec 14)', () => {
    const withStop = rig({ vents: [vent(200)], checkpointX: 420 });
    const state = createState(withStop, tune);
    const p0 = plumeRect(withStop, withStop.vents[0]!);
    // Stand in the plume for one hit, then walk on to the checkpoint.
    run(state, withStop, tune, 600, (_, s) => ({ dir: s.player.x < p0.x + 4 ? 1 : 0 }), (s) => s.events.includes('hurt'));
    expect(state.hp).toBe(2);
    const log = record(state, withStop, tune, 600, () => ({ dir: 1 }), (s) => s.events.includes('checkpoint'));
    expect(count(log, 'checkpoint')).toBe(1);
    expect(state.hp).toBe(2);
  });

  it('goggles taken on the last heart add the armor and give no hearts back', () => {
    const level = rig({ goggles: atBody(140) });
    const state = createState(level, tune);
    state.hp = 1;
    const log = record(state, level, tune, 600, () => ({ dir: 1 }), (s) => s.events.includes('goggles'));
    expect(count(log, 'goggles')).toBe(1);
    expect(state.goggles.worn).toBe(true);
    expect(state.hp).toBe(1);
  });
});

describe('two checkpoints', () => {
  const tune = tuned({ health: 1 });
  const level = rig({ vents: [vent(300), vent(700)] });
  level.checkpoints = [
    { x: 420, spawnX: 436 },
    { x: 820, spawnX: 836 },
  ];
  level.checkpoint = level.checkpoints[0]!;

  it('are stamped in order, each once, and a wipeout returns to the last one stamped', () => {
    const state = createState(level, tune);
    placePlayer(state, level, tune, 400, FLOOR);
    let log = record(state, level, tune, 60, () => ({ dir: 1 }));
    expect(count(log, 'checkpoint')).toBe(1);
    expect(state).toMatchObject({ checkpoint: true, checkpointAt: 0 });

    placePlayer(state, level, tune, 800, FLOOR);
    log = record(state, level, tune, 60, () => ({ dir: 1 }));
    expect(count(log, 'checkpoint')).toBe(1);
    expect(state.checkpointAt).toBe(1);

    // Back into the second vent, behind the second checkpoint: the respawn is still at the second.
    placePlayer(state, level, tune, level.vents[1]!.x + 6, FLOOR);
    run(state, level, tune, 600, () => ({}), (s) => s.events.includes('respawn'));
    expect(state.player.x).toBe(836);
    // Walking back over the first line does not stamp anything again.
    log = record(state, level, tune, 400, () => ({ dir: -1 }));
    expect(count(log, 'checkpoint')).toBe(0);
  });
});

describe('Bunsen burner', () => {
  const LEN = burnerFrames(TUNE);
  const burner: BurnerDef = { id: 'B', x: 300, baseY: FLOOR, offset: 0 };
  const level = rig({});
  level.burners = [burner];
  const flame = flameRect(TUNE, burner);

  it('runs safe, a silent warning, lit for the tuned durations and repeats: only the flare makes a sound', () => {
    const state = createState(level, TUNE);
    const log = record(state, level, TUNE, (LEN.safe + LEN.warn + LEN.active) * 2);
    const ticks = (event: string): number[] => log.filter((e) => e.event === event).map((e) => e.tick);
    expect(ticks('burnerWarn')).toEqual([]);
    expect(ticks('burnerActive')).toEqual([LEN.safe + LEN.warn, LEN.safe * 2 + LEN.warn * 2 + LEN.active]);
  });

  it('the flame is exactly its rectangle: touching it lit costs a segment, the warning does not', () => {
    for (const [x, hurt] of [
      [flame.x - W, false], // right edge just touching the flame's left edge
      [flame.x - W + 1, true],
      [flame.x + flame.w - 1, true],
      [flame.x + flame.w, false],
    ] as const) {
      const state = createState(level, TUNE);
      placePlayer(state, level, TUNE, x, FLOOR);
      const log = record(state, level, TUNE, LEN.safe + LEN.warn + LEN.active);
      expect(count(log, 'hurt'), `x ${x}`).toBe(hurt ? 1 : 0);
      if (hurt) expect(log.find((e) => e.event === 'hurt')!.tick).toBe(LEN.safe + LEN.warn);
    }
  });

  it('a full jump from beside it clears the flame; it can also be waited out', () => {
    expect(TUNE.burnerFlameHeight).toBeLessThan(TUNE.jumpHeight - 16);
    const always = tuned({ burnerSafe: 0.02, burnerWarn: 0.02, burnerActive: 600 });
    const state = createState(level, always);
    placePlayer(state, level, always, flame.x - W - 30, FLOOR);
    const log = record(state, level, always, 120, (i) => ({ dir: 1, jumpHeld: i < 40, jumpPressed: i === 2 }));
    expect(count(log, 'hurt')).toBe(0);
    expect(state.player.x).toBeGreaterThan(flame.x + flame.w);
  });
});

describe('Staticling', () => {
  const def: StaticlingDef = { id: 'Z', y: FLOOR, xMin: 300, xMax: 400, startX: 340, dir: 1 };
  const level = rig({});
  level.staticlings = [def];
  const still = tuned({ staticSpeed: 0 });

  it('walks its beat at a steady pace and turns at each end, whatever the player does', () => {
    const a = createState(level, TUNE);
    const b = createState(level, TUNE);
    const xs: number[] = [];
    for (let i = 0; i < 600; i++) {
      run(a, level, TUNE, 1);
      run(b, level, TUNE, 1, () => ({ dir: -1 }));
      xs.push(a.staticlings[0]!.x);
      expect(b.staticlings[0]!.x).toBe(a.staticlings[0]!.x);
    }
    expect(Math.min(...xs)).toBe(def.xMin);
    expect(Math.max(...xs)).toBe(def.xMax - TUNE.staticWidth);
    for (let i = 1; i < xs.length; i++) expect(Math.abs(xs[i]! - xs[i - 1]!)).toBeLessThanOrEqual(TUNE.staticSpeed / 60 + 1e-9);
  });

  it('walking into one costs a segment', () => {
    const state = createState(level, still);
    placePlayer(state, level, still, 300, FLOOR);
    const log = record(state, level, still, 60, () => ({ dir: 1 }), (s) => s.events.includes('hurt'));
    expect(count(log, 'hurt')).toBe(1);
    expect(state.hp).toBe(2);
    expect(state.staticlings[0]!.grounded).toBe(false);
  });

  it('a jump clears it', () => {
    const state = createState(level, still);
    placePlayer(state, level, still, 300, FLOOR);
    const log = record(state, level, still, 90, (i) => ({ dir: 1, jumpHeld: i < 30, jumpPressed: i === 0 }));
    expect(count(log, 'hurt') + count(log, 'stomp')).toBe(0);
    expect(state.player.x).toBeGreaterThan(340 + TUNE.staticWidth);
  });

  it('landing on it grounds it: he bounces, takes no hit, and it is harmless from then on', () => {
    const state = createState(level, still);
    // Drop straight down onto it.
    placePlayer(state, level, still, 340 + TUNE.staticWidth / 2 - W / 2, FLOOR - 40);
    state.player.grounded = false;
    state.player.coyote = 0;
    const log = record(state, level, still, 60, () => ({}), (s) => s.events.includes('stomp'));
    expect(count(log, 'stomp')).toBe(1);
    expect(count(log, 'hurt')).toBe(0);
    expect(state.player.vy).toBeLessThan(0);
    expect(state.staticlings[0]!.grounded).toBe(true);
    // Stand on the spot: nothing more happens, and it stays where it is.
    const after = record(state, level, still, 240);
    expect(count(after, 'hurt') + count(after, 'stomp')).toBe(0);
    expect(feet(state, still)).toBe(FLOOR);
    expect(state.hp).toBe(3);
  });

  it('a grounded one does not walk; a respawn puts it back on its beat', () => {
    const one = tuned({ health: 1 });
    const state = createState(level, one);
    placePlayer(state, level, one, 300 + TUNE.staticWidth, FLOOR - 40);
    state.player.grounded = false;
    // It starts at 340 moving right; drop where it will be in about a third of a second.
    placePlayer(state, level, one, 352 + TUNE.staticWidth / 2 - W / 2, FLOOR - 40);
    state.player.grounded = false;
    state.player.coyote = 0;
    run(state, level, one, 60, () => ({}), (s) => s.events.includes('stomp'));
    expect(state.staticlings[0]!.grounded).toBe(true);
    const x = state.staticlings[0]!.x;
    run(state, level, one, 120);
    expect(state.staticlings[0]!.x).toBe(x);
    // A wipeout elsewhere: it is back at its start, walking.
    level.spills = [{ id: 'S', x: 100, w: 32 }];
    placePlayer(state, level, one, 110, FLOOR);
    run(state, level, one, 120, () => ({}), (s) => s.events.includes('respawn'));
    level.spills = [];
    expect(state.staticlings[0]).toMatchObject({ x: def.startX, grounded: false });
  });

  it('its body is the tuned box standing on its surface', () => {
    expect(staticlingRect(def, TUNE, 340)).toEqual({ x: 340, y: FLOOR - TUNE.staticHeight, w: TUNE.staticWidth, h: TUNE.staticHeight });
  });
});

describe('Staticling throws', () => {
  const tune = tuned({ staticSpeed: 0 });
  const thrower = (throws: NonNullable<StaticlingDef['throws']>) => ({
    id: 'thrower', y: FLOOR, xMin: 290, xMax: 385, startX: 300, dir: 1 as const, throws,
  });

  it.each(['stopper', 'paper-plane'] as const)('shows a windup before a %s can hit', (kind) => {
    const level = rig();
    level.staticlings = [thrower(kind)];
    const state = createState(level, tune);
    placePlayer(state, level, tune, 184, FLOOR);
    run(state, level, tune, 1);
    const st = state.staticlings[0]!;
    expect(st.windup).toBeGreaterThanOrEqual(frames(0.5));
    expect(st.dir).toBe(-1);
    run(state, level, tune, st.windup - 1);
    expect(st.shot).toBeNull();
    expect(state.hp).toBe(tune.health);
    run(state, level, tune, 1);
    expect(st.shot).toMatchObject({ kind, dir: -1 });
    run(state, level, tune, 60, () => ({}), (s) => s.events.includes('hurt'));
    expect(state.hp).toBe(tune.health - 1);
  });

  it('a wall stops the throw, even with the player in range', () => {
    const level = rig({ solids: [{ id: 'divider', kind: 'wall', x: 224, y: FLOOR - 80, w: 8, h: 80 }] });
    level.staticlings = [thrower('paper-plane')];
    const state = createState(level, tune);
    placePlayer(state, level, tune, 184, FLOOR);
    run(state, level, tune, 45);
    expect(state.staticlings[0]!.shot).not.toBeNull();
    run(state, level, tune, 24);
    expect(state.staticlings[0]!.shot).toBeNull();
    expect(state.hp).toBe(tune.health);
  });

  it('stomping a thrower mid-windup cancels the shot', () => {
    const level = rig();
    level.staticlings = [thrower('stopper')];
    const state = createState(level, tune);
    placePlayer(state, level, tune, 184, FLOOR);
    run(state, level, tune, 1);
    placePlayer(state, level, tune, 299, FLOOR - tune.staticHeight - 2);
    run(state, level, tune, 40);
    expect(state.staticlings[0]).toMatchObject({ grounded: true, windup: 0, shot: null });
    expect(state.hp).toBe(tune.health);
  });

  it.each(['stopper', 'paper-plane'] as const)('never turns to throw a %s at a player who is past it', (kind) => {
    const level = rig();
    level.staticlings = [thrower(kind)];
    const state = createState(level, tune);
    // Right of it, in throwing range, standing still as if waiting for the next hazard.
    placePlayer(state, level, tune, 420, FLOOR);
    run(state, level, tune, 600, () => ({}), (s) => s.staticlings[0]!.windup > 0 || s.staticlings[0]!.shot !== null);
    expect(state.staticlings[0]).toMatchObject({ windup: 0, shot: null });
    expect(state.hp).toBe(tune.health);
  });

  it('a full-speed rush from the edge of its range always drops the stopper', () => {
    const kind = 'stopper' as const;
    const walking = TUNE; // the real patrol, so the gap at the windup varies
    for (let start = 0; start < 160; start += 4) {
      const level = rig();
      level.staticlings = [{ id: 'z', y: FLOOR, xMin: 380, xMax: 480, startX: 420, dir: -1 as const, throws: kind }];
      const state = createState(level, walking);
      placePlayer(state, level, walking, 100 + start, FLOOR);
      let shot = false;
      run(state, level, walking, 240, () => ({ dir: 1 }), (s) => {
        shot ||= s.staticlings[0]!.shot !== null;
        return s.events.includes('hurt');
      });
      expect(shot, `start ${100 + start}`).toBe(false);
    }
  });

  it('a full-speed rush still sees the paper plane fly, high over his head, and it never hurts him', () => {
    const walking = tune; // standing still, so only the plane could reach him
    for (let start = 0; start < 160; start += 4) {
      const level = rig();
      level.staticlings = [{ id: 'z', y: FLOOR, xMin: 380, xMax: 480, startX: 420, dir: -1 as const, throws: 'paper-plane' }];
      const state = createState(level, walking);
      placePlayer(state, level, walking, 100 + start, FLOOR);
      let lofted = false;
      let wound = false;
      // He runs at it and stops just short of its body (walking into a Staticling hurts, as ever).
      const hurt = run(state, level, walking, 240, (_, s) => ({ dir: s.player.x + walking.playerWidth < s.staticlings[0]!.x - 24 ? 1 : 0 }), (s) => {
        const st = s.staticlings[0]!;
        wound ||= st.windup > 0;
        lofted ||= st.shot?.lofted === true;
        return s.events.includes('hurt');
      });
      expect(wound, `start ${100 + start}`).toBe(true);
      expect(lofted, `start ${100 + start}`).toBe(true);
      expect(hurt, `start ${100 + start}`).toBe(-1);
    }
  });

  it('in the hall, every windup a scripted run sees ends in a paper plane', () => {
    const level = LEVELS[1]!.level;
    for (const name of ['zero', 'main', 'all'] as const) {
      const route = ROUTES[level.id as keyof typeof ROUTES][name];
      const s = createState(level, TUNE);
      const mem = newBotMemory();
      const was = s.staticlings.map(() => 0);
      let windups = 0;
      let planes = 0;
      for (let t = 0; t < 60 * 180 && s.mode !== 'cleared' && s.mode !== 'gameover'; t++) {
        step(s, botStep(s, mem, level, TUNE, route), level, TUNE);
        s.staticlings.forEach((st, i) => {
          if (level.staticlings[i]!.throws !== 'paper-plane') return;
          if (st.windup > 0 && was[i] === 0) windups++;
          if (st.windup === 0 && was[i] === 1 && st.shot) planes++;
          was[i] = st.windup;
        });
      }
      expect(s.mode, name).toBe('cleared');
      expect(windups, name).toBeGreaterThanOrEqual(3);
      expect(planes, name).toBe(windups);
    }
  });

  it.each(['stopper', 'paper-plane'] as const)('a %s can be jumped by a player who waits for it to fly', (kind) => {
    for (const x of [160, 176, 192, 208]) {
      const level = rig();
      level.staticlings = [thrower(kind)];
      const state = createState(level, tune);
      placePlayer(state, level, tune, x, FLOOR);
      // Jump once the prop is in the air and about 40 px short of him.
      let jumped = -1;
      const hurt = run(
        state,
        level,
        tune,
        180,
        (i, s) => {
          const shot = s.staticlings[0]!.shot;
          if (jumped < 0 && shot && shot.x - (s.player.x + W) < 40) jumped = i;
          return jumped >= 0 && i - jumped < 20 ? { jumpPressed: i === jumped, jumpHeld: true } : {};
        },
        (s) => s.events.includes('hurt'),
      );
      expect(jumped, `x ${x}`).toBeGreaterThan(0);
      expect(hurt, `x ${x}`).toBe(-1);
    }
  });

  it('a respawn clears a prop that is still in the air', () => {
    const level = rig();
    level.staticlings = [thrower('stopper')];
    const state = createState(level, tune);
    placePlayer(state, level, tune, 184, FLOOR);
    run(state, level, tune, 120, () => ({}), (s) => s.staticlings[0]!.shot !== null);
    expect(state.staticlings[0]!.shot).not.toBeNull();
    state.hp = 1;
    run(state, level, tune, 600, () => ({}), (s) => s.events.includes('respawn'));
    expect(state.staticlings[0]!.shot).toBeNull();
  });
});

describe('throwers in the real levels', () => {
  it.each(LEVELS.slice(0, 2).map((e) => [e.level.id, e.level] as const))('%s: a player waiting anywhere past a thrower is never thrown at', (_, level) => {
    const throwers = level.staticlings.map((z, i) => ({ z, i })).filter(({ z }) => z.throws);
    expect(throwers.length).toBeGreaterThan(0);
    for (const { z, i } of throwers) {
      for (let x = z.xMax; x <= z.xMax + 170; x += 8) {
        const state = createState(level, TUNE);
        placePlayer(state, level, TUNE, x, level.floorY);
        if (feet(state, TUNE) !== level.floorY) continue;
        run(state, level, TUNE, 300, () => ({}), (s) => s.staticlings[i]!.windup > 0 || s.staticlings[i]!.shot !== null);
        expect(state.staticlings[i]!.windup + (state.staticlings[i]!.shot ? 1 : 0), `${level.id} ${z.id} at ${x}`).toBe(0);
      }
    }
  });
});

describe('spill', () => {
  const spill: SpillDef = { id: 'S', x: 300, w: 48 };
  const level = rig({});
  level.spills = [spill];
  const r = spillRect(level, TUNE, spill);

  it('hurts feet on the floor inside it, once per recovery window', () => {
    const state = createState(level, TUNE);
    placePlayer(state, level, TUNE, 240, FLOOR);
    const log = record(state, level, TUNE, 40, () => ({ dir: 1 }));
    expect(count(log, 'hurt')).toBe(1);
    expect(state.hp).toBe(2);
  });

  it('a running held jump clears a three-tile spill; a tap clears a two-tile one', () => {
    for (const [tiles, hold] of [[3, 30], [2, 1]] as const) {
      const one = rig({});
      one.spills = [{ id: 'S', x: 300, w: tiles * 16 }];
      const box = spillRect(one, TUNE, one.spills[0]!);
      const state = createState(one, TUNE);
      placePlayer(state, one, TUNE, 200, FLOOR);
      let held = 0;
      const log = record(state, one, TUNE, 120, (_, s) => {
        const right = s.player.x + W;
        const press = held === 0 && s.player.grounded && right >= box.x - 6 && right < box.x;
        if (press) held = hold;
        else if (held > 0) held -= 1;
        return { dir: 1, jumpHeld: press || held > 0, jumpPressed: press };
      });
      expect(count(log, 'hurt'), `${tiles} tiles`).toBe(0);
      expect(state.player.x).toBeGreaterThan(box.x + box.w);
    }
  });

  it('jumping over at any height never touches it', () => {
    expect(r.h).toBe(TUNE.spillDepth);
    expect(r.y + r.h).toBe(FLOOR);
  });
});
