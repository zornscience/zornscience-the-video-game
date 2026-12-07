import { describe, expect, it } from 'vitest';
import { BEST_KEY, GALLERIA_BEST_KEY, HALL_BEST_KEY, LUNCH_BEST_KEY, BestStore, OLD_BEST_KEYS, readSetting, writeSetting } from '../src/storage';
import { STRINGS, chooseLang, type StringKey } from '../src/strings';
import { LEVEL } from '../src/level';
import { SCENES } from '../src/game';
import { blockedStorage, memoryStorage } from './helpers';

describe('local bests', () => {
  it('the first clear sets all three', () => {
    const store = new BestStore(memoryStorage());
    expect(store.load()).toBeNull();
    const out = store.record({ score: 900, atoms: 9, timeTicks: 5000 });
    expect(out).toEqual({
      bests: { score: 900, atoms: 9, timeTicks: 5000 },
      isNew: { score: true, atoms: true, time: true },
      persistent: true,
    });
  });

  it('each best is kept on its own: highest score, most atoms, shortest time', () => {
    const storage = memoryStorage();
    const store = new BestStore(storage);
    store.record({ score: 900, atoms: 9, timeTicks: 5000 });
    const fast = store.record({ score: 0, atoms: 0, timeTicks: 2000 });
    expect(fast.bests).toEqual({ score: 900, atoms: 9, timeTicks: 2000 });
    expect(fast.isNew).toEqual({ score: false, atoms: false, time: true });
    const full = store.record({ score: 2500, atoms: 25, timeTicks: 9000 });
    expect(full.bests).toEqual({ score: 2500, atoms: 25, timeTicks: 2000 });
    expect(full.isNew).toEqual({ score: true, atoms: true, time: false });
    // A second store on the same storage sees them: they survive a reload.
    expect(new BestStore(storage).load()).toEqual({ score: 2500, atoms: 25, timeTicks: 2000 });
  });

  it('a record from the shorter published course is neither counted nor touched', () => {
    // 28.48 s and 25 of 25 on the 276-tile course. Neither can be earned on this one.
    const published = JSON.stringify({ score: 2500, atoms: 25, timeTicks: 1709 });
    expect(OLD_BEST_KEYS).not.toContain(BEST_KEY);
    for (const oldKey of OLD_BEST_KEYS) {
      const storage = memoryStorage();
      storage.data.set(oldKey, published);
      const store = new BestStore(storage);
      expect(store.load()).toBeNull();
      const first = store.record({ score: 0, atoms: 0, timeTicks: 3255 });
      expect(first).toEqual({ bests: { score: 0, atoms: 0, timeTicks: 3255 }, isNew: { score: true, atoms: true, time: true }, persistent: true });
      expect(storage.data.get(oldKey)).toBe(published);
      expect(JSON.parse(storage.data.get(BEST_KEY)!)).toEqual({ score: 0, atoms: 0, timeTicks: 3255 });
    }
  });

  it.each([
    ['zornscience.level1.best.v3', BEST_KEY],
    ['zornscience.level2.best.v2', HALL_BEST_KEY],
    ['zornscience.level3.best.v2', GALLERIA_BEST_KEY],
    ['zornscience.level4.best.v1', LUNCH_BEST_KEY],
  ])('keeps scores and atoms from %s and starts a fresh time in %s', (priorKey, key) => {
    const storage = memoryStorage();
    const prior = JSON.stringify({ score: 2500, atoms: 25, timeTicks: 1800 });
    storage.data.set(priorKey, prior);
    const first = new BestStore(storage, key).record({ score: 1500, atoms: 15, timeTicks: 3500 });
    expect(first).toEqual({
      bests: { score: 2500, atoms: 25, timeTicks: 3500 },
      isNew: { score: false, atoms: false, time: true },
      persistent: true,
    });
    const second = new BestStore(storage, key).record({ score: 2000, atoms: 20, timeTicks: 3300 });
    expect(second.bests).toEqual({ score: 2500, atoms: 25, timeTicks: 3300 });
    expect(storage.data.get(priorKey)).toBe(prior);
  });

  it('damaged saved data is ignored rather than trusted', () => {
    for (const bad of ['', 'not json', 'null', '[]', '{"score":"x"}', '{"score":1,"atoms":1,"timeTicks":-5}', '{"score":1e999,"atoms":1,"timeTicks":5}']) {
      const storage = memoryStorage();
      storage.data.set(BEST_KEY, bad);
      const store = new BestStore(storage);
      expect(store.load()).toBeNull();
      expect(store.record({ score: 100, atoms: 1, timeTicks: 600 }).bests).toEqual({ score: 100, atoms: 1, timeTicks: 600 });
    }
  });

  it('with storage blocked it keeps going and remembers for this visit only', () => {
    for (const storage of [null, blockedStorage()]) {
      const store = new BestStore(storage);
      expect(store.load()).toBeNull();
      const first = store.record({ score: 300, atoms: 3, timeTicks: 4000 });
      expect(first.persistent).toBe(false);
      const second = store.record({ score: 100, atoms: 1, timeTicks: 3000 });
      expect(second.bests).toEqual({ score: 300, atoms: 3, timeTicks: 3000 });
      expect(second.persistent).toBe(false);
    }
  });

  it('saved bests readable but writes failing: this visit\'s better results are not lost', () => {
    const storage = memoryStorage();
    storage.data.set(BEST_KEY, JSON.stringify({ score: 100, atoms: 1, timeTicks: 9000 }));
    const readOnly = {
      getItem: storage.getItem,
      setItem: () => {
        throw new Error('quota exceeded');
      },
    };
    const store = new BestStore(readOnly);
    const full = store.record({ score: 2500, atoms: 25, timeTicks: 3000 });
    expect(full.bests).toEqual({ score: 2500, atoms: 25, timeTicks: 3000 });
    expect(full.isNew).toEqual({ score: true, atoms: true, time: true });
    expect(full.persistent).toBe(false);
    // The device still says 1 atom. The 25 from this visit must still win.
    const weaker = store.record({ score: 1600, atoms: 16, timeTicks: 4000 });
    expect(weaker.bests).toEqual({ score: 2500, atoms: 25, timeTicks: 3000 });
    expect(weaker.isNew).toEqual({ score: false, atoms: false, time: false });
    expect(store.load()).toEqual({ score: 2500, atoms: 25, timeTicks: 3000 });
    expect(storage.data.get(BEST_KEY)).toBe(JSON.stringify({ score: 100, atoms: 1, timeTicks: 9000 }));
  });

  it('an older saved record still counts where it is better than this visit', () => {
    const storage = memoryStorage();
    storage.data.set(BEST_KEY, JSON.stringify({ score: 100, atoms: 1, timeTicks: 1500 }));
    const store = new BestStore({ getItem: storage.getItem, setItem: () => { throw new Error('quota exceeded'); } });
    const run = store.record({ score: 2500, atoms: 25, timeTicks: 3000 });
    expect(run.bests).toEqual({ score: 2500, atoms: 25, timeTicks: 1500 });
    expect(run.isNew).toEqual({ score: true, atoms: true, time: false });
  });

  it('a write that is accepted but quietly dropped is not reported as saved', () => {
    const storage = memoryStorage();
    storage.data.set(BEST_KEY, JSON.stringify({ score: 100, atoms: 1, timeTicks: 9000 }));
    const store = new BestStore({ getItem: storage.getItem, setItem: () => {} });
    const run = store.record({ score: 2500, atoms: 25, timeTicks: 3000 });
    expect(run.persistent).toBe(false);
    expect(store.record({ score: 1600, atoms: 16, timeTicks: 4000 }).bests.atoms).toBe(25);
  });

  it('settings read and write never throw', () => {
    expect(readSetting(blockedStorage(), 'k')).toBeNull();
    expect(readSetting(null, 'k')).toBeNull();
    expect(() => writeSetting(blockedStorage(), 'k', 'v')).not.toThrow();
    const storage = memoryStorage();
    writeSetting(storage, 'k', 'v');
    expect(readSetting(storage, 'k')).toBe('v');
  });
});

