import { describe, expect, it } from 'vitest';
import { ROUTES, botStep, newBotMemory } from '../src/bot';
import { createGags, stepGags } from '../src/gags';
import { GUARD, POST, guardPose, guardsFor, postFor, postPose, stepGuard, stepPost } from '../src/guard';
import { POST_ROOM, phoneStudents } from '../src/students';
import { LEVELS } from '../src/levels';
import { LUNCH } from '../src/lunch';
import { GUARD_ANCHORS, GUARD_FRAMES } from '../src/lunchguardpack';
import { NO_INPUT, createState, step } from '../src/sim';
import { TUNE } from '../src/tunables';

const centre = (x: number): number => x + TUNE.staticWidth / 2;

describe('Derrick, the cafeteria security guard', () => {
  it('chases one floor Staticling about midway through the cafeteria, and nowhere else', () => {
    // Nick, Dec 19: he appears only at his post at the start and about midway, so no runs after Z4 or Z9.
    const ids = LUNCH.lunch!.guards!;
    expect(ids).toEqual(['Z6']);
    const mid = LUNCH.staticlings.find((z) => z.id === 'Z6')!.startX / LUNCH.width;
    expect(mid).toBeGreaterThan(0.4);
    expect(mid).toBeLessThan(0.7);
    for (const id of ids) expect(LUNCH.staticlings.find((z) => z.id === id)!.y).toBe(LUNCH.floorY);
    for (const level of LEVELS) if (level.level.id !== 'lunch') expect(guardsFor(level.level, TUNE)).toHaveLength(0);
  });

  it('has a frame and an anchor for every pose', () => {
    for (const id of Object.keys(GUARD_FRAMES)) expect(GUARD_ANCHORS[id as keyof typeof GUARD_ANCHORS]).toBeDefined();
    // Standing, he is a head taller than Mr. Zorn's box.
    expect(GUARD_ANCHORS['guard-stand'][1]).toBeGreaterThan(TUNE.playerHeight);
  });

  it('keeps a step behind a walking Staticling, and lunges and misses when it turns back past him', () => {
    const state = createState(LUNCH, TUNE);
    const guards = guardsFor(LUNCH, TUNE);
    const i = LUNCH.staticlings.findIndex((z) => z.id === 'Z6');
    const g = guards.find((r) => r.staticling === i)!;
    let lunges = 0;
    let furthest = 0;
    for (let t = 0; t < 60 * 30; t++) {
      step(state, NO_INPUT, LUNCH, TUNE);
      const before = g.mode;
      stepGuard(g, state, LUNCH, TUNE);
      if (g.mode === 'lunge' && before !== 'lunge') lunges++;
      furthest = Math.max(furthest, Math.abs(g.x - centre(state.staticlings[i]!.x)));
      expect(guardPose(g)).not.toBeNull();
    }
    expect(lunges).toBeGreaterThanOrEqual(3);
    expect(furthest).toBeLessThan(GUARD.gap * 2 + 10);
  });

  it('startles, points at Mr. Zorn, then radios it in once it is landed on', () => {
    const state = createState(LUNCH, TUNE);
    const guards = guardsFor(LUNCH, TUNE);
    const i = LUNCH.staticlings.findIndex((z) => z.id === 'Z6');
    const g = guards.find((r) => r.staticling === i)!;
    state.staticlings[i]!.grounded = true;
    const poses: string[] = [];
    for (let t = 0; t < GUARD.shock + GUARD.point + 10; t++) {
      stepGuard(g, state, LUNCH, TUNE);
      poses.push(guardPose(g)!.pose);
    }
    expect(poses[0]).toBe('shock');
    expect(poses[GUARD.shock + 5]).toBe('point');
    expect(guardPose(g)!.face).toBe(state.player.x < g.x ? -1 : 1);
    expect(poses[poses.length - 1]).toBe('radio');
    // Back on its feet after a respawn: chased again.
    state.staticlings[i]!.grounded = false;
    stepGuard(g, state, LUNCH, TUNE);
    expect(g.mode).not.toBe('caught');
  });

  it('is only a picture: a clear plays out the same with him as without', () => {
    const run = (withGags: boolean) => {
      const state = createState(LUNCH, TUNE);
      const mem = newBotMemory();
      const g = createGags(LUNCH, 1, TUNE);
      for (let t = 0; t < 60 * 240 && state.mode !== 'cleared' && state.mode !== 'gameover'; t++) {
        step(state, botStep(state, mem, LUNCH, TUNE, ROUTES.lunch.main), LUNCH, TUNE);
        if (withGags) stepGags(g, state, LUNCH, TUNE, state.events);
      }
      return { state, g };
    };
    const a = run(true);
    const b = run(false);
    expect(a.state.mode).toBe('cleared');
    expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
    // Every guard was seen at least once on the way through.
    expect(a.g.guards.every((r) => r.mode !== 'away' || r.t > 0)).toBe(true);
  });

  it('stands at his post near the entrance in place of a student: points at Mr. Zorn as he comes, then radios', () => {
    const post = LUNCH.lunch!.post!;
    expect(post).toBe(15 * 16);
    for (const st of phoneStudents(LUNCH)) expect(Math.abs(st.x - post)).toBeGreaterThan(POST_ROOM);
    for (const level of LEVELS) if (level.level.id !== 'lunch') expect(postFor(level.level)).toBeNull();
    const state = createState(LUNCH, TUNE);
    const p = postFor(LUNCH)!;
    stepPost(p, state, TUNE);
    expect(postPose(p)).toEqual({ pose: 'stand', face: -1 }); // he starts left of the post, out of reach
    state.player.x = post - POST.near + 10 - TUNE.playerWidth / 2;
    const poses: string[] = [];
    for (let t = 0; t < POST.point + 30; t++) {
      stepPost(p, state, TUNE);
      poses.push(postPose(p).pose);
    }
    expect(poses[0]).toBe('point');
    expect(poses[POST.point + 20]).toBe('radio');
    expect(postPose(p).face).toBe(-1);
    // He watches Mr. Zorn go past, and stays on the radio.
    state.player.x = post + 100;
    stepPost(p, state, TUNE);
    expect(postPose(p)).toEqual({ pose: 'radio', face: 1 });
  });
});
