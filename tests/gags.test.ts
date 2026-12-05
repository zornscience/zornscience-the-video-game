import { describe, expect, it } from 'vitest';
import { ROUTE_ALL, ROUTE_ZERO, botStep, newBotMemory } from '../src/bot';
import { FONT_CHARS, textWidth } from '../src/font';
import { GAG, JOKE_COUNT, createGags, eyesRolling, jokeHeld, stepGags, thumbsUp, type GagEvent } from '../src/gags';
import { Game } from '../src/game';
import { cartOsdRect } from '../src/labart';
import { LEVEL, plumeRect, type Rect } from '../src/level';
import { NO_INPUT, createState, step, type SimInput, type SimState } from '../src/sim';
import { BestStore } from '../src/storage';
import { STRINGS } from '../src/strings';
import { TUNE, frames } from '../src/tunables';
import { memoryStorage } from './helpers';

const newGame = (): Game => new Game(LEVEL, TUNE, new BestStore(memoryStorage()), { intro: false });
const RIGHT: SimInput = { dir: 1, jumpHeld: false, jumpPressed: false };
const centre = (s: SimState): number => s.player.x + TUNE.playerWidth / 2;
const putAt = (s: SimState, x: number): void => {
  s.player.x = x - TUNE.playerWidth / 2;
  s.player.prevX = s.player.x;
  s.player.vx = 0;
};

/** Step the game, collecting every gag event, until `until` is true or `max` steps pass. */
function play(game: Game, input: SimInput, max: number, until: (g: Game) => boolean = () => false): GagEvent[] {
  const seen: GagEvent[] = [];
  for (let i = 0; i < max && !until(game); i++) {
    game.step(input);
    for (const e of game.events) if (e.startsWith('gag')) seen.push(e as GagEvent);
  }
  return seen;
}

