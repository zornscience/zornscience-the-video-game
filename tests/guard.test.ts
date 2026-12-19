import { describe, expect, it } from 'vitest';
import { ROUTES, botStep, newBotMemory } from '../src/bot';
import { createGags, stepGags } from '../src/gags';
import { DASH, POST, dashFor, dashPose, postFor, postPose, stepDash, stepPost } from '../src/guard';
import { POST_ROOM, phoneStudents } from '../src/students';
import { LEVELS } from '../src/levels';
import { LUNCH } from '../src/lunch';
import { GUARD_ANCHORS, GUARD_FRAMES } from '../src/lunchguardpack';
import { createState, step } from '../src/sim';
import { TUNE, VIEW } from '../src/tunables';

describe('Derrick, the cafeteria security guard', () => {
  it('runs by once about midway through the cafeteria, and nowhere else', () => {
    // Nick, Dec 19: his chase after Z6 became a run right to left across the screen as Mr. Zorn runs by.
    const at = LUNCH.lunch!.dash!;
    expect(at / LUNCH.width).toBeGreaterThan(0.4);
    expect(at / LUNCH.width).toBeLessThan(0.7);
    for (const level of LEVELS) if (level.level.id !== 'lunch') expect(dashFor(level.level)).toBeNull();
  });

  it('has a frame and an anchor for every pose', () => {
    for (const id of Object.keys(GUARD_FRAMES)) expect(GUARD_ANCHORS[id as keyof typeof GUARD_ANCHORS]).toBeDefined();
    // Standing, he is a head taller than Mr. Zorn's box.
    expect(GUARD_ANCHORS['guard-stand'][1]).toBeGreaterThan(TUNE.playerHeight);
  });

  it('runs right to left across the screen as Mr. Zorn reaches his spot, then is gone', () => {
    const state = createState(LUNCH, TUNE);
    const d = dashFor(LUNCH)!;
    stepDash(d, state, TUNE);
    expect(d.mode).toBe('waiting');
    expect(dashPose(d)).toBeNull();
    state.player.x = d.at - TUNE.playerWidth / 2;
    state.camera.x = state.player.x - 150;
    stepDash(d, state, TUNE);
    expect(d.mode).toBe('running');
    // From just past the screen's right edge, facing left the whole way.
    expect(d.x).toBeGreaterThan(state.camera.x + VIEW.width);
    expect(d.x - state.camera.x - VIEW.width).toBeLessThan(DASH.enter + 1);
    const frames = new Set<string>();
    let steps = 0;
    let last = d.x;
    while (d.mode === 'running' && steps < 600) {
      // Mr. Zorn runs right at full speed, the camera with him.
      state.player.x += TUNE.maxSpeed / 60;
      state.camera.x += TUNE.maxSpeed / 60;
      stepDash(d, state, TUNE);
      steps++;
      expect(d.x).toBeLessThan(last);
      last = d.x;
      const p = dashPose(d);
      if (p) {
        expect(p.face).toBe(-1);
        frames.add(p.pose);
      }
    }
    expect(d.mode).toBe('gone');
    expect(frames).toEqual(new Set(['run-0', 'run-1', 'run-2', 'run-3']));
    // Across the screen in about a second and a half, not a blink.
    expect(steps).toBeGreaterThan(60);
    expect(steps).toBeLessThan(150);
    // Once an attempt.
    state.player.x = d.at + 50;
    stepDash(d, state, TUNE);
    expect(d.mode).toBe('gone');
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
    // He ran by on the way through, and he was pointing at his post before that.
    expect(a.g.dash!.mode).toBe('gone');
    expect(a.g.post!.t).toBeGreaterThan(POST.point);
  });

  it('stands at his post near the entrance in place of a student, facing right only: points as Mr. Zorn comes, then radios', () => {
    const post = LUNCH.lunch!.post!;
    expect(post).toBe(15 * 16);
    for (const st of phoneStudents(LUNCH)) expect(Math.abs(st.x - post)).toBeGreaterThan(POST_ROOM);
    for (const level of LEVELS) if (level.level.id !== 'lunch') expect(postFor(level.level)).toBeNull();
    const state = createState(LUNCH, TUNE);
    const p = postFor(LUNCH)!;
    stepPost(p, state, TUNE);
    expect(postPose(p)).toEqual({ pose: 'stand', face: 1 }); // Mr. Zorn starts left of the post, out of reach
    state.player.x = post - POST.near + 10 - TUNE.playerWidth / 2;
    const poses: string[] = [];
    for (let t = 0; t < POST.point + 30; t++) {
      stepPost(p, state, TUNE);
      poses.push(postPose(p).pose);
    }
    expect(poses[0]).toBe('point');
    expect(poses[POST.point + 20]).toBe('radio');
    expect(postPose(p).face).toBe(1); // facing into the cafeteria, though Mr. Zorn is behind him
    // Mr. Zorn goes past: he still faces right, and stays on the radio.
    state.player.x = post + 100;
    stepPost(p, state, TUNE);
    expect(postPose(p)).toEqual({ pose: 'radio', face: 1 });
  });
});