describe('English and Spanish text', () => {
  const keys = Object.keys(STRINGS.en) as StringKey[];

  it('both languages have every line, none empty', () => {
    expect(Object.keys(STRINGS.es).sort()).toEqual([...keys].sort());
    for (const key of keys) {
      expect(STRINGS.en[key].trim(), key).not.toBe('');
      expect(STRINGS.es[key].trim(), key).not.toBe('');
    }
  });

  it('the bell caption matches the plan in both languages', () => {
    expect(STRINGS.en.toastBell).toBe('[TARDY BELL]');
    expect(STRINGS.es.toastBell).toBe('[TIMBRE DE ENTRADA]');
  });

  it('every caption the level and the scenes use exists', () => {
    for (const c of LEVEL.captions) {
      expect(keys).toContain(c.keys);
      expect(keys).toContain(c.touch);
    }
    for (const panel of [...SCENES.intro, ...SCENES.outro]) expect(keys).toContain(panel.caption);
  });

  it('captions stay short enough for the caption lane', () => {
    for (const lang of ['en', 'es'] as const) {
      for (const c of LEVEL.captions) {
        expect(STRINGS[lang][c.keys].length, `${lang} ${c.keys}`).toBeLessThanOrEqual(90);
        expect(STRINGS[lang][c.touch].length, `${lang} ${c.touch}`).toBeLessThanOrEqual(90);
      }
    }
  });

  it('the starting language follows an explicit choice, then the saved one, then the browser', () => {
    expect(chooseLang('es', 'en', 'en-US')).toBe('es');
    expect(chooseLang(null, 'es', 'en-US')).toBe('es');
    expect(chooseLang('fr', 'bogus', 'es-MX')).toBe('es');
    expect(chooseLang(null, null, 'en-GB')).toBe('en');
    expect(chooseLang(null, null, undefined)).toBe('en');
  });
});