describe('Joke of the Day', () => {
  it('rotates through the whole set, one per attempt', () => {
    const order = Array.from({ length: JOKE_COUNT + 1 }, (_, i) => createGags(LEVEL, i + 1).joke);
    expect(order).toEqual([0, 1, 2, 3, 4, 5, 0]);
  });

  it('changes on a new attempt and stays the same through a wipeout and respawn', () => {
    const game = newGame();
    expect(game.gags.joke).toBe(0);
    // Stand on the first vent until it costs a life, then wait for the respawn.
    putAt(game.sim, LEVEL.vents[0]!.x + LEVEL.vents[0]!.w / 2);
    play(game, NO_INPUT, 600, (g) => g.sim.wipeouts === 1);
    play(game, NO_INPUT, 120, (g) => g.sim.mode === 'play');
    expect(game.sim.wipeouts).toBe(1);
    expect(game.gags.joke).toBe(0);
    game.newAttempt();
    expect(game.gags.joke).toBe(1);
  });

  it('has a caption zone in the safe entry area and a joke in both languages for every slot', () => {
    const zone = LEVEL.captions.find((c) => c.joke);
    expect(zone).toBeDefined();
    expect(zone!.from).toBe(LEVEL.decor.jokeZone.from);
    expect(zone!.to).toBeLessThanOrEqual(LEVEL.solids.find((s) => s.id === 'S1')!.x);
    expect(LEVEL.vents.every((v) => v.x > zone!.to)).toBe(true);
    for (let i = 1; i <= JOKE_COUNT; i++) {
      const key = `joke${i}` as keyof typeof STRINGS.en;
      expect(STRINGS.en[key].length).toBeGreaterThan(10);
      expect(STRINGS.es[key].length).toBeGreaterThan(10);
    }
  });

  /** What the caption lane does at his spot: the joke, in its zone or held past it. */
  const jokeUp = (g: Game): boolean =>
    (centre(g.sim) >= LEVEL.decor.jokeZone.from && centre(g.sim) < LEVEL.decor.jokeZone.to) || jokeHeld(g.gags, g.sim, LEVEL, TUNE);

  it('stays up for its minimum time when he walks straight past, then gives way to the jump hint at the stool', () => {
    const game = newGame();
    const dwell = frames(GAG.jokeDwell);
    // Hold Right from the entrance and never jump: the first stool stops him.
    play(game, RIGHT, 600, (g) => g.gags.jokeT >= 0);
    let shown = 0;
    let rolled = 0;
    while (jokeUp(game) && shown < 2000) {
      shown += 1;
      if (eyesRolling(game.gags)) rolled += 1;
      game.step(RIGHT);
    }
    expect(shown).toBe(dwell);
    expect(rolled).toBe(frames(GAG.eyeRollTime)); // the whole reaction happens under the joke
    const stool = LEVEL.solids.find((s) => s.id === 'S1')!;
    expect(game.sim.player.x + TUNE.playerWidth).toBeCloseTo(stool.x, 0);
    const hint = LEVEL.captions.find((c) => centre(game.sim) >= c.from && centre(game.sim) < c.to)!;
    expect(hint.keys).toBe('hintHopKeys');
    // Coming back to the board later shows the joke again; walking on does not hold it a second time.
    play(game, RIGHT, 30);
    expect(jokeUp(game)).toBe(false);
  });

  it('is held just as long for a player who jumps on without stopping, and never past the safe entry area', () => {
    const game = newGame();
    const mem = newBotMemory();
    let shown = 0;
    for (let i = 0; i < 60 * 20 && centre(game.sim) < LEVEL.decor.jokeZone.hold; i++) {
      game.step(botStep(game.sim, mem, LEVEL, TUNE, ROUTE_ZERO));
      if (jokeUp(game)) shown += 1;
    }
    expect(shown).toBeGreaterThanOrEqual(frames(GAG.jokeDwell) - 1);
    expect(shown).toBeLessThanOrEqual(frames(GAG.jokeDwell) + 1);
    expect(LEVEL.decor.jokeZone.hold).toBeLessThanOrEqual(LEVEL.vents[0]!.x);
    // Placed past the entry area with the clock still young, the joke is not held.
    const fresh = newGame();
    fresh.gags.jokeT = 10;
    putAt(fresh.sim, LEVEL.decor.jokeZone.hold + 4);
    expect(jokeHeld(fresh.gags, fresh.sim, LEVEL, TUNE)).toBe(false);
    expect(GAG.eyeRollDelay + GAG.eyeRollTime).toBeLessThanOrEqual(GAG.jokeDwell);
  });

  it('the posters roll their eyes once, a moment after he reaches the board, not before', () => {
    const game = newGame();
    expect(play(game, NO_INPUT, 120)).toEqual([]); // waiting at the entrance: nothing yet
    expect(game.gags.jokeT).toBe(-1);
    const seen = play(game, RIGHT, 600, (g) => g.gags.jokeT >= 0);
    expect(seen).toEqual([]);
    expect(centre(game.sim)).toBeGreaterThanOrEqual(LEVEL.decor.jokeZone.from);
    expect(eyesRolling(game.gags)).toBe(false);
    const after = play(game, NO_INPUT, frames(GAG.eyeRollDelay));
    expect(after).toEqual(['gagEyeRoll']);
    expect(eyesRolling(game.gags)).toBe(true);
    expect(play(game, NO_INPUT, frames(GAG.eyeRollTime) + 5)).toEqual([]);
    expect(eyesRolling(game.gags)).toBe(false);
    // Walking back and forth past the board does not set them off again.
    putAt(game.sim, LEVEL.spawn.x);
    expect(play(game, RIGHT, 200)).toEqual([]);
  });

  it('the thumbs-up needs him standing still by the board and ends the moment he moves', () => {
    const game = newGame();
    play(game, RIGHT, 600, (g) => g.gags.jokeT >= 0);
    expect(thumbsUp(game.gags, game.sim, LEVEL, TUNE)).toBe(false); // still running
    play(game, NO_INPUT, 30);
    expect(thumbsUp(game.gags, game.sim, LEVEL, TUNE)).toBe(true);
    game.step(RIGHT);
    expect(thumbsUp(game.gags, game.sim, LEVEL, TUNE)).toBe(false);
    play(game, NO_INPUT, frames(GAG.thumbTime));
    expect(thumbsUp(game.gags, game.sim, LEVEL, TUNE)).toBe(false); // the moment has passed
  });
});

describe('AUTOFOCUS → SCALP', () => {
  it('plays once when he walks under the screen, and not again after a respawn', () => {
    const game = newGame();
    putAt(game.sim, LEVEL.decor.scalpZone.from - 40);
    expect(game.gags.scalp).toBe('waiting');
    const seen = play(game, RIGHT, 400, (g) => g.gags.scalp === 'found');
    expect(seen).toEqual(['gagScalp']);
    expect(game.gags.scalp).toBe('found');
    play(game, NO_INPUT, frames(GAG.scalpTime) + 2);
    expect(game.gags.scalp).toBe('done');
    putAt(game.sim, LEVEL.decor.scalpZone.from - 40);
    expect(play(game, RIGHT, 400, (g) => centre(g.sim) > LEVEL.decor.scalpZone.to + 16)).toEqual([]);
    expect(game.gags.scalp).toBe('done');
  });

  it('sits on safe ground: no vent or cart lane under the screen or its trigger', () => {
    const z = LEVEL.decor.scalpZone;
    const s = LEVEL.decor.screen;
    const lo = Math.min(z.from, s.x);
    const hi = Math.max(z.to, s.x + s.w);
    expect(LEVEL.vents.every((v) => v.x + v.w < lo || v.x > hi)).toBe(true);
    expect(LEVEL.projectors.every((p) => p.xMax < lo || p.xMin > hi)).toBe(true);
  });
});

describe('cart lines', () => {
  it('the first bonk gets the physics line once; the first one from the racks on gets INPUT? once', () => {
    const game = newGame();
    const mem = newBotMemory();
    const seen: GagEvent[] = [];
    for (let i = 0; i < 60 * 240 && game.phase === 'play'; i++) {
      game.step(botStep(game.sim, mem, LEVEL, TUNE, ROUTE_ALL));
      for (const e of game.events) if (e.startsWith('gag')) seen.push(e as GagEvent);
    }
    expect(game.phase).toBe('outro');
    expect(seen.filter((e) => e === 'gagPhysics')).toHaveLength(1);
    expect(seen.filter((e) => e === 'gagInput')).toHaveLength(1);
    expect(seen.indexOf('gagPhysics')).toBeLessThan(seen.indexOf('gagInput'));
    expect(seen.filter((e) => e === 'gagScalp')).toHaveLength(1);
    expect(seen.filter((e) => e === 'gagEyeRoll')).toHaveLength(1);
  });
});

describe('effects', () => {
  it('a collected atom leaves one collapsing ring that is gone a quarter second later', () => {
    const state = createState(LEVEL, TUNE);
    const gags = createGags(LEVEL, 1);
    const a = LEVEL.atoms[0]!;
    state.atoms[0] = true;
    stepGags(gags, state, LEVEL, TUNE, []);
    expect(gags.pops).toHaveLength(1);
    expect(gags.pops[0]).toMatchObject({ x: a.x, y: a.y, kind: a.kind });
    for (let i = 0; i < frames(GAG.popTime); i++) stepGags(gags, state, LEVEL, TUNE, []);
    expect(gags.pops).toHaveLength(0);
  });

  it('the goggles fly off when they absorb a hit', () => {
    const state = createState(LEVEL, TUNE);
    const gags = createGags(LEVEL, 1);
    stepGags(gags, state, LEVEL, TUNE, ['shield']);
    expect(gags.fly).not.toBeNull();
    for (let i = 0; i < frames(GAG.flyTime); i++) stepGags(gags, state, LEVEL, TUNE, []);
    expect(gags.fly).toBeNull();
  });
});

describe('jokes never change play', () => {
  it('a full run through the game matches the same run on the bare simulation, step for step', () => {
    const game = newGame();
    const bare = createState(LEVEL, TUNE);
    const memA = newBotMemory();
    const memB = newBotMemory();
    for (let i = 0; i < 60 * 240 && game.phase === 'play'; i++) {
      game.step(botStep(game.sim, memA, LEVEL, TUNE, ROUTE_ZERO));
      step(bare, botStep(bare, memB, LEVEL, TUNE, ROUTE_ZERO), LEVEL, TUNE);
      if (i % 50 === 0) expect(JSON.stringify(game.sim.player)).toBe(JSON.stringify(bare.player));
    }
    expect(game.phase).toBe('outro');
    expect(bare.mode).toBe('cleared');
    expect(bare.run.ticks).toBe(game.sim.run.ticks);
  });
});

describe('wall art placement', () => {
  const d = LEVEL.decor;
  const art: [string, Rect][] = [
    ['joke board', { ...d.jokeBoard, h: d.jokeBoard.h + 6 }],
    ['atom poster', d.eyePosters[0]],
    ['flask poster', d.eyePosters[1]],
    ['candy jar', { x: d.candyJar.x - 10, y: d.candyJar.y - 18, w: 20, h: 26 }],
    ['pennant', { x: d.pennant.x - 14, y: d.pennant.y, w: 28, h: 26 }],
    ['brain break sign', d.brainBreak],
    ['black belt', d.blackBelt],
    ['projector screen', { x: d.screen.x - 3, y: d.screen.y - 6, w: d.screen.w + 6, h: d.screen.h + 13 }],
  ];
  const hit = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  it('no joke prop covers furniture, a ledge, or the space where he stands on one', () => {
    for (const [name, r] of art) {
      for (const s of LEVEL.solids) {
        if (s.kind === 'wall') continue;
        // The candy jar stands on the back counter at waist height: he walks in front of it.
        if (name === 'candy jar' && s.kind === 'floor') continue;
        const standing = { x: s.x, y: s.y - TUNE.playerHeight, w: s.w, h: TUNE.playerHeight + s.h };
        expect(hit(r, standing), `${name} over ${s.id}`).toBe(false);
      }
    }
  });

  it('no joke prop covers a plume, a cart lane, an atom, or a pickup', () => {
    for (const [name, r] of art) {
      for (const v of LEVEL.vents) expect(hit(r, plumeRect(LEVEL, v)), `${name} over ${v.id}`).toBe(false);
      for (const p of LEVEL.projectors) {
        const lane = { x: p.xMin, y: LEVEL.floorY - TUNE.projectorHeight - 44, w: p.xMax - p.xMin, h: TUNE.projectorHeight + 44 };
        expect(hit(r, lane), `${name} over ${p.id}`).toBe(false);
      }
      for (const a of LEVEL.atoms) expect(hit(r, { x: a.x - 10, y: a.y - 10, w: 20, h: 20 }), `${name} over ${a.id}`).toBe(false);
      for (const p of [LEVEL.goggles!, LEVEL.coffee!]) expect(hit(r, { x: p.x - 10, y: p.y - 12, w: 20, h: 24 }), name).toBe(false);
    }
  });

  it('the marks drawn over a stopped cart (arrow, pips, INPUT?) clear every table, counter, ledge and plume', () => {
    const top = LEVEL.floorY - TUNE.projectorHeight;
    LEVEL.projectors.forEach((p, i) => {
      for (const stopX of [p.xMin, p.xMax - TUNE.projectorWidth]) {
        // Pips and the arrow sit over the cart, 1 px in from each side; the arrow is 8 px higher on a cart with a screen.
        const marks: [string, Rect][] = [['arrow and pips', { x: stopX + 1, y: top - (i >= 1 ? 35 : 27), w: TUNE.projectorWidth - 2, h: i >= 1 ? 35 : 27 }]];
        // Later carts add the INPUT? screen, in whichever language is longer.
        if (i >= 1) for (const lang of ['en', 'es'] as const) marks.push([`${lang} screen`, cartOsdRect(LEVEL.solids, stopX, TUNE.projectorWidth, top, STRINGS[lang].osdInput)]);
        for (const [name, r] of marks) {
          for (const s of LEVEL.solids) {
            // A ledge's brackets hang 7 px under it; every other piece is solid to the floor.
            const body = s.kind === 'ledge' ? { x: s.x, y: s.y, w: s.w, h: s.h + 7 } : { x: s.x - 1, y: s.y - 1, w: s.w + 2, h: s.h + 1 };
            expect(hit(r, body), `${p.id} ${name} over ${s.id}`).toBe(false);
          }
          for (const v of LEVEL.vents) expect(hit(r, plumeRect(LEVEL, v)), `${p.id} ${name} in ${v.id}`).toBe(false);
          // Still over the cart, so it reads as the cart's own screen.
          expect(hit(r, { x: stopX, y: top - 40, w: TUNE.projectorWidth, h: 40 }), `${p.id} ${name} over its cart`).toBe(true);
        }
      }
    });
  });

  it('without the sideways shift, the INPUT? screen would cover the furniture a cart stops against', () => {
    // Guards the test above: centred over the cart, the screen does overlap the table at the right stop.
    const p = LEVEL.projectors[1]!;
    const top = LEVEL.floorY - TUNE.projectorHeight;
    const stopX = p.xMax - TUNE.projectorWidth;
    const centred = cartOsdRect([], stopX, TUNE.projectorWidth, top, STRINGS.es.osdInput);
    const table = LEVEL.solids.find((s) => s.id === 'T7')!;
    expect(hit(centred, table)).toBe(true);
    expect(cartOsdRect(LEVEL.solids, stopX, TUNE.projectorWidth, top, STRINGS.es.osdInput).x + centred.w).toBeLessThanOrEqual(table.x - 2);
  });

  it('every word on an equipment screen can be drawn by the pixel font, in both languages', () => {
    for (const lang of ['en', 'es'] as const) {
      for (const key of ['osdNoSignal', 'osdAutofocus', 'osdScalp', 'osdInput', 'osdOk'] as const) {
        for (const ch of STRINGS[lang][key]) expect(FONT_CHARS.includes(ch), `${lang} ${key} "${ch}"`).toBe(true);
      }
    }
  });

  it('every word fits the screen it is drawn on, in both languages', () => {
    // The picture area of the pull-down screen is its width less a 6 px border each side (see drawDecor).
    const picture = LEVEL.decor.screen.w - 12;
    for (const lang of ['en', 'es'] as const) {
      const w = STRINGS[lang];
      expect(textWidth(w.osdNoSignal, 2), `${lang} NO SIGNAL`).toBeLessThanOrEqual(picture - 4);
      expect(textWidth(w.osdAutofocus), `${lang} AUTOFOCUS`).toBeLessThanOrEqual(picture - 4);
      // The result sits right of the close-up, from 64 px in.
      expect(textWidth(w.osdScalp), `${lang} SCALP`).toBeLessThanOrEqual(picture - 64 - 3);
      // The exit slide is 190 px wide with the candy jar in its last 32 px; the words are centred 22 px left of centre.
      expect(textWidth(w.osdOk, 2) / 2 + 14, `${lang} SIGNAL OK`).toBeLessThanOrEqual(190 / 2 + 22 - 32);
    }
  });
});
