#!/usr/bin/env node
// Plays the BUILT game in headless Chromium from a nested URL path.
//
// Optional developer tool. It needs Playwright with a Chromium build, which is
// not a dependency of this project:  npm i -D playwright && npx playwright install chromium
// Run:  npm run check:browser   (it makes its own build in dist-check/, with the ?debug=1 hook; CHECK_PORT=4299 picks another port)
//       (sections run six at a time; JOBS=3 sets another number, SERIAL=1 runs
//        them one after another, and ONLY=lifeAndThreats runs named sections;
//        the Level 2 sections are
//        hallDesktop, campaign, hallPhone and hallArtFails, the Level 3 ones
//        galleriaDesktop, galleriaPhone and galleriaArtFails, and the Level 4 ones
//        lunchDesktop, lunchPhone and lunchArtFails, and the Level 5 ones
//        officeDesktop, officePhone and officeArtFails, and the Level 6 ones
//        gymDesktop, gymPhone and gymArtFails, the Level 7 ones
//        audDesktop, audPhone and audArtFails, the Level 8 ones
//        fhDesktop, fhPhone and fhArtFails, and the Level 9 ones
//        bsDesktop, bsPhone and bsArtFails)
//
// Everything here is automated input, of three kinds. The check names say
// which one was used:
//   keys / mouse   key and mouse events synthesized by the browser automation layer
//   multi-touch    emulated touch points (Chrome DevTools Protocol), one id per finger
//   bot            the scripted player from src/bot.ts running inside the page and
//                  pressing the real key or touch-pad handlers with dispatched DOM events
// Some situations are set up by placing the player with the ?debug=1 hook.
// None of this replaces a thumb on a real phone or a real school laptop.

const { spawn } = require('node:child_process');
const { mkdirSync } = require('node:fs');
const path = require('node:path');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright is not installed. See the note at the top of scripts/browser-check.cjs.');
  process.exit(2);
}

const PORT = Number(process.env.CHECK_PORT) || 4199; // CHECK_PORT lets two runs share a machine
const BASE = '/zornscience/level-1/';
const ORIGIN = `http://127.0.0.1:${PORT}`;
const PAGE = `${ORIGIN}${BASE}`;
const OUT = path.resolve(__dirname, '..', 'test-results', 'browser-check');
mkdirSync(OUT, { recursive: true });
const BEST_KEY = 'zornscience.level1.best.v4';
const HALL_BEST_KEY = 'zornscience.level2.best.v3';
const GALLERIA_BEST_KEY = 'zornscience.level3.best.v3';
const LUNCH_BEST_KEY = 'zornscience.level4.best.v2';
const OFFICE_BEST_KEY = 'zornscience.level5.best.v1';
const PUBLISHED_BEST_KEY = 'zornscience.level1.best.v1'; // the shorter course of the first published build

const results = [];
function checker(tag) {
  return (name, ok, detail = '') => {
    results.push({ name: `${tag}: ${name}`, ok: !!ok, detail });
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${tag}: ${name}${detail !== '' ? '  [' + detail + ']' : ''}`);
  };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const snap = (page) => page.evaluate(() => window.__zorn.snapshot());
const shot = (page, name) => page.screenshot({ path: path.join(OUT, name + '.png') });
const secs = (ticks) => `${(ticks / 60).toFixed(2)} s`;

async function waitFor(page, predicate, timeoutMs, label) {
  const start = Date.now();
  for (;;) {
    const s = await snap(page);
    if (predicate(s)) return s;
    if (Date.now() - start > timeoutMs) {
      const brief = { phase: s.phase, mode: s.mode, x: Math.round(s.x), lives: s.lives, paused: s.paused, card: s.card, scene: s.scene };
      throw new Error(`Timed out waiting for ${label}: ${JSON.stringify(brief)}`);
    }
    await sleep(8);
  }
}

function watch(page, log) {
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') log.console.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => log.console.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => log.failed.push(r.url()));
  page.on('response', async (r) => {
    let bytes = 0;
    try {
      bytes = (await r.body()).length;
    } catch {
      /* redirects have no body */
    }
    log.responses.push({ url: r.url(), status: r.status(), bytes });
  });
}

async function openPage(browser, { width, height, touch = false, query = '', init = null, motion = 'reduce' }) {
  const ctx = await browser.newContext(
    touch
      ? { viewport: { width, height }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, reducedMotion: motion }
      : { viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: motion },
  );
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const log = { console: [], failed: [], responses: [] };
  watch(page, log);
  const go = async (q = query) => {
    // The scenes between levels are switched off in the game (BETWEEN_LEVEL_SCENES). Most sections still check
    // them, with ?allscenes; betweenScenesOff checks the game as players get it, and passes noscenes to drop it.
    const scenes = /noscenes/.test(q) ? '' : '&allscenes';
    await page.goto(`${PAGE}?debug=1&nostagecard&autostart${scenes}${q}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__zorn);
    await installRecorder(page);
  };
  await go();
  return { ctx, page, log, go };
}

/** Level facts the checks need, read from the running game. */
function levelFacts(page) {
  return page.evaluate(() => {
    const Z = window.__zorn;
    const L = Z.level;
    const T = 16;
    const solid = (id) => L.solids.find((s) => s.id === id);
    return {
      floorY: L.floorY,
      spawnX: L.spawn.x,
      checkpointX: L.checkpoint.x,
      checkpointSpawnX: L.checkpoint.spawnX,
      ventTile: (L.vents[0].x + L.vents[0].w / 2) / T,
      gogglesTile: L.goggles[0].x / T,
      gogglesFeet: solid('T5').y,
      coffeeTile: L.coffee.x / T,
      coffeeFeet: L.coffee.y + 12,
      exitTile: L.exit.x / T,
      firstAtom: L.atoms[0],
      secondAtom: L.atoms[1],
      stool: solid('S1'),
      total: L.atoms.length,
      bellTicks: Z.tune.bellTime * 60,
      w: Z.tune.playerWidth,
      h: Z.tune.playerHeight,
      en: Z.strings.en,
    };
  });
}

// A level whose exit is locked behind a challenge (the HDMI switches, the hoist, the soup) has it done
// for him when he is put down near the exit: those checks are about the way out, not the challenge.
// A placed player also sends the Field House coach back to the start line (the race clock back to -1), so a check that
// moves him about and waits is never ended by the coach reaching the far door (past the line, the race restarts there).
const PASS_CHALLENGE = `if (Z.level.task && x * 16 >= Z.level.exit.x - 320) Z.game.sim.task = { got: Z.level.task.targets.map(() => true), n: Z.level.task.targets.length, t: 600, done: true }; if (Z.level.race) Z.game.sim.race.t = -1;`;
const place = (page, tile, feetY) => page.evaluate(([t, y, unlock]) => { const Z = window.__zorn; const x = t; new Function('Z', 'x', unlock)(Z, x); Z.place(t, y); }, [tile, feetY, PASS_CHALLENGE]);
const dryRun = (page, name) => page.evaluate((n) => window.__zorn.dryRun(n), name);

// One row per displayed frame, so a check can look at what happened between polls.
async function installRecorder(page) {
  await page.evaluate(() => {
    window.__rec = { on: false, rows: [] };
    window.__cap = { on: false, seen: [] };
    const loop = () => {
      if (window.__cap.on) {
        // Each caption-lane message once, in the order it appeared.
        const z = window.__zorn.snapshot();
        const seen = window.__cap.seen;
        if (z.toast && seen[seen.length - 1] !== z.caption) seen.push(z.caption);
      }
      if (window.__rec.on) {
        const g = window.__zorn.game;
        const s = g.sim;
        window.__rec.rows.push({
          tick: s.tick, mode: s.mode, phase: g.phase, x: s.player.x, grounded: s.player.grounded,
          lives: s.lives, atoms: s.atomCount, sceneT: g.scene ? g.scene.t : -1,
        });
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}
const recStart = (page) => page.evaluate(() => { window.__rec.rows = []; window.__rec.on = true; });
const recStop = (page) => page.evaluate(() => { window.__rec.on = false; return window.__rec.rows; });

const capStart = (page) => page.evaluate(() => { window.__cap.seen = []; window.__cap.on = true; });
const capStop = (page) => page.evaluate(() => { window.__cap.on = false; return window.__cap.seen; });
/** Wait until the camera has stopped moving after the player was placed somewhere. */
async function settle(page) {
  let last = [NaN, NaN];
  for (let i = 0; i < 80; i++) {
    const z = await snap(page);
    if (Math.abs(z.cameraX - last[0]) < 0.01 && Math.abs(z.cameraY - last[1]) < 0.01) return;
    last = [z.cameraX, z.cameraY];
    await sleep(120);
  }
}
const count = (list, item) => list.filter((x) => x === item).length;

const setHidden = (page, hidden) =>
  page.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

/** Stand on the first floor vent, with one segment left on the life bar, until it fires. */
async function wipeoutOnVent(page, F) {
  const before = await snap(page);
  await page.evaluate(() => { window.__zorn.game.sim.hp = 1; });
  await place(page, F.ventTile, F.floorY);
  return waitFor(page, (s) => s.wipeouts > before.wipeouts || s.shieldTimer > before.shieldTimer || s.mode === 'gameover', 9000, 'the vent to fire');
}

/**
 * Bring the opening's current panel to its last third of a second, so its own
 * clock turns the page soon. The opening ignores presses (Nick, Dec 11), so
 * this is how the checks get through it without waiting a minute.
 */
const nearPanelEnd = (page) =>
  page.evaluate(() => {
    const z = window.__zorn;
    const sc = z.game.scene;
    if (sc && (sc.id === 'intro' || sc.id === 'ending')) sc.panelT = Math.max(sc.panelT, Math.round(z.autoPanelSeconds(z.scenes[sc.id][sc.panel]) * 60) - 20);
  });

/**
 * Turn a scene's page as a player does: wait out the new panel's hold, then a
 * fresh Jump press. The opening turns its own pages and ignores presses, so
 * there its clock is brought near the panel's end instead. Returns the state after.
 */
async function turnPage(page) {
  const s = await waitFor(page, (x) => !x.scene || (x.scene.panelT > 50 && (x.phase === 'intro' || x.scene.t > 20)), 4000, 'the panel to take a press');
  if (!s.scene) return s;
  const { id, panel } = s.scene;
  if (id === 'intro' || id === 'ending') {
    await nearPanelEnd(page);
    return waitFor(page, (x) => !x.scene || x.scene.id !== id || x.scene.panel !== panel, 3000, 'the self-playing scene to turn its page');
  }
  await page.evaluate(() => window.__zorn.input.keyDown('Space'));
  const after = await waitFor(page, (x) => !x.scene || x.scene.id !== id || x.scene.panel !== panel, 2000, 'the page to turn');
  await page.evaluate(() => window.__zorn.input.keyUp('Space'));
  return after;
}
/** Read the scene on screen to its end, a page at a time. */
async function readOut(page) {
  let s = await snap(page);
  const id = s.scene && s.scene.id;
  while (s.scene && s.scene.id === id) s = await turnPage(page);
  return s;
}

/** Wait, by the scene's own step count, until the exit scene accepts Skip and fresh presses. */
const pastLockout = (page) => waitFor(page, (s) => s.phase === 'outro' && s.scene.t > 20, 3000, 'the exit scene lockout to pass');

/**
 * Press the card's button on the first frame a results or Game Over card is
 * showing. The press is made inside the page, so it lands inside the card's
 * half-second lockout however busy the machine running this script is.
 */
const armEarlyCardPress = (page) =>
  page.evaluate(() => {
    window.__earlyCard = null;
    const loop = () => {
      const z = window.__zorn.snapshot();
      if (z.card !== 'results' && z.card !== 'gameover') return requestAnimationFrame(loop);
      document.getElementById('card-button').click();
      const after = window.__zorn.snapshot();
      window.__earlyCard = { card: z.card, ageMs: Math.round(z.cardAgeMs), cardAfter: after.card, attempt: z.attempt, attemptAfter: after.attempt };
    };
    requestAnimationFrame(loop);
  });
const earlyCardPressIgnored = async (page, kind) => {
  const e = await page.evaluate(() => window.__earlyCard);
  return { ok: !!e && e.card === kind && e.ageMs < 500 && e.cardAfter === kind && e.attemptAfter === e.attempt, detail: JSON.stringify(e) };
};
/** Simulation steps that fit in a stretch of the page's own clock, with a few to spare. */
const stepsIn = (ms, spare) => Math.ceil(Math.max(0, ms) * 0.06) + spare;

const sameResult = (a, b) => !!a && !!b && a.score === b.score && a.atoms === b.atoms && a.timeTicks === b.timeTicks && a.wipeouts === b.wipeouts && a.livesLeft === b.livesLeft;

async function cardGeometry(page) {
  return page.evaluate(() => {
    const r = (id) => {
      const b = document.getElementById(id).getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom, right: b.right };
    };
    const o = document.getElementById('overlay');
    return { card: r('card'), button: r('card-button'), vw: innerWidth, vh: innerHeight, scrolls: o.scrollHeight > o.clientHeight + 1, overflowY: getComputedStyle(o).overflowY };
  });
}
/** The whole card, button included, is on screen without scrolling, and the button is big enough. */
function cardReachable(g) {
  const inView = g.card.y >= -0.5 && g.card.bottom <= g.vh + 0.5 && g.card.x >= -0.5 && g.card.right <= g.vw + 0.5;
  return inView && !g.scrolls && Math.min(g.button.w, g.button.h) >= 48;
}

/** With a card open, press Tab and Shift+Tab and report where focus went and whether the page behind is inert. */
async function tabBothWays(page) {
  const out = [];
  for (const keys of ['Tab', 'Shift+Tab', 'Shift+Tab', 'Tab']) {
    await page.keyboard.press(keys);
    out.push((await snap(page)).focus);
  }
  const s = await snap(page);
  const reachable = await page.evaluate(() =>
    ['btn-pause', 'btn-mute', 'btn-skip'].filter((id) => {
      const b = document.getElementById(id);
      b.focus();
      return document.activeElement === b;
    }),
  );
  await page.evaluate(() => document.getElementById('card-button').focus());
  return { stays: out.every((id) => s.cardButtons.includes(id)), seen: out.join(','), inert: s.behindInert, reachable };
}

// Emulated multi-touch through the DevTools protocol: every finger is its own
// touch point with its own id, like two thumbs on glass.
async function touchRig(page) {
  const cdp = await page.context().newCDPSession(page);
  const points = new Map();
  const one = (id, p) => ({ id, x: p.x, y: p.y, radiusX: 8, radiusY: 8, force: 1 });
  const list = () => [...points.entries()].map(([id, p]) => one(id, p));
  const centre = (id) =>
    page.evaluate((elId) => {
      const r = document.getElementById(elId).getBoundingClientRect();
      return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
    }, id);
  // touchStart and touchMove take every finger currently down. touchEnd takes
  // only the finger being lifted. touchCancel takes none and cancels them all.
  const lift = async (id) => {
    const p = points.get(id);
    if (!p) return;
    points.delete(id);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [one(id, p)] });
  };
  return {
    centre,
    async down(id, at) {
      points.set(id, at);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: list() });
    },
    async move(id, at) {
      points.set(id, at);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: list() });
    },
    up: (id) => lift(id),
    async cancelAll() {
      points.clear();
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    },
  };
}

/** Start a fresh attempt under the in-page bot and run it until the exit scene starts. */
async function botToExit(page, route, mode) {
  await page.evaluate(([r, m]) => window.__zorn.runBot(r, m), [route, mode]);
  await recStart(page);
  const atExit = await waitFor(page, (s) => s.phase === 'outro' || s.phase === 'gameover', 150000, `the ${route} bot to reach the exit`);
  const rows = await recStop(page);
  await page.evaluate((m) => window.__zorn.stopBot(m), mode);
  return { atExit, rows };
}

/** Restart moved off the toolbar onto the pause card (Nick, Dec 11): Pause, then Restart, by mouse or by touch. */
async function restartFromPause(page, how = 'click') {
  const press = (sel) => (how === 'tap' ? page.tap(sel) : page.click(sel));
  await press('#btn-pause');
  await page.waitForSelector('#card-back:not([hidden])', { timeout: 3000 });
  await press('#card-back');
}

function toolbarFits(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('#buttons button')].map((b) => ({ id: b.id, text: b.getAttribute('aria-label'), clipped: b.scrollWidth > b.clientWidth + 0.5, w: b.getBoundingClientRect().width, h: b.getBoundingClientRect().height })),
  );
}

// ---- Delivery -------------------------------------------------------------------

async function delivery(browser) {
  const check = checker('delivery');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const log = { console: [], failed: [], responses: [] };
  watch(page, log);
  await page.goto(PAGE, { waitUntil: 'load' }); // the plain address, without the inspection hook
  check('the plain URL opens the title screen before starting the game', await page.isVisible('#title-start') && !(await page.isVisible('#game')));
  await page.click('#title-start');
  await page.waitForSelector('#btn-skip:not([hidden])', { state: 'visible' });
  check('opens on the opening scene with Skip showing', await page.isVisible('#btn-skip'));
  await sleep(1500);
  const sceneBytes = log.responses.reduce((n, r) => n + r.bytes, 0);
  // On to the first moment the player can move: skip the scene, then start from the objective card.
  await page.click('#btn-skip');
  await page.waitForSelector('#stage-goal', { state: 'visible' });
  await sleep(800); // the card ignores a press in its first moments
  const cardBytes = log.responses.reduce((n, r) => n + r.bytes, 0);
  // The card's hold counts simulation steps, not wall time, so on a slow runner 800 ms can still be inside it
  // and the press is ignored. This page has no inspection hook to ask, so press again until the card goes.
  for (let i = 0; i < 20 && (await page.isVisible('#stage-card')); i++) {
    await page.keyboard.press('Space');
    await sleep(300);
  }
  await page.waitForSelector('#stage-card', { state: 'hidden' });
  await sleep(1500);
  const urls = log.responses.map((r) => r.url);
  const total = log.responses.reduce((n, r) => n + r.bytes, 0);
  // The game plan's budget is what is transferred before first play. main.ts marks 'zorn-play' when the player can
  // first move (after the scene and the objective card) and only then fetches the later levels' sheets behind play,
  // so those are left out of the cold load (and reported beside it).
  const late = new Set(await page.evaluate(() => {
    const play = performance.getEntriesByName('zorn-play')[0];
    return play ? performance.getEntriesByType('resource').filter((e) => e.startTime >= play.startTime).map((e) => e.name) : [];
  }));
  const playMarked = await page.evaluate(() => performance.getEntriesByName('zorn-play').length === 1);
  const before = log.responses.filter((r) => !late.has(r.url));
  const cold = before.reduce((n, r) => n + r.bytes, 0);
  check('all requests stay under the nested path', urls.every((u) => u.startsWith(PAGE)), urls.map((u) => u.replace(ORIGIN, '')).join(' '));
  check('every response is 200', log.responses.every((r) => r.status === 200), log.responses.map((r) => r.status).join(','));
  check('no failed requests', log.failed.length === 0, log.failed.join(' '));
  check('cold load before first play is under 3 MB', playMarked && cold < 3 * 1024 * 1024, `${before.length} requests, ${cold} bytes uncompressed; with the later levels fetched behind play: ${log.responses.length} requests, ${total} bytes`);
  check('nothing more is fetched during the opening scene or on the objective card', sceneBytes === cardBytes && cardBytes <= cold, `${sceneBytes} at the scene, ${cardBytes} on the card, ${cold} at first play`);
  check('the later levels are fetched once play starts', late.size > 0, `${late.size} requests after the mark`);
  check('the inspection hook is absent without ?debug=1', (await page.evaluate(() => typeof window.__zorn)) === 'undefined');
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();
}

// ---- Stage cards ----------------------------------------------------------------

async function stageCards(browser) {
  const check = checker('stage cards');
  let S = null; // the game's strings, read through the inspection hook
  const desktop = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    const page = await desktop.newPage();
    await page.goto(`${PAGE}?debug=1&autostart`);
    await page.waitForFunction(() => window.__zorn?.snapshot().phase === 'intro');
    await page.click('#btn-skip');
    const initial = await waitFor(page, (x) => x.phase === 'stage', 2000, 'the lab stage card');
    S = await page.evaluate(() => window.__zorn.strings);
    check('the lab card follows the opening scene and hides the HUD', (await page.textContent('#stage-number')) === 'Stage 1' &&
      (await page.textContent('#stage-name')) === 'The Demo Went Fine' && !(await page.isVisible('#status')));
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down('Space');
    await page.keyboard.press('KeyR');
    await sleep(300);
    const held = await snap(page);
    check('movement, jump and the game clock are frozen on the card', held.phase === 'stage' &&
      held.x === initial.x && held.y === initial.y && held.runTicks === 0 && held.tick === 0);
    check('the lab card states the objective and says how to start', (await page.isVisible('#stage-goal')) &&
      (await page.textContent('#stage-goal-text')) === S.en.goalHdmi && (await page.textContent('#stage-goal-start')) === S.en.goalStartKeys,
      await page.textContent('#stage-goal'));
    check('the first card says which keys run and jump', (await page.isVisible('#stage-goal-controls')) && (await page.textContent('#stage-goal-controls')) === S.en.goalControlsKeys);
    await shot(page, 'stage-card-desktop');
    await sleep(3500); // longer than a plain card stays up
    check('the objective card waits; keys held since it appeared do not start the stage', (await snap(page)).phase === 'stage');
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('Space');
    await sleep(100);
    await page.keyboard.press('Space');
    await waitFor(page, (x) => x.phase === 'play', 1000, 'a fresh Jump to start the stage');
    await sleep(150);
    const ready = await snap(page);
    check('the HUD returns and gameplay starts with neutral input: the Jump that started it is used up', (await page.isVisible('#status')) &&
      !(await page.isVisible('#stage-card')) && ready.x === initial.x && ready.y === initial.y);
    await page.keyboard.down('ArrowRight');
    await waitFor(page, (x) => x.x > ready.x, 1500, 'a fresh key press to move');
    await page.keyboard.up('ArrowRight');
  } finally {
    await desktop.close();
  }

  const phone = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
  try {
    const page = await phone.newPage();
    await page.goto(`${PAGE}?level=3&nointro`);
    await page.waitForSelector('#stage-card', { state: 'visible' });
    const fit = await page.evaluate(() => {
      const card = document.querySelector('#stage-card').getBoundingClientRect();
      const title = document.querySelector('#stage-name').getBoundingClientRect();
      return title.left >= card.left && title.right <= card.right && title.top >= card.top && title.bottom <= card.bottom;
    });
    check('the full title fits on a small phone with HUD and pads hidden', fit &&
      (await page.textContent('#stage-number')) === 'Stage 3' && (await page.textContent('#stage-name')) === S.en.titleGalleria.replace(/^ZornScience: /, '') &&
      !(await page.isVisible('#status')) && !(await page.isVisible('#pad-jump')));
    const goalFit = await page.evaluate(() => {
      const r = document.querySelector('.stage-card-label').getBoundingClientRect();
      const g = document.querySelector('#stage-goal-start').getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight && g.bottom <= r.bottom && g.right <= innerWidth;
    });
    check('the objective and its tap prompt fit on a small phone', goalFit &&
      (await page.textContent('#stage-goal-text')) === S.en.goalHoist && (await page.textContent('#stage-goal-start')) === S.en.goalStartTouch);
    check('later cards leave the controls line out', !(await page.isVisible('#stage-goal-controls')));
    await shot(page, 'stage-card-phone');
    await sleep(3500);
    check('the objective card waits for the player', await page.isVisible('#stage-card'));
    const startButton = await page.getByRole('button', { name: S.en.goalStartTouch }).count();
    check('the card has a real Start button with an accessible name', startButton === 1);
    // Assistive input can activate a button with a click and no pointer press at all.
    await page.$eval('#stage-goal-start', (b) => b.click());
    await page.waitForSelector('#stage-card', { state: 'hidden', timeout: 2000 });
    check('a click on Start alone, with no pointer press, starts the stage, and the touchscreen controls appear', await page.isVisible('#pad-jump'));
    await shot(page, 'touch-pads-phone-2');
  } finally {
    await phone.close();
  }

  const phone2 = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  try {
    const page = await phone2.newPage();
    await page.goto(`${PAGE}?level=4&nointro`);
    await page.waitForSelector('#stage-goal', { state: 'visible' });
    await sleep(1000);
    const box = await page.locator('#stage-card').boundingBox();
    await page.touchscreen.tap(box.x + 12, box.y + 12); // a tap on the card, well away from the button
    await page.waitForSelector('#stage-card', { state: 'hidden', timeout: 2000 });
    check('a tap anywhere on the card also starts the stage', await page.isVisible('#pad-jump'));
  } finally {
    await phone2.close();
  }

  // Every stage has an objective since the gym's hoops (Dec 18): the gym's card names them and waits for a press.
  const gym = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    const page = await gym.newPage();
    await page.goto(`${PAGE}?level=6&nointro`);
    await page.waitForSelector('#stage-goal', { state: 'visible' });
    const goal = await page.textContent('#stage-goal');
    check('the gym card states the hoops objective', /3 hoops/.test(goal) && /balcony/.test(goal), goal);
    await sleep(4000);
    check('and waits for a press', await page.isVisible('#stage-card'));
    await page.keyboard.press('Space');
    await page.waitForSelector('#stage-card', { state: 'hidden', timeout: 2000 });
    check('a press starts it', !(await page.isVisible('#stage-card')));
  } finally {
    await gym.close();
  }
}

// ---- Title menu -----------------------------------------------------------------

/** The NOT FERPA APPROVED! stamp sits on the title picture, whatever the layout (Nick, Dec 17). */
async function titleStamp(browser) {
  const check = checker('title stamp');
  for (const [width, height, touch] of [[1280, 800, false], [700, 650, false], [915, 350, true], [568, 320, true], [390, 844, true], [320, 568, true]]) {
    for (const lang of ['en']) {
      const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      await page.goto(PAGE, { waitUntil: 'load' });
      await page.waitForSelector('#title-ferpa');
      const r = await page.evaluate(() => {
        const box = (el) => el.getBoundingClientRect();
        const img = box(document.querySelector('.title-art'));
        const stamp = document.getElementById('title-ferpa');
        const s = box(stamp);
        return { img: [img.left, img.top, img.right, img.bottom], s: [s.left, s.top, s.right, s.bottom], text: stamp.textContent };
      });
      const [il, it, ir, ib] = r.img;
      const [sl, st, sr, sb] = r.s;
      check(`${width}x${height} ${lang}: the stamp is on the picture`, r.text.length > 0 && sl >= il && sr <= ir && st >= it && sb <= ib, `img ${r.img.map(Math.round)}, stamp ${r.s.map(Math.round)}`);
      if (width === 700) await shot(page, 'title-stamp-700x650');
      await ctx.close();
    }
  }
}

async function titleMenu(browser) {
  const check = checker('title screen');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const log = { console: [], failed: [], responses: [] };
  watch(page, log);
  await page.goto(`${PAGE}?debug=1&nostagecard&allscenes`);
  check('Start Game has focus and the opening has not advanced', await page.evaluate(() =>
    document.activeElement?.id === 'title-start' && document.getElementById('app').hidden && typeof window.__zorn === 'undefined',
  ));
  await shot(page, 'title-desktop');
  check('the site link is visible and opens zornscience.org in a new tab', await page.isVisible('#title-site') && await page.evaluate(() => {
    const link = document.getElementById('title-site');
    return link.href === 'https://www.zornscience.org/' && link.target === '_blank' && link.rel.includes('noopener');
  }));
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  check('About opens from the keyboard with the credits visible', await page.isVisible('#title-about-copy') && !(await page.isVisible('#title-start')));
  await page.keyboard.press('Escape');
  check('Escape returns from About and restores focus', await page.isVisible('#title-start') && await page.evaluate(() => document.activeElement?.id === 'title-about'));
  await page.click('#title-help');
  const help = await page.evaluate(() => ({
    focus: document.activeElement?.id,
    keys: [...document.querySelectorAll('#title-help-panel kbd')].map((k) => k.textContent),
    pads: ['left', 'right', 'jump'].map((n) => document.getElementById(`title-help-pad-${n}`).textContent),
    art: document.querySelector('.title-art').offsetParent !== null,
    sh: document.documentElement.scrollHeight, vh: innerHeight,
  }));
  check('How to Play opens with phone pads and every gameplay key listed', help.focus === 'title-help-heading' && ['←', '→', 'A', 'D', 'Space', '↑', 'W', 'P', 'Esc', 'M', 'R'].every((k) => help.keys.includes(k)) && help.pads.join() === 'LEFT,RIGHT,JUMP', JSON.stringify(help));
  check('How to Play fits the desktop window, the picture set aside', !help.art && help.sh <= help.vh, `page ${help.sh} of ${help.vh}`);
  await shot(page, 'title-help-desktop');
  await page.keyboard.press('Escape');
  check('Escape returns from How to Play and restores focus', await page.isVisible('#title-start') && await page.isVisible('.title-art') && await page.evaluate(() => document.activeElement?.id === 'title-help'));
  await page.click('#title-options');
  await page.click('#title-sound');
  check('Sound can be enabled from Options', await page.getAttribute('#title-sound', 'aria-pressed') === 'true');
  check('Options has no language setting: the game is English only', !(await page.$('#title-language')) && await page.getAttribute('html', 'lang') === 'en');
  if (await page.isEnabled('#title-fullscreen')) {
    await page.click('#title-fullscreen');
    await page.waitForFunction(() => document.fullscreenElement || !document.getElementById('title-fullscreen-status').hidden);
    const entered = await page.evaluate(() => Boolean(document.fullscreenElement));
    check('fullscreen works when allowed or explains why it failed', entered || await page.isVisible('#title-fullscreen-status'));
    if (entered) {
      check('fullscreen reflects the active state', await page.getAttribute('#title-fullscreen', 'aria-pressed') === 'true');
      await page.click('#title-fullscreen');
      await page.waitForFunction(() => !document.fullscreenElement);
    }
  } else {
    check('unsupported fullscreen is explained', await page.isVisible('#title-fullscreen-status'));
  }
  await page.click('#title-options-back');
  await page.click('#title-start');
  await page.waitForFunction(() => window.__zorn);
  const ready = await snap(page);
  check('Start Game opens the intro with the chosen settings', ready.phase === 'intro' && ready.lang === 'en' && !ready.muted && !(await page.isVisible('#title-screen')));
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();

  const phone = await browser.newContext({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const mobile = await phone.newPage();
  await mobile.goto(PAGE);
  await shot(mobile, 'title-phone');
  const fits = await mobile.evaluate(() => {
    const start = document.getElementById('title-start').getBoundingClientRect();
    return start.width >= 48 && start.height >= 48 && start.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth;
  });
  check('on a small phone, Start is visible and touch-sized', fits);
  await mobile.tap('#title-about');
  await mobile.tap('#title-about-back');
  check('About and Back work by touch', await mobile.isVisible('#title-start'));
  await phone.close();

  // A short or zoomed window (320 x 200 CSS px): opening How to Play from the
  // keyboard, scrolled down to its button, must bring the focused heading into view.
  const tiny = await browser.newContext({ viewport: { width: 320, height: 200 } });
  const small = await tiny.newPage();
  await small.goto(PAGE);
  await small.waitForSelector('#title-help', { state: 'visible' });
  await small.evaluate(() => { const b = document.getElementById('title-help'); b.scrollIntoView({ block: 'end' }); b.focus({ preventScroll: true }); });
  await small.keyboard.press('Enter');
  const head = await small.evaluate(() => {
    const r = document.getElementById('title-help-heading').getBoundingClientRect();
    return { focus: document.activeElement?.id, top: r.top, bottom: r.bottom, vh: innerHeight };
  });
  check('320x200: How to Play from the keyboard shows its focused heading', head.focus === 'title-help-heading' && head.top >= 0 && head.bottom <= head.vh, `heading ${head.top.toFixed(0)} to ${head.bottom.toFixed(0)} of ${head.vh}`);
  await tiny.close();
}

// ---- Title theme ----------------------------------------------------------------

async function titleMusic(browser) {
  const check = checker('title music');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const log = { console: [], failed: [], responses: [] };
  watch(page, log);
  const theme = () => log.responses.filter((r) => /title-theme.*\.mp3$/.test(r.url));
  const music = () => page.evaluate(() => window.__music());
  await page.goto(`${PAGE}?debug=1`);
  await page.waitForSelector('#title-start', { state: 'visible' });
  await page.keyboard.press('ArrowDown'); // a press with the sound off
  await sleep(400);
  check('muted by default: the theme is not downloaded or played', theme().length === 0 && (await music()).track === null && await page.getAttribute('#title-quick-sound', 'aria-pressed') === 'false');
  check('the sound switch is on the main panel, outside the arrow-key list', await page.isVisible('#title-quick-sound') && await page.evaluate(() => document.activeElement?.id !== 'title-quick-sound'));
  await page.click('#title-quick-sound');
  await page.waitForFunction(() => window.__music().track === 'title', null, { timeout: 5000 }).catch(() => {});
  let m = await music();
  check('turning the sound on starts the title theme', m.track === 'title' && m.context === 'running' && theme().length === 1, JSON.stringify(m));
  check('the decoded theme loops the measured 41.3 s from about 8 s in', m.loop && Math.abs(m.loop[1] - m.loop[0] - 41.285) < 0.005 && Math.abs(m.loop[0] - 8.027) < 0.06, JSON.stringify(m.loop));
  check('the theme is a small file', theme()[0]?.bytes < 500 * 1024, `${theme()[0]?.bytes} bytes`);
  await page.keyboard.press('KeyM');
  m = await music();
  check('M on the title screen mutes it', m.track === null && await page.getAttribute('#title-quick-sound', 'aria-pressed') === 'false', JSON.stringify(m));
  await page.keyboard.press('KeyM');
  await page.waitForFunction(() => window.__music().track === 'title', null, { timeout: 5000 }).catch(() => {});
  check('M again brings it back without a second download', (await music()).track === 'title' && theme().length === 1);

  // The choice is kept: a fresh visit starts with the sound on, waiting for a press.
  await page.reload();
  await page.waitForSelector('#title-start', { state: 'visible' });
  m = await music();
  check('a return visit remembers the sound is on but waits for a press', await page.getAttribute('#title-quick-sound', 'aria-pressed') === 'true' && m.context === null, JSON.stringify(m));
  await page.mouse.click(5, 5);
  await page.waitForFunction(() => window.__music().track === 'title', null, { timeout: 5000 }).catch(() => {});
  check('the first press starts the theme', (await music()).track === 'title');
  await page.click('#title-start');
  await page.waitForFunction(() => window.__zorn);
  await page.waitForFunction(() => window.__music().track === 'opening', null, { timeout: 5000 }).catch(() => {});
  m = await music();
  const s = await snap(page);
  check('starting the game swaps the title theme for the opening scene\'s music, sound still on', m.track === 'opening' && m.loop === null && !s.muted && s.phase === 'intro', JSON.stringify(m));
  await page.click('#btn-skip');
  await page.waitForFunction(() => window.__music().track === 'lab', null, { timeout: 5000 }).catch(() => {});
  check('skipping the opening fades its music into Level 1\'s', (await music()).track === 'lab', JSON.stringify(await music()));
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();

  // Level music, with the sound saved on: Levels 1-2 play the lab track, Levels 3-5 the chemistry one, from the
  // first press. The Game Over, results and rush fades are unit-tested (levelMusicFor in tests/music.test.ts).
  for (const [level, want, loopLen] of [[1, 'lab', 46.344], [3, 'chem', 49.641], [6, 'dash', 44.114], [9, 'boss', 33.489]]) {
    const { ctx: lctx, page: lp, log: ll } = await openPage(browser, { width: 1280, height: 800, query: `&level=${level}&nointro`, init: () => localStorage.setItem('zornscience.sound', 'on') });
    await lp.keyboard.press('ArrowRight');
    await lp.waitForFunction((w) => window.__music().track === w, want, { timeout: 5000 }).catch(() => {});
    const lm = await lp.evaluate(() => window.__music());
    check(`Level ${level} plays the ${want} track, looping its measured ${loopLen} s`, lm.track === want && lm.loop && Math.abs(lm.loop[1] - lm.loop[0] - loopLen) < 0.005, JSON.stringify(lm));
    // Music only: the sound effects in sfx/ load with the sound on, whatever the level.
    const files = ll.responses.filter((r) => /\.mp3$/.test(r.url) && !/\/sfx\//.test(r.url)).map((r) => r.url.replace(/.*\//, ''));
    check(`Level ${level} downloads only its own music track`, files.length === 1 && files[0].startsWith(`${want}-theme`), files.join(' '));
    await lctx.close();
  }

  // A cold visit with the sound saved on: a first press that mutes or leaves the title must not download the theme.
  for (const [name, act] of [
    ['M', (p) => p.keyboard.press('KeyM')],
    ['a click on Start', (p) => p.click('#title-start')],
    ['Enter on Start', (p) => p.keyboard.press('Enter')],
  ]) {
    const cold = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await cold.addInitScript(() => localStorage.setItem('zornscience.sound', 'on'));
    const p = await cold.newPage();
    const l = { console: [], failed: [], responses: [] };
    watch(p, l);
    await p.goto(`${PAGE}?debug=1`);
    await p.waitForSelector('#title-start', { state: 'visible' });
    await act(p);
    await sleep(800);
    const fetched = l.responses.filter((r) => /title-theme.*\.mp3$/.test(r.url)).length + (await p.evaluate(() => performance.getEntriesByType('resource').filter((e) => /title-theme/.test(e.name)).length));
    check(`sound saved on, first press is ${name}: the theme is never downloaded`, fetched === 0, `${fetched} requests`);
    await cold.close();
  }
}

// ---- Desktop: opening scene -----------------------------------------------------

async function desktopIntro(browser) {
  const check = checker('desktop intro');
  const { ctx, page, log, go } = await openPage(browser, { width: 1280, height: 800 });
  const F = await levelFacts(page);

  let s = await snap(page);
  check('starts on the opening scene, muted, with nothing simulated', s.phase === 'intro' && s.muted && s.tick === 0 && s.runTicks === 0);
  check('Skip is visible with its icon, and focus stays on the playfield', (await page.isVisible('#btn-skip')) && (await page.isVisible('#btn-skip .skip-icon')) && s.focus === 'game', s.focus);
  check('the opening shows no page-turn hint or Next cue: it turns its own pages', !(await page.isVisible('#scene-hint')) && !(await page.isVisible('#scene-ready')));
  check('the first story caption overlays the artwork', s.caption === F.en.intro1 && await page.locator('#picture > #caption').count() === 1, s.caption);
  check('touch deck is hidden on a keyboard-and-mouse desktop', !(await page.isVisible('#pad-left')));
  await shot(page, 'desktop-intro');

  // The opening turns its own pages as each panel's drawing ends (5.8 s for the first). Presses do nothing.
  const firstHold = await page.evaluate(() => window.__zorn.autoPanelSeconds(window.__zorn.scenes.intro[0]));
  await waitFor(page, (x) => x.scene && x.scene.t > 60 * 4, 9000, 'four seconds of the opening');
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight', { delay: 70 });
  await page.keyboard.press('ArrowUp');
  await sleep(200);
  s = await snap(page);
  check('keys: Space, Right and Jump do not turn the opening\'s page or skip it', s.phase === 'intro' && s.scene.panel === 0 && s.caption === F.en.intro1, `panel ${s.scene && s.scene.panel}`);
  s = await waitFor(page, (x) => x.scene && x.scene.panel === 1, 4000, 'the opening to turn to its second panel');
  check('the first panel turns by itself once its drawing has played', s.caption === F.en.intro2 && s.scene.t >= Math.round(firstHold * 60) && s.scene.t < Math.round(firstHold * 60) + 30, `turned at step ${s.scene.t}, hold ${firstHold} s`);
  await page.keyboard.press('KeyP');
  const p1 = await snap(page);
  await sleep(500);
  const p2 = await snap(page);
  check('keys: P pauses the scene; its timer stops', p1.paused && p1.card === 'pause' && p2.scene.t === p1.scene.t && p2.tick === 0, `scene step ${p1.scene.t} -> ${p2.scene.t}`);
  check('the pause card takes focus on Resume', p1.focus === 'card-button', p1.focus);
  await page.keyboard.press('KeyP');
  s = await snap(page);
  check('resuming gives focus back to the playfield', !s.paused && s.focus === 'game', s.focus);

  // Watch to the end (each panel's clock brought near its end); Jump is held down as the last panel runs out.
  const seen = new Set([0, 1]);
  for (let i = 0; i < 8; i++) {
    s = await turnPage(page);
    if (s.scene) seen.add(s.scene.panel);
  }
  await waitFor(page, (x) => x.scene && x.scene.panel === 9 && x.scene.panelT > 50, 3000, 'the last panel');
  await page.keyboard.down('ArrowUp');
  await sleep(150);
  check('a Jump held on the last panel does not end it', (await snap(page)).phase === 'intro');
  await recStart(page);
  await nearPanelEnd(page);
  const natural = await waitFor(page, (x) => x.phase === 'play', 3000, 'the last panel to run out and play to start');
  await sleep(450);
  const held = await snap(page);
  const rows = await recStop(page);
  const playRows = rows.filter((r) => r.phase === 'play');
  check('watched to the end: ten panels, then play starts by itself', seen.size === 10 && natural.phase === 'play', `panels seen: ${[...seen].join(',')}`);
  check('a Jump held across the scene boundary does not make the player jump', held.jumpHeld && playRows.length > 10 && playRows.every((r) => r.grounded), `${playRows.length} frames watched`);
  await page.keyboard.up('ArrowUp');
  await sleep(60);
  await page.keyboard.down('ArrowUp');
  const air = await waitFor(page, (x) => !x.grounded, 1000, 'a jump').catch(() => null);
  await page.keyboard.up('ArrowUp');
  check('releasing and pressing Jump again jumps', !!air);
  check('in play, the caption stays over the picture as a banner, hidden while there is nothing to say', await page.locator('#picture > #caption.play.empty').count() === 1 && !(await page.isVisible('#caption')));
  check('the level clock did not run during the scene', natural.runTicks === 0 && natural.tick < 20, `tick ${natural.tick}, run clock ${natural.runTicks}`);
  check('after the scene, Skip is gone and focus is on the playfield', !(await page.isVisible('#btn-skip')) && natural.focus === 'game', natural.focus);
  const start = (x) => ({ lives: x.lives, score: x.score, atomCount: x.atomCount, checkpoint: x.checkpoint, goggles: x.goggles.worn, coffee: x.coffee.timer, at: Math.round(x.x) });
  const naturalStart = JSON.stringify(start(natural));

  // Skipped with the mouse.
  await go();
  await sleep(300);
  await page.click('#btn-skip');
  s = await snap(page);
  check('mouse: Skip starts play at once', s.phase === 'play' && s.runTicks === 0 && s.tick < 60 && s.focus === 'game', `tick ${s.tick}, focus ${s.focus}`);
  check('skipped and read openings start the level identically', JSON.stringify(start(s)) === naturalStart, `${JSON.stringify(start(s))} vs ${naturalStart}`);

  // Presses never turn the opening's page.
  await go();
  await sleep(1000);
  await page.keyboard.press('ArrowRight', { delay: 70 });
  s = await snap(page);
  check('keys: Right does not turn the opening\'s page', s.phase === 'intro' && s.scene.panel === 0 && s.caption === F.en.intro1, `panel ${s.scene && s.scene.panel}`);

  // Space with the Skip button focused (reached with the keyboard) presses Skip.
  await page.focus('#btn-skip');
  await page.keyboard.press('Space');
  await sleep(200);
  s = await snap(page);
  check('keys: Space on a focused Skip button skips and does not jump', s.phase === 'play' && s.grounded && s.focus === 'game', `phase ${s.phase}, focus ${s.focus}`);

  // ?nointro goes straight to play.
  await go('&nointro');
  s = await snap(page);
  check('?nointro starts in play', s.phase === 'play' && !(await page.isVisible('#btn-skip')));

  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();
}

// ---- Desktop: rules seen through the page ---------------------------------------

async function desktopRules(browser) {
  const check = checker('desktop rules');
  const { ctx, page, log, go } = await openPage(browser, { width: 1280, height: 800, query: '&nointro' });
  const F = await levelFacts(page);
  let s = await snap(page);
  check('HUD shows score, atoms and three extra lives', s.hud.score === '0' && s.hud.atoms === '0' && s.hud.lives === '3' && s.hud.time === '0:00.0', JSON.stringify(s.hud));
  // Nick, Dec 16: at 1280 and 1440 wide the Goggles and challenge chips slid under a centred logo.
  // Below 1760 px the logo takes its own column beside the buttons; the status and its chips stop short of it.
  const logoBox = () => page.evaluate(() => {
    const box = (id) => document.getElementById(id).getBoundingClientRect();
    for (const id of ['chip-goggles', 'chip-latch']) {
      const c = document.getElementById(id);
      c.hidden = false;
      c.textContent = id === 'chip-goggles' ? 'Gafas de seguridad' : 'Interruptores HDMI 1/3';
    }
    const l = box('logo');
    const c = box('game');
    const chips = ['chip-goggles', 'chip-latch'].map((id) => box(id).right);
    const out = { shown: l.width > 0 && getComputedStyle(document.getElementById('logo')).display !== 'none', bottom: l.bottom, top: c.top, left: l.left, chipsRight: Math.max(...chips), statusRight: box('status').right, mid: l.x + l.width / 2, canvasMid: c.x + c.width / 2 };
    for (const id of ['chip-goggles', 'chip-latch']) document.getElementById(id).hidden = true;
    return out;
  });
  let logo = await logoBox();
  check('1280 wide: the ZornScience logo sits above the playfield, clear of the status and two long chips', logo.shown && logo.bottom <= logo.top + 0.5 && logo.chipsRight <= logo.left && logo.statusRight <= logo.left + 0.5, JSON.stringify(logo));
  await page.setViewportSize({ width: 1440, height: 900 });
  await sleep(150);
  logo = await logoBox();
  check('1440 wide: the logo is still clear of the chips', logo.shown && logo.chipsRight <= logo.left && logo.statusRight <= logo.left + 0.5, JSON.stringify(logo));
  await page.setViewportSize({ width: 1920, height: 1080 });
  await sleep(150);
  logo = await logoBox();
  check('1920 wide: the logo is centred over the playfield, clear of the chips', logo.shown && Math.abs(logo.mid - logo.canvasMid) < 2 && logo.chipsRight <= logo.left, JSON.stringify(logo));
  await page.setViewportSize({ width: 1280, height: 800 });
  await sleep(150);
  check('a mouse-and-keyboard screen shows no touch pads', !(await page.isVisible('#pad-jump')) && !(await page.isVisible('#pad-left')));
  check('play opens with nothing in the caption banner: no hints during play', s.caption === '' && !(await page.isVisible('#caption')), s.caption);

  // Toolbar from the keyboard.
  const order = [];
  // Starting the game puts focus on the playfield, which comes after the toolbar: Shift+Tab is the way back to it.
  // (Tab forward from the playfield leaves the page, and leaving the page pauses.)
  const startFocus = await page.evaluate(() => document.activeElement && document.activeElement.id);
  await page.keyboard.press('Shift+Tab');
  const toolbarEnd = await page.evaluate(() => document.activeElement && document.activeElement.id);
  check('starting the game puts focus on the playfield, and Shift+Tab from it reaches the toolbar', startFocus === 'game' && toolbarEnd === 'btn-mute' && !(await snap(page)).paused, `${startFocus}, then ${toolbarEnd}`);
  await page.focus('#btn-pause');
  order.push('btn-pause');
  await page.keyboard.press('Tab');
  order.push(await page.evaluate(() => document.activeElement && document.activeElement.id));
  check('the toolbar is Pause then Mute, as symbols with spoken names', order.join(',') === 'btn-pause,btn-mute' && (await page.getAttribute('#btn-pause', 'aria-label')) === F.en.pause && (await page.textContent('#btn-pause')).trim() === '' && !!(await page.getAttribute('#btn-mute', 'aria-label')), order.join(','));
  check('no Restart or language button in the toolbar', !(await page.$('#btn-restart')) && !(await page.$('#btn-lang')));
  await page.focus('#btn-mute');
  await page.keyboard.press('Space');
  s = await snap(page);
  check('keys: Space on Mute turns sound on and does not jump', s.muted === false && s.grounded && s.runTicks === 0);
  await page.keyboard.press('Enter');
  check('keys: Enter on Mute mutes again', (await snap(page)).muted === true);
  await page.evaluate(() => document.getElementById('game').focus());

  // The pause card is modal: Tab in either direction cannot reach the toolbar behind it.
  await page.keyboard.press('KeyP');
  s = await snap(page);
  const pausedAt = { attempt: s.attempt, tick: s.tick };
  const pauseText = await page.textContent('#card-body');
  check('the pause card says the objective and how far along it is', pauseText.includes(F.en.goalHdmi) && /Done: \d of 3\.|Done! Now/.test(pauseText), pauseText);
  let tabs = await tabBothWays(page);
  check('pause card: Tab and Shift+Tab stay on Resume', s.paused && s.focus === 'card-button' && tabs.stays, tabs.seen);
  check('pause card: the toolbar and playfield behind it are inert and cannot take focus', tabs.inert && tabs.reachable.length === 0, `focusable behind the card: ${tabs.reachable.join(',') || 'none'}`);
  // The card's buttons are Resume and Restart: Tab goes to Restart, Shift+Tab comes back to Resume.
  await page.keyboard.press('Tab');
  const onRestart = (await snap(page)).focus;
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  s = await snap(page);
  check('the pause card offers Restart beside Resume', onRestart === 'card-back' && (await page.textContent('#card-back')) === F.en.restart, onRestart);
  check('Tab, Shift+Tab, then Enter resumes; it does not restart', !s.paused && s.attempt === pausedAt.attempt && s.tick >= pausedAt.tick && s.card === null);
  check('opened from the playfield, focus goes back to the playfield', s.focus === 'game' && !s.behindInert, s.focus);
  await page.focus('#btn-pause');
  await page.keyboard.press('Enter');
  s = await snap(page);
  tabs = await tabBothWays(page);
  check('opened from the Pause button by keyboard: focus moves to Resume and stays there', s.paused && s.focus === 'card-button' && tabs.stays && tabs.reachable.length === 0, tabs.seen);
  await page.keyboard.press('Enter');
  s = await snap(page);
  check('closing gives focus back to the Pause button, and the toolbar works again', !s.paused && s.focus === 'btn-pause' && !s.behindInert, s.focus);
  await page.keyboard.press('Tab');
  check('Tab moves along the toolbar again after the card closes', (await snap(page)).focus === 'btn-mute');
  await page.evaluate(() => document.getElementById('game').focus());

  // Movement keys.
  await page.keyboard.down('KeyD');
  await sleep(150);
  s = await snap(page);
  check('keys: D moves right', s.dir === 1 && s.vx > 0);
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyA');
  await sleep(80);
  check('keys: A moves left', (await snap(page)).dir === -1);
  await page.keyboard.up('KeyA');
  for (const key of ['Space', 'KeyW', 'ArrowUp']) {
    await waitFor(page, (x) => x.grounded, 2000, 'landing');
    await page.keyboard.down(key);
    const up = await waitFor(page, (x) => !x.grounded, 800, key).catch(() => null);
    await page.keyboard.up(key);
    check(`keys: ${key} jumps`, !!up);
  }
  await waitFor(page, (x) => x.grounded, 2000, 'landing');

  // Backtracking for an atom that was passed.
  await page.keyboard.press('KeyR');
  await place(page, F.secondAtom.x / 16 + 4, F.floorY);
  await settle(page); // the camera has stopped moving on the new spot
  const cam0 = (await snap(page)).cameraX;
  await page.keyboard.down('ArrowLeft');
  const under = await waitFor(page, (x) => x.x + F.w / 2 - F.secondAtom.x <= 20, 4000, 'walking back under the atom');
  await page.keyboard.down('Space');
  await sleep(40);
  await page.keyboard.up('Space');
  s = await waitFor(page, (x) => x.atomCount === 1 || x.x + F.w / 2 < F.secondAtom.x - 60, 3000, 'the hop for the atom');
  await page.keyboard.up('ArrowLeft');
  s = await snap(page);
  check('keys: walking back left works and the camera follows', under.x < F.secondAtom.x + 64 && s.cameraX < cam0, `camera ${cam0.toFixed(0)} -> ${s.cameraX.toFixed(0)}`);
  check('an atom passed earlier can still be collected: 100 points, HUD updates', s.atomCount === 1 && s.score === 100 && s.atoms[1] === true && s.hud.score === '100' && s.hud.atoms === '1', JSON.stringify(s.hud));

  // Entrance respawn, with a direction held and a Jump pressed during the pause.
  await page.keyboard.press('KeyR');
  await recStart(page);
  s = await wipeoutOnVent(page, F);
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('Space');
  await sleep(50);
  await page.keyboard.up('Space');
  await waitFor(page, (x) => x.mode === 'play', 2000, 'the respawn');
  await sleep(400);
  let rows = await recStop(page);
  await page.keyboard.up('ArrowRight');
  let hitAt = rows.find((r) => r.mode === 'hit');
  let backIndex = rows.findIndex((r) => hitAt && r.tick > hitAt.tick && r.mode === 'play');
  let back = rows[backIndex];
  let after = rows.slice(backIndex, backIndex + 15);
  check('an unshielded hit spends one extra life', s.lives === 2 && s.wipeouts === 1, `lives ${s.lives}`);
  check('before the checkpoint, the respawn is at the lab entrance', !!back && Math.abs(back.x + F.w / 2 - F.spawnX) <= 24, back ? `x ${back.x.toFixed(0)}, entrance ${F.spawnX}` : 'no respawn seen');
  check('control returns within 0.65 s of the hit', !!back && back.tick - hitAt.tick <= 39, back ? secs(back.tick - hitAt.tick) : '');
  check('the direction still held moves the player right away', after.length > 5 && after[after.length - 1].x > after[0].x + 4);
  check('the Jump pressed during the pause was discarded', after.length > 5 && after.every((r) => r.grounded));
  s = await snap(page);
  check('the wipeout shows in the HUD, with no caption', s.hud.lives === '2' && s.caption === '', `${s.hud.lives} / ${s.caption}`);

  // Checkpoint, then a respawn at the checkpoint.
  await place(page, F.checkpointX / 16 - 2, F.floorY);
  await page.keyboard.down('ArrowRight');
  s = await waitFor(page, (x) => x.checkpoint, 3000, 'the attendance station');
  await page.keyboard.up('ArrowRight');
  await sleep(60);
  s = await snap(page);
  check('keys: walking through the attendance station stamps PRESENT, with no caption', s.checkpoint && s.caption === '', s.caption);
  await shot(page, 'desktop-checkpoint');
  await recStart(page);
  s = await wipeoutOnVent(page, F);
  await waitFor(page, (x) => x.mode === 'play', 2000, 'the respawn');
  await sleep(80);
  rows = await recStop(page);
  hitAt = rows.find((r) => r.mode === 'hit');
  back = rows.find((r) => hitAt && r.tick > hitAt.tick && r.mode === 'play');
  check('after the checkpoint, the respawn is at the checkpoint', !!back && Math.abs(back.x + F.w / 2 - F.checkpointSpawnX) <= 24 && s.lives === 1, back ? `x ${back.x.toFixed(0)}, checkpoint ${F.checkpointSpawnX}, lives ${s.lives}` : 'no respawn seen');

  // Third and fourth wipeouts: zero reserves, then Game Over.
  s = await wipeoutOnVent(page, F);
  check('third wipeout leaves zero extra lives and still respawns', s.lives === 0 && s.mode !== 'gameover');
  await waitFor(page, (x) => x.mode === 'play', 2000, 'the respawn');
  await armEarlyCardPress(page);
  s = await wipeoutOnVent(page, F);
  check('fourth wipeout with no atoms (so no bonus lives) is Game Over', s.mode === 'gameover' && s.atomCount === 0 && s.wipeouts === 4, `mode ${s.mode}, wipeouts ${s.wipeouts}`);
  s = await waitFor(page, (x) => x.card === 'gameover', 2000, 'the Game Over card');
  check('the last wipeout is captioned as Game Over, not as a life spent', s.caption === F.en.toastGameOver && s.hud.lives === '0', s.caption);
  // Nick, Dec 20: out of lives is a GAME OVER screen, then the title screen.
  check('GAME OVER screen appears with the score and focus on Title Screen', (await page.textContent('#card-title')) === F.en.gameOverTitle && (await page.textContent('#card-button')) === F.en.gameOverToTitle && s.focus === 'card-button' && (await page.textContent('.gameover-score b')) === s.hud.score && await page.evaluate(() => document.getElementById('overlay').classList.contains('gameover')));
  check('a tester launch (no save) points to New Game, not Continue', (await page.textContent('#card-body')).includes(F.en.gameOverNewGame));
  await shot(page, 'desktop-gameover');
  tabs = await tabBothWays(page);
  check('GAME OVER screen: Tab and Shift+Tab stay on Title Screen; nothing behind is focusable', tabs.stays && tabs.inert && tabs.reachable.length === 0, tabs.seen);
  let earlyCard = await earlyCardPressIgnored(page, 'gameover');
  check('a press in the first half second of the GAME OVER screen does nothing (dispatched click on its first frame)', earlyCard.ok, earlyCard.detail);
  await waitFor(page, (x) => x.cardAgeMs > 520, 3000, 'the card lockout to pass');
  await page.keyboard.press('KeyR');
  s = await snap(page);
  check('R does not retry from the GAME OVER screen', s.card === 'gameover' && s.phase === 'gameover');
  await page.keyboard.press('Enter');
  await page.waitForSelector('#title-start', { state: 'visible', timeout: 3000 });
  check('keys: Title Screen goes back to the title screen', (await page.isVisible('#title-start')) && !(await page.isVisible('#overlay')) && !(await page.isVisible('#game')));
  // On its own: the screen goes back to the title after a few seconds.
  await go();
  await page.evaluate(() => { window.__zorn.game.sim.lives = 0; });
  s = await wipeoutOnVent(page, F);
  s = await waitFor(page, (x) => x.card === 'gameover', 2500, 'the GAME OVER screen');
  await page.waitForSelector('#title-start', { state: 'visible', timeout: 9000 }).catch(() => {});
  check('left alone, the GAME OVER screen goes back to the title within 7 s', await page.isVisible('#title-start'));
  await go();

  // Goggles, Coffee, pause and hidden tab, protected contact, expiry, shield.
  await place(page, F.gogglesTile, F.gogglesFeet);
  s = await waitFor(page, (x) => x.goggles.worn, 1500, 'the goggles');
  await sleep(60);
  check('picking up the Safety Goggles shows the chip', (await page.isVisible('#chip-goggles')) && (await page.textContent('#chip-goggles')) === F.en.hudGoggles);
  await place(page, F.coffeeTile, F.coffeeFeet);
  s = await waitFor(page, (x) => x.coffee.timer > 0, 1500, 'the Coffee');
  await sleep(60);
  const chip = await page.textContent('#chip-coffee');
  check('Coffee starts a 6 second countdown shown in the HUD', s.coffee.timer > 320 && s.coffee.available === false && /Coffee [56] s/.test(chip), `timer ${s.coffee.timer} steps, chip "${chip}"`);
  await shot(page, 'desktop-coffee');
  await page.keyboard.press('KeyP');
  const q1 = await snap(page);
  await sleep(2800); // longer than a caption lasts
  const q2 = await snap(page);
  check('paused: the caption showing is not used up behind the pause card', !q1.toast || (q2.toast && q2.caption === q1.caption), `"${q1.caption}" -> "${q2.caption}"`);
  check('paused: Coffee countdown, level clock and hazards all stop', q1.paused && q2.coffee.timer === q1.coffee.timer && q2.runTicks === q1.runTicks && q2.tick === q1.tick && JSON.stringify(q2.vents) === JSON.stringify(q1.vents), `coffee ${q1.coffee.timer} -> ${q2.coffee.timer}`);
  await page.keyboard.press('KeyP');
  await sleep(100);
  await setHidden(page, true);
  const h1 = await snap(page);
  await sleep(900);
  await setHidden(page, false);
  await sleep(300);
  const h2 = await snap(page);
  check('hidden tab (dispatched visibilitychange): paused, and the hidden time does not count', h1.paused && h2.paused && h2.coffee.timer === h1.coffee.timer && h2.runTicks === h1.runTicks, `coffee ${h1.coffee.timer} -> ${h2.coffee.timer}`);
  await page.evaluate(() => window.__zorn.resetMaxSteps());
  await page.keyboard.press('KeyP');
  await sleep(250);
  s = await snap(page);
  // Measured on the page's own clock, so a slow machine does not look like a burst.
  const resumedMs = s.nowMs - h2.nowMs;
  check('resuming runs at normal pace, with no catch-up burst', !s.paused && s.tick > h2.tick && s.tick - h2.tick <= stepsIn(resumedMs, 3) && s.maxStepsInFrame <= 3, `${s.tick - h2.tick} steps in at most ${resumedMs.toFixed(0)} ms, max ${s.maxStepsInFrame} in a frame`);

  await place(page, F.ventTile, F.floorY);
  s = await waitFor(page, (x) => !x.goggles.worn || x.coffee.timer === 0, 9000, 'the plume during Coffee');
  await place(page, 10, F.floorY);
  check('Coffee does not protect: the plume knocks the goggles off while it lasts, and no life is lost', s.coffee.timer > 0 && !s.goggles.worn && s.shieldTimer > 0 && s.lives === 3 && s.wipeouts === 0, `coffee ${s.coffee.timer}, recovery ${s.shieldTimer}, lives ${s.lives}`);
  await sleep(80);
  s = await snap(page);
  check('the shielded hit is not captioned: the chip says Recovering', s.caption === '' && (await page.textContent('#chip-goggles')) === F.en.hudShield, s.caption);
  s = await waitFor(page, (x) => x.coffee.timer === 0, 10000, 'the Coffee to run out');
  check('Coffee runs out', s.coffee.timer === 0 && s.lives === 3);
  await place(page, F.coffeeTile, F.coffeeFeet);
  await sleep(500);
  s = await snap(page);
  check('no second mug when going back to the shelf', s.coffee.timer === 0 && s.coffee.available === false);
  await waitFor(page, (x) => x.shieldTimer === 0, 3000, 'recovery to end');
  {
    // Nick, Dec 12: the Coffee shows as a glow around him, not a mug and pips over his head.
    // Paused, the same frame is drawn with and without the Coffee and the two are compared.
    await place(page, 10, F.floorY);
    await sleep(400);
    await page.keyboard.press('KeyP');
    const z = await snap(page);
    const zx = Math.round(z.x) - 16, zy = Math.round(z.y) - 40, bw = F.w + 32, bh = F.h + 48;
    const setCoffee = (t) => page.evaluate((v) => { const sim = window.__zorn.game.sim; const was = sim.coffee.timer; sim.coffee.timer = v; return was; }, t);
    const kept = await setCoffee(300);
    await sleep(100);
    const lit = await blockAt(page, zx, zy, bw, bh);
    await shot(page, 'desktop-coffee-glow');
    await setCoffee(0);
    await sleep(100);
    const plain = await blockAt(page, zx, zy, bw, bh);
    await setCoffee(kept);
    await page.keyboard.press('KeyP');
    let ring = 0, overHead = 0;
    for (let i = 0; i < lit.length; i++) {
      if (lit[i] === plain[i]) continue;
      const row = Math.floor(i / bw);
      if (row < 40 - 8) overHead++; // more than 8 px above the top of his box: where the mug and pips were
      else ring++;
    }
    check('Coffee: a glow is drawn around Zorn while it lasts', ring >= 60, `${ring} px change around him`);
    check('Coffee: no mug or timer pips over his head', overHead === 0, `${overHead} px change above his head`);
  }
  s = await wipeoutOnVent(page, F);
  await waitFor(page, (x) => x.mode === 'play', 2000, 'the respawn');
  s = await snap(page);
  check('after a respawn the goggles pickup is back, the mug is not', s.lives === 2 && s.goggles.available.every(Boolean) && !s.goggles.worn && s.coffee.available === false, JSON.stringify({ goggles: s.goggles, coffee: s.coffee }));
  await restartFromPause(page, 'click');
  s = await snap(page);
  check('mouse: Pause, then Restart on the pause card, is a new attempt with the mug back; the card closes', s.coffee.available && s.lives === 3 && s.runTicks < 5 && s.card === null && !s.paused && s.focus !== 'card-back', `focus "${s.focus}"`);

  // Exit with zero atoms, holding Jump through the door.
  await place(page, F.exitTile - 3, F.floorY);
  await sleep(100);
  // On the first frame of the exit scene, press the Skip button from inside
  // the page (a dispatched click, so the timing does not depend on this script).
  await page.evaluate(() => {
    window.__early = null;
    const loop = () => {
      const g = window.__zorn.game;
      if (g.phase !== 'outro') return requestAnimationFrame(loop);
      const skip = document.getElementById('btn-skip');
      const before = { t: g.scene.t, focused: document.activeElement === skip };
      skip.click();
      window.__early = { ...before, phaseAfter: g.phase };
    };
    requestAnimationFrame(loop);
  });
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('KeyW');
  const atExit = await waitFor(page, (x) => x.phase === 'outro', 4000, 'the exit');
  const early = await page.evaluate(() => window.__early);
  check('Skip does not take focus as the exit scene starts, and a press on it in the first quarter second is ignored (dispatched click)', !!early && !early.focused && early.t <= 15 && early.phaseAfter === 'outro', JSON.stringify(early));
  check('keys: the exit works with zero atoms', atExit.result && atExit.result.atoms === 0 && atExit.result.score === 0 && atExit.clearsRecorded === 1);
  check('the clear is recorded before the exit scene plays', atExit.outcome !== null && (await page.evaluate((k) => localStorage.getItem(k), BEST_KEY)) !== null);
  await sleep(700);
  s = await snap(page);
  check('Jump and Right still held from play do not skip or advance the exit scene', s.phase === 'outro' && s.scene.panel === 0, `phase ${s.phase}`);
  check('early clear: the bell rings at the exit and the first exit caption carries the bell cue', s.bellRung && s.bellIcon && s.caption === `${F.en.toastBell} ${F.en.outro1}`, s.caption);
  await shot(page, 'desktop-outro');
  await page.keyboard.up('KeyW');
  await page.keyboard.up('ArrowRight');
  await sleep(80);
  await page.keyboard.press('ArrowRight', { delay: 70 });
  s = await snap(page);
  check('keys: a fresh Right shows the next exit panel', s.phase === 'outro' && s.scene.panel === 1);
  await sleep(60);
  s = await snap(page);
  check('the bell cue is gone on the second exit panel', !s.bellIcon && s.caption === F.en.outro2, s.caption);
  await waitFor(page, (x) => x.scene && x.scene.panelT > 50, 3000, 'the second panel to take a press');
  await page.keyboard.press('KeyW');
  s = await waitFor(page, (x) => x.scene && x.scene.panel === 2, 1500, 'the third panel');
  check('keys: a fresh Jump turns to the last exit panel', s.phase === 'outro' && s.caption === F.en.outro3, s.caption);
  await waitFor(page, (x) => x.scene && x.scene.panelT > 50, 3000, 'the last panel to take a press');
  await armEarlyCardPress(page);
  await page.keyboard.press('KeyW');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'the results card');
  check('keys: a fresh Jump on the last panel goes to the results card; with a level after this one, Next level has focus and Replay comes second', s.phase === 'results' && s.focus === 'card-next' && s.cardButtons.join() === 'card-next,card-button', `${s.focus}; ${s.cardButtons.join()}`);
  earlyCard = await earlyCardPressIgnored(page, 'results');
  check('a press in the first half second of the results card does nothing (dispatched click on its first frame)', earlyCard.ok, earlyCard.detail);
  check('reading the scene changed nothing: same result, counted once', sameResult(s.result, atExit.result) && s.clearsRecorded === 1);
  const body = await page.textContent('#card-body');
  check('results card: just the atoms and the score (Atoms 0/40), then Replay', (await page.textContent('#card-title')) === F.en.resultsTitle && body.includes(`0/${F.total}`) && body.includes(F.en.resultsScore) && !body.includes(F.en.resultsTime) && !body.includes(F.en.resultsWipeouts) && !body.includes(F.en.resultsNext) && !body.includes(F.en.resultsGoldHint) && (await page.textContent('#card-button')) === F.en.replay, body);
  check('no Gold Lab Stamp below 40 atoms', !(await page.$('#card-body .stamp')));
  tabs = await tabBothWays(page);
  check('results card: Tab and Shift+Tab move between Next level and Replay only; nothing behind is focusable', tabs.stays && tabs.seen.includes('card-next') && tabs.seen.includes('card-button') && tabs.inert && tabs.reachable.length === 0, tabs.seen);
  await sleep(600);
  await page.click('#card-button');
  s = await snap(page);
  check('mouse: Replay is a fresh run from the entrance', s.phase === 'play' && s.lives === 3 && s.atomCount === 0 && s.runTicks < 5 && !s.checkpoint && s.focus === 'game', s.focus);

  // Late clear: the bell rings at its time limit, its caption clears, then the exit.
  await page.keyboard.down('ArrowRight');
  await waitFor(page, (x) => x.runTicks > 5, 2000, 'the clock to start');
  await page.keyboard.up('ArrowRight');
  // The clock is moved to just before 1:50 with the inspection hook; the bell itself is the game's own.
  await page.evaluate((t) => { window.__zorn.game.sim.run.ticks = t - 30; }, F.bellTicks);
  s = await waitFor(page, (x) => x.bellRung, 3000, 'the 1:50 bell');
  await sleep(80);
  s = await snap(page);
  check('late clear: at 1:50 the bell is captioned once, with its icon, during play', s.phase === 'play' && s.toast && s.bellIcon && s.caption === F.en.toastBell, s.caption);
  await waitFor(page, (x) => !x.toast, 5000, 'the bell caption to clear');
  await place(page, F.exitTile - 2, F.floorY);
  await page.keyboard.down('ArrowRight');
  s = await waitFor(page, (x) => x.phase === 'outro', 4000, 'the exit');
  await page.keyboard.up('ArrowRight');
  await sleep(120);
  s = await snap(page);
  check('late clear: the exit scene does not announce the bell a second time', s.phase === 'outro' && s.scene.panel === 0 && !s.bellIcon && s.caption === F.en.outro1 && !/bell/i.test(s.caption), s.caption);
  await shot(page, 'desktop-outro-late');
  await pastLockout(page);
  await page.click('#btn-skip');
  await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  await sleep(600);
  await page.click('#card-button');

  // A long stall is not caught up.
  await page.evaluate(() => window.__zorn.resetMaxSteps());
  const before = await snap(page);
  await page.evaluate(() => {
    const end = performance.now() + 1500;
    while (performance.now() < end) { /* block the page */ }
  });
  await sleep(100);
  s = await snap(page);
  // Steps allowed: the time outside the stall on the page's own clock, plus a
  // few for the stall itself. Catching up would add about 90.
  const outsideStallMs = s.nowMs - before.nowMs - 1500;
  check('a 1.5 s stall is not caught up', s.tick - before.tick <= stepsIn(outsideStallMs, 12) && s.maxStepsInFrame <= 6, `${s.tick - before.tick} steps with ${outsideStallMs.toFixed(0)} ms outside the stall, max ${s.maxStepsInFrame} in one frame`);

  // English only: an old ?lang=es link still opens in English.
  await page.goto(`${PAGE}?debug=1&nostagecard&allscenes&nointro&` + 'lang=es', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__zorn);
  check('?lang=es is ignored: the page stays English', (await snap(page)).lang === 'en' && (await page.evaluate(() => document.documentElement.lang)) === 'en' && (await page.getAttribute('#btn-pause', 'aria-label')) === F.en.pause);

  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();
}

// ---- Desktop: three full clears with the keyboard bot ---------------------------

async function desktopClears(browser) {
  const check = checker('desktop clears');
  const { ctx, page, log, go } = await openPage(browser, { width: 1280, height: 800, query: '&nointro' });
  const F = await levelFacts(page);
  const times = [];

  // Zero atoms, exit scene watched to the end.
  let want = await dryRun(page, 'zero');
  let run = await botToExit(page, 'zero', 'keys');
  await recStart(page);
  await readOut(page);
  let s = await waitFor(page, (x) => x.card === 'results', 3000, 'the exit scene to be read to its end');
  let rows = await recStop(page);
  const sceneRows = rows.filter((r) => r.phase === 'outro');
  check('bot, keys: zero-atom clear', run.atExit.phase === 'outro' && s.result.atoms === 0 && s.result.score === 0 && s.result.wipeouts === 0, `${secs(s.result.timeTicks)}, with the Coffee`);
  check('the real run matches the same route simulated without a page', s.result.timeTicks === want.timeTicks && s.result.atoms === want.atoms && s.result.livesLeft === want.lives, `${s.result.timeTicks} vs ${want.timeTicks} steps`);
  const lastSceneStep = Math.max(...sceneRows.map((r) => r.sceneT));
  check('exit scene read to the end: three panels, each turned by a press after its hold', lastSceneStep >= 3 * 48 && sceneRows.length > 50, `scene step ${lastSceneStep}, ${sceneRows.length} frames`);
  check('nothing is simulated during the exit scene', sceneRows.every((r) => r.tick === sceneRows[0].tick));
  check('reading changed nothing: same result, counted once', sameResult(s.result, run.atExit.result) && s.clearsRecorded === 1);
  times.push(s.result.timeTicks);
  await sleep(600);
  await page.keyboard.press('Tab'); // from Next level to Replay
  await page.keyboard.press('Enter');
  s = await snap(page);
  check('keys: Replay from the results card starts a separate run', s.phase === 'play' && s.attempt === run.atExit.attempt + 1 && s.lives === 3 && s.score === 0 && s.runTicks < 5);

  // Main route, exit scene skipped with the mouse.
  want = await dryRun(page, 'main');
  run = await botToExit(page, 'main', 'keys');
  await pastLockout(page);
  await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  check('bot, keys: main-route clear with 25 atoms for 2,500', s.result.atoms === 25 && s.result.score === 2500 && s.result.wipeouts === 0 && s.result.livesLeft === 3, `${secs(s.result.timeTicks)}, no Coffee, ${s.result.livesLeft} extra lives`);
  check('main route matches the page-free simulation', s.result.timeTicks === want.timeTicks && s.result.atoms === want.atoms, `${s.result.timeTicks} vs ${want.timeTicks} steps`);
  check('mouse: Skip on the exit scene keeps the same result, counted once', sameResult(s.result, run.atExit.result) && s.clearsRecorded === 2);
  times.push(s.result.timeTicks);
  await sleep(600);
  await page.click('#card-button');

  // All 40, exit scene skipped with the keyboard on the Skip button.
  want = await dryRun(page, 'all');
  await page.evaluate(() => window.__zorn.resetMaxSteps());
  run = await botToExit(page, 'all', 'keys');
  const ladder = run.rows.filter((r) => r.phase === 'play');
  check('extra lives: none from one level’s 40 atoms (it takes 100), every frame of the run', ladder.length > 500 && ladder.every((r) => r.lives === 3), `${ladder.length} frames`);
  check('no frame ran a burst of steps during the run', run.atExit.maxStepsInFrame <= 6, `max ${run.atExit.maxStepsInFrame} steps in one frame`);
  await pastLockout(page);
  await page.focus('#btn-skip'); // reached with the keyboard; Skip never takes focus by itself
  await page.keyboard.press('Space');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  check('bot, keys: 40/40 clear worth 4,000', s.result.atoms === 40 && s.result.score === 4000 && s.result.gold && s.result.livesLeft === 3, `${secs(s.result.timeTicks)}, ${s.result.livesLeft} extra lives`);
  check('40/40 matches the page-free simulation', s.result.timeTicks === want.timeTicks && s.result.score === want.score, `${s.result.timeTicks} vs ${want.timeTicks} steps`);
  check('keys: Space on the Skip button keeps the same result, counted once', sameResult(s.result, run.atExit.result) && s.clearsRecorded === 3);
  const body = await page.textContent('#card-body');
  check('results card shows the Gold Lab Stamp, 4,000 and 40/40', !!(await page.$('#card-body .stamp')) && body.includes(F.en.resultsGold) && body.includes('4,000') && body.includes('40/40'));
  times.push(s.result.timeTicks);
  await shot(page, 'desktop-results-gold');

  const stored = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), BEST_KEY));
  check('bests on the device keep the best score, atoms and time separately', stored.score === 4000 && stored.atoms === 40 && stored.timeTicks === Math.min(...times) && s.outcome.persistent, JSON.stringify(stored));

  // Bests survive a reload.
  await go('&nointro');
  await place(page, F.exitTile - 2, F.floorY);
  await page.keyboard.down('ArrowRight');
  await waitFor(page, (x) => x.phase === 'outro', 4000, 'the exit');
  await page.keyboard.up('ArrowRight');
  await pastLockout(page);
  await page.click('#btn-skip');
  await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  s = await snap(page);
  check('after a reload, a weaker run keeps the saved best score and atoms (no longer shown on the card)', s.outcome.bests.score === 4000 && s.outcome.bests.atoms === 40 && !(await page.textContent('#card-body')).includes(F.en.resultsBest), JSON.stringify(s.outcome.bests));

  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();
}

// ---- Storage blocked ------------------------------------------------------------

async function storageBlocked(browser) {
  const check = checker('storage blocked');
  const init = () => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('The operation is insecure.', 'SecurityError');
      },
    });
  };
  const { ctx, page, log } = await openPage(browser, { width: 1280, height: 800, query: '&nointro', init });
  const F = await levelFacts(page);
  let s = await snap(page);
  check('the game starts with local storage throwing', s.phase === 'play' && s.storage === false);
  for (let n = 1; n <= 2; n++) {
    await place(page, F.exitTile - 2, F.floorY);
    await page.keyboard.down('ArrowRight');
    await waitFor(page, (x) => x.phase === 'outro', 4000, 'the exit');
    await page.keyboard.up('ArrowRight');
    await pastLockout(page);
    await page.click('#btn-skip');
    s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
    check(`clear ${n} completes; bests are kept for this visit only`, s.result !== null && s.outcome.persistent === false);
    if (n === 1) {
      check('the first clear is a best so far, marked new', s.outcome.isNew.time && s.outcome.bests.timeTicks === s.result.timeTicks, JSON.stringify(s.outcome));
      await shot(page, 'storage-blocked-results');
    } else {
      check('a slower second clear keeps the first clear\'s time as the best so far', !s.outcome.isNew.time && s.outcome.bests.timeTicks < s.result.timeTicks, JSON.stringify(s.outcome));
      for (const [w, h] of [[320, 568], [360, 740], [740, 360]]) {
        await page.setViewportSize({ width: w, height: h });
        for (const lang of ['en']) {
          const z = await snap(page);
          const cg = await cardGeometry(page);
          check(`${w} x ${h}, ${lang}: the results card fits without scrolling`, z.lang === lang && cardReachable(cg), `card ${cg.card.y.toFixed(0)}..${cg.card.bottom.toFixed(0)} of ${cg.vh}, scrolls ${cg.scrolls}`);
        }
      }
      await page.setViewportSize({ width: 1280, height: 800 });
    }
    await sleep(600);
    await page.click('#card-button');
    check(`Replay ${n} works`, (await snap(page)).phase === 'play');
    if (n === 1) {
      // The second run takes longer, so the first keeps the best time.
      await page.keyboard.down('ArrowRight');
      await waitFor(page, (x) => x.runTicks > 60, 4000, 'a second on the level clock');
      await page.keyboard.up('ArrowRight');
    }
  }
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));

  // A campaign from the title with storage blocked: Game Over on Level 2 goes back to a title with no Continue (Nick, Dec 21).
  const camp = await ctx.newPage();
  const campLog = { console: [], failed: [], responses: [] };
  watch(camp, campLog);
  await camp.goto(`${PAGE}?debug=1&nostagecard&allscenes`, { waitUntil: 'load' });
  await camp.click('#title-start');
  await camp.waitForFunction(() => window.__zorn);
  await installRecorder(camp);
  check('the opening hides the life bar, score and clock (Nick, Dec 20)', await camp.evaluate(() => getComputedStyle(document.getElementById('status')).visibility === 'hidden'));
  await camp.click('#btn-skip');
  await waitFor(camp, (x) => x.phase === 'play', 2000, 'play');
  check('in play the status line shows again', await camp.evaluate(() => getComputedStyle(document.getElementById('status')).visibility === 'visible'));
  const exit = await camp.evaluate(() => ({ x: window.__zorn.level.exit.x, floorY: window.__zorn.level.floorY }));
  await stand(camp, exit.x - 40, exit.floorY);
  await camp.evaluate(() => { window.__zorn.game.sim.score = 500; }); // something banked to carry through Continue
  await camp.keyboard.down('ArrowRight');
  await waitFor(camp, (x) => x.phase === 'outro', 5000, 'the lab exit');
  await camp.keyboard.up('ArrowRight');
  await pastLockout(camp);
  await camp.click('#btn-skip');
  await waitFor(camp, (x) => x.card === 'results', 1500, 'results');
  await sleep(600);
  await camp.click('#card-next');
  s = await waitFor(camp, (x) => x.levelIndex === 1 && x.phase !== 'results', 15000, 'Level 2');
  const banked = s.campaign.banked;
  await camp.evaluate(() => { window.__zorn.game.sim.mode = 'gameover'; }); // the sim's own last wipeout is checked in desktop rules
  await waitFor(camp, (x) => x.card === 'gameover', 3000, 'the GAME OVER screen');
  const overText = await camp.textContent('#card-body');
  // Nick, Dec 21: no Continue after a Game Over. The screen points to New Game and shows the run's score.
  check('GAME OVER on Level 2 points to New Game, not Continue', overText.includes(F.en.gameOverNewGame) && !/Continue/.test(overText), overText);
  check('GAME OVER shows the run\'s score', (await camp.textContent('.gameover-score b')) === (await camp.evaluate(() => window.__zorn.game.shownScore.toLocaleString('en'))), await camp.textContent('.gameover-score b'));
  await sleep(600);
  await camp.click('#card-button');
  await camp.waitForSelector('#title-start', { state: 'visible', timeout: 3000 }).catch(() => {});
  check('with storage blocked, after GAME OVER the title offers no Continue, only New Game (Nick, Dec 21)', (await camp.isVisible('#title-start')) && !(await camp.isVisible('#title-continue')));
  await camp.click('#title-start');
  s = await waitFor(camp, (x) => x.levelIndex === 0 && (x.phase === 'play' || x.phase === 'intro' || x.phase === 'stage'), 15000, 'Level 1 again');
  check('New Game after GAME OVER starts at Stage 1 with no banked points, without a start-over prompt', s.levelIndex === 0 && s.campaign.banked === 0 && banked === 500, `level ${s.levelIndex}, banked ${s.campaign.banked}, was ${banked}`);
  check('campaign from the title: no console errors or warnings', campLog.console.length === 0, campLog.console.join(' | '));
  await ctx.close();
}

// ---- Jokes and art ----------------------------------------------------------------

async function jokesAndArt(browser) {
  const check = checker('jokes and art');
  const { ctx, page, log } = await openPage(browser, { width: 1280, height: 800, query: '&nointro' });
  const F = await levelFacts(page);
  const D = await page.evaluate(() => window.__zorn.level.decor);
  const T = 16;
  let s = await snap(page);
  check('at the entrance there is no caption and no joke has started', s.caption === '' && s.gags.jokeT === -1 && s.gags.scalp === 'waiting' && s.gags.joke === 0, s.caption);

  // The Joke of the Day board: the eye-roll and the thumbs-up still play; nothing is written in the caption (Nick, Dec 10).
  await capStart(page);
  await page.keyboard.down('ArrowRight');
  await waitFor(page, (x) => x.gags.jokeT >= 0, 3000, 'the joke board');
  await page.keyboard.up('ArrowRight');
  const roll = await waitFor(page, (x) => x.gags.rolling, 3000, 'the eye-roll');
  check('keys: at the board the posters roll their eyes during his thumbs-up, with no caption', roll.caption === '' && roll.gags.jokeT >= 96 && roll.gags.thumb, `step ${roll.gags.jokeT}, thumbs-up ${roll.gags.thumb}, "${roll.caption}"`);
  await shot(page, 'joke-board');
  await page.keyboard.down('ArrowRight');
  await sleep(60);
  s = await snap(page);
  await page.keyboard.up('ArrowRight');
  check('the thumbs-up ends the moment he moves', s.gags.thumb === false);
  await restartFromPause(page, 'click');
  await place(page, D.jokeZone.from / T + 1, F.floorY);
  await sleep(120);
  s = await snap(page);
  check('mouse: Restart moves on to the next joke for the board', s.gags.joke === 1 && s.caption === '', s.caption);

  // AUTOFOCUS → SCALP, then straight on through the attendance station: the gag plays, the caption stays empty.
  await place(page, D.scalpZone.from / T - 1.5, F.floorY);
  await settle(page);
  s = await snap(page);
  check('before he walks under it, the screen is waiting (NO SIGNAL)', s.gags.scalp === 'waiting');
  await shot(page, 'screen-no-signal');
  await page.keyboard.down('ArrowRight');
  s = await waitFor(page, (x) => x.gags.scalp === 'found', 3000, 'the autofocus');
  await sleep(60);
  s = await snap(page);
  check('keys: walking under the screen finds the SCALP, with no caption', s.caption === '', s.caption);
  await shot(page, 'screen-scalp');
  await waitFor(page, (x) => x.checkpoint, 4000, 'the attendance station');
  await page.keyboard.up('ArrowRight');
  await sleep(300);

  // First bonk in view: the chalk diagram, still drawn, and no line in the caption.
  await restartFromPause(page, 'click');
  await place(page, 130, F.floorY - 32);
  s = await waitFor(page, (x) => x.gags.physicsSaid, 20000, 'the first bonk');
  check('the first bonk against furniture in view stops the cart, with no caption', s.projectors[0].phase === 'recover' && s.projectors[0].stop === 'wall' && s.caption === '', `cart ${s.projectors[0].phase}, stopped by ${s.projectors[0].stop}, "${s.caption}"`);
  await shot(page, 'cart-chalk');

  // INPUT? on a cart from the racks on: its screen still says it.
  await place(page, 168, F.floorY - 48);
  s = await waitFor(page, (x) => x.gags.inputSaid, 20000, 'the INPUT? stop');
  await settle(page);
  await waitFor(page, (x) => x.projectors[1].phase === 'recover' && x.projectors[1].t > 10 && x.projectors[1].x < x.x + 120, 16000, 'the racks cart to stop at the near end');
  await shot(page, 'cart-input');
  const seen = await capStop(page);
  check('nothing from the jokes, the screen, the station or the carts was written in the caption', seen.length === 0, JSON.stringify(seen));

  // Stills with the colour removed, for a look at shape-only cues. Saved, not judged here.
  await page.addStyleTag({ content: '#game { filter: grayscale(1); }' });
  await place(page, 62, F.floorY);
  await settle(page);
  await waitFor(page, (x) => x.vents[0].phase === 'warn' && x.vents[0].t > 12, 6000, 'the vent warning');
  await shot(page, 'gray-vent-warn');
  await waitFor(page, (x) => x.vents[0].phase === 'active' && x.vents[0].t > 12, 6000, 'the plume');
  await shot(page, 'gray-vent-active');
  await place(page, 130, F.floorY - 32);
  await settle(page);
  await waitFor(page, (x) => x.projectors[0].phase === 'warn' && x.projectors[0].t > 12, 8000, 'the cart warning');
  await shot(page, 'gray-cart-warn');
  await waitFor(page, (x) => x.projectors[0].phase === 'recover' && x.projectors[0].t > 12, 8000, 'the cart recovering');
  await shot(page, 'gray-cart-recover');

  const cost = await page.evaluate(() => window.__zorn.drawCost(300));
  check('drawing a frame of the new art is cheap in headless Chromium (emulated, not a device measurement)', cost < 4, `${cost.toFixed(3)} ms per frame of drawing commands`);
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();
}

// ---- Phones ---------------------------------------------------------------------

function pageGeometry(page) {
  return page.evaluate(() => {
    const r = (id) => {
      const b = document.getElementById(id).getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom, right: b.right };
    };
    const ta = (id) => getComputedStyle(document.getElementById(id)).touchAction;
    return {
      canvas: r('game'), left: r('pad-left'), right: r('pad-right'), jump: r('pad-jump'),
      zoneMove: r('zone-move'), zoneJump: r('zone-jump'), status: r('status'), caption: r('caption'), skip: r('btn-skip'),
      vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
      touchAction: { app: ta('app'), overlay: ta('overlay'), canvas: ta('game'), zoneMove: ta('zone-move'), zoneJump: ta('zone-jump') },
      viewport: document.querySelector('meta[name="viewport"]').content,
      captionClipped: document.getElementById('caption').scrollHeight > document.getElementById('caption').clientHeight + 1,
    };
  });
}

async function phonePortrait(browser) {
  const check = checker('phone 360x740');
  const { ctx, page, log } = await openPage(browser, { width: 360, height: 740, touch: true });
  const F = await levelFacts(page);
  const rig = await touchRig(page);
  const L = await rig.centre('pad-left');
  const R = await rig.centre('pad-right');
  const J = await rig.centre('pad-jump');

  // Opening scene on a phone.
  let g = await pageGeometry(page);
  check('opening scene: page fits with no scrolling', g.sw <= g.vw && g.sh <= g.vh, `${g.sw}x${g.sh} in ${g.vw}x${g.vh}`);
  check('Skip is at least 48 CSS px and below the scene artwork', Math.min(g.skip.w, g.skip.h) >= 48 && g.skip.x >= g.canvas.x && g.skip.right <= g.canvas.right + 0.5 && g.skip.y >= g.canvas.bottom && g.skip.bottom <= g.vh, `${g.skip.w.toFixed(0)} x ${g.skip.h.toFixed(0)}`);
  check('the story caption fits its lane', !g.captionClipped);
  await shot(page, 'phone-360-intro');
  await sleep(1000);
  await rig.down(2, J);
  await sleep(250);
  let s = await snap(page);
  check('multi-touch: a JUMP touch neither turns the opening\'s page nor skips it', s.phase === 'intro' && s.scene.panel === 0);
  await rig.up(2);
  // The hallway panel on this cold start: its locker banks come from the Level 2 wall kit, which must be in by now.
  for (let i = 0; i < 3; i++) await turnPage(page);
  await waitFor(page, (x) => x.scene && x.scene.panel === 3 && x.scene.panelT > 20, 3000, 'the hallway panel');
  const lockers = await page.evaluate(() => {
    const c = document.getElementById('game');
    const copy = document.createElement('canvas');
    copy.width = c.width;
    copy.height = c.height;
    const g = copy.getContext('2d', { willReadFrequently: true });
    g.drawImage(c, 0, 0);
    const k = c.width / 480;
    // The right-hand bank (six lockers at x 330, standing on the panel's floor at 150): its doors, clear of its edges.
    const d = g.getImageData(Math.round(334 * k), Math.round(84 * k), Math.round(54 * k), Math.round(56 * k)).data;
    const seen = new Set();
    for (let i = 0; i < d.length; i += 4) seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
    return seen.size;
  });
  check('opening hallway panel on a cold start: the locker banks are drawn', lockers >= 40, `${lockers} colours where the bank stands`);
  for (let i = 0; i < 6; i++) await turnPage(page);
  await waitFor(page, (x) => x.scene && x.scene.panel === 9 && x.scene.panelT > 50, 3000, 'the last panel');
  await rig.down(2, J);
  await recStart(page);
  await nearPanelEnd(page);
  await waitFor(page, (x) => x.phase === 'play', 3000, 'the last panel to run out and play to start');
  await sleep(400);
  s = await snap(page);
  let rows = (await recStop(page)).filter((r) => r.phase === 'play');
  check('the opening ends by itself on the last panel and play starts', s.phase === 'play');
  check('a JUMP touch held across the end does not make the player jump', s.jumpHeld && rows.length > 10 && rows.every((r) => r.grounded), `${rows.length} frames watched`);
  await rig.up(2);

  // Layout in play.
  g = await pageGeometry(page);
  check('page fits the viewport with no scrolling', g.sw <= g.vw && g.sh <= g.vh, `${g.sw}x${g.sh} in ${g.vw}x${g.vh}`);
  check('playfield spans the width at 16:9', Math.abs(g.canvas.w - g.vw) <= 1 && Math.abs(g.canvas.w / g.canvas.h - 16 / 9) < 0.01, `${g.canvas.w} x ${g.canvas.h}`);
  check('touch deck sits below the playfield, outside it', g.zoneMove.y >= g.canvas.bottom - 0.5 && g.zoneJump.y >= g.canvas.bottom - 0.5 && g.left.y > g.canvas.bottom);
  const minPad = Math.min(g.left.w, g.left.h, g.right.w, g.right.h, g.jump.w, g.jump.h);
  check('LEFT, RIGHT, JUMP pads are at least 48 CSS px', minPad >= 48, `smallest side ${minPad.toFixed(0)} px`);
  check('pads stay inside the viewport with a bottom margin', g.jump.right <= g.vw && g.left.x >= 0 && g.left.bottom <= g.vh - 8, `bottom gap ${(g.vh - g.left.bottom).toFixed(0)} px`);
  check('no pinch or double-tap zoom on the game screen; a card can still scroll', g.touchAction.app === 'none' && g.touchAction.overlay === 'pan-y' && g.touchAction.canvas === 'none' && g.touchAction.zoneMove === 'none' && g.touchAction.zoneJump === 'none' && /user-scalable=no/.test(g.viewport) && /maximum-scale=1/.test(g.viewport), `${JSON.stringify(g.touchAction)} ${g.viewport}`);
  let bar = await toolbarFits(page);
  check('toolbar buttons are at least 48 CSS px and no label is clipped (English)', bar.length === 2 && bar.every((b) => !b.clipped && Math.min(b.w, b.h) >= 48), bar.map((b) => `${b.text} ${b.w.toFixed(0)}`).join(', '));
  s = await snap(page);
  check('play opens with no caption', s.caption === '', s.caption);
  // Nick, Dec 10: on a phone the game moved up and down as messages came and went. A message now sits over the
  // picture: at the locked door, the playfield and the touch deck stay exactly where they were.
  await page.evaluate(() => { const Z = window.__zorn; Z.place(Z.level.exit.x / 16 - 1, Z.level.floorY); });
  await waitFor(page, (x) => x.caption !== '', 3000, 'the locked-door message');
  const g2 = await pageGeometry(page);
  s = await snap(page);
  check('at the locked door a message names the switches still to hit, inside the picture, and nothing on the page moves', s.caption.startsWith(F.en.hintHdmiLocked.split('{list}')[0]) && g2.canvas.y === g.canvas.y && g2.canvas.h === g.canvas.h && g2.left.y === g.left.y && g2.caption.y >= g2.canvas.y && g2.caption.bottom <= g2.canvas.bottom && !g2.captionClipped, `${s.caption}; canvas ${g.canvas.y} -> ${g2.canvas.y}`);
  await shot(page, 'phone-locked-door');
  await page.evaluate(() => { const Z = window.__zorn; Z.place(Z.level.spawn.x / 16, Z.level.floorY); });
  await waitFor(page, (x) => x.caption === '', 3000, 'the message to go');

  // Two thumbs at once, released one at a time.
  await rig.down(1, R);
  // Wait for the steps, not the clock: a loaded runner can draw too few frames in a fixed 120 ms (CI on PR 35).
  s = (await waitFor(page, (x) => x.dir === 1 && x.vx > 0, 1500, 'RIGHT to move him').catch(() => null)) ?? (await snap(page));
  check('multi-touch: RIGHT moves right', s.dir === 1 && s.vx > 0, `dir ${s.dir}, vx ${s.vx}`);
  await rig.down(2, J);
  await sleep(60);
  s = await snap(page);
  check('multi-touch: RIGHT held + JUMP held, both active together', s.dir === 1 && s.jumpHeld && !s.grounded);
  await rig.up(2);
  await sleep(60);
  s = await snap(page);
  check('releasing JUMP leaves RIGHT active', s.dir === 1 && !s.jumpHeld && s.vx > 0);
  await rig.down(2, J);
  await sleep(30);
  await rig.up(1);
  await sleep(60);
  s = await snap(page);
  check('releasing RIGHT leaves JUMP active', s.dir === 0 && s.jumpHeld);
  await rig.up(2);
  await sleep(40);
  s = await snap(page);
  check('all touches lifted: nothing held', s.dir === 0 && !s.jumpHeld);

  // One thumb sliding LEFT to RIGHT.
  await rig.down(1, L);
  await sleep(60);
  const wentLeft = (await snap(page)).dir === -1;
  await rig.move(1, { x: (L.x + R.x) / 2, y: L.y });
  await rig.move(1, R);
  await sleep(60);
  s = await snap(page);
  check('sliding one thumb from LEFT to RIGHT switches direction', wentLeft && s.dir === 1);
  await rig.move(1, { x: R.x, y: R.y - 150 });
  await sleep(40);
  check('a thumb drifting up off the pad keeps its direction', (await snap(page)).dir === 1);
  await rig.up(1);

  // Cancelled touches.
  await rig.down(1, R);
  await rig.down(2, J);
  await sleep(60);
  await rig.cancelAll();
  await sleep(60);
  s = await snap(page);
  check('touchcancel (system gesture) clears both touches', s.dir === 0 && !s.jumpHeld);
  // The emulation can only cancel every touch at once, so a single-finger
  // cancel is a pointercancel event dispatched for that finger's pointer id.
  await page.evaluate(() => {
    window.__ids = {};
    for (const id of ['zone-move', 'zone-jump']) {
      document.getElementById(id).addEventListener('pointerdown', (e) => (window.__ids[id] = e.pointerId));
    }
    window.__cancel = (id) =>
      document.getElementById(id).dispatchEvent(new PointerEvent('pointercancel', { pointerId: window.__ids[id], pointerType: 'touch', bubbles: true }));
  });
  await restartFromPause(page, 'tap');
  await rig.down(1, R);
  await rig.down(2, J);
  await sleep(60);
  await page.evaluate(() => window.__cancel('zone-move'));
  await sleep(40);
  s = await snap(page);
  check('pointercancel on the RIGHT touch only (dispatched): JUMP stays held', s.dir === 0 && s.jumpHeld);
  await rig.up(1);
  await rig.up(2);
  await rig.down(1, R);
  await rig.down(2, J);
  await sleep(60);
  await page.evaluate(() => window.__cancel('zone-jump'));
  await sleep(40);
  s = await snap(page);
  check('pointercancel on the JUMP touch only (dispatched): RIGHT stays held', s.dir === 1 && !s.jumpHeld);
  await rig.up(1);
  await rig.up(2);

  // App switch while holding a direction.
  await rig.down(1, R);
  await sleep(80);
  await setHidden(page, true);
  await rig.cancelAll();
  await setHidden(page, false);
  await sleep(100);
  s = await snap(page);
  check('app switch while holding RIGHT (dispatched): returns paused with nothing held', s.paused && s.dir === 0);
  await shot(page, 'phone-360-paused');
  await page.tap('#card-button');
  await sleep(250);
  s = await snap(page);
  check('after Resume the player stands still until touched again', !s.paused && s.dir === 0 && Math.abs(s.vx) < 1);

  // Toolbar by touch.
  await page.tap('#btn-pause');
  check('Pause works by touch', (await snap(page)).paused);
  await page.tap('#card-button');
  await page.tap('#btn-mute');
  check('Mute toggles by touch', (await snap(page)).muted === false);
  await page.tap('#btn-mute');
  await restartFromPause(page, 'tap');
  s = await snap(page);
  check('Restart works by touch', s.runTicks === 0 && Math.abs(s.x - F.spawnX) <= 1);

  // A stretch played with emulated thumbs: first atom, then over the stool.
  await rig.down(1, R);
  let hopped = false;
  let blocked = 0;
  const startMs = Date.now();
  for (;;) {
    s = await snap(page);
    const centre = s.x + F.w / 2;
    if (centre > F.stool.x + F.stool.w + 32 || Date.now() - startMs > 12000) break;
    blocked = s.grounded && Math.abs(s.vx) < 1 ? blocked + 1 : 0;
    const underAtom = !hopped && s.grounded && F.firstAtom.x - centre <= 22 && F.firstAtom.x - centre >= -4;
    if (underAtom || blocked >= 3) {
      await rig.down(2, J);
      await sleep(blocked >= 3 ? 120 : 30);
      await rig.up(2);
      hopped = hopped || underAtom;
      blocked = 0;
    }
    await sleep(8);
  }
  await rig.up(1);
  s = await snap(page);
  check('multi-touch: RIGHT held with JUMP taps collects the first atom and clears the stool', s.atoms[0] === true && s.x > F.stool.x + F.stool.w, `x ${s.x.toFixed(0)}, atoms ${s.atomCount}`);
  await shot(page, 'phone-360-play');

  // Full 40/40 clear through the touch pads.
  await restartFromPause(page, 'tap');
  const want = await dryRun(page, 'all');
  const run = await botToExit(page, 'all', 'touch');
  await shot(page, 'phone-360-outro');
  await pastLockout(page);
  await page.tap('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  check('bot, touch pads: 40/40 clear worth 4,000 with the Gold Lab Stamp', s.result.atoms === 40 && s.result.score === 4000 && s.result.gold && s.result.livesLeft === 3 && !!(await page.$('#card-body .stamp')), secs(s.result.timeTicks));
  check('the touch run matches the page-free simulation', s.result.timeTicks === want.timeTicks, `${s.result.timeTicks} vs ${want.timeTicks} steps`);
  check('touch: Skip on the exit scene keeps the same result, counted once', sameResult(s.result, run.atExit.result) && s.clearsRecorded === 1);
  const cg = await cardGeometry(page);
  check('results card fits on screen without scrolling; Replay is at least 48 CSS px', cardReachable(cg), `card ${cg.card.w.toFixed(0)} x ${cg.card.h.toFixed(0)} in ${cg.vw} x ${cg.vh}${cg.scrolls ? ', scrolls' : ''}`);
  await shot(page, 'phone-360-results');
  await sleep(600);
  await page.tap('#card-button');
  s = await snap(page);
  check('Replay works by touch', s.phase === 'play' && s.attempt > 1 && s.lives === 3 && s.atomCount === 0);

  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();
}

async function phoneSmall(browser) {
  const check = checker('phone 320x568');
  const { ctx, page, log } = await openPage(browser, { width: 320, height: 568, touch: true });
  const F = await levelFacts(page);

  let g = await pageGeometry(page);
  let s = await snap(page);
  check('opens on the opening scene', s.lang === 'en' && s.caption === F.en.intro1 && (await page.textContent('#btn-skip')) === F.en.skip, s.caption);
  check('opening scene: page fits with no scrolling', g.sw <= g.vw && g.sh <= g.vh, `${g.sw}x${g.sh} in ${g.vw}x${g.vh}`);
  check('Skip is at least 48 CSS px', Math.min(g.skip.w, g.skip.h) >= 48, `${g.skip.w.toFixed(0)} x ${g.skip.h.toFixed(0)}`);
  await turnPage(page); // show the longest caption (panel 2)
  await sleep(100);
  g = await pageGeometry(page);
  check('the longest story caption fits its lane', !g.captionClipped, (await snap(page)).caption);
  check('the Skip button clears the artwork and touch deck', g.skip.y >= g.canvas.bottom && g.skip.bottom <= g.zoneMove.y && g.skip.right <= g.vw);
  await shot(page, 'phone-320-intro');
  await page.tap('#btn-skip');
  s = await snap(page);
  // A fresh run: the run clock has not started, and play is at most a second old.
  // (The step count alone is not asked to be under 5: on a busy machine the reply to this read can take longer than that.)
  check('touch: Skip button starts play', s.phase === 'play' && s.runTicks === 0 && s.tick < 60, `phase ${s.phase}, step ${s.tick}`);

  g = await pageGeometry(page);
  const bar = await toolbarFits(page);
  check('page fits the viewport with no scrolling', g.sw <= g.vw && g.sh <= g.vh, `${g.sw}x${g.sh} in ${g.vw}x${g.vh}`);
  check('toolbar buttons are at least 48 CSS px and no label is clipped', bar.every((b) => !b.clipped && Math.min(b.w, b.h) >= 48), bar.map((b) => `${b.text} ${b.w.toFixed(0)}`).join(', '));
  const minPad = Math.min(g.left.w, g.left.h, g.right.w, g.right.h, g.jump.w, g.jump.h);
  check('pads are at least 48 CSS px, below the playfield, inside the viewport', minPad >= 48 && g.left.y > g.canvas.bottom && g.left.bottom <= g.vh - 8 && g.jump.right <= g.vw, `smallest side ${minPad.toFixed(0)} px`);
  check('playfield spans the width at 16:9', Math.abs(g.canvas.w - g.vw) <= 1 && Math.abs(g.canvas.w / g.canvas.h - 16 / 9) < 0.01, `${g.canvas.w} x ${g.canvas.h}`);

  // Zero-atom clear through the touch pads, exit scene watched.
  const want = await dryRun(page, 'zero');
  const run = await botToExit(page, 'zero', 'touch');
  s = await snap(page);
  check('exit scene caption carries the bell cue on an early clear', s.caption === `${F.en.toastBell} ${F.en.outro1}` && s.bellIcon, s.caption);
  await readOut(page);
  s = await waitFor(page, (x) => x.card === 'results', 3000, 'the exit scene to be read to its end');
  check('bot, touch pads: zero-atom clear', s.result.atoms === 0 && s.result.score === 0 && s.result.timeTicks === want.timeTicks && sameResult(s.result, run.atExit.result), secs(s.result.timeTicks));
  let cg = await cardGeometry(page);
  check('second pass: results card fits on screen without scrolling', cardReachable(cg) && (await page.textContent('#card-title')) === F.en.resultsTitle, `card ${cg.card.w.toFixed(0)} x ${cg.card.h.toFixed(0)} in ${cg.vw} x ${cg.vh}${cg.scrolls ? ', scrolls' : ''}`);
  await shot(page, 'phone-320-results');
  await sleep(600);
  await page.tap('#card-button');

  // Game Over card at the smallest size. The reserve is set to zero with the
  // inspection hook to get there quickly; the wipeout itself is a real vent hit.
  await page.evaluate(() => { window.__zorn.game.sim.lives = 0; });
  s = await wipeoutOnVent(page, F);
  s = await waitFor(page, (x) => x.card === 'gameover', 2500, 'the Game Over card');
  check('Game Over caption', s.caption === F.en.toastGameOver, s.caption);
  cg = await cardGeometry(page);
  check('GAME OVER screen fits on screen without scrolling', cardReachable(cg) && (await page.textContent('#card-title')) === F.en.gameOverTitle && (await page.textContent('#card-button')) === F.en.gameOverToTitle, `card ${cg.card.w.toFixed(0)} x ${cg.card.h.toFixed(0)} in ${cg.vw} x ${cg.vh}${cg.scrolls ? ', scrolls' : ''}`);
  await shot(page, 'phone-320-gameover');
  await sleep(600);
  await page.tap('#card-button');
  await page.waitForSelector('#title-start', { state: 'visible', timeout: 3000 }).catch(() => {});
  check('touch: Title Screen goes back to the title screen', await page.isVisible('#title-start'));

  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();
}

/** A phone on its side with Chrome's address bar showing (about 915 x 350 on a Pixel): no top bar, the picture gets the height, and the title screen fits. */
async function phoneLandscapeShort(browser) {
  const check = checker('phone landscape, short');
  for (const [width, height] of [[915, 350], [568, 320]]) {
    for (const lang of ['en']) {
      const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      const log = { console: [], failed: [], responses: [] };
      watch(page, log);
      await page.goto(`${PAGE}?debug=1`);
      await page.waitForSelector('#title-start', { state: 'visible' });
      // The longest menu: a saved run adds Continue above Start Game.
      await page.evaluate(() => {
        const c = document.getElementById('title-continue');
        c.hidden = false;
        if (!c.textContent) c.textContent = 'Continue: Level 9';
        // As refreshCampaign() does with a save: Start becomes a plain New Game button.
        document.getElementById('title-start').classList.remove('title-primary');
      });
      const fits = (last) => page.evaluate((id) => {
        const vh = innerHeight;
        const buttons = [...document.querySelectorAll('#title-screen button')].filter((b) => b.offsetParent);
        return {
          vh, sh: document.documentElement.scrollHeight,
          bottom: document.getElementById(id).getBoundingClientRect().bottom,
          smallest: Math.min(...buttons.map((b) => b.getBoundingClientRect().height)),
        };
      }, last);
      let f = await fits('title-quick-sound');
      check(`${width}x${height} ${lang}: title menu with Continue fits without scrolling`, f.sh <= f.vh && f.bottom <= f.vh && f.smallest >= 40, `page ${f.sh}, sound button ends ${f.bottom.toFixed(0)} of ${f.vh}, smallest button ${f.smallest.toFixed(0)} px`);
      if (lang === 'en') await shot(page, `landscape-short-title-${width}`);
      const vp = await page.evaluate(() => document.querySelector('meta[name="viewport"]').content);
      check(`${width}x${height} ${lang}: the title screen can still be zoomed`, !/user-scalable=no|maximum-scale/.test(vp), vp);
      await page.tap('#title-options');
      f = await fits('title-options-back');
      check(`${width}x${height} ${lang}: Options fits without scrolling`, f.sh <= f.vh && f.bottom <= f.vh, `back ends ${f.bottom.toFixed(0)} of ${f.vh}`);
      await page.tap('#title-options-back');
      await page.tap('#title-about');
      f = await fits('title-about-back');
      check(`${width}x${height} ${lang}: About fits without scrolling`, f.sh <= f.vh && f.bottom <= f.vh, `back ends ${f.bottom.toFixed(0)} of ${f.vh}`);
      await page.tap('#title-about-back');
      await page.tap('#title-help');
      f = await fits('title-help-back');
      check(`${width}x${height} ${lang}: How to Play says what the game asks for, on a phone too`, await page.isVisible('#title-help-goal'));
      check(`${width}x${height} ${lang}: How to Play fits without scrolling`, f.sh <= f.vh && f.bottom <= f.vh && f.smallest >= 40, `back ends ${f.bottom.toFixed(0)} of ${f.vh}`);
      await shot(page, `landscape-short-help-${width}`);
      check(`${width}x${height} ${lang}: no console errors or warnings`, log.console.length === 0, log.console.join(' | '));
      await ctx.close();
    }
  }

  const { ctx, page, log } = await openPage(browser, { width: 915, height: 350, touch: true, query: '&nointro' });
  const g = await pageGeometry(page);
  const extra = await page.evaluate(() => {
    const r = (el) => el.getBoundingClientRect();
    const st = r(document.getElementById('status'));
    const bt = r(document.getElementById('buttons'));
    const under = document.elementFromPoint(st.x + st.width / 2, st.y + Math.min(st.height, 60) / 2);
    return { status: { x: st.x, right: st.right, bottom: st.bottom }, buttons: { x: bt.x, bottom: bt.bottom }, underStatus: under?.closest('#zone-move') ? 'zone-move' : under?.id };
  });
  check('page fits with no scrolling', g.sw <= g.vw && g.sh <= g.vh, `${g.sw}x${g.sh} in ${g.vw}x${g.vh}`);
  check('no top bar: the playfield takes nearly the whole height', g.canvas.y >= 0 && g.canvas.bottom <= g.vh + 0.5 && g.canvas.h >= g.vh * 0.9, `${g.canvas.w.toFixed(0)} x ${g.canvas.h.toFixed(0)} in ${g.vw} x ${g.vh}`);
  check('pads sit beside the playfield, not over it', g.right.right <= g.canvas.x + 0.5 && g.jump.x >= g.canvas.right - 0.5);
  check('the status sits in the left column, above Left and Right', extra.status.right <= g.canvas.x + 0.5 && extra.status.bottom <= g.left.y, `status ends ${extra.status.bottom.toFixed(0)}, pads start ${g.left.y.toFixed(0)}`);
  check('Pause and Mute sit in the right column, above Jump', extra.buttons.x >= g.canvas.right - 0.5 && extra.buttons.bottom <= g.jump.y, `buttons end ${extra.buttons.bottom.toFixed(0)}, Jump starts ${g.jump.y.toFixed(0)}`);
  check('a touch on the status still lands in the Left/Right zone', extra.underStatus === 'zone-move', String(extra.underStatus));
  const bar = await toolbarFits(page);
  const smallest = Math.min(g.left.w, g.left.h, g.right.w, g.right.h, g.jump.w, g.jump.h, ...bar.map((b) => Math.min(b.w, b.h)));
  check('pads and toolbar buttons are at least 48 CSS px; no label clipped', smallest >= 48 && bar.every((b) => !b.clipped), `smallest ${smallest.toFixed(0)} px`);
  await shot(page, 'landscape-short-play');
  await page.tap('#btn-pause');
  check('Pause works by touch from the side column', (await snap(page)).paused === true);
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();
}

// A player's report (Dec 20): on an iPhone the touch pads went missing after turning the phone on its side.
// Safari settles the new size in steps after a turn and can keep a stale 100dvh, so the page must follow the
// window's real height and refit the picture on every resize, not only on orientationchange.
async function phoneTurn(browser) {
  const check = checker('phone turned on its side');
  const { ctx, page, log } = await openPage(browser, { width: 390, height: 664, touch: true, query: '&nointro' });
  const geo = () => page.evaluate(() => {
    const r = (id) => document.getElementById(id).getBoundingClientRect();
    const hit = (id) => { const b = r(id); const t = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return t?.closest('.zone')?.id ?? t?.id ?? ''; };
    const c = r('game'), s = r('stage'), a = r('app');
    return { vw: innerWidth, vh: innerHeight, app: a.height, canvas: { x: c.x, y: c.y, w: c.width, h: c.height, right: c.right, bottom: c.bottom }, stage: { w: s.width, h: s.height }, pads: ['pad-left', 'pad-right', 'pad-jump'].map((id) => r(id).bottom), hitL: hit('pad-left'), hitR: hit('pad-right'), hitJ: hit('pad-jump') };
  });
  const turn = () => page.evaluate(() => dispatchEvent(new Event('orientationchange')));
  const cases = [
    ['in steps, the event first', async () => { await turn(); await page.setViewportSize({ width: 664, height: 390 }); await sleep(100); await page.setViewportSize({ width: 844, height: 340 }); }],
    ['taller first, then the toolbar comes back', async () => { await page.setViewportSize({ width: 844, height: 390 }); await turn(); await sleep(200); await page.setViewportSize({ width: 844, height: 320 }); }],
  ];
  for (const [name, go] of cases) {
    await page.setViewportSize({ width: 390, height: 664 });
    await sleep(500);
    await go();
    await sleep(500);
    const g = await geo();
    check(`${name}: the page is exactly as tall as the window`, Math.abs(g.app - g.vh) < 1, `${g.app.toFixed(0)} in ${g.vh}`);
    check(`${name}: the picture is refitted to the space beside the pads`, g.canvas.y >= -0.5 && g.canvas.bottom <= g.vh + 0.5 && (Math.abs(g.canvas.w - g.stage.w) < 2 || Math.abs(g.canvas.h - g.stage.h) < 2), `${g.canvas.w.toFixed(0)}x${g.canvas.h.toFixed(0)} in stage ${g.stage.w.toFixed(0)}x${g.stage.h.toFixed(0)}`);
    check(`${name}: Left, Right and Jump are on screen and take touches`, g.pads.every((b) => b <= g.vh + 0.5) && g.hitL === 'zone-move' && g.hitR === 'zone-move' && g.hitJ === 'zone-jump', `pads end ${g.pads.map((b) => b.toFixed(0)).join(',')} of ${g.vh}; ${g.hitL},${g.hitR},${g.hitJ}`);
  }
  await shot(page, 'phone-turned');
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();
}

async function phoneLandscape(browser) {
  const check = checker('phone landscape 740x360');
  const { ctx, page, log } = await openPage(browser, { width: 740, height: 360, touch: true, query: '&nointro' });
  const rig = await touchRig(page);
  const J = await rig.centre('pad-jump');
  const g = await pageGeometry(page);
  check('page fits with no scrolling', g.sw <= g.vw && g.sh <= g.vh, `${g.sw}x${g.sh} in ${g.vw}x${g.vh}`);
  check('playfield is fully visible at 16:9', g.canvas.x >= 0 && g.canvas.right <= g.vw && g.canvas.bottom <= g.vh + 0.5 && Math.abs(g.canvas.w / g.canvas.h - 16 / 9) < 0.01, `${g.canvas.w.toFixed(0)} x ${g.canvas.h.toFixed(0)}`);
  check('pads sit beside the playfield, not over it', g.right.right <= g.canvas.x + 0.5 && g.jump.x >= g.canvas.right - 0.5);
  const bar = await toolbarFits(page);
  const smallest = Math.min(g.left.w, g.left.h, g.right.w, g.right.h, g.jump.w, g.jump.h, ...bar.map((b) => Math.min(b.w, b.h)));
  check('pads and toolbar buttons are at least 48 CSS px; no label clipped', smallest >= 48 && bar.every((b) => !b.clipped), `smallest ${smallest.toFixed(0)} px`);
  await shot(page, 'landscape-start');

  const want = await dryRun(page, 'main');
  const run = await botToExit(page, 'main', 'touch');
  await shot(page, 'landscape-outro');
  let s = await pastLockout(page);
  check('the exit scene is still showing before any press', s.phase === 'outro');
  await page.tap('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  check('bot, touch pads: main-route clear with 25 atoms; a tap on the Skip icon ends the exit scene', s.result.atoms === 25 && s.result.score === 2500 && s.result.timeTicks === want.timeTicks && sameResult(s.result, run.atExit.result) && s.clearsRecorded === 1, secs(s.result.timeTicks));
  const cg = await cardGeometry(page);
  check('results card fits on screen without scrolling in landscape', cardReachable(cg), `card ${cg.card.w.toFixed(0)} x ${cg.card.h.toFixed(0)} in ${cg.vw} x ${cg.vh}${cg.scrolls ? ', scrolls' : ''}`);
  await shot(page, 'landscape-results');
  await sleep(600);
  await page.tap('#card-button');
  check('Replay works by touch in landscape', (await snap(page)).phase === 'play');
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();
}

// ---- Level 2: One-Minute Passing Period -------------------------------------------
// The hall is opened directly with ?level=2, as a tester would. The situations
// are set up with the ?debug=1 hook (placing the player, moving the run clock);
// the presses that follow are synthesized keys or emulated touch points.

const T = 16;
const LOCKER = { w: 27, h: 41 }; // src/level.ts

function hallFacts(page) {
  return page.evaluate(() => {
    const Z = window.__zorn;
    const L = Z.level;
    return {
      id: L.id, floorY: L.floorY, doors: L.doors, carts: L.bookCarts, coffee: L.coffee, proteins: L.proteins, spills: L.spills, exit: L.exit, total: L.atoms.length,
      doorWidth: Z.tune.doorWidth, cartW: Z.tune.bookCartWidth, cartSpeed: Z.tune.bookCartSpeed,
      bell: L.bellTime ?? Z.tune.bellTime, rushTime: L.rushTime ?? Z.tune.rushTime, w: Z.tune.playerWidth, h: Z.tune.playerHeight, hp: Z.tune.health,
      en: Z.strings.en,
    };
  });
}

/** Stand him somewhere, in px, with a full life bar and no leftover protection. */
const stand = (page, x, feetY) =>
  page.evaluate(([px, y, unlock]) => {
    const Z = window.__zorn;
    new Function('Z', 'x', unlock)(Z, px / 16);
    Z.place(px / 16, y);
    Z.game.sim.hp = Z.tune.health;
    Z.game.sim.shieldTimer = 0;
    Z.game.sim.flinch = 0;
  }, [x, feetY, PASS_CHALLENGE]);

/** Move the run clock so that `seconds` are left before the tardy bell. */
const setClock = (page, seconds) => page.evaluate((left) => { const Z = window.__zorn; Z.game.sim.run.started = true; Z.game.sim.run.ticks = Math.round(((Z.level.bellTime ?? Z.tune.bellTime) - left) * 60); }, seconds);

/** Book-cart speed in px/s, measured over a stretch where it does not turn round. */
async function cartSpeed(page, i) {
  for (let tries = 0; tries < 8; tries++) {
    const a = await snap(page);
    await sleep(300);
    const b = await snap(page);
    if (a.carts[i].dir === b.carts[i].dir && b.tick > a.tick) return Math.abs(b.carts[i].x - a.carts[i].x) / ((b.tick - a.tick) / 60);
  }
  return NaN;
}

/**
 * Read the playfield along the top of a book cart's box: how many of its
 * columns are pale on the box's top row, and dark on the row above. Read
 * through a copy, so the game's own canvas is never switched to slow readback.
 */
const cartRim = (page, i) =>
  page.evaluate((index) => {
    const Z = window.__zorn;
    const s = Z.snapshot();
    const c = document.getElementById('game');
    const copy = document.createElement('canvas');
    copy.width = c.width;
    copy.height = c.height;
    const g = copy.getContext('2d', { willReadFrequently: true });
    g.drawImage(c, 0, 0);
    const k = c.width / 480;
    const left = Math.round(s.carts[index].x) - Math.round(s.cameraX);
    const top = Z.level.floorY - Z.tune.bookCartHeight;
    const at = (lx, ly) => g.getImageData(Math.floor((lx + 0.5) * k), Math.floor((ly + 0.5) * k), 1, 1).data;
    let pale = 0;
    let darkAbove = 0;
    const across = Z.tune.bookCartWidth - 4; // two columns in from each end, clear of rounding at the edges
    for (let x = 2; x < Z.tune.bookCartWidth - 2; x++) {
      const p = at(left + x, top);
      const d = at(left + x, top - 1);
      if (p[0] > 225 && p[1] > 225 && p[2] > 225) pale++;
      if (d[0] < 70 && d[1] < 70 && d[2] < 70) darkAbove++;
    }
    return { onScreen: left > 4 && left + Z.tune.bookCartWidth < 476, pale, darkAbove, across };
  }, i);

/** Track how high he gets, frame by frame, until read. */
const trackTop = (page) => page.evaluate(() => {
  window.__top = Infinity;
  const loop = () => {
    window.__top = Math.min(window.__top, window.__zorn.game.sim.player.y);
    requestAnimationFrame(loop);
  };
  if (!window.__topOn) requestAnimationFrame(loop);
  window.__topOn = true;
});
const readTop = (page) => page.evaluate(() => window.__top);

/** Captures of a locker shut, rattling and open, from a safe distance. Returns the life bar seen at the end. */
async function lockerStates(page, F, check, tag) {
  const d = F.doors[0];
  await stand(page, d.x - 60, F.floorY);
  await settle(page);
  await waitFor(page, (s) => s.doors[0].phase === 'safe' && s.doors[0].t > 20, 6000, 'the first locker to be shut');
  await shot(page, `${tag}-locker-shut`);
  await waitFor(page, (s) => s.doors[0].phase === 'warn' && s.doors[0].t > 8, 6000, 'the first locker to rattle');
  await shot(page, `${tag}-locker-rattle`);
  await waitFor(page, (s) => s.doors[0].phase === 'active' && s.doors[0].t > 8, 6000, 'the first locker to open');
  await shot(page, `${tag}-locker-open`);
  const s = await snap(page);
  check('a locker goes from shut to rattling to open while he watches from a step away, unhurt', s.hp === F.hp && s.wipeouts === 0, `life ${s.hp}`);
}

/** Walk into the galleria doors from just short of them and wait for the exit scene. */
async function reachExit(page, F, hold, release) {
  await stand(page, F.exit.x - 40, F.floorY);
  await hold();
  const s = await waitFor(page, (x) => x.phase === 'outro', 5000, 'the galleria doors');
  await release();
  return s;
}

/**
 * Hop for the Coffee with Right held and never let go, as a player in a hurry
 * does: what the caption lane says from the pickup until the first wet floor
 * costs a segment.
 */
async function coffeeToWetFloor(page, F, right, jump) {
  await stand(page, F.coffee.x - 50, F.floorY);
  await settle(page);
  await page.evaluate(() => {
    const lane = (window.__lane = { on: true, rows: [] });
    const el = document.getElementById('caption');
    const loop = () => {
      if (!lane.on) return;
      const z = window.__zorn.snapshot();
      lane.rows.push({ tick: z.tick, caption: z.caption, hp: z.hp, coffee: z.coffee.timer, clipped: el.scrollHeight > el.clientHeight + 1 });
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  await right.hold();
  await jump.hold();
  await waitFor(page, (x) => x.coffee.timer > 0, 2500, 'the Coffee');
  await jump.release();
  const hit = await waitFor(page, (x) => x.hp < F.hp, 5000, 'the first wet floor');
  await right.release();
  const rows = await page.evaluate(() => { window.__lane.on = false; return window.__lane.rows; });
  const from = rows.findIndex((r) => r.coffee > 0);
  const to = rows.findIndex((r) => r.hp < F.hp);
  const spill = F.spills.filter((sp) => sp.x > F.coffee.x).sort((a, b) => a.x - b.x)[0];
  return { steps: rows[to].tick - rows[from].tick, between: rows.slice(from, to), atSpill: hit.x + F.w > spill.x && hit.x < spill.x + spill.w };
}
const restart = async (page, F) => {
  await restartFromPause(page, 'tap');
  await waitFor(page, (x) => x.phase === 'play' && x.runTicks === 0 && x.hp === F.hp && x.coffee.timer === 0, 2000, 'Restart');
};

/**
 * With ten seconds left (the panic clock, at its biggest), hold him for a few frames with his
 * head at the very top of the view, in its middle: higher than any jump takes him. Returns
 * whether the clock's box and his collision box overlap on screen, how far the clock moved
 * (it never should), and whether it let him show through.
 */
async function clockOverHim(page) {
  await setClock(page, 9.5);
  return page.evaluate(async () => {
    const Z = window.__zorn;
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
    const clock = document.getElementById('bell-clock');
    const canvas = document.getElementById('game');
    let worst = 0;
    let aside = '';
    await frame();
    const home = clock.getBoundingClientRect();
    const homeX = (home.left + home.right) / 2;
    const homeY = home.top;
    let moved = 0;
    for (let i = 0; i < 40; i++) {
      const cam = Z.game.sim.camera;
      Z.place((cam.x + 240) / 16, cam.y + 2 + Z.tune.playerHeight);
      Z.game.sim.hp = Z.tune.health;
      await frame();
      const c = canvas.getBoundingClientRect();
      const k = c.width / 480;
      const p = Z.game.sim.player;
      const me = { l: c.left + (p.x - cam.x) * k, t: c.top + (p.y - cam.y) * k, r: 0, b: 0 };
      me.r = me.l + Z.tune.playerWidth * k;
      me.b = me.t + Z.tune.playerHeight * k;
      const b = clock.getBoundingClientRect();
      const w = Math.max(0, Math.min(me.r, b.right) - Math.max(me.l, b.left));
      const h = Math.max(0, Math.min(me.b, b.bottom) - Math.max(me.t, b.top));
      worst = Math.max(worst, (w * h) / ((me.r - me.l) * (me.b - me.t)));
      aside = clock.className;
      moved = Math.max(moved, Math.abs((b.left + b.right) / 2 - homeX), Math.abs(b.top - homeY));
      if (i === 39) {
        // Held there for about two thirds of a second, so the fade has finished.
        const faded = Number(getComputedStyle(clock).opacity) < 0.5;
        return { worst, aside, moved, faded, panic: clock.classList.contains('panic'), shown: !clock.hidden, below: b.top >= c.bottom - 1 };
      }
    }
  });
}

/** The panic clock and Mr. Zorn on small screens, both ways round, with reduced motion too. */
async function hallClock(browser) {
  const check = checker('hall clock');
  for (const v of [
    { width: 320, height: 568, name: 'portrait 320x568' },
    { width: 360, height: 740, name: 'portrait 360x740, reduced motion', reduced: true },
    { width: 568, height: 320, name: 'landscape 568x320' },
    { width: 740, height: 360, name: 'landscape 740x360, reduced motion', reduced: true },
    { width: 640, height: 320, name: 'landscape 640x320' },
    { width: 1280, height: 600, name: 'laptop 1280x600' },
  ]) {
    const { ctx, page } = await openPage(browser, { width: v.width, height: v.height, touch: true, query: '&nointro&level=2' });
    if (v.reduced) await page.emulateMedia({ reducedMotion: 'reduce' });
    await settle(page);
    const over = await clockOverHim(page);
    const portrait = v.height > v.width;
    check(
      `${v.name}: at ten seconds, with his head at the top of the view, the clock stays put and ${portrait ? 'sits below the picture, covering none of him' : 'fades so he shows through'}`,
      over.shown && over.panic && over.moved < 4 && (portrait ? over.below && over.worst === 0 : over.faded),
      `moved ${over.moved.toFixed(1)} px; ${(over.worst * 100).toFixed(0)}% covered; ${over.aside}; faded ${over.faded}; below ${over.below}`,
    );
    if (!portrait) {
      // The hanging GALLERIA boards start 56 logical px down: the clock at its biggest ends above them.
      const bottom = await page.evaluate(() => {
        const c = document.getElementById('game').getBoundingClientRect();
        const b = document.getElementById('bell-clock').getBoundingClientRect();
        return (b.bottom - c.top) / (c.height / 270);
      });
      check(`${v.name}: at ten seconds the clock ends above the hanging GALLERIA signs`, bottom < 54, `clock bottom at logical y ${bottom.toFixed(1)}`);
    }
    await shot(page, `hall-clock-${v.width}x${v.height}`);
    await ctx.close();
  }
}

/** The challenge art: needed only where it is drawn, and the lowered beam's deck spans the gap bank to bank. */
async function challengeArt(browser) {
  const check = checker('challenge art');
  // A level without a challenge or a burner does not wait for the challenge atlas.
  for (const [lv, name] of [['2', 'hall'], ['5', 'office'], ['6', 'gym']]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.route(/\/assets\/challenge-sheet-[^/]*\.png/, (route) => route.abort());
    await page.goto(`${PAGE}?debug=1&nostagecard&allscenes&nointro&autostart&level=${lv}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
    const s = await waitFor(page, (x) => x.phase === 'play' || x.card === 'loaderror', 5000, `the ${name} to start`);
    check(`with the challenge atlas blocked, the ${name} still starts`, s.phase === 'play' && s.card === null, `phase ${s.phase}, card ${s.card}`);
    await ctx.close();
  }
  // The lab's burner: every lit frame (the tall one, then the two that lean) reaches the top of the flame box.
  {
    const { ctx, page } = await openPage(browser, { width: 960, height: 540, query: '&nointro' });
    const tips = await page.evaluate(async () => {
      const Z = window.__zorn;
      const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
      const b = Z.level.burners[0];
      const box = { x: b.x - Z.tune.burnerFlameWidth / 2, y: b.baseY - Z.tune.burnerFlameHeight, w: Z.tune.burnerFlameWidth };
      const out = {};
      for (const [name, t] of [['tall', 2], ['left', 9], ['right', 14]]) {
        let row = 99;
        for (let i = 0; i < 40; i++) {
          Z.place(b.x / 16 - 4, Z.level.floorY);
          const c = Z.game.sim.camera;
          c.x = c.prevX = b.x - 240;
          Z.game.sim.burners[0].phase = 'active';
          Z.game.sim.burners[0].t = t;
          await frame();
          if (i < 30) continue;
          const canvas = document.getElementById('game');
          const k = canvas.width / 480;
          const g = canvas.getContext('2d');
          // The first canvas row, down from the box's top, with flame in it.
          const x0 = Math.round((box.x - 4 - c.x) * k);
          const w = Math.round((box.w + 8) * k);
          for (let dy = 0; dy < 12 * k; dy++) {
            const d = g.getImageData(x0, Math.round((box.y - c.y) * k) + dy, w, 1).data;
            let hit = false;
            for (let j = 0; j < d.length; j += 4) if (d[j] > 150 && d[j] > d[j + 1] && d[j + 2] < 60) hit = true; // flame red, orange and yellow: not the beige wall, nor the dark room's teal
            if (hit) { row = Math.min(row, dy / k); break; }
          }
        }
        out[name] = row;
      }
      return out;
    });
    check('each lit burner frame reaches the top of the flame box (within a px), so the flame is as tall as what hurts', Object.values(tips).every((r) => r <= 1), JSON.stringify(tips));

    // The dark classroom is drawn in its cool palette, with no overlay: black wall, teal floor, and a
    // lit flame in its own warm colours. Outside the stretch the lab keeps its beige wall.
    const room = await page.evaluate(async () => {
      const Z = window.__zorn;
      const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
      const L = Z.level;
      const at = async (wx) => {
        for (let i = 0; i < 12; i++) {
          Z.place(wx / 16, L.floorY);
          const c = Z.game.sim.camera;
          c.x = c.prevX = wx - 240;
          await frame();
        }
        const canvas = document.getElementById('game');
        const k = canvas.width / 480;
        const g = canvas.getContext('2d');
        const px = (x, y) => Array.from(g.getImageData(Math.round(x * k), Math.round((y - Z.game.sim.camera.y) * k), 1, 1).data.slice(0, 3));
        // Bare wall high up, between the windows' tops and the ceiling; floor just below where he stands.
        return { wall: px(40, 52), floor: px(40, L.floorY + 6) };
      };
      // Either side of the dark classroom's doorway wall: the prep area's lit wall to its left, the
      // dark room's black wall from its right edge on (Nick, Dec 12: no lit gap between them).
      const dw = L.decor.doorways[L.decor.doorways.length - 1];
      for (let i = 0; i < 12; i++) {
        Z.place((dw - 120) / 16, L.floorY);
        const c = Z.game.sim.camera;
        c.x = c.prevX = dw - 240;
        await frame();
      }
      const canvas = document.getElementById('game');
      const k = canvas.width / 480;
      const g = canvas.getContext('2d');
      const camX = Z.game.sim.camera.x;
      const px = (wx, y) => Array.from(g.getImageData(Math.round((wx - camX) * k), Math.round((y - Z.game.sim.camera.y) * k), 1, 1).data.slice(0, 3));
      const edge = { at: L.cool.from - dw, left: px(dw - 8, 52), right: [1, 6, 14, 40].map((d) => px(L.cool.from + d, 52)) };
      return { cool: await at((L.cool.from + L.cool.to) / 2), lab: await at(L.cool.from - 600), edge };
    });
    check('the dark classroom starts right at its doorway wall: lit just left of the wall, black just right of it',
      room.edge.at === 4 && room.edge.left[0] > 200 && room.edge.right.every(([r, g, b]) => r + g + b < 60), JSON.stringify(room.edge));
    const [wr, wg, wb] = room.cool.wall;
    const [fr, fg, fb] = room.cool.floor;
    check('the dark classroom has a black wall and a teal floor, and the lab outside it keeps its beige wall',
      wr + wg + wb < 60 && fg > fr + 40 && fb > fr + 40 && room.lab.wall[0] > 200 && room.lab.wall[2] < room.lab.wall[0], JSON.stringify(room));
    await ctx.close();
  }
  // The walls between the rooms stand in front of him, above the open doors. Stopped in a doorway, on a portrait
  // phone, he shows: the wall ends over his head. Compare his box with him there and with him away, same camera.
  {
    const { ctx, page } = await openPage(browser, { width: 390, height: 844, touch: true, query: '&nointro' });
    const seen = await page.evaluate(async () => {
      const Z = window.__zorn;
      const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
      const L = Z.level;
      const door = L.decor.doorways[0];
      const w = Z.tune.playerWidth;
      const h = Z.tune.playerHeight;
      const x = door - w / 2; // his centre on the doorway's centre: under the wall's end
      const read = async (px) => {
        for (let i = 0; i < 20; i++) {
          Z.place((px + w / 2) / 16, L.floorY);
          Z.game.sim.shieldTimer = 0;
          const c = Z.game.sim.camera;
          c.x = c.prevX = door - 240;
          await frame();
        }
        const canvas = document.getElementById('game');
        const k = canvas.width / 480;
        const g = canvas.getContext('2d');
        const c = Z.game.sim.camera;
        return { at: Z.game.sim.player.x, data: Array.from(g.getImageData(Math.round((x - c.x) * k), Math.round((L.floorY - h - c.y) * k), Math.round(w * k), Math.round(h * k)).data) };
      };
      const here = await read(x);
      const away = await read(door - 200);
      let differ = 0;
      for (let i = 0; i < here.data.length; i += 4) {
        if (Math.abs(here.data[i] - away.data[i]) + Math.abs(here.data[i + 1] - away.data[i + 1]) + Math.abs(here.data[i + 2] - away.data[i + 2]) > 60) differ++;
      }
      return { standing: here.at === x, differ, of: here.data.length / 4 };
    });
    check('portrait: stopped in a doorway, under the wall, he shows', seen.standing && seen.differ > seen.of * 0.2, JSON.stringify(seen));
    await ctx.close();
  }
  // The galleria's beam, lowered: its painted deck covers the bridge's walking surface at both banks.
  const { ctx, page } = await openPage(browser, { width: 960, height: 540, query: '&nointro&level=3' });
  const deck = await page.evaluate(async () => {
    const Z = window.__zorn;
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
    const b = Z.level.task.bridge;
    const T = Z.game.sim.task;
    T.got = T.got.map(() => true);
    T.n = T.got.length;
    T.done = true;
    T.t = 600;
    let out = null;
    for (let i = 0; i < 120; i++) {
      Z.place((b.x + b.w / 2) / 16, b.y);
      const c = Z.game.sim.camera;
      c.x = c.prevX = b.x + b.w / 2 - 240;
      Z.game.sim.hp = Z.tune.health;
      Z.game.sim.shieldTimer = 600;
      await frame();
      const cam = Z.game.sim.camera;
      if (i < 90) continue;
      const canvas = document.getElementById('game');
      const k = canvas.width / 480;
      const g = canvas.getContext('2d');
      const at = (x, y) => Array.from(g.getImageData(Math.round((x - cam.x) * k), Math.round((y - cam.y) * k), 1, 1).data);
      // Just inside each bank, two px under the deck's top: painted beam, not the pit behind it.
      out = { left: at(b.x + 2, b.y + 2), right: at(b.x + b.w - 3, b.y + 2) };
    }
    return out;
  });
  const beam = (p) => p[3] === 255 && p[0] > 120 && p[2] < 110 && p[0] - p[2] > 70; // the beam's orange and its brown shading, not the pit's black
  check('the lowered beam is painted from bank to bank, where he can walk on it', beam(deck.left) && beam(deck.right), `left rgb ${deck.left.slice(0, 3)}, right rgb ${deck.right.slice(0, 3)}`);
  await shot(page, 'galleria-beam-lowered');
  await ctx.close();
}

async function hallDesktop(browser) {
  const check = checker('hall desktop');
  const { ctx, page, log, go } = await openPage(browser, { width: 1280, height: 800, query: '&nointro&level=2' });
  const F = await hallFacts(page);
  const keys = { hold: () => page.keyboard.down('ArrowRight'), release: () => page.keyboard.up('ArrowRight') };

  // The opening: straight into play, the countdown showing, sound off.
  let s = await snap(page);
  check('?level=2 opens the locker hall, in play, with its own page title', s.levelId === F.id && s.levelIndex === 1 && s.phase === 'play' && s.title === F.en.titleHall, `${s.levelId}, ${s.title}`);
  check('the HUD shows the countdown to the bell, labelled, with sound muted', s.muted && s.hud.timeLabel === F.en.hudBellIn && s.hud.timeLabelShown && /^(1:00|0:5\d)/.test(s.hud.time), `${s.hud.timeLabel} ${s.hud.time}`);
  check('play opens with no caption: the big clock says it all', s.caption === '', s.caption);
  await settle(page);
  await shot(page, 'hall-desktop-opening');
  await sleep(600);
  const waiting = await snap(page);
  await page.keyboard.down('ArrowRight');
  await sleep(90);
  await page.keyboard.up('ArrowRight');
  await sleep(1300);
  const later = await snap(page);
  check('the countdown waits for his first move, then runs whether he moves or not', waiting.runTicks === 0 && waiting.hud.time === '1:00' && later.runTicks > 60 && later.hud.time !== '1:00', `${waiting.hud.time} then ${later.hud.time}`);

  // A locker: shut, rattling, open.
  await lockerStates(page, F, check, 'hall-desktop');
  const d = F.doors[0];
  // Standing where the door swings.
  await waitFor(page, (x) => x.doors[0].phase === 'safe' && x.doors[0].t < 30, 6000, 'the locker to shut again');
  // The throwers on this stretch are grounded first, so only the door can cost the segment.
  await page.evaluate(() => {
    const Z = window.__zorn;
    Z.game.level.staticlings.forEach((def, i) => {
      if (!def.throws) return;
      Z.game.sim.staticlings[i].grounded = true;
      Z.game.sim.staticlings[i].shot = null;
    });
  });
  await stand(page, d.x + LOCKER.w + F.w / 2 + 1, F.floorY); // clear of the body, inside the door's swing
  const stoodAt = (await snap(page)).tick;
  s = await waitFor(page, (x) => x.hp < F.hp || x.tick > stoodAt + 260, 8000, 'the door to swing out');
  check('standing where the door swings costs one segment of the life bar when it opens', s.hp === F.hp - 1 && s.doors[0].phase === 'active', `life ${s.hp}, door ${s.doors[0].phase}`);
  // Standing on the locker.
  await stand(page, d.x + LOCKER.w / 2, F.floorY - LOCKER.h);
  const from = (await snap(page)).tick;
  await waitFor(page, (x) => x.tick > from + 220, 8000, 'a whole door cycle on top of the locker');
  s = await snap(page);
  check('the top of a locker is a safe place to stand through a whole cycle of its door', s.hp === F.hp && s.grounded && Math.abs(s.y + F.h - (F.floorY - LOCKER.h)) < 1, `life ${s.hp}, feet ${s.y + F.h}`);

  // A book cart at its easy tempo. The third one: a Staticling patrols the floor in front of the first,
  // and on a busy machine it could reach him three times while these checks waited; the second
  // and fourth wait at their near ends for him.
  const c = F.carts[2];
  await stand(page, c.xMin - 90, F.floorY);
  await settle(page);
  const easy = await cartSpeed(page, 2);
  check('a book cart rolls at its set speed', Math.abs(easy - F.cartSpeed) < 3, `${easy.toFixed(1)} px/s`);
  s = await snap(page);
  check('before the rush nobody rides the carts', !s.rush && s.carts.every((k) => k.rider === 'none'));
  await shot(page, 'hall-desktop-cart');
  // The cart keeps rolling: sample its rim while it is well inside the view, however busy the machine is.
  await waitFor(page, (x) => { const left = Math.round(x.carts[2].x) - Math.round(x.cameraX); return left > 40 && left < 380; }, 12000, 'the cart to be well inside the view');
  const rim = await cartRim(page, 2);
  check('a book cart has a pale rim along its whole top, exactly at the height he lands on, with a dark line over it', rim.onScreen && rim.pale === rim.across && rim.darkAbove === rim.across, JSON.stringify(rim));

  // The protein bar: left where it is at a full bar, eaten when he is hurt.
  await stand(page, F.proteins[0].x, F.floorY);
  await settle(page);
  await shot(page, 'hall-desktop-protein');
  await page.keyboard.down('KeyW');
  await sleep(450);
  await page.keyboard.up('KeyW');
  await waitFor(page, (x) => x.grounded, 2000, 'landing');
  s = await snap(page);
  check('at a full life bar a jump through the protein bar leaves it where it is', s.proteins[0] === true && s.hp === F.hp, JSON.stringify(s.proteins));
  await page.evaluate(() => { window.__zorn.game.sim.hp = 1; });
  await page.keyboard.down('KeyW');
  s = await waitFor(page, (x) => !x.proteins[0], 2000, 'the protein bar');
  await page.keyboard.up('KeyW');
  await sleep(80);
  s = await snap(page);
  check('hurt, a jump into the protein bar refills the life bar, with no caption', s.hp === F.hp && s.caption === '', `${s.hp}; ${s.caption}`);

  // The late rush, with sound muted: the caption carries the music cue, the notes are on the wall.
  await stand(page, F.doors[1].x - 40, F.floorY);
  await settle(page);
  await capStart(page);
  await setClock(page, F.rushTime + 0.4);
  s = await waitFor(page, (x) => x.rush, 3000, 'the late rush');
  await sleep(700);
  const heard = await capStop(page);
  s = await snap(page);
  check('fifteen seconds left: the late rush starts; muted, nothing is written: the big clock carries it', s.muted && heard.length === 0 && !(await page.isHidden('#bell-clock')), heard.join(' | '));
  check('the countdown reads fifteen seconds or less', /^0:(1[0-5]|0\d)/.test(s.hud.time) && s.hud.timeLabel === F.en.hudBellIn, s.hud.time);
  await shot(page, 'hall-desktop-rush-notes');
  await stand(page, c.xMin - 90, F.floorY);
  await settle(page);
  s = await waitFor(page, (x) => x.carts.some((k) => k.rider === 'live'), 5000, 'the Staticlings to board the carts');
  const rushed = await cartSpeed(page, 0);
  check('in the rush the carts carry riders and keep the same speed (only their animation quickens)', Math.abs(rushed - F.cartSpeed) < 3, `${rushed.toFixed(1)} px/s`);
  await shot(page, 'hall-desktop-cart-rush');

  // The panic clock never moves: with him right under it, it fades so he shows through.
  const over = await clockOverHim(page);
  check('the ten-second clock stays at the top centre when he rises under it, and fades so he shows through', over.shown && over.panic && over.moved < 4 && over.faded, `moved ${over.moved.toFixed(1)} px; faded ${over.faded}; ${over.aside}`);
  await shot(page, 'hall-desktop-clock-see-through');
  await setClock(page, 60);

  // The galleria exit, on time.
  await stand(page, F.exit.x - 200, F.floorY);
  await settle(page);
  await shot(page, 'hall-desktop-exit-far');
  await stand(page, F.exit.x - 60, F.floorY);
  await settle(page);
  await shot(page, 'hall-desktop-exit-near');
  s = await reachExit(page, F, keys.hold, keys.release);
  check('the galleria doors end the level and start its exit scene', s.phase === 'outro' && s.caption.includes(F.en.hallOutro1), s.caption);
  await shot(page, 'hall-desktop-outro');
  await pastLockout(page);
  await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  let body = await page.textContent('#card-body');
  check('results card: ON TIME stamp, nothing else, Next level and Replay', (await page.textContent('#card-title')) === F.en.resultsTitleHall && (await page.textContent('#card-body .stamp.ontime')) === F.en.resultsOnTime && !body.includes(F.en.resultsSpare) && s.result.onTime === true && s.cardButtons.join() === 'card-next,card-button', s.cardButtons.join());
  const tabs = await tabBothWays(page);
  check('results card: Tab stays on its two buttons; nothing behind is focusable', tabs.stays && tabs.inert && tabs.reachable.length === 0, tabs.seen);
  await shot(page, 'hall-desktop-results');

  // Late: the bell rings in the hall, play stops, and TARDY! sends him back to the lab door.
  await go('&nointro&level=2');
  await capStart(page);
  await setClock(page, 0.5);
  s = await waitFor(page, (x) => x.bellRung, 3000, 'the tardy bell');
  await sleep(300);
  const rang = await capStop(page);
  s = await snap(page);
  check('the bell rings at zero: play stops and the caption says TARDY', rang.includes(F.en.toastTardy) && s.phase === 'tardy' && s.mode === 'tardy', rang.join(' | '));
  await shot(page, 'hall-desktop-late');
  s = await waitFor(page, (x) => x.card === 'tardy', 4000, 'the tardy card');
  check('the TARDY card offers one button: start the hall over', (await page.textContent('#card-title')) === F.en.tardyTitle && (await page.textContent('#card-button')) === F.en.tardyRetry && s.cardButtons.join() === 'card-button' && s.clearsRecorded === 0, s.cardButtons.join());
  await shot(page, 'hall-desktop-tardy');
  await sleep(600);
  await page.click('#card-button');
  s = await waitFor(page, (x) => x.card === null && x.phase === 'play' && x.hud.time !== '0:00', 3000, 'the hall again');
  check('Try again starts the hall over from the lab door, with the full sixty seconds', s.levelIndex === 1 && s.runTicks === 0 && !s.bellRung && /^1:00/.test(s.hud.time), `${s.hud.time} ${s.runTicks}`);

  // A whole run by the scripted player, with real key events.
  const want = await dryRun(page, 'zero');
  const run = await botToExit(page, 'zero', 'keys');
  await pastLockout(page);
  await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  check('bot, keys: clears the hall on time without a hit, touching no atom', run.atExit.phase === 'outro' && s.result.atoms === 0 && s.result.wipeouts === 0 && s.result.onTime === true && s.hp === F.hp, `${secs(s.result.timeTicks)}`);
  check('the real run matches the same route simulated without a page', s.result.timeTicks === want.timeTicks && s.result.atoms === want.atoms, `${s.result.timeTicks} vs ${want.timeTicks} steps`);

  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();
}

// Level 1 into Level 2, into Level 3 and back: what a player who never types an address sees.
async function campaign(browser) {
  const check = checker('campaign');
  const { ctx, page, log } = await openPage(browser, { width: 1280, height: 800, query: '&nointro' });
  const L1 = await levelFacts(page);
  await place(page, L1.exitTile - 2, L1.floorY);
  await page.keyboard.down('ArrowRight');
  const labScene = await waitFor(page, (x) => x.phase === 'outro', 4000, 'the lab exit');
  await page.keyboard.up('ArrowRight');
  check('the lab exit has its story over the picture', labScene.caption.includes(L1.en.outro1) && await page.locator('#picture > #caption').count() === 1, labScene.caption);
  await pastLockout(page);
  await page.click('#btn-skip');
  let s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  const carried = s.result.livesLeft;
  check('Level 1 results offer Next level first, focused', s.focus === 'card-next' && (await page.textContent('#card-next')) === L1.en.nextLevel && s.hasNext);
  await shot(page, 'campaign-results-1');
  await sleep(600);
  await page.keyboard.press('Enter');
  await waitFor(page, (x) => x.levelIndex === 1 && x.card === null, 2000, 'the locker hall');
  await sleep(150); // one frame for the HUD to follow
  s = await snap(page);
  const F = await hallFacts(page);
  check('Enter on Next level starts the locker hall with the extra lives carried over', s.levelId === F.id && s.lives === carried && s.title === F.en.titleHall && s.hud.timeLabel === F.en.hudBellIn && !s.standalone, `${s.lives} of ${carried} extra lives, ${s.title}, ${s.hud.timeLabel}, standalone ${s.standalone}, ${s.levelId} vs ${F.id}`);
  if (s.phase !== 'play') await page.click('#btn-skip');
  await waitFor(page, (x) => x.phase === 'play', 2000, 'play in the hall');
  await stand(page, F.exit.x - 40, F.floorY);
  await page.keyboard.down('ArrowRight');
  const hallScene = await waitFor(page, (x) => x.phase === 'outro', 5000, 'the galleria doors');
  await page.keyboard.up('ArrowRight');
  check('the hall exit has its story over the picture', hallScene.caption.includes(F.en.hallOutro1) && await page.locator('#picture > #caption').count() === 1, hallScene.caption);
  await pastLockout(page);
  await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  const body = await page.textContent('#card-body');
  check('Level 2 results show the campaign score and offer Next level first, focused', body.includes(F.en.resultsCampaign) && s.hasNext && s.focus === 'card-next' && s.cardButtons.join() === 'card-next,card-button', s.cardButtons.join());
  const carried2 = s.result.livesLeft;
  const banked = s.result.campaignScore;
  await shot(page, 'campaign-results-2');
  await sleep(600);
  await page.keyboard.press('Enter');
  await waitFor(page, (x) => x.levelIndex === 2 && x.card === null, 4000, 'the galleria');
  await sleep(150);
  s = await snap(page);
  const G = await galleriaFacts(page);
  check('Enter on Next level starts the galleria with the extra lives carried over and a plain clock', s.levelId === G.id && s.lives === carried2 && s.title === G.en.titleGalleria && s.hud.timeLabel === G.en.hudTime && !s.standalone, `${s.lives} of ${carried2} extra lives, ${s.title}, ${s.hud.timeLabel}`);
  if (s.phase !== 'play') await page.click('#btn-skip');
  await waitFor(page, (x) => x.phase === 'play', 2000, 'play in the galleria');
  const galleryScene = await reachCafeteria(page, G, () => page.keyboard.down('ArrowRight'), () => page.keyboard.up('ArrowRight'));
  check('the cafeteria exit has its story over the picture', galleryScene.caption.includes(G.en.galleriaOutro1) && await page.locator('#picture > #caption').count() === 1, galleryScene.caption);
  await pastLockout(page);
  await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  check('on results, the caption stays over the picture, never back in the page above it', await page.locator('#picture > #caption').count() === 1 && await page.locator('#app > #caption').count() === 0);
  const body3 = await page.textContent('#card-body');
  check('Level 3 results add to the campaign score and offer Next level first, focused', body3.includes(G.en.resultsCampaign) && s.result.campaignScore === banked + s.result.score && s.hasNext && s.focus === 'card-next' && s.cardButtons.join() === 'card-next,card-button', `${s.cardButtons.join()}; ${banked} + ${s.result.score} = ${s.result.campaignScore}`);
  const carried3 = s.result.livesLeft;
  const banked3 = s.result.campaignScore;
  await shot(page, 'campaign-results-3');
  await sleep(600);
  await page.keyboard.press('Enter');
  await waitFor(page, (x) => x.levelIndex === 3 && x.card === null, 4000, 'the cafeteria');
  await sleep(150);
  s = await snap(page);
  const C = await lunchFacts(page);
  check('Enter on Next level starts the cafeteria with the extra lives and the score carried over, and no scene with nointro', s.levelId === C.id && s.lives === carried3 && s.shownScore === banked3 && s.title === C.en.titleLunch && s.phase === 'play' && !s.standalone, `${s.lives} of ${carried3} extra lives, ${s.title}, ${s.phase}`);
  const serviceScene = await reachService(page, C, () => page.keyboard.down('ArrowRight'), () => page.keyboard.up('ArrowRight'));
  check('the service door has its story over the picture', serviceScene.caption.includes(C.en.lunchOutro1) && await page.locator('#picture > #caption').count() === 1, serviceScene.caption);
  await pastLockout(page);
  await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  const body4 = await page.textContent('#card-body');
  check('Level 4 results add to the campaign score and offer Next level first, focused', body4.includes(C.en.resultsCampaign) && s.result.campaignScore === banked3 + s.result.score && s.hasNext && s.focus === 'card-next' && s.cardButtons.join() === 'card-next,card-button', `${s.cardButtons.join()}; ${banked3} + ${s.result.score} = ${s.result.campaignScore}`);
  const carried4 = s.result.livesLeft;
  const banked4 = s.result.campaignScore;
  await shot(page, 'campaign-results-4');
  await sleep(600);
  await page.keyboard.press('Enter');
  await waitFor(page, (x) => x.levelIndex === 4 && x.card === null, 4000, 'the staff office');
  await sleep(150);
  s = await snap(page);
  const O = await officeFacts(page);
  check('Enter on Next level starts the staff office with the extra lives and the score carried over', s.levelId === O.id && s.lives === carried4 && s.shownScore === banked4 && s.title === O.en.titleOffice && s.phase === 'play', `${s.lives} of ${carried4} extra lives, ${s.title}, ${s.phase}`);
  const officeScene = await reachOfficeDoor(page, O, () => page.keyboard.down('ArrowRight'), () => page.keyboard.up('ArrowRight'));
  check('the office door has its story over the picture', officeScene.caption.includes(O.en.officeOutro1), officeScene.caption);
  await pastLockout(page);
  await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  const body5 = await page.textContent('#card-body');
  check('Level 5 results add to the campaign score and offer Next level first, focused', body5.includes(O.en.resultsCampaign) && s.result.campaignScore === banked4 + s.result.score && s.hasNext && s.focus === 'card-next' && s.cardButtons.join() === 'card-next,card-button', `${s.cardButtons.join()}; ${banked4} + ${s.result.score} = ${s.result.campaignScore}`);
  const carried5 = s.result.livesLeft;
  const banked5 = s.result.campaignScore;
  await shot(page, 'campaign-results-5');
  await sleep(600);
  await page.keyboard.press('Enter');
  await waitFor(page, (x) => x.levelIndex === 5 && x.card === null, 4000, 'the gymnasium');
  await sleep(150);
  s = await snap(page);
  const Y = await gymFacts(page);
  check('Enter on Next level starts the gymnasium with the extra lives and the score carried over', s.levelId === Y.id && s.lives === carried5 && s.shownScore === banked5 && s.title === Y.en.titleGym && s.phase === 'play', `${s.lives} of ${carried5} extra lives, ${s.title}, ${s.phase}`);
  const gymScene = await reachGymDoor(page, Y, () => page.keyboard.down('ArrowRight'), () => page.keyboard.up('ArrowRight'));
  check('the Field House doors have their story over the picture', gymScene.caption.includes(Y.en.gymOutro1), gymScene.caption);
  await pastLockout(page);
  await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  const body6 = await page.textContent('#card-body');
  check('Level 6 results add to the campaign score and offer Next level first, focused', body6.includes(Y.en.resultsCampaign) && s.result.campaignScore === banked5 + s.result.score && s.hasNext && s.focus === 'card-next' && s.cardButtons.join() === 'card-next,card-button', `${s.cardButtons.join()}; ${banked5} + ${s.result.score} = ${s.result.campaignScore}`);
  const carried6 = s.result.livesLeft;
  const banked6 = s.result.campaignScore;
  await shot(page, 'campaign-results-6');
  await sleep(600);
  await page.keyboard.press('Enter');
  await waitFor(page, (x) => x.levelIndex === 6 && x.card === null, 4000, 'the Field House');
  await sleep(150);
  s = await snap(page);
  const H8 = await fhFacts(page);
  check('Enter on Next level starts the Field House with the extra lives and the score carried over', s.levelId === H8.id && s.lives === carried6 && s.shownScore === banked6 && s.title === H8.en.titleFieldhouse && s.phase === 'play', `${s.lives} of ${carried6} extra lives, ${s.title}, ${s.phase}`);
  const fhScene = await reachFhDoor(page, H8, () => page.keyboard.down('ArrowRight'), () => page.keyboard.up('ArrowRight'));
  check('the Field House far door has its story over the picture', fhScene.caption.includes(H8.en.fieldOutro1), fhScene.caption);
  await pastLockout(page);
  await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  const body7 = await page.textContent('#card-body');
  check('Level 7 results add to the campaign score and offer Next level first, focused', body7.includes(H8.en.resultsCampaign) && s.result.campaignScore === banked6 + s.result.score && s.hasNext && s.focus === 'card-next' && s.cardButtons.join() === 'card-next,card-button', `${s.cardButtons.join()}; ${banked6} + ${s.result.score} = ${s.result.campaignScore}`);
  const carried7 = s.result.livesLeft;
  const banked7 = s.result.campaignScore;
  await shot(page, 'campaign-results-7');
  await sleep(600);
  await page.keyboard.press('Enter');
  await waitFor(page, (x) => x.levelIndex === 7 && x.card === null, 4000, 'the auditorium');
  await sleep(150);
  s = await snap(page);
  const A = await audFacts(page);
  check('Enter on Next level starts the auditorium with the extra lives and the score carried over', s.levelId === A.id && s.lives === carried7 && s.shownScore === banked7 && s.title === A.en.titleAuditorium && s.phase === 'play', `${s.lives} of ${carried7} extra lives, ${s.title}, ${s.phase}`);
  const audScene = await reachAudDoor(page, A, () => page.keyboard.down('ArrowRight'), () => page.keyboard.up('ArrowRight'));
  check('the basement door has its story over the picture', audScene.caption.includes(A.en.auditoriumOutro1), audScene.caption);
  await pastLockout(page);
  await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  const body8 = await page.textContent('#card-body');
  check('Level 8 results add to the campaign score and offer Next level first, focused', body8.includes(A.en.resultsCampaign) && s.result.campaignScore === banked7 + s.result.score && s.hasNext && s.focus === 'card-next' && s.cardButtons.join() === 'card-next,card-button', `${s.cardButtons.join()}; ${banked7} + ${s.result.score} = ${s.result.campaignScore}`);
  const carried8 = s.result.livesLeft;
  const banked8 = s.result.campaignScore;
  await shot(page, 'campaign-results-8');
  await sleep(600);
  await page.keyboard.press('Enter');
  await waitFor(page, (x) => x.levelIndex === 8 && x.card === null, 4000, 'the basement');
  await sleep(150);
  s = await snap(page);
  const B9 = await bsFacts(page);
  check('Enter on Next level starts the basement with the extra lives and the score carried over', s.levelId === B9.id && s.lives === carried8 && s.shownScore === banked8 && s.title === B9.en.titleBasement && s.phase === 'play', `${s.lives} of ${carried8} extra lives, ${s.title}, ${s.phase}`);
  const bsScene = await takeCapsule(page, B9);
  check('taking the capsule starts the ending, its story over the picture', bsScene.scene.id === 'ending' && bsScene.caption.includes(B9.en.ending1), bsScene.caption);
  check('the last level banks its score into the campaign as the ending starts', bsScene.result && bsScene.result.campaignScore === banked8 + bsScene.result.score, JSON.stringify(bsScene.result));
  await pastLockout(page);
  await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.onTitle, 2000, 'the title screen');
  check('Skip in the ending goes back to the title screen, with no results card', s.onTitle && s.card === null && (await page.isVisible('#title-start')), `${s.phase}, card ${s.card}`);
  await shot(page, 'campaign-title-after-ending');
  await page.click('#title-start');
  s = await waitFor(page, (x) => !x.onTitle && x.levelIndex === 0, 3000, 'Level 1 again');
  check('New Game from there starts a new campaign: three extra lives, no score', s.lives === 3 && s.score === 0 && s.title === L1.en.title, `${s.lives} lives, ${s.title}`);
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();
}

async function hallPhone(browser) {
  const check = checker('hall phone 360x740');
  const { ctx, page, log } = await openPage(browser, { width: 360, height: 740, touch: true, query: '&nointro&level=2' });
  const F = await hallFacts(page);
  const rig = await touchRig(page);
  const R = await rig.centre('pad-right');
  const J = await rig.centre('pad-jump');
  const thumb = { hold: () => rig.down(1, R), release: () => rig.up(1) };

  let g = await pageGeometry(page);
  check('the hall fits a 360 px wide phone with no scrolling; playfield at 16:9', g.sw <= g.vw && g.sh <= g.vh && Math.abs(g.canvas.w - g.vw) <= 1 && Math.abs(g.canvas.w / g.canvas.h - 16 / 9) < 0.01, `${g.sw}x${g.sh} in ${g.vw}x${g.vh}`);
  let s = await snap(page);
  check('the countdown is on the phone HUD, labelled', s.hud.timeLabel === F.en.hudBellIn && s.hud.timeLabelShown && /^(1:00|0:5\d)/.test(s.hud.time), `${s.hud.timeLabel} ${s.hud.time}`);
  await settle(page);
  await shot(page, 'hall-phone-opening');
  await lockerStates(page, F, check, 'hall-phone');
  await stand(page, F.carts[0].xMin - 90, F.floorY);
  await settle(page);
  await shot(page, 'hall-phone-cart');

  // The rush on a phone, muted.
  await stand(page, F.doors[1].x - 40, F.floorY);
  await settle(page);
  await capStart(page);
  await setClock(page, F.rushTime + 0.4);
  await waitFor(page, (x) => x.rush, 3000, 'the late rush');
  await sleep(700);
  const heard = await capStop(page);
  g = await pageGeometry(page);
  check('muted on a phone, the rush writes nothing over the picture; the big clock carries it', (await snap(page)).muted && heard.length === 0 && !(await page.isHidden('#bell-clock')), heard.join(' | '));
  await shot(page, 'hall-phone-rush');
  await stand(page, F.exit.x - 60, F.floorY);
  await settle(page);
  await shot(page, 'hall-phone-exit');

  // Every atom, by the scripted player on the touch pads.
  const want = await dryRun(page, 'all');
  const run = await botToExit(page, 'all', 'touch');
  await shot(page, 'hall-phone-outro');
  await pastLockout(page);
  await page.tap('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  check(`bot, touch pads: ${F.total}/${F.total} clear on time with the gold stamp`, s.result.atoms === F.total && s.result.gold && s.result.onTime === true && s.result.wipeouts === 0 && s.result.timeTicks === want.timeTicks && sameResult(s.result, run.atExit.result), secs(s.result.timeTicks));
  let cg = await cardGeometry(page);
  check('results card with both stamps fits on screen without scrolling; buttons at least 48 CSS px', cardReachable(cg), `card ${cg.card.w.toFixed(0)} x ${cg.card.h.toFixed(0)} in ${cg.vw} x ${cg.vh}${cg.scrolls ? ', scrolls' : ''}`);
  await shot(page, 'hall-phone-results');
  const stored = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), HALL_BEST_KEY));
  check('the hall keeps its own best on the device', !!stored && stored.atoms === F.total && stored.timeTicks === s.result.timeTicks, JSON.stringify(stored));
  await sleep(600);
  await page.tap('#card-button');
  await waitFor(page, (x) => x.phase === 'play' && x.card === null, 2000, 'Replay');

  // The Coffee taken in a hurry: the caption lane must say it does not protect before the first wet floor arrives.
  const jumpPad = { hold: () => rig.down(2, J), release: () => rig.up(2) };
  let dash = await coffeeToWetFloor(page, F, thumb, jumpPad);
  const silent = (d) => d.between.length > 30 && d.between.every((r) => r.caption === '');
  check('multi-touch: hopping for the Coffee with RIGHT held, the first wet floor costs a segment within two seconds', dash.atSpill && dash.steps > 60 && dash.steps < 120, `${dash.steps} steps after the pickup`);
  check('from the pickup to that wet floor nothing is written over the picture', silent(dash), [...new Set(dash.between.map((r) => r.caption))].join(' | '));
  await shot(page, 'hall-phone-coffee-dash');
  await restart(page, F);

  // A second pass on the same page, a few frames after Replay so its first frame has cleared the old run's caption.
  await sleep(150);
  s = await snap(page);
  check('second pass: the countdown label and the page title are right', s.lang === 'en' && s.hud.timeLabel === F.en.hudBellIn && s.title === F.en.titleHall, `${s.hud.timeLabel}; ${s.title}`);
  const bar = await toolbarFits(page);
  check('second pass: toolbar labels are not clipped', bar.every((b) => !b.clipped && Math.min(b.w, b.h) >= 48), bar.map((b) => `${b.text} ${b.w.toFixed(0)}`).join(', '));
  dash = await coffeeToWetFloor(page, F, thumb, jumpPad);
  check('second pass: the same hurried run, nothing written either', silent(dash), [...new Set(dash.between.map((r) => r.caption))].join(' | '));
  await restart(page, F);
  await page.evaluate(() => { const sim = window.__zorn.game.sim; sim.coffee.timer = 300; sim.goggles.worn = true; });
  await sleep(120);
  g = await pageGeometry(page);
  s = await snap(page);
  check('second pass: with the Goggles and Coffee chips showing the page still fits', g.sw <= g.vw && g.sh <= g.vh && s.hud.chips.length === 2, s.hud.chips.join(' | '));
  await shot(page, 'hall-phone-2');
  await reachExit(page, F, thumb.hold, thumb.release);
  await pastLockout(page);
  await page.tap('#btn-skip');
  await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  cg = await cardGeometry(page);
  check('second pass: results card fits on screen without scrolling', cardReachable(cg) && (await page.textContent('#card-title')) === F.en.resultsTitleHall, `card ${cg.card.w.toFixed(0)} x ${cg.card.h.toFixed(0)} in ${cg.vw} x ${cg.vh}${cg.scrolls ? ', scrolls' : ''}`);
  await shot(page, 'hall-phone-results-2');
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();

  // Landscape: the card has three rows more than Level 1's.
  const wide = await openPage(browser, { width: 740, height: 360, touch: true, query: '&nointro&level=2' });
  const rig2 = await touchRig(wide.page);
  const R2 = await rig2.centre('pad-right');
  const J2 = await rig2.centre('pad-jump');
  g = await pageGeometry(wide.page);
  check('landscape: the hall fits with no scrolling and the pads sit beside the playfield', g.sw <= g.vw && g.sh <= g.vh && g.right.right <= g.canvas.x + 0.5 && g.jump.x >= g.canvas.right - 0.5, `${g.sw}x${g.sh} in ${g.vw}x${g.vh}`);
  await settle(wide.page);
  await shot(wide.page, 'hall-landscape-opening');
  await reachExit(wide.page, F, () => rig2.down(1, R2), () => rig2.up(1));
  await pastLockout(wide.page);
  await wide.page.tap('#btn-skip');
  await waitFor(wide.page, (x) => x.card === 'results', 1500, 'results');
  cg = await cardGeometry(wide.page);
  check('landscape: the results card fits on screen without scrolling', cardReachable(cg), `card ${cg.card.w.toFixed(0)} x ${cg.card.h.toFixed(0)} in ${cg.vw} x ${cg.vh}${cg.scrolls ? ', scrolls' : ''}`);
  await shot(wide.page, 'hall-landscape-results');
  check('landscape: no console errors or warnings', wide.log.console.length === 0, wide.log.console.join(' | '));
  await wide.ctx.close();
}


// ---- A Level 2 sprite sheet that does not load -----------------------------------
// Level 1 draws nothing from the Level 2 pack, so it must start and play without
// it. The step into Level 2 is where the missing sheet matters: the artwork card
// opens there, with Replay beside Try again.

// The prep area's sheet belongs to Level 1 alone: a level started directly must not wait for it.
async function prepArtFails(browser) {
  const check = checker('prep art fails');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const log = { console: [], failed: [], responses: [] };
  watch(page, log);
  await page.route(/\/assets\/prep-sheet-[^/]*\.png/, (route) => route.abort());
  await page.goto(`${PAGE}?debug=1&nostagecard&allscenes&nointro&level=2`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
  const s = await waitFor(page, (x) => x.phase === 'play' || x.card === 'loaderror', 5000, 'the hall to start or the artwork card');
  const c = await cardText(page);
  check('with the prep area sheet blocked, the hall started directly plays: no artwork card', s.phase === 'play' && s.levelId === 'hall' && s.card === null && !c.open, `phase ${s.phase}, level ${s.levelId}, card ${s.card}`);
  await ctx.close();
}

// The physics teacher on his lab table is scenery: Level 1 must start without his sheet, from New Game and directly.
async function teacherArtFails(browser) {
  const check = checker('physics teacher art fails');
  for (const [label, query] of [['New Game', '&nointro'], ['?level=1', '&nointro&level=1']]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const log = { console: [], failed: [], responses: [] };
    watch(page, log);
    await page.route(/\/assets\/physics-teacher-sheet-[^/]*\.png/, (route) => route.abort());
    await page.goto(`${PAGE}?debug=1&nostagecard&autostart${query}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
    const s = await waitFor(page, (x) => x.phase === 'play' || x.card === 'loaderror', 5000, 'Level 1 to start or the artwork card');
    const c = await cardText(page);
    check(`${label}: with only the physics teacher's sheet blocked, Level 1 plays and no artwork card opens`, s.phase === 'play' && s.levelId === 'lab' && s.card === null && !c.open, `phase ${s.phase}, level ${s.levelId}, card ${s.card}`);
    // Walk past his table: the frame draws without him and nothing throws.
    await page.evaluate(() => window.__zorn.place(41.4, window.__zorn.level.floorY - 16));
    await page.waitForTimeout(400);
    const other = log.console.filter((m) => !/Failed to load resource/.test(m));
    check(`${label}: no console errors but the blocked request`, other.length === 0, other.join(' | '));
    await ctx.close();
  }
}

async function openingArtFails(browser) {
  // The opening borrows the basement and galleria sheets. If they fail, Level 1 must still start: the opening is
  // skipped, never waited on, and with ?nointro they are not needed at all.
  const check = checker('opening art fails');
  for (const [label, query] of [['with the opening', ''], ['with ?level=1&nointro', '&level=1&nointro']]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const log = { console: [], failed: [], responses: [] };
    watch(page, log);
    await page.route(/\/assets\/(basement-play-sheet|basement-room-sheet|galleria-architecture-sheet|opening-[a-z-]*)-[^/]*\.png/, (route) => route.abort());
    await page.goto(`${PAGE}?debug=1&nostagecard&autostart${query}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
    const s = await waitFor(page, (x) => x.phase === 'play' || x.card === 'loaderror', 5000, 'Level 1 to start or the artwork card');
    const c = await cardText(page);
    check(`${label}: with the opening's sheets and the basement and galleria sheets it borrows blocked, Level 1 plays and no artwork card opens`, s.phase === 'play' && s.levelId === 'lab' && s.card === null && !c.open && s.scene === null, `phase ${s.phase}, level ${s.levelId}, card ${s.card}`);
    const other = log.console.filter((m) => !/Failed to load resource/.test(m));
    check(`${label}: no console errors but the blocked requests`, other.length === 0, other.join(' | '));
    await ctx.close();
  }
}

async function hallArtFails(browser) {
  const check = checker('hall art fails');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const log = { console: [], failed: [], responses: [] };
  watch(page, log);
  const asked = [];
  page.on('request', (r) => r.url().includes('/assets/hall-') && asked.push(r.url().replace(PAGE, '')));
  const blocked = /\/assets\/hall-scenery-sheet-[^/]*\.png/;
  const abort = (route) => route.abort();
  await page.route(blocked, abort);
  await page.goto(`${PAGE}?debug=1&nostagecard&allscenes&nointro`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
  await installRecorder(page);
  const L1 = await levelFacts(page);
  let s = await snap(page);
  let c = await cardText(page);
  check('with a Level 2 sheet blocked, Level 1 starts: no card, the lab is drawn', s.phase === 'play' && s.card === null && s.levelIndex === 0 && !c.open && !c.blank, `phase ${s.phase}, card ${s.card}`);
  await page.keyboard.down('ArrowRight');
  await sleep(300);
  await page.keyboard.up('ArrowRight');
  s = await snap(page);
  check('keys: Level 1 plays', s.x > L1.spawnX + 10 && s.runTicks > 5, `x ${Math.round(s.x)}`);

  const clearLab = async () => {
    await place(page, L1.exitTile - 2, L1.floorY);
    await page.keyboard.down('ArrowRight');
    await waitFor(page, (x) => x.phase === 'outro', 4000, 'the lab exit');
    await page.keyboard.up('ArrowRight');
    await pastLockout(page);
    await page.click('#btn-skip');
    await waitFor(page, (x) => x.card === 'results', 1500, 'results');
    await sleep(600);
  };
  await clearLab();
  s = await snap(page);
  check('Level 1 can be cleared and still offers Next level', s.focus === 'card-next' && s.result !== null);
  asked.length = 0;
  await page.keyboard.press('Enter');
  s = await waitFor(page, (x) => x.card === 'loaderror', 3000, 'the artwork card at the step into Level 2');
  c = await cardText(page);
  check('Next level does not start the hall without its sheet: the artwork card opens, in English only', s.levelIndex === 0 && c.open && c.title === L1.en.loadErrorTitle && c.body.length === 1 && c.button === L1.en.loadRetry, `${c.title} / ${c.button}`);
  check('the card offers Try again and Replay, and asked again for the missing sheet only', s.cardButtons.join() === 'card-button,card-back' && (await page.textContent('#card-back')) === L1.en.replay && asked.length === 1 && /hall-scenery-sheet-[^/]*\.png\?retry=\d+$/.test(asked[0]), `${s.cardButtons.join()}; ${asked.join(' ')}`);
  const tabs = await tabBothWays(page);
  check('Tab stays on the card’s two buttons; nothing behind is focusable', tabs.stays && tabs.inert && tabs.reachable.length === 0, tabs.seen);
  await shot(page, 'hall-art-fails');
  await page.click('#card-button');
  await sleep(700);
  s = await snap(page);
  check('mouse: Try again that fails again leaves the card up and Level 1 in place', s.card === 'loaderror' && s.levelIndex === 0);
  await page.click('#card-back');
  s = await snap(page);
  check('mouse: Replay from that card is a fresh run of Level 1', s.card === null && s.phase === 'play' && s.levelIndex === 0 && s.runTicks < 5 && !s.behindInert, `phase ${s.phase}`);

  // The sheet comes back.
  await clearLab();
  await page.unroute(blocked, abort);
  await page.keyboard.press('Enter');
  s = await waitFor(page, (x) => x.levelIndex === 1 && x.card === null, 4000, 'the locker hall once its sheet loads');
  await sleep(200);
  c = await cardText(page);
  const F = await hallFacts(page);
  check('once the sheet loads, Next level starts the hall, drawn', s.levelId === F.id && s.phase === 'play' && !c.blank && !c.open);
  const benchInk = await page.evaluate(() => {
    // The hall bench is on the blocked sheet. It must have been cut from the sheet that finally loaded, not kept empty.
    const Z = window.__zorn;
    const bench = Z.level.solids.find((b) => b.kind === 'bench');
    Z.place((bench.x - 60) / 16, Z.level.floorY);
    return bench;
  });
  await settle(page);
  const ink = await page.evaluate((bench) => {
    const Z = window.__zorn;
    const cv = document.getElementById('game');
    const copy = document.createElement('canvas');
    copy.width = cv.width;
    copy.height = cv.height;
    const g = copy.getContext('2d', { willReadFrequently: true });
    g.drawImage(cv, 0, 0);
    const k = cv.width / 480;
    const x = bench.x + bench.w / 2 - Math.round(Z.snapshot().cameraX);
    const p = g.getImageData(Math.floor((x + 0.5) * k), Math.floor((bench.y + 2.5) * k), 1, 1).data;
    return [p[0], p[1], p[2]];
  }, benchInk);
  // The bench's seat is wood; the wall behind it is white plaster or blue locker.
  check('a frame from the sheet that failed at first is drawn after the retry (the bench’s wooden seat)', ink[0] > ink[2] + 40 && ink[0] > 120, `rgb ${ink.join(',')}`);
  await shot(page, 'hall-art-recovered');
  check('the only console errors are the blocked requests', log.console.length >= 2 && log.console.every((m) => /Failed to load resource|net::ERR_FAILED/.test(m)), log.console.join(' | '));
  await ctx.close();

  // Straight into Level 2 with its sheet blocked: the card opens before anything is drawn.
  const direct = await openBlocked(browser, { width: 1280, height: 800, query: '&nointro&level=2', sheet: 'hall-scenery-sheet' });
  c = await cardText(direct.page);
  check('?level=2 with a hall sheet blocked: the artwork card opens instead of the hall, with Try again only', c.open && c.hook === 'undefined' && c.blank && c.focus === 'card-button' && !(await direct.page.isVisible('#card-back')), `hook ${c.hook}`);
  await direct.unblock();
  await direct.page.click('#card-button');
  await direct.page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
  s = await snap(direct.page);
  check('Try again starts the hall once the sheet loads', s.card === null && s.levelIndex === 1 && s.phase === 'play');
  await direct.ctx.close();
}


// ---- Level 3: The Galleria Has a Second Floor? ------------------------------------
// The galleria is opened directly with ?level=3. Situations are set up with the
// ?debug=1 hook (placing the player); the presses that follow are synthesized
// keys or emulated touch points.

function galleriaFacts(page) {
  return page.evaluate(() => {
    const Z = window.__zorn;
    const L = Z.level;
    return {
      id: L.id, floorY: L.floorY, top: L.top, gallery: L.galleria.gallery, upper: L.galleria.upper, tear: L.galleria.tear,
      lifts: L.lifts, ledges: L.ledges, vents: L.vents, staticlings: L.staticlings, checkpoints: L.checkpoints, exit: L.exit, total: L.atoms.length,
      captions: L.captions.map((c) => ({ at: Number.isFinite(c.from) ? (Number.isFinite(c.to) ? (c.from + c.to) / 2 : c.from + 16) : c.to - 16, keys: c.keys, touch: c.touch, locked: c.locked })),
      solids: Object.fromEntries(L.solids.map((b) => [b.id, b])),
      w: Z.tune.playerWidth, h: Z.tune.playerHeight, hp: Z.tune.health, liftSpeed: Z.tune.liftSpeed, staticWidth: Z.tune.staticWidth,
      en: Z.strings.en,
    };
  });
}

/** What the lifts, the timed ledges and his feet do, step by step, for a while. */
const traceSim = (page, ms) =>
  page.evaluate((dur) => new Promise((done) => {
    const Z = window.__zorn;
    const rows = [];
    const t0 = performance.now();
    let last = -1;
    const loop = () => {
      const s = Z.game.sim;
      if (s.tick !== last) {
        last = s.tick;
        rows.push({ tick: s.tick, lifts: s.lifts.map((l) => l.y), ledges: s.ledges.map((l) => l.phase), feet: s.player.y + Z.tune.playerHeight, lift: s.lift, ledge: s.ledge, hp: s.hp, grounded: s.player.grounded });
      }
      if (performance.now() - t0 < dur) requestAnimationFrame(loop);
      else done(rows);
    };
    requestAnimationFrame(loop);
  }), ms);

/** The phases a timed ledge went through, in order, without repeats of the one it is in. */
const phaseOrder = (rows, i) => rows.map((r) => r.ledges[i]).filter((p, k, all) => k === 0 || p !== all[k - 1]);
const inCycleOrder = (order, n) => new Set(order).size === n && order.every((p, k) => k === 0 || p === (order[k - 1] + 1) % n);

/** The colour drawn at a point of the level, read through a copy of the playfield. */
const pixelAt = (page, wx, wy) =>
  page.evaluate(([x, y]) => {
    const z = window.__zorn.snapshot();
    const cv = document.getElementById('game');
    const copy = document.createElement('canvas');
    copy.width = cv.width;
    copy.height = cv.height;
    const g = copy.getContext('2d', { willReadFrequently: true });
    g.drawImage(cv, 0, 0);
    const k = cv.width / 480;
    const p = g.getImageData(Math.floor((x - Math.round(z.cameraX) + 0.5) * k), Math.floor((y - Math.round(z.cameraY) + 0.5) * k), 1, 1).data;
    return [p[0], p[1], p[2]];
  }, [wx, wy]);

/** The colours of a block of the level as drawn, one "r,g,b" string per logical pixel, read through a copy of the playfield. */
const blockAt = (page, wx, wy, w, h) =>
  page.evaluate(([x, y, bw, bh]) => {
    const z = window.__zorn.snapshot();
    const cv = document.getElementById('game');
    const copy = document.createElement('canvas');
    copy.width = cv.width;
    copy.height = cv.height;
    const g = copy.getContext('2d', { willReadFrequently: true });
    g.drawImage(cv, 0, 0);
    const k = cv.width / 480;
    const out = [];
    for (let j = 0; j < bh; j++) {
      for (let i = 0; i < bw; i++) {
        const p = g.getImageData(Math.floor((x + i - Math.round(z.cameraX) + 0.5) * k), Math.floor((y + j - Math.round(z.cameraY) + 0.5) * k), 1, 1).data;
        out.push(`${p[0]},${p[1]},${p[2]}`);
      }
    }
    return out;
  }, [wx, wy, w, h]);

/** Like blockAt, but read in the page on the first drawn frame whose tick (mod `period`) is in [lo, hi), so a slow
 *  runner can't let the moment pass between noticing it and reading the canvas (CI read 5 of 80 pixels this way). */
const blockAtTick = (page, period, lo, hi, wx, wy, w, h) =>
  page.evaluate(([per, a, b, x, y, bw, bh]) => new Promise((resolve, reject) => {
    const start = performance.now();
    const look = () => {
      const z = window.__zorn.snapshot();
      if (z.tick % per < a || z.tick % per >= b) {
        if (performance.now() - start > 8000) reject(new Error(`no frame at tick ${a}-${b} of ${per}`));
        else requestAnimationFrame(look);
        return;
      }
      const cv = document.getElementById('game');
      const copy = document.createElement('canvas');
      copy.width = cv.width;
      copy.height = cv.height;
      const g = copy.getContext('2d', { willReadFrequently: true });
      g.drawImage(cv, 0, 0);
      const k = cv.width / 480;
      const out = [];
      for (let j = 0; j < bh; j++) {
        for (let i = 0; i < bw; i++) {
          const p = g.getImageData(Math.floor((x + i - Math.round(z.cameraX) + 0.5) * k), Math.floor((y + j - Math.round(z.cameraY) + 0.5) * k), 1, 1).data;
          out.push(`${p[0]},${p[1]},${p[2]}`);
        }
      }
      resolve(out);
    };
    requestAnimationFrame(look);
  }), [period, lo, hi, wx, wy, w, h]);

/** The playfield as it is drawn now: one colour per logical pixel, row by row. */
const frameColours = (page) =>
  page.evaluate(() => {
    const cv = document.getElementById('game');
    const copy = document.createElement('canvas');
    copy.width = 480;
    copy.height = 270;
    const g = copy.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    g.drawImage(cv, 0, 0, 480, 270);
    const d = g.getImageData(0, 0, 480, 270).data;
    const out = [];
    for (let i = 0; i < d.length; i += 4) out.push((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
    return out;
  });

/**
 * The statue in the exit scene, found without knowing its artwork: his colours are the ones that
 * are in the frame while he walks, in the pixels that have changed by the end of the panel, and
 * that the second panel has nowhere right of the tear. If he were still standing in the doorway
 * in either later frame, those colours would be there too and the counts below would show it.
 */
function statueCounts(walking, panelEnd, second) {
  const right = (i) => i % 480 >= 312; // right of the tear and the Staticling
  const inSecond = new Set(second.filter((_, i) => right(i)));
  const his = new Set();
  walking.forEach((c, i) => { if (right(i) && c !== panelEnd[i] && !inSecond.has(c)) his.add(c); });
  const count = (frame) => frame.reduce((n, c, i) => n + (right(i) && his.has(c) ? 1 : 0), 0);
  // With him gone, the doorway is the same bare backdrop at the end of the first panel and in the second.
  const lingering = second.reduce((n, c, i) => n + (right(i) && c !== panelEnd[i] ? 1 : 0), 0);
  return { walking: count(walking), gone: count(panelEnd), lingering, colours: his.size };
}

const setLife = (page, hp) => page.evaluate((n) => { window.__zorn.game.sim.hp = n; }, hp);

/** Walk into the cafeteria doors, up on the gallery, from just short of them. */
async function reachCafeteria(page, F, hold, release) {
  await stand(page, F.exit.x - 40, F.gallery);
  await hold();
  const s = await waitFor(page, (x) => x.phase === 'outro', 5000, 'the cafeteria doors');
  await release();
  return s;
}

async function galleriaDesktop(browser) {
  const check = checker('galleria desktop');
  const { ctx, page, log } = await openPage(browser, { width: 1280, height: 800, query: '&nointro&level=3' });
  const F = await galleriaFacts(page);
  const feet = (z) => z.y + F.h;
  const keys = { hold: () => page.keyboard.down('ArrowRight'), release: () => page.keyboard.up('ArrowRight') };

  // The opening: straight into play on the concourse, a plain clock, sound off.
  let s = await snap(page);
  check('?level=3 opens the galleria, in play, with its own page title', s.levelId === F.id && s.levelIndex === 2 && s.phase === 'play' && s.title === F.en.titleGalleria, `${s.levelId}, ${s.title}`);
  check('no bell here: the clock counts up under the plain Time label, with sound muted', s.muted && s.hud.timeLabel === F.en.hudTime && !s.bellRung, `${s.hud.timeLabel} ${s.hud.time}`);
  check('play opens with no caption', s.caption === '', s.caption);
  check('on the concourse the view sits at floor level', s.cameraY === 0 && Math.abs(feet(s) - F.floorY) < 0.01, `camera ${s.cameraY}`);
  await settle(page);
  await shot(page, 'galleria-desktop-opening');

  // The linked lifts, watched from the concourse.
  const A = F.lifts[0];
  await stand(page, A.x - 150, F.floorY);
  await settle(page);
  const watched = await traceSim(page, 5200);
  const ya = watched.map((r) => r.lifts[0]);
  check('a lift travels between its two stops and waits at each', Math.min(...ya) === A.top && Math.max(...ya) === A.bottom && count(ya, A.top) > 20 && count(ya, A.bottom) > 20, `${Math.min(...ya)} to ${Math.max(...ya)}`);
  const fastest = Math.max(...watched.slice(1).map((r, k) => Math.abs(r.lifts[0] - watched[k].lifts[0]) / (r.tick - watched[k].tick)));
  check('it moves at its set speed', Math.abs(fastest * 60 - F.liftSpeed) < 1, `${(fastest * 60).toFixed(1)} px/s`);
  const pairs = F.lifts.map((l, i) => [i, F.lifts.findIndex((m) => m.id === l.pair)]);
  const slack = pairs.map(([i, j]) => Math.max(...watched.map((r) => Math.abs(r.lifts[i] - F.lifts[i].top + (r.lifts[j] - F.lifts[j].top) - (F.lifts[i].bottom - F.lifts[i].top)))));
  check('each pair hangs on one rope: as one lift rises its partner descends by the same amount', pairs.every(([, j]) => j >= 0) && slack.every((d) => d < 0.01), pairs.map(([i, j], k) => `${F.lifts[i].id}${F.lifts[j].id} ${slack[k].toFixed(2)}`).join(', '));
  await waitFor(page, (x) => x.lifts[0].phase === 'up' && x.lifts[0].y < A.bottom - 30, 8000, 'the first lift on its way up');
  await shot(page, 'galleria-desktop-lifts');

  // Riding one, then walking off at the top with a real key.
  await waitFor(page, (x) => x.lifts[0].phase === 'bottom' && x.lifts[0].t < 20, 8000, 'the first lift at the concourse');
  await capStart(page);
  await stand(page, A.x + A.w / 2, A.bottom);
  const ride = await traceSim(page, 2700);
  const heard = await capStop(page);
  const aboard = ride.filter((r) => r.lift === 0);
  check('standing on the plate, the lift carries him up to the next floor with his feet on it all the way', aboard.length > 60 && aboard.every((r) => r.grounded && Math.abs(r.feet - r.lifts[0]) < 0.01) && aboard.some((r) => r.lifts[0] === A.top) && ride.every((r) => r.hp === F.hp), `${aboard.length} steps aboard`);
  check('the first ride is not captioned', heard.length === 0, heard.join(' | '));
  await waitFor(page, (x) => x.lifts[0].phase === 'top' && x.lift === 0, 6000, 'the lift waiting at the landing');
  await page.keyboard.down('ArrowRight');
  s = await waitFor(page, (x) => x.lift === -1 && x.grounded && x.x > A.x + A.w, 3000, 'stepping off onto the landing');
  await page.keyboard.up('ArrowRight');
  check('keys: he walks off the lift onto the landing at the same height', Math.abs(feet(s) - A.top) < 0.01 && s.hp === F.hp, `feet ${feet(s)}, landing ${A.top}`);

  // The raised check-in, and where a wipeout puts him back.
  const cp = F.checkpoints[0];
  await stand(page, cp.x - 30, F.gallery);
  await setLife(page, 1);
  await page.keyboard.down('ArrowRight');
  s = await waitFor(page, (x) => x.checkpointAt === 0, 3000, 'the gallery check-in');
  await page.keyboard.up('ArrowRight');
  check('keys: walking past the check-in up on the gallery stamps it and leaves the life bar as it was', s.checkpoint && s.hp === 1, `life ${s.hp}`);
  await settle(page);
  await shot(page, 'galleria-desktop-checkin');
  const grille = F.vents.find((v) => v.baseY === F.gallery && v.x > cp.x);
  const before = await snap(page);
  await stand(page, grille.x + grille.w / 2, F.gallery);
  await setLife(page, 1);
  await waitFor(page, (x) => x.wipeouts > before.wipeouts, 9000, 'the gallery grille to fire');
  s = await waitFor(page, (x) => x.mode === 'play' && x.grounded && x.hp === F.hp, 8000, 'the restart');
  check('a grille on the gallery fires from the gallery floor, and the wipeout puts him back beside the check-in, up there, one extra life down', Math.abs(feet(s) - F.gallery) < 0.01 && Math.abs(s.x - cp.spawnX) < 2 && s.lives === before.lives - 1, `feet ${feet(s)}, x ${Math.round(s.x)}, ${s.lives} lives`);

  // The tall room: the view follows him up and comes back down.
  const views = [];
  // On the maintenance landing he stands at its near end, short of where its Staticling turns round.
  // In the middle the Staticling walked into him, and now and then the view was read with him knocked into the air.
  const K1 = F.solids.K1;
  const onK1 = K1.x + F.w / 2 + 1;
  const outOfReach = F.staticlings.every((z) => z.y !== K1.y || onK1 + F.w / 2 < z.xMin || onK1 - F.w / 2 > z.xMax + F.staticWidth);
  for (const [name, x, y] of [['landing', F.lifts[1].x - 16, A.top], ['gallery', F.checkpoints[0].x - 40, F.gallery], ['maintenance landing', onK1, K1.y], ['concourse', A.x - 150, F.floorY]]) {
    await stand(page, x, y);
    await settle(page);
    const z = await snap(page);
    views.push({ name, cameraY: z.cameraY, head: z.y - z.cameraY, feet: feet(z) - z.cameraY, grounded: z.grounded });
    if (name !== 'concourse') await shot(page, `galleria-desktop-view-${name.replace(' ', '-')}`);
  }
  const say = views.map((v) => `${v.name} ${v.cameraY}`).join(', ');
  check('the view rises with him: higher on the gallery than on the landing, higher again on a maintenance landing, never past the ceiling', views[0].cameraY < 0 && views[1].cameraY < views[0].cameraY && views[2].cameraY < views[1].cameraY && views[2].cameraY >= F.top, say);
  check('wherever he stands, all of him is on screen', outOfReach && views.every((v) => v.grounded && v.head >= 0 && v.feet <= 270), views.map((v) => `${v.name} head ${v.head.toFixed(0)} feet ${v.feet.toFixed(0)}${v.grounded ? '' : ' (in the air)'}`).join(', '));
  check('back on the concourse the view is back at floor level', views[3].cameraY === 0, say);

  // A bleacher: watched through a whole cycle, then stood on.
  const X = F.ledges.findIndex((l) => l.kind === 'bleacher');
  const bl = F.ledges[X];
  const bench = Object.values(F.solids).find((b) => b.kind === 'bench' && bl.x - (b.x + b.w) >= 0 && bl.x - (b.x + b.w) < 48);
  await stand(page, bench.x + 20, bench.y); // on the bench: a Staticling walks the floor beside it
  await settle(page);
  s = await waitFor(page, (x) => x.ledges[X].phase === 0 && x.ledges[X].t > 6, 8000, 'the bleacher slid in');
  check('slid in, a bleacher is nothing to stand on', s.ledgeRects[X] === null);
  await shot(page, 'galleria-desktop-bleacher-in');
  const slid = phaseOrder(await traceSim(page, 5600), X);
  check('a bleacher runs its cycle in order: in, cue, sliding out, out, sliding back', inCycleOrder(slid, 5), slid.join(' '));
  await waitFor(page, (x) => x.ledges[X].phase === 1 && x.ledges[X].t > 6, 8000, 'the cue');
  await shot(page, 'galleria-desktop-bleacher-cue');
  s = await waitFor(page, (x) => x.ledges[X].phase === 3 && x.ledges[X].t > 2 && x.ledges[X].t < 20, 8000, 'the bleacher out');
  await shot(page, 'galleria-desktop-bleacher-out');
  let r = s.ledgeRects[X];
  const calm = s.wipeouts;
  await stand(page, r.x + r.w - 14, r.y);
  s = await waitFor(page, (x) => x.ledge === X && x.grounded, 1000, 'standing on the bleacher');
  check('slid out above the bench, it is a ledge at jump height: he stands on it', Math.abs(feet(s) - bl.y) < 0.01 && bl.y < F.gallery - 30 && bl.y > F.gallery - 68 - bench.h, `${F.gallery - bl.y} px above the gallery`);
  s = await waitFor(page, (x) => x.ledges[X].phase < 2 && x.grounded && x.ledge === -1, 6000, 'the bleacher to slide back under him');
  check('when it slides back he drops to the gallery, unhurt', Math.abs(feet(s) - F.gallery) < 0.01 && s.hp === F.hp && s.wipeouts === calm, `feet ${feet(s)}, life ${s.hp}`);

  // The second check-in. Its hint is read before the stamp; the stamp leaves the bar as it is.
  const cp2 = F.checkpoints[1];
  await waitFor(page, (x) => !x.toast, 8000, 'the caption lane to clear');
  await stand(page, cp2.x - 24, F.floorY); // on the well floor under it, as after a missed hop between the lifts
  await sleep(250);
  s = await snap(page);
  check('down on the well floor under the second check-in, nothing is written', s.caption === '' && s.checkpointAt === 0 && Math.abs(feet(s) - F.floorY) < 0.01, s.caption);
  await shot(page, 'galleria-desktop-well-floor');
  await stand(page, cp2.x - 24, F.gallery);
  await setLife(page, 2);
  await sleep(250);
  s = await snap(page);
  check('on the gallery just short of it with two segments, nothing is written', s.hp === 2 && s.checkpointAt === 0 && s.caption === '', s.caption);
  await capStart(page);
  await page.keyboard.down('ArrowRight');
  await waitFor(page, (x) => x.checkpointAt === 1, 3000, 'the second check-in');
  await page.keyboard.up('ArrowRight');
  await sleep(300);
  const stamped = await capStop(page);
  s = await snap(page);
  check('keys: walking past it stamps it, the bar stays as it was, with no caption', s.hp === 2 && stamped.length === 0, `life ${s.hp}; ${stamped.join(' | ')}`);

  // The construction zone. The gallery runs on to the pit, where the beam hangs out of reach; the hoist's switch is down
  // in the work yard under the gallery's last stretch; from the switch he sees the beam swing down; a lift takes him back up.
  const Z = await page.evaluate(() => {
    const L = window.__zorn.level;
    const t = L.task;
    return { sw: t.targets[0], bridge: t.bridge, pit: t.pits[0], hang: t.hang, yard: L.galleria.yard, lifts: L.lifts.map((l, i) => ({ ...l, i })) };
  });
  // Put him down without the browser check's usual unlock: here the challenge is the point.
  const put = (x, y) => page.evaluate(([px, fy]) => {
    const Zn = window.__zorn;
    Zn.place(px / 16, fy);
    Zn.game.sim.hp = Zn.tune.health;
    Zn.game.sim.shieldTimer = 0;
  }, [x, y]);
  const inView = (s, r) => r.x + r.w > s.cameraX && r.x < s.cameraX + 480 && r.y + (r.h ?? 0) > s.cameraY && r.y < s.cameraY + 270;
  await put(Z.pit.x - 24, F.gallery);
  await settle(page);
  s = await snap(page);
  const hanging = { x: Z.bridge.x, y: Z.bridge.y - Z.hang, w: Z.bridge.w, h: 8 };
  check('at the pit’s edge, before the switch: the beam hangs in view over the gap and the exit is locked', !s.task.done && inView(s, hanging) && inView(s, Z.pit), `camera ${Math.round(s.cameraX)},${Math.round(s.cameraY)}`);
  check('there the caption says the switch is down in the work yard, and the switch itself is out of view below', s.caption === F.en.hintHoistLocked && !inView(s, Z.sw) && Z.sw.y > s.cameraY + 270, s.caption);
  const goalsAtEdge = await page.evaluate(() => {
    const z = window.__zorn, well = z.level.galleria.wells[2], goal = z.goals()[0];
    return { goal, well };
  });
  check('the goal pointer guides him back to the lift well, not through the deck to the switch', goalsAtEdge.goal?.x === goalsAtEdge.well.x && goalsAtEdge.goal?.w === goalsAtEdge.well.w, JSON.stringify(goalsAtEdge));
  await shot(page, 'galleria-desktop-pit-edge');
  // Walking on is a wipeout: the floor really ends.
  await page.keyboard.down('ArrowRight');
  s = await waitFor(page, (x) => x.wipeouts > 0 || x.mode === 'hit', 3000, 'a fall into the pit');
  await page.keyboard.up('ArrowRight');
  check('walking off the edge before the switch is a wipeout in the pit', s.wipeouts > 0 || s.mode === 'hit', `wipeouts ${s.wipeouts}, mode ${s.mode}`);
  await waitFor(page, (x) => x.mode === 'play', 4000, 'the respawn');
  // Down in the yard: walk into the switch, and watch the beam come down.
  await put(Z.yard.x + 4 * 16, F.floorY);
  await settle(page);
  s = await snap(page);
  check('the work yard is open floor under the gallery, with the switch in it', s.grounded && Math.abs(feet(s) - F.floorY) < 0.01 && s.hp === F.hp, `feet ${feet(s)}`);
  await page.keyboard.down('ArrowRight');
  s = await waitFor(page, (x) => x.task.done, 4000, 'the hoist switch');
  await page.keyboard.up('ArrowRight');
  await sleep(500);
  s = await snap(page);
  check('throwing the switch, the beam is in view from the switch as it swings down', inView(s, Z.bridge) && inView(s, hanging), `camera ${Math.round(s.cameraX)},${Math.round(s.cameraY)}`);
  await shot(page, 'galleria-desktop-beam-swinging');
  await sleep(1500);
  await shot(page, 'galleria-desktop-beam-down');
  // Back up: stand in the far lift's shaft until it picks him up, and ride it to the gallery.
  const far = Z.lifts.filter((l) => l.x >= Z.yard.x && l.x + l.w <= Z.yard.x + Z.yard.w).sort((a, b) => b.x - a.x)[0];
  await put(far.x + far.w / 2, F.floorY);
  s = await waitFor(page, (x) => x.lift === far.i && Math.abs(feet(x) - F.gallery) < 0.5, 15000, 'the far lift to carry him up');
  check('the far lift in the third well carries him from the yard back up to the gallery', s.hp === F.hp, `life ${s.hp}`);
  const fell = s.wipeouts;
  await page.keyboard.down('ArrowRight');
  s = await waitFor(page, (x) => x.x > Z.pit.x + Z.pit.w + 8 || x.wipeouts > fell, 6000, 'across the beam');
  await page.keyboard.up('ArrowRight');
  check('with the beam down he walks across the pit on it, no wipeout', s.x > Z.pit.x + Z.pit.w && s.wipeouts === fell && s.mode === 'play', `x ${Math.round(s.x)}, wipeouts ${s.wipeouts - fell}`);

  // The cafeteria doors, up on the gallery.
  await stand(page, F.exit.x - 200, F.gallery);
  await settle(page);
  await shot(page, 'galleria-desktop-exit-far');
  // The small Staticling at the tear beside the doors. Within one try the tear keeps its size, so
  // whatever differs in the opening between the top of the try and the rest after it is the Staticling.
  await stand(page, F.exit.x - 120, F.gallery);
  await settle(page);
  const opening = [F.tear.x - 8, F.tear.y - 5, 8, 10]; // the left half of the opening, at its middle
  const pressedOn = await blockAtTick(page, 150, 72, 80, ...opening);
  await shot(page, 'galleria-desktop-tear-pressed');
  const atRest = await blockAtTick(page, 150, 128, 140, ...opening);
  const touched = pressedOn.filter((c, i) => c !== atRest[i]).length;
  check('the small Staticling reaches the tear: at the top of a try it is drawn inside the opening, and at rest it is not', touched >= 8, `${touched} of ${pressedOn.length} pixels of the opening change`);
  s = await reachCafeteria(page, F, keys.hold, keys.release);
  check('the cafeteria doors on the gallery end the level and start its exit scene', s.phase === 'outro' && s.caption.includes(F.en.galleriaOutro1), s.caption);
  await sleep(900);
  const walking = await frameColours(page);
  await shot(page, 'galleria-desktop-outro-1');
  await waitFor(page, (x) => x.phase !== 'outro' || x.scene.panel > 0 || x.scene.panelT >= 200, 8000, 'the end of the first panel');
  s = await snap(page);
  const panelEnd = await frameColours(page);
  await shot(page, 'galleria-desktop-outro-1-end');
  const endedOn = s;
  await turnPage(page);
  s = await waitFor(page, (x) => x.phase !== 'outro' || x.caption.includes(F.en.galleriaOutro2), 8000, 'the second panel');
  check('the second panel is the Staticling at the fading tear', s.phase === 'outro' && s.caption.includes(F.en.galleriaOutro2), s.caption);
  await sleep(900);
  const statue = statueCounts(walking, panelEnd, await frameColours(page));
  check('first panel: the statue walks in through the doors and is out of sight behind the far jamb before the panel ends', endedOn.phase === 'outro' && endedOn.scene.panel === 0 && statue.walking > 300 && statue.gone === 0, `${statue.walking} statue pixels (${statue.colours} colours) while he walks, ${statue.gone} at step ${endedOn.scene.panelT} of the panel`);
  check('second panel: no part of the statue is left in the doorway', statue.lingering === 0, `${statue.lingering} pixels right of the tear differ from the empty doorway`);
  await shot(page, 'galleria-desktop-outro-2');
  if ((await snap(page)).phase === 'outro') await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 6000, 'results');
  const body = await page.textContent('#card-body');
  const stamps = await page.$$('#card-body .stamp.ontime, #card-body .stamp.late');
  check('results card: Galleria cleared, no bell stamp, Next level to the cafeteria first and Replay', (await page.textContent('#card-title')) === F.en.resultsTitleGalleria && stamps.length === 0 && s.result.onTime === null && !body.includes(F.en.resultsNextGalleria) && s.hasNext && s.focus === 'card-next' && s.cardButtons.join() === 'card-next,card-button', s.cardButtons.join());
  const tabs = await tabBothWays(page);
  check('results card: Tab stays on its two buttons; nothing behind is focusable', tabs.stays && tabs.inert && tabs.reachable.length === 0, tabs.seen);
  await shot(page, 'galleria-desktop-results');
  await sleep(600);
  await page.click('#card-button');

  // A whole run by the scripted player, with real key events.
  const want = await dryRun(page, 'zero');
  const run = await botToExit(page, 'zero', 'keys');
  await pastLockout(page);
  await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  check('bot, keys: rides the lifts to the cafeteria without a hit, touching no atom', run.atExit.phase === 'outro' && s.result.atoms === 0 && s.result.wipeouts === 0 && s.hp === F.hp && s.gags.liftSaid, `${secs(s.result.timeTicks)}`);
  check('the real run matches the same route simulated without a page', s.result.timeTicks === want.timeTicks && s.result.atoms === want.atoms, `${s.result.timeTicks} vs ${want.timeTicks} steps`);

  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();
}

async function galleriaPhone(browser) {
  const check = checker('galleria phone 360x740');
  const { ctx, page, log } = await openPage(browser, { width: 360, height: 740, touch: true, query: '&nointro&level=3' });
  const F = await galleriaFacts(page);
  const feet = (z) => z.y + F.h;
  const rig = await touchRig(page);
  const R = await rig.centre('pad-right');
  const J = await rig.centre('pad-jump');
  const thumb = { hold: () => rig.down(1, R), release: () => rig.up(1) };

  let g = await pageGeometry(page);
  check('the galleria fits a 360 px wide phone with no scrolling; playfield at 16:9', g.sw <= g.vw && g.sh <= g.vh && Math.abs(g.canvas.w - g.vw) <= 1 && Math.abs(g.canvas.w / g.canvas.h - 16 / 9) < 0.01, `${g.sw}x${g.sh} in ${g.vw}x${g.vh}`);
  await settle(page);
  await shot(page, 'galleria-phone-opening');

  // A lift by thumb: walk onto the plate from the concourse, lift the thumb, ride.
  const A = F.lifts[0];
  await stand(page, A.x - 26, F.floorY);
  await settle(page);
  await waitFor(page, (x) => x.lifts[0].phase === 'bottom' && x.lifts[0].t < 12, 8000, 'the first lift at the concourse');
  await capStart(page);
  await thumb.hold();
  await waitFor(page, (x) => x.lift === 0, 2000, 'stepping onto the plate');
  await thumb.release();
  await sleep(400);
  g = await pageGeometry(page);
  const lane = await snap(page);
  let s = await waitFor(page, (x) => x.lifts[0].phase === 'top', 6000, 'the top of the ride');
  const heard = await capStop(page);
  check('multi-touch: a thumb on RIGHT walks him onto the plate and the lift carries him up to the landing', s.lift === 0 && s.grounded && Math.abs(feet(s) - A.top) < 0.01 && s.hp === F.hp, `feet ${feet(s)}, landing ${A.top}`);
  check('muted on a phone, the lift writes nothing and the page does not scroll', lane.muted && heard.length === 0 && g.sw <= g.vw && g.sh <= g.vh, heard.join(' | '));
  await shot(page, 'galleria-phone-lift');

  // The gallery and its mechanisms at phone size.
  const X = F.ledges.findIndex((l) => l.kind === 'bleacher');
  const bench = Object.values(F.solids).find((b) => b.kind === 'bench' && F.ledges[X].x - (b.x + b.w) >= 0 && F.ledges[X].x - (b.x + b.w) < 48);
  await stand(page, bench.x + 20, bench.y); // on the bench: a Staticling walks the floor beside it
  await settle(page);
  s = await snap(page);
  check('up on the gallery the view has risen and all of him is on screen', s.grounded && s.hp === F.hp && s.cameraY < 0 && s.y - s.cameraY >= 0 && feet(s) - s.cameraY <= 270, `camera ${s.cameraY}`);
  await waitFor(page, (x) => x.ledges[X].phase === 3 && x.ledges[X].t > 2 && x.ledges[X].t < 30, 8000, 'the bleacher out');
  await shot(page, 'galleria-phone-bleacher-out');
  const yard = await page.evaluate(() => window.__zorn.level.galleria.yard);
  await page.evaluate(([x, y]) => window.__zorn.place(x / 16, y), [yard.x + yard.w - 48, F.floorY]);
  await settle(page);
  await shot(page, 'galleria-phone-work-yard');
  await stand(page, F.exit.x - 60, F.gallery);
  await settle(page);
  await shot(page, 'galleria-phone-exit');

  // Every atom, by the scripted player on the touch pads.
  const want = await dryRun(page, 'all');
  const run = await botToExit(page, 'all', 'touch');
  await shot(page, 'galleria-phone-outro');
  await pastLockout(page);
  await page.tap('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  check(`bot, touch pads: ${F.total}/${F.total} clear with the gold stamp, bleachers, pallet and the work yard included`, s.result.atoms === F.total && s.result.gold && s.result.wipeouts === 0 && s.result.timeTicks === want.timeTicks && sameResult(s.result, run.atExit.result), secs(s.result.timeTicks));
  let cg = await cardGeometry(page);
  check('results card fits on screen without scrolling; buttons at least 48 CSS px', cardReachable(cg), `card ${cg.card.w.toFixed(0)} x ${cg.card.h.toFixed(0)} in ${cg.vw} x ${cg.vh}${cg.scrolls ? ', scrolls' : ''}`);
  await shot(page, 'galleria-phone-results');
  const stored = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), GALLERIA_BEST_KEY));
  check('the galleria keeps its own best on the device', !!stored && stored.atoms === F.total && stored.timeTicks === s.result.timeTicks, JSON.stringify(stored));
  await sleep(600);
  await page.tap('#card-button');
  await waitFor(page, (x) => x.phase === 'play' && x.card === null, 2000, 'Replay');

  // A second pass on the same page, a few frames after Replay so its first frame has cleared the old run's caption.
  await sleep(150);
  s = await snap(page);
  check('second pass: the page title is right; still no caption', s.lang === 'en' && s.title === F.en.titleGalleria && s.caption === '', `${s.title}; ${s.caption}`);
  const bar = await toolbarFits(page);
  check('second pass: toolbar labels are not clipped', bar.every((b) => !b.clipped && Math.min(b.w, b.h) >= 48), bar.map((b) => `${b.text} ${b.w.toFixed(0)}`).join(', '));
  // Every caption of the level, shown in turn by holding him in the air over its stretch.
  const lanes = await page.evaluate(async ([spots, y]) => {
    const Z = window.__zorn;
    const el = document.getElementById('caption');
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
    const out = [];
    for (const c of spots) {
      // A check-in or the statue can put its own message in the lane first: wait that out.
      for (let i = 0; i < 600 && (i < 4 || Z.snapshot().toast); i++) {
        Z.place(c.at / 16, y);
        await frame();
      }
      out.push({ key: c.touch, locked: c.locked, text: Z.snapshot().caption, clipped: el.scrollHeight > el.clientHeight + 1 });
    }
    Z.place(4, Z.level.floorY);
    return out;
  }, [F.captions, F.top + 90]);
  const wrong = lanes.filter((l) => l.text !== '' && !(l.locked && /Locked$/.test(l.locked) && l.text === F.en[l.locked]));
  const clipped = lanes.filter((l) => l.clipped);
  check(`second pass: over all ${lanes.length} hint stretches nothing is written but a locked-way message, which fits at 360 px`, lanes.length === F.captions.length && wrong.length === 0 && clipped.length === 0, [...wrong.map((l) => `wrong ${l.key}`), ...clipped.map((l) => `clipped ${l.key}`)].join(', '));
  // The hint for the floor of a well is not on the route above, so the sweep does not show it.
  await waitFor(page, (x) => !x.toast, 8000, 'the caption lane to clear');
  await stand(page, F.checkpoints[1].x - 24, F.floorY);
  await sleep(250);
  g = await pageGeometry(page);
  s = await snap(page);
  check('second pass: on the floor of a well nothing is written', s.caption === '', s.caption);
  await stand(page, F.solids.PL.x - 30, F.gallery);
  await settle(page);
  await shot(page, 'galleria-phone-2');
  await reachCafeteria(page, F, thumb.hold, thumb.release);
  await pastLockout(page);
  await page.tap('#btn-skip');
  await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  cg = await cardGeometry(page);
  check('second pass: results card fits on screen without scrolling', cardReachable(cg) && (await page.textContent('#card-title')) === F.en.resultsTitleGalleria, `card ${cg.card.w.toFixed(0)} x ${cg.card.h.toFixed(0)} in ${cg.vw} x ${cg.vh}${cg.scrolls ? ', scrolls' : ''}`);
  await shot(page, 'galleria-phone-results-2');
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();

  // Landscape.
  const wide = await openPage(browser, { width: 740, height: 360, touch: true, query: '&nointro&level=3' });
  const rig2 = await touchRig(wide.page);
  const R2 = await rig2.centre('pad-right');
  const J2 = await rig2.centre('pad-jump');
  g = await pageGeometry(wide.page);
  check('landscape: the galleria fits with no scrolling and the pads sit beside the playfield', g.sw <= g.vw && g.sh <= g.vh && g.right.right <= g.canvas.x + 0.5 && g.jump.x >= g.canvas.right - 0.5, `${g.sw}x${g.sh} in ${g.vw}x${g.vh}`);
  await stand(wide.page, F.lifts[2].x - 60, F.gallery);
  await settle(wide.page);
  await shot(wide.page, 'galleria-landscape-well');
  await reachCafeteria(wide.page, F, () => rig2.down(1, R2), () => rig2.up(1));
  await pastLockout(wide.page);
  await wide.page.tap('#btn-skip');
  await waitFor(wide.page, (x) => x.card === 'results', 1500, 'results');
  cg = await cardGeometry(wide.page);
  check('landscape: the results card fits on screen without scrolling', cardReachable(cg), `card ${cg.card.w.toFixed(0)} x ${cg.card.h.toFixed(0)} in ${cg.vw} x ${cg.vh}${cg.scrolls ? ', scrolls' : ''}`);
  await shot(wide.page, 'galleria-landscape-results');
  check('landscape: no console errors or warnings', wide.log.console.length === 0, wide.log.console.join(' | '));
  await wide.ctx.close();

  // The first ceiling Staticling cues just past the first check-in. With the sound off, its
  // warning must be in the caption lane while it cues, not queued behind the attendance stamp.
  const drop = await openPage(browser, { width: 360, height: 740, touch: true, query: '&nointro&level=3' });
  const DZ = await drop.page.evaluate(() => {
    const L = window.__zorn.level;
    const i = L.staticlings.findIndex((z) => z.drop);
    const cp = L.checkpoints.filter((c) => c.x < L.staticlings[i].drop.trigger).pop();
    return { i, cp, words: window.__zorn.strings.en.toastDrop };
  });
  const rigD = await touchRig(drop.page);
  const RD = await rigD.centre('pad-right');
  await stand(drop.page, DZ.cp.x - 40, DZ.cp.surfaceY);
  await settle(drop.page);
  await drop.page.evaluate((i) => {
    window.__drop = [];
    const loop = () => {
      const z = window.__zorn.snapshot();
      window.__drop.push({ tick: z.tick, phase: z.staticlings[i].drop, cp: z.checkpointAt, caption: z.toast ? z.caption : null });
      if (window.__drop.length < 600) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }, DZ.i);
  await rigD.down(1, RD);
  await waitFor(drop.page, (x) => x.staticlings[DZ.i].drop === 'none', 4000, 'the ceiling Staticling landing');
  await rigD.up(1);
  const rowsD = await drop.page.evaluate(() => window.__drop);
  const mutedD = (await snap(drop.page)).muted;
  const cueRows = rowsD.filter((r) => r.phase === 'cue');
  const stamped = rowsD.some((r) => r.cp >= 0);
  const warned = cueRows.filter((r) => r.caption === DZ.words);
  check('muted: walking through the first check-in into the first ceiling drop, nothing is written while the tile cracks (no hazard warnings)',
    mutedD && stamped && cueRows.length > 0 && warned.length === 0 && cueRows.every((r) => r.caption === null),
    `muted ${mutedD}, stamped ${stamped}, ${cueRows.length} cue frames, warning on ${warned.length}`);
  await drop.ctx.close();
}

// ---- A Level 3 sprite sheet that does not load -----------------------------------
// The hall draws nothing from the Level 3 pack, so it starts and plays without
// it. The artwork card opens at the step into the galleria. Five of the six
// Level 3 sheets are under 4 kB and are built into the script, so they cannot
// fail on their own; the scenic strip over the atrium is the one separate file.

async function galleriaArtFails(browser) {
  const check = checker('galleria art fails');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const log = { console: [], failed: [], responses: [] };
  watch(page, log);
  const asked = [];
  page.on('request', (r) => r.url().includes('/assets/galleria-') && asked.push(r.url().replace(PAGE, '')));
  const blocked = /\/assets\/galleria-upper-[^/]*\.png/;
  const abort = (route) => route.abort();
  await page.route(blocked, abort);
  await page.goto(`${PAGE}?debug=1&nostagecard&allscenes&nointro&level=2`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
  await installRecorder(page);
  const H = await hallFacts(page);
  let s = await snap(page);
  let c = await cardText(page);
  check('with a Level 3 sheet blocked, the locker hall starts: no card, the hall is drawn', s.phase === 'play' && s.card === null && s.levelIndex === 1 && !c.open && !c.blank, `phase ${s.phase}, card ${s.card}`);
  await reachExit(page, H, () => page.keyboard.down('ArrowRight'), () => page.keyboard.up('ArrowRight'));
  await pastLockout(page);
  await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  await sleep(600);
  check('the hall can be cleared and still offers Next level', s.focus === 'card-next' && s.result !== null);
  asked.length = 0;
  await page.keyboard.press('Enter');
  s = await waitFor(page, (x) => x.card === 'loaderror', 3000, 'the artwork card at the step into Level 3');
  c = await cardText(page);
  check('Next level does not start the galleria without its sheet: the artwork card opens, in English only', s.levelIndex === 1 && c.open && c.title === H.en.loadErrorTitle && c.body.length === 1 && c.button === H.en.loadRetry, `${c.title} / ${c.button}`);
  check('the card offers Try again and Replay, and asked again for the missing sheet only', s.cardButtons.join() === 'card-button,card-back' && asked.length === 1 && /galleria-upper-[^/]*\.png\?retry=\d+$/.test(asked[0]), `${s.cardButtons.join()}; ${asked.join(' ')}`);
  await shot(page, 'galleria-art-fails');

  // The sheet comes back.
  await page.unroute(blocked, abort);
  await page.keyboard.press('Enter');
  s = await waitFor(page, (x) => x.levelIndex === 2 && x.card === null, 4000, 'the galleria once its sheet loads');
  await sleep(200);
  c = await cardText(page);
  const F = await galleriaFacts(page);
  check('once the sheet loads, Try again starts the galleria, drawn', s.levelId === F.id && s.phase === 'play' && !c.blank && !c.open);
  // The strip is drawn at the top of the atrium. Its own pixels are compared with the playfield there.
  const K = F.solids.K1;
  await stand(page, K.x + K.w / 2, K.y);
  await settle(page);
  const strip = await page.evaluate(async ([x0, y0]) => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).filter((n) => /galleria-upper-[^/]*\.png/.test(n)).pop();
    const img = new Image();
    img.src = url;
    await img.decode();
    const read = (source, w, h) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(source, 0, 0);
      return g;
    };
    const cv = document.getElementById('game');
    const own = read(img, img.width, img.height);
    const shown = read(cv, cv.width, cv.height);
    const z = window.__zorn.snapshot();
    const k = cv.width / 480;
    let n = 0;
    let same = 0;
    for (let sx = 30; sx < 478; sx += 7) {
      for (let sy = 5; sy < 62; sy += 5) {
        // The revised roof repeats every three 256 px bays. Only the single
        // rooflight is sourced from the old sheet (the window bank is gone).
        const roofX = ((sx + Math.round(z.cameraX) - x0) % 768 + 768) % 768;
        const ix = roofX - 279 + 222;
        const iy = sy + Math.round(z.cameraY) - y0;
        if (roofX < 349 || roofX >= 450 || iy < 0 || iy >= 51) continue;
        const a = own.getImageData(ix, iy, 1, 1).data;
        if (a[3] < 255) continue;
        const b = shown.getImageData(Math.floor((sx + 0.5) * k), Math.floor((sy + 0.5) * k), 1, 1).data;
        n += 1;
        if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) <= 6) same += 1;
      }
    }
    return { n, same, retried: /retry=/.test(url) };
  }, [F.upper, F.top]);
  await shot(page, 'galleria-art-recovered');
  check('the sheet that failed at first is drawn after the retry: the strip’s own pixels are on the playfield at the top of the atrium', strip.retried && strip.n >= 12 && strip.same >= strip.n * 0.7, `${strip.same} of ${strip.n} sampled points match`);
  check('the only console errors are the blocked requests', log.console.length >= 2 && log.console.every((m) => /Failed to load resource|net::ERR_FAILED/.test(m)), log.console.join(' | '));
  await ctx.close();

  // Straight into Level 3 with its sheet blocked: the card opens before anything is drawn.
  const direct = await openBlocked(browser, { width: 1280, height: 800, query: '&nointro&level=3', sheet: 'galleria-upper' });
  c = await cardText(direct.page);
  check('?level=3 with a galleria sheet blocked: the artwork card opens instead of the galleria, with Try again only', c.open && c.hook === 'undefined' && c.blank && c.focus === 'card-button' && !(await direct.page.isVisible('#card-back')), `hook ${c.hook}`);
  await direct.unblock();
  await direct.page.click('#card-button');
  await direct.page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
  s = await snap(direct.page);
  check('Try again starts the galleria once the sheet loads', s.card === null && s.levelIndex === 2 && s.phase === 'play');
  await direct.ctx.close();
}


// ---- Level 4: the cafeteria -------------------------------------------------------
// The cafeteria is opened directly with ?level=4. Situations are set up with the
// ?debug=1 hook (placing the player); the presses that follow are synthesized
// keys or emulated touch points.

function lunchFacts(page) {
  return page.evaluate(() => {
    const Z = window.__zorn;
    const L = Z.level;
    return {
      id: L.id, floorY: L.floorY, belts: L.belts, trays: L.trays, tops: L.tops, vents: L.vents, checkpoints: L.checkpoints, exit: L.exit, total: L.atoms.length,
      staticlings: L.staticlings, coffee: L.coffee,
      captions: L.captions.map((c) => ({ at: Number.isFinite(c.from) ? (Number.isFinite(c.to) ? (c.from + c.to) / 2 : c.from + 16) : c.to - 16, keys: c.keys, touch: c.touch, locked: c.locked })),
      solids: Object.fromEntries(L.solids.map((b) => [b.id, b])),
      w: Z.tune.playerWidth, h: Z.tune.playerHeight, hp: Z.tune.health, beltSpeed: Z.tune.beltSpeed, trayWidth: Z.tune.trayWidth, trayHeight: Z.tune.trayHeight, staticWidth: Z.tune.staticWidth,
      en: Z.strings.en,
    };
  });
}

/** What he, the belt under him and the trays do, step by step, for a while. */
const traceLunch = (page, ms) =>
  page.evaluate((dur) => new Promise((done) => {
    const Z = window.__zorn;
    const rows = [];
    const t0 = performance.now();
    let last = -1;
    const loop = () => {
      const s = Z.game.sim;
      if (s.tick !== last) {
        last = s.tick;
        rows.push({ tick: s.tick, x: s.player.x, feet: s.player.y + Z.tune.playerHeight, belt: s.belt, hp: s.hp, grounded: s.player.grounded, trays: Z.snapshot().trays, statics: s.staticlings.map((z) => z.x) });
      }
      if (performance.now() - t0 < dur) requestAnimationFrame(loop);
      else done(rows);
    };
    requestAnimationFrame(loop);
  }), ms);

/** px/s between the first and last rows of a trace. */
const paceOf = (rows) => ((rows[rows.length - 1].x - rows[0].x) / (rows[rows.length - 1].tick - rows[0].tick)) * 60;

/** Walk into the service door from just short of it. */
async function reachService(page, F, hold, release) {
  await stand(page, F.exit.x - 40, F.floorY);
  await hold();
  const s = await waitFor(page, (x) => x.phase === 'outro', 5000, 'the service door');
  await release();
  return s;
}

/**
 * The first tray, met the way a first-time player meets it: put down on the first belt,
 * Right held from there across the steel counter and onto the belt that runs against him,
 * with no stop. Every step is recorded with what the caption lane said during it. Ends at
 * the first lost segment, or near the far end of the second belt.
 */
async function approachFirstTray(page, F, S, hold, release) {
  const [B1, B2] = F.belts;
  const ST1 = F.solids.ST1;
  // Past the first check-in, as a player who walked here would be, with its stamp read and gone.
  await stand(page, F.checkpoints[0].x + 40, F.floorY);
  await sleep(300);
  await waitFor(page, (x) => !x.toast, 9000, 'the caption lane to clear');
  await stand(page, B1.x + 12, B1.y);
  await waitFor(page, (x) => x.belt === 0, 2000, 'the first ride');
  await hold();
  const rows = await page.evaluate(([end]) => new Promise((done) => {
    const Z = window.__zorn;
    const out = [];
    const t0 = performance.now();
    let last = -1;
    const loop = () => {
      const s = Z.game.sim;
      const mid = s.player.x + Z.tune.playerWidth / 2;
      if (s.tick !== last) {
        last = s.tick;
        const z = Z.snapshot();
        out.push({ tick: s.tick, mid, hp: s.hp, belt: s.belt, caption: z.caption, toast: z.toast });
      }
      if (mid < end && s.hp === Z.tune.health && performance.now() - t0 < 12000) requestAnimationFrame(loop);
      else done(out);
    };
    requestAnimationFrame(loop);
  }), [B2.x + B2.w - 24]);
  await release();
  const whole = rows.filter((r) => r.hp === F.hp);
  const onFirst = whole.filter((r) => r.belt === 0);
  const onCounter = whole.filter((r) => r.mid >= ST1.x + 0.5 && r.mid < B2.x);
  const onSecond = whole.filter((r) => r.belt === 1 && r.mid >= B2.x + 8);
  const warned = whole.filter((r) => r.caption === S.hintTrayAhead || r.caption === S.hintBeltAgainst);
  const end = rows[rows.length - 1];
  return {
    rode: onFirst.length > 3,
    silent: rows.every((r) => r.caption === ''),
    counter: onCounter.length > 3 && onCounter.every((r) => r.caption === S.hintTrayAhead && !r.toast),
    second: onSecond.length > 3 && onSecond.every((r) => r.caption === S.hintBeltAgainst && !r.toast),
    lead: warned.length ? end.tick - warned[0].tick : 0,
    hit: end.hp < F.hp,
    said: [...new Set(rows.map((r) => r.caption))],
  };
}

/** One period of a tray's clock from now, read without drawing: the first and last step its rider is there, and a step with the tray away. */
const riderClock = (page, index) =>
  page.evaluate((i) => {
    const Z = window.__zorn;
    const keep = Z.game.sim.tick;
    const at = (t) => { Z.game.sim.tick = t; const z = Z.snapshot(); return { rider: z.riders[i], tray: z.trays[i] }; };
    let t = keep;
    while (at(t).tray && t < keep + 800) t += 1; // on to a step with the tray away
    const empty = t + 2;
    while (!at(t).rider && t < keep + 1600) t += 1;
    const first = t;
    while (at(t + 1).rider && t < keep + 2400) t += 1;
    Z.game.sim.tick = keep;
    return { empty, first, last: t };
  }, index);

/**
 * The ridden tray at one end of its belt, a step at a time with the game paused. Trays are a
 * function of the clock alone, so the clock is set, a frame is drawn, and the band above the
 * tray is compared with the same band on an empty belt: is the Staticling in the picture, and
 * is its box there to touch? `x0` and `w` are the band, in level px.
 */
const riderFrames = (page, belt, index, x0, w, ticks, emptyTick) =>
  page.evaluate(async ([b, i, bx, bw, list, empty]) => {
    const Z = window.__zorn;
    const cv = document.getElementById('game');
    const k = cv.width / 480;
    const copy = document.createElement('canvas');
    copy.width = cv.width;
    copy.height = cv.height;
    const g = copy.getContext('2d', { willReadFrequently: true });
    const twoFrames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const cam = Z.snapshot();
    const y0 = b.y - Z.tune.trayHeight - 18; // its spikes reach 18 px above the tray; the band stops at the tray's top
    const grab = async (tick) => {
      Z.game.sim.tick = tick;
      await twoFrames();
      g.drawImage(cv, 0, 0);
      return g.getImageData(Math.round((bx - Math.round(cam.cameraX)) * k), Math.round((y0 - Math.round(cam.cameraY)) * k), bw * k, 18 * k).data;
    };
    const keep = Z.game.sim.tick;
    const base = await grab(empty);
    const rows = [];
    for (const t of list) {
      const now = await grab(t);
      let lo = Infinity;
      let hi = -Infinity;
      for (let p = 0; p < now.length; p += 4) {
        if (now[p] === base[p] && now[p + 1] === base[p + 1] && now[p + 2] === base[p + 2]) continue;
        const col = (p / 4) % (bw * k);
        lo = Math.min(lo, col);
        hi = Math.max(hi, col);
      }
      rows.push({ tick: t, rider: Z.snapshot().riders[i], drawn: hi >= lo ? { x: bx + lo / k, w: (hi - lo + 1) / k } : null });
    }
    Z.game.sim.tick = keep;
    await twoFrames();
    return rows;
  }, [belt, index, x0, w, ticks, emptyTick]);

async function lunchDesktop(browser) {
  const check = checker('lunch desktop');
  const { ctx, page, log } = await openPage(browser, { width: 1280, height: 800, query: '&nointro&level=4' });
  const F = await lunchFacts(page);
  const feet = (z) => z.y + F.h;
  const keys = { hold: () => page.keyboard.down('ArrowRight'), release: () => page.keyboard.up('ArrowRight') };
  const top = (id) => F.tops.find((t) => t.id === id);

  // The opening: straight into play in the cafeteria, a plain clock, sound off.
  let s = await snap(page);
  check('?level=4 opens the cafeteria, in play, with its own page title', s.levelId === F.id && s.levelIndex === 3 && s.phase === 'play' && s.title === F.en.titleLunch, `${s.levelId}, ${s.title}`);
  check('no bell here: the clock counts up under the plain Time label, with sound muted', s.muted && s.hud.timeLabel === F.en.hudTime && !s.bellRung, `${s.hud.timeLabel} ${s.hud.time}`);
  check('play opens with no caption', s.caption === '', s.caption);
  check('the staff office follows: Next level is offered beyond it', s.hasNext);
  await settle(page);
  await shot(page, 'lunch-desktop-opening');

  // A table: walked past in the aisle, then jumped onto.
  const RT1 = top('RT1');
  await stand(page, RT1.x - 18, F.floorY); // between the bench and the table
  await settle(page);
  await page.keyboard.down('ArrowRight');
  const past = await traceLunch(page, 1100);
  await page.keyboard.up('ArrowRight');
  check('keys: he walks past in front of a table: the aisle is not blocked and his feet stay on the floor', past[past.length - 1].x > RT1.x + RT1.w && past.every((r) => Math.abs(r.feet - F.floorY) < 0.01), `x ${Math.round(past[0].x)} to ${Math.round(past[past.length - 1].x)}`);
  await stand(page, RT1.x + RT1.w / 2, F.floorY);
  await sleep(120);
  await page.keyboard.down('Space');
  await sleep(320);
  await page.keyboard.up('Space');
  s = await waitFor(page, (x) => x.grounded && x.vy === 0 && feet(x) < F.floorY - 1, 2000, 'landing on the table');
  check('keys: a held jump from the aisle comes up through the table top and lands on it', Math.abs(feet(s) - RT1.y) < 0.01 && s.hp === F.hp, `feet ${feet(s)}, top ${RT1.y}`);
  await settle(page);
  await shot(page, 'lunch-desktop-table');
  await page.keyboard.down('ArrowRight');
  s = await waitFor(page, (x) => x.grounded && Math.abs(feet(x) - F.floorY) < 0.01, 2500, 'walking off the table');
  await page.keyboard.up('ArrowRight');
  check('keys: walking off the end of the table sets him back down in the aisle, unhurt', s.x > RT1.x + RT1.w - F.w && s.hp === F.hp, `x ${Math.round(s.x)}`);

  // An island: a Staticling walks the gap beside the table he stands on (none walks under a table now: the students hide there).
  const RT2 = top('LT2'); // past the gap's Staticling: it throws only at a player still to come
  const under = F.staticlings.findIndex((z) => z.y === F.floorY && z.xMin < RT2.x + RT2.w + 24 && z.xMax > RT2.x - 24);
  await stand(page, RT2.x + RT2.w / 2, RT2.y);
  await settle(page);
  const island = await traceLunch(page, 4200);
  const walked = island.map((r) => r.statics[under]);
  const passes = Math.max(...walked) - Math.min(...walked) > 20;
  check('on a table island the Staticling patrolling beside it never touches him', under >= 0 && passes && island.every((r) => r.hp === F.hp && Math.abs(r.feet - RT2.y) < 0.01), `${island.length} steps on the table, walked ${(Math.max(...walked) - Math.min(...walked)).toFixed(0)} px, life ${Math.min(...island.map((r) => r.hp))}`);
  await shot(page, 'lunch-desktop-island');

  // The first check-in, on the way to the serving line.
  const cp1 = F.checkpoints[0];
  await stand(page, cp1.x - 30, F.floorY);
  await setLife(page, 1);
  await capStart(page);
  await page.keyboard.down('ArrowRight');
  s = await waitFor(page, (x) => x.checkpointAt === 0, 3000, 'the first check-in');
  await page.keyboard.up('ArrowRight');
  await sleep(300);
  const stamped1 = await capStop(page);
  check('keys: walking past the first check-in stamps it and leaves the life bar as it was, with no caption', s.hp === 1 && stamped1.length === 0, `life ${s.hp}; ${stamped1.join(' | ')}`);
  await waitFor(page, (x) => !x.toast, 8000, 'the caption lane to clear');

  // The first belt runs with him.
  const B1 = F.belts[0];
  await capStart(page);
  await stand(page, B1.x + 40, B1.y);
  await sleep(200);
  const carried = await traceLunch(page, 1200);
  const heard = await capStop(page);
  check('standing still on the first belt, it carries him the way its arrows point at its set speed', B1.dir === 1 && carried.every((r) => r.belt === 0 && r.grounded) && Math.abs(paceOf(carried) - F.beltSpeed) < 2, `${paceOf(carried).toFixed(1)} px/s`);
  check('the first ride is not captioned', heard.length === 0, heard.join(' | '));
  await shot(page, 'lunch-desktop-belt-with');

  // The second runs against him, and a jump leaves it behind.
  const B2 = F.belts[1];
  await waitFor(page, (x) => x.trays[0] === null, 8000, 'the tray on the second belt to be away');
  await stand(page, B2.x + B2.w - 60, B2.y);
  await sleep(200);
  const back = await traceLunch(page, 500);
  check('the second belt runs against him: standing still, he is carried back at the same speed', B2.dir === -1 && back.every((r) => r.belt === 1) && Math.abs(paceOf(back) + F.beltSpeed) < 2, `${paceOf(back).toFixed(1)} px/s`);
  await page.keyboard.down('Space');
  const hop = await traceLunch(page, 420);
  await page.keyboard.up('Space');
  const air = hop.filter((r) => !r.grounded);
  const drift = air.length ? Math.max(...air.map((r) => r.x)) - Math.min(...air.map((r) => r.x)) : NaN;
  check('keys: a jump leaves the belt behind: in the air nothing carries him', air.length > 12 && drift < 0.01 && air.every((r) => r.belt === -1), `${air.length} steps in the air, drift ${drift.toFixed(2)} px`);

  // The tray: watched for a whole loop from the steel counter, then met.
  const ST1 = F.solids.ST1;
  await stand(page, ST1.x + ST1.w / 2, ST1.y);
  await settle(page);
  const loop = await traceLunch(page, 6400);
  const out = loop.filter((r) => r.trays[0]);
  const whole = out.filter((r) => Math.abs(r.trays[0].w - F.trayWidth) < 0.01);
  // Its speed, from each pair of samples a few steps apart in which all of it is out on the
  // belt: a busy machine drops samples, and a gap that short cannot span two trips.
  const strides = whole.slice(1).map((r, k) => ({ dt: r.tick - whole[k].tick, dx: r.trays[0].x - whole[k].trays[0].x })).filter((d) => d.dt >= 1 && d.dt <= 6);
  const trayPace = (strides.reduce((sum, d) => sum + d.dx, 0) / strides.reduce((sum, d) => sum + d.dt, 0)) * 60;
  // Steps with the tray out and with it away, counted by the sim's clock rather than by samples.
  const stepsWhere = (want) => loop.slice(1).reduce((sum, r, k) => sum + (!!r.trays[0] === want ? r.tick - loop[k].tick : 0), 0);
  const [stepsOut, stepsAway] = [stepsWhere(true), stepsWhere(false)];
  check('a tray comes out at the far end of the belt, rides it against him at belt speed, and is away for a moment before it comes round again', stepsOut > 100 && stepsAway > 60 && strides.length > 60 && out.every((r) => r.trays[0].x >= B2.x - 0.01 && r.trays[0].x + r.trays[0].w <= B2.x + B2.w + 0.01) && Math.abs(trayPace + F.beltSpeed) < 2, `${stepsOut} steps out, ${stepsAway} away, ${trayPace.toFixed(1)} px/s over ${strides.length} strides`);
  check('on the steel counter beside the belt he is not carried and the tray never reaches him', loop.every((r) => r.belt === -1 && r.hp === F.hp && Math.abs(r.x - loop[0].x) < 0.01));
  s = await waitFor(page, (x) => x.trays[0] && Math.abs(x.trays[0].w - F.trayWidth) < 0.01 && x.trays[0].x < B2.x + B2.w - 70 && x.trays[0].x > B2.x + 90, 9000, 'the tray out on the belt');
  await shot(page, 'lunch-desktop-tray');
  await stand(page, s.trays[0].x - 34, B2.y);
  await page.keyboard.down('ArrowRight');
  s = await waitFor(page, (x) => x.hp < F.hp || x.x > B2.x + B2.w, 2500, 'meeting the tray');
  await page.keyboard.up('ArrowRight');
  check('keys: walking into the tray costs one segment of the life bar', s.hp === F.hp - 1 && s.wipeouts === 0, `life ${s.hp}`);

  // The second check-in.
  const cp2 = F.checkpoints[1];
  await stand(page, cp2.x - 30, F.floorY);
  await setLife(page, 1);
  await page.keyboard.down('ArrowRight');
  s = await waitFor(page, (x) => x.checkpointAt === 1, 3000, 'the second check-in');
  await page.keyboard.up('ArrowRight');
  check('keys: walking past the second check-in stamps it and leaves the life bar as it was', s.hp === 1, `life ${s.hp}`);
  await settle(page);
  await shot(page, 'lunch-desktop-checkin');

  // The tray with a rider, and the safe floor before it.
  const B4 = F.belts[3];
  const B5 = F.belts[4];
  const riderTray = F.trays.findIndex((t) => t.rider);
  await stand(page, B4.x + B4.w + 24, F.floorY);
  await settle(page);
  const waited = await traceLunch(page, 6200);
  check('the floor between the last two belts is safe: a whole loop of the tray with the Staticling on it passes without a touch', riderTray >= 0 && F.trays[riderTray].belt === 4 && waited.some((r) => r.trays[riderTray]) && waited.some((r) => !r.trays[riderTray]) && waited.every((r) => r.hp === F.hp && r.belt === -1), `${waited.length} steps`);
  await waitFor(page, (x) => x.trays[riderTray] && Math.abs(x.trays[riderTray].w - F.trayWidth) < 0.01 && x.trays[riderTray].x < B5.x + 150 && x.trays[riderTray].x > B5.x + 60, 9000, 'the ridden tray out on the belt');
  await shot(page, 'lunch-desktop-rider');

  // The rider as it comes out of the hatch and as it goes in: seen on exactly the steps it can be touched.
  const clock = await riderClock(page, riderTray);
  const span = (from, to) => Array.from({ length: to - from + 1 }, (_, n) => from + n);
  const ST4 = F.solids.ST4;
  const ends = [
    { name: 'hatch', feet: [ST4.x + ST4.w / 2, ST4.y], x0: B5.x + B5.w - 34, ticks: span(clock.first - 6, clock.first + 26), sliver: clock.first },
    { name: 'far end', feet: [B4.x + B4.w + 6, F.floorY], x0: B5.x, ticks: span(clock.last - 26, clock.last + 6), sliver: clock.last },
  ];
  for (const end of ends) {
    await stand(page, end.feet[0], end.feet[1]);
    await settle(page);
    await page.keyboard.press('KeyP');
    await waitFor(page, (x) => x.paused, 2000, 'the pause');
    const frames = await riderFrames(page, B5, riderTray, end.x0, 34, end.ticks, clock.empty);
    await page.keyboard.press('KeyP');
    await waitFor(page, (x) => !x.paused, 2000, 'play again');
    const wrong = frames.filter((r) => !!r.drawn !== !!r.rider);
    const sliver = frames.find((r) => r.tick === end.sliver);
    const whole = frames.filter((r) => r.rider && Math.abs(r.rider.w - F.staticWidth) < 0.01);
    // Its spikes stand 3 px proud of its box on each side, as on every Staticling.
    const inside = frames.filter((r) => r.rider && r.drawn).every((r) => r.drawn.x >= r.rider.x - 3.6 && r.drawn.x + r.drawn.w <= r.rider.x + r.rider.w + 3.6 && r.drawn.x >= B5.x - 0.6 && r.drawn.x + r.drawn.w <= B5.x + B5.w + 0.6);
    check(`the tray's Staticling at the ${end.name}, a step at a time: it is in the picture on exactly the steps it can be touched, from a sliver 1 px wide to all of it`,
      wrong.length === 0 && frames.some((r) => !r.rider) && sliver && sliver.rider && sliver.rider.w >= 1 && sliver.rider.w < 2 && !!sliver.drawn && whole.length > 3 && whole.every((r) => r.drawn && r.drawn.w >= F.staticWidth - 1) && inside,
      wrong.length ? `steps ${wrong.map((r) => `${r.tick}: ${r.drawn ? 'drawn' : 'not drawn'}, ${r.rider ? 'touchable' : 'not touchable'}`).join('; ')}` : `${frames.length} steps; sliver ${sliver && sliver.rider ? sliver.rider.w.toFixed(1) : '?'} px, drawn ${sliver && sliver.drawn ? sliver.drawn.w.toFixed(1) : 0} px`);
  }

  // Nick, Dec 12: the tray's Staticling can be stomped, and a tray can be ridden.
  // Dropped from just above the middle of a tray once it is whole and between `from` and `to`,
  // waited for in the page and placed in the same frame the tray's place is read, so a slow runner cannot miss it.
  const dropOnTray = (i, above, from, to) => page.evaluate(([ti, up, lo, hi, unlock]) => new Promise((done, fail) => {
    const Z = window.__zorn;
    const t0 = performance.now();
    const look = () => {
      const r = Z.snapshot().trays[ti];
      if (r && Math.abs(r.w - Z.tune.trayWidth) < 0.01 && r.x > lo && r.x < hi) {
        new Function('Z', 'x', unlock)(Z, 0);
        Z.teleport(r.x + (r.w - Z.tune.playerWidth) / 2, r.y - up); // and the camera with him
        const s = Z.game.sim;
        s.hp = Z.tune.health;
        s.shieldTimer = 0;
        s.flinch = 0;
        s.player.grounded = false;
        s.player.coyote = 0;
        done(true);
      } else if (performance.now() - t0 > 30000) fail(new Error(`Timed out waiting for tray ${ti} between ${lo} and ${hi}`));
      else requestAnimationFrame(look);
    };
    look();
  }), [i, above, from, to, PASS_CHALLENGE]);
  await dropOnTray(riderTray, 24, B5.x + 60, B5.x + B5.w - 50);
  s = await waitFor(page, (x) => x.trayStomps[riderTray] >= 0 || x.hp < F.hp, 2000, 'the stomp on the tray’s rider');
  check('keys: coming down on the tray’s Staticling stomps it, with no hit', s.trayStomps[riderTray] >= 0 && s.hp === F.hp && s.riders[riderTray] === null, `life ${s.hp}, stomped at ${s.trayStomps[riderTray]}`);
  s = await waitFor(page, (x) => x.grounded, 2000, 'his landing after the bounce');
  await shot(page, 'lunch-desktop-tray-rider-stomped');
  check('the stomped rider stays flat and harmless while its tray rides on', s.hp === F.hp && s.riders[riderTray] === null && !!s.trays[riderTray], `life ${s.hp}`);
  // A plain tray: land on it and ride it along the belt.
  const plainTray = F.trays.findIndex((t) => t.belt === 1);
  await dropOnTray(plainTray, 10, B2.x + 90, B2.x + B2.w - 40);
  s = await waitFor(page, (x) => x.tray === plainTray || x.hp < F.hp, 2000, 'landing on the tray');
  const ride0 = s;
  await sleep(700);
  s = await snap(page);
  await shot(page, 'lunch-desktop-tray-ride');
  const rode = ride0.x - s.x;
  check('keys: he lands on a tray and rides it along its belt, unhurt', s.tray === plainTray && s.hp === F.hp && rode > 20 && Math.abs(s.y + F.h - s.trays[plainTray].y) < 0.5, `tray ${s.tray}, carried ${rode.toFixed(1)} px, life ${s.hp}`);
  s = await waitFor(page, (x) => !x.trays[plainTray] || x.hp < F.hp, 9000, 'the tray going in');
  await sleep(200);
  s = await snap(page);
  check('riding the tray to the end of its belt costs nothing', s.hp === F.hp && s.wipeouts === 0, `life ${s.hp}`);

  // Dish steam: the same hazard as every floor vent, drawn pale.
  const V = F.vents[0];
  await stand(page, V.x - 60, F.floorY);
  await settle(page);
  await waitFor(page, (x) => x.vents[0].phase === 'active' && x.vents[0].t > 6 && x.vents[0].t < 30, 9000, 'the first grille to vent');
  const cloud = await blockAt(page, V.x + 6, F.floorY - 56, V.w - 12, 40);
  await shot(page, 'lunch-desktop-steam');
  const rgb = cloud.map((c) => c.split(',').map(Number));
  const green = rgb.filter(([r, g, b]) => g > r + 40 && g > b + 40).length;
  const pale = rgb.filter(([r, g, b]) => r > 170 && g > 190 && b > 200).length;
  check('dish steam is drawn pale, not lab green', green === 0 && pale > rgb.length * 0.3, `${pale} pale and ${green} green of ${rgb.length} pixels`);
  await stand(page, V.x + V.w / 2, F.floorY);
  s = await waitFor(page, (x) => x.hp < F.hp, 9000, 'the steam to reach him');
  check('standing on a grille when it vents costs one segment, like every vent before it', s.hp === F.hp - 1 && s.wipeouts === 0, `life ${s.hp}`);

  // Captions for the new things, each over its own stretch.
  await waitFor(page, (x) => !x.toast, 8000, 'the caption lane to clear');
  const lanes = [];
  for (const [key, x, y] of [['hintLunchTable', RT1.x - 60, F.floorY], ['hintBeltWith', B1.x - 40, F.floorY], ['hintBeltAgainst', B2.x + 60, B2.y], ['hintTrayRider', B4.x + B4.w + 24, F.floorY]]) {
    await stand(page, x, y);
    await sleep(160);
    lanes.push({ key, text: (await snap(page)).caption });
  }
  check('no hint is written over the tables, the belts or the ridden tray', lanes.every((l) => l.text === ''), lanes.filter((l) => l.text !== '').map((l) => l.key).join(', '));

  // The service door, its scene and the results card.
  await stand(page, F.exit.x - 150, F.floorY);
  await settle(page);
  await shot(page, 'lunch-desktop-exit');
  s = await reachService(page, F, keys.hold, keys.release);
  check('the service door ends the level and starts its exit scene, with the story over the picture', s.phase === 'outro' && s.caption.includes(F.en.lunchOutro1) && await page.locator('#picture > #caption').count() === 1, s.caption);
  await sleep(1500);
  await shot(page, 'lunch-desktop-outro-1');
  await turnPage(page);
  s = await waitFor(page, (x) => x.phase !== 'outro' || x.caption.includes(F.en.lunchOutro2), 8000, 'the second panel');
  check('the second panel is the scrap from 1958', s.phase === 'outro' && s.scene.panel === 1 && s.caption.includes(F.en.lunchOutro2), s.caption);
  await sleep(2600);
  await shot(page, 'lunch-desktop-outro-2');
  if ((await snap(page)).phase === 'outro') await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 6000, 'results');
  const body = await page.textContent('#card-body');
  const stamps = await page.$$('#card-body .stamp.ontime, #card-body .stamp.late');
  check('results card: Cafeteria cleared, no bell stamp, Next level to the office first and Replay', (await page.textContent('#card-title')) === F.en.resultsTitleLunch && stamps.length === 0 && s.result.onTime === null && !body.includes(F.en.resultsNextLunch) && !body.includes(F.en.resultsGoldHintLunch) && s.hasNext && s.cardButtons.join() === 'card-next,card-button', s.cardButtons.join());
  const tabs = await tabBothWays(page);
  check('results card: Tab stays on its two buttons; nothing behind is focusable', tabs.stays && tabs.inert && tabs.reachable.length === 0, tabs.seen);
  await shot(page, 'lunch-desktop-results');
  await sleep(600);
  await page.click('#card-button');
  s = await waitFor(page, (x) => x.phase === 'play' && x.card === null, 2000, 'Replay');
  check('Replay starts the cafeteria again with no scene', s.scene === null && s.levelIndex === 3 && s.tick < 30);

  // A whole run by the scripted player, with real key events.
  const want = await dryRun(page, 'zero');
  const run = await botToExit(page, 'zero', 'keys');
  await pastLockout(page);
  await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  check('bot, keys: over the tables, along all five belts and past every tray to the service door without a hit, touching no atom', run.atExit.phase === 'outro' && s.result.atoms === 0 && s.result.wipeouts === 0 && s.hp === F.hp && s.gags.beltSaid, `${secs(s.result.timeTicks)}`);
  check('the real run matches the same route simulated without a page', s.result.timeTicks === want.timeTicks && s.result.atoms === want.atoms, `${s.result.timeTicks} vs ${want.timeTicks} steps`);

  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();

  // The first tray, approached without a stop, on a page that has not ridden a belt yet.
  const first = await openPage(browser, { width: 1280, height: 800, query: '&nointro&level=4' });
  const met = await approachFirstTray(first.page, F, F.en, () => first.page.keyboard.down('ArrowRight'), () => first.page.keyboard.up('ArrowRight'));
  check('keys, Right held from the first belt on: he rides it, and nothing is written all the way to the tray', met.rode && met.silent, met.said.join(' | '));
  await shot(first.page, 'lunch-desktop-first-tray');
  check('first tray: no console errors or warnings', first.log.console.length === 0, first.log.console.join(' | '));
  await first.ctx.close();

  // Arriving: the scene before the first step, at ?level=4 without nointro.
  const arrive = await openPage(browser, { width: 1280, height: 800, query: '&level=4' });
  s = await snap(arrive.page);
  check('without nointro the cafeteria opens on its arrival scene, with the story over the picture', s.phase === 'intro' && s.scene.id === 'lunchIntro' && s.caption.includes(F.en.lunchIntro1) && await arrive.page.locator('#picture > #caption').count() === 1, `${s.phase}; ${s.caption}`);
  await sleep(2400);
  await shot(arrive.page, 'lunch-desktop-intro-1');
  const seen = [s.caption];
  for (const [n, line] of [[2, F.en.lunchIntro2], [3, F.en.lunchIntro3]]) {
    await turnPage(arrive.page);
    s = await waitFor(arrive.page, (x) => x.phase !== 'intro' || x.caption.includes(line), 9000, `panel ${n}`);
    seen.push(s.caption);
    await sleep(n === 2 ? 2400 : 1500);
    await shot(arrive.page, `lunch-desktop-intro-${n}`);
  }
  check('three panels in order: the menu board, his own lunch, the tray return', seen[1].includes(F.en.lunchIntro2) && seen[2].includes(F.en.lunchIntro3), seen.join(' | '));
  s = await snap(arrive.page);
  check('nothing in the level moves while the scene is up', s.tick === 0 && s.runTicks === 0, `tick ${s.tick}`);
  if (s.phase === 'intro') await arrive.page.click('#btn-skip');
  await waitFor(arrive.page, (x) => x.phase === 'play', 3000, 'play after the scene');
  await sleep(150); // one frame for the caption lane to follow
  s = await snap(arrive.page);
  check('Skip starts the level at its doors, with no caption', s.levelIndex === 3 && s.scene === null && s.caption === '', s.caption);
  await restartFromPause(arrive.page, 'click');
  await sleep(300);
  s = await snap(arrive.page);
  check('Restart does not replay the scene', s.phase === 'play' && s.scene === null);
  check('arrival: no console errors or warnings', arrive.log.console.length === 0, arrive.log.console.join(' | '));
  await arrive.ctx.close();
}

async function lunchPhone(browser) {
  const check = checker('lunch phone 360x740');
  const { ctx, page, log } = await openPage(browser, { width: 360, height: 740, touch: true, query: '&nointro&level=4' });
  const F = await lunchFacts(page);
  const feet = (z) => z.y + F.h;
  const rig = await touchRig(page);
  const R = await rig.centre('pad-right');
  const J = await rig.centre('pad-jump');
  const thumb = { hold: () => rig.down(1, R), release: () => rig.up(1) };

  let g = await pageGeometry(page);
  check('the cafeteria fits a 360 px wide phone with no scrolling; playfield at 16:9', g.sw <= g.vw && g.sh <= g.vh && Math.abs(g.canvas.w - g.vw) <= 1 && Math.abs(g.canvas.w / g.canvas.h - 16 / 9) < 0.01, `${g.sw}x${g.sh} in ${g.vw}x${g.vh}`);
  await settle(page);
  await shot(page, 'lunch-phone-opening');

  // A table by thumb: jump up from the aisle, then walk off its end.
  const RT1 = F.tops.find((t) => t.id === 'RT1');
  await stand(page, RT1.x + RT1.w / 2 - 8, F.floorY);
  await settle(page);
  await rig.down(2, J);
  await sleep(320);
  await rig.up(2);
  let s = await waitFor(page, (x) => x.grounded && x.vy === 0 && feet(x) < F.floorY - 1, 2000, 'landing on the table');
  check('multi-touch: a thumb held on JUMP takes him from the aisle up onto the table top', Math.abs(feet(s) - RT1.y) < 0.01 && s.hp === F.hp, `feet ${feet(s)}, top ${RT1.y}`);
  await shot(page, 'lunch-phone-table');
  await thumb.hold();
  s = await waitFor(page, (x) => x.grounded && Math.abs(feet(x) - F.floorY) < 0.01, 2500, 'walking off the table');
  await thumb.release();
  check('multi-touch: a thumb on RIGHT walks him off the table and back into the aisle', s.x > RT1.x && s.hp === F.hp, `x ${Math.round(s.x)}`);

  // A belt, with both thumbs up. The check-in on the way to it is passed first, so its stamp is not in the lane.
  const B1 = F.belts[0];
  await stand(page, F.checkpoints[0].x + 20, F.floorY);
  await sleep(300);
  await waitFor(page, (x) => x.checkpointAt === 0 && !x.toast, 8000, 'the first check-in stamped and the lane clear');
  await capStart(page);
  await stand(page, B1.x + 40, B1.y);
  await sleep(200);
  const carried = await traceLunch(page, 900);
  g = await pageGeometry(page);
  const lane = await snap(page);
  const heard = await capStop(page);
  check('with no thumb down the belt still carries him', carried.every((r) => r.belt === 0) && Math.abs(paceOf(carried) - F.beltSpeed) < 2, `${paceOf(carried).toFixed(1)} px/s`);
  check('muted on a phone, the belt writes nothing and the page does not scroll', lane.muted && heard.length === 0 && g.sw <= g.vw && g.sh <= g.vh, heard.join(' | '));
  await shot(page, 'lunch-phone-belt');

  // The trays at phone size.
  const B3 = F.belts[2];
  await stand(page, B3.x - 40, F.floorY);
  await settle(page);
  await waitFor(page, (x) => x.trays[1] && x.trays[1].x < B3.x + 150 && Math.abs(x.trays[1].w - F.trayWidth) < 0.01, 9000, 'a tray near this end of the long belt');
  await shot(page, 'lunch-phone-trays');
  await stand(page, F.exit.x - 60, F.floorY);
  await settle(page);
  await shot(page, 'lunch-phone-exit');

  // Every atom, by the scripted player on the touch pads.
  const want = await dryRun(page, 'all');
  const run = await botToExit(page, 'all', 'touch');
  await shot(page, 'lunch-phone-outro');
  await pastLockout(page);
  await page.tap('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  check(`bot, touch pads: ${F.total}/${F.total} clear with the gold stamp, every table top included`, s.result.atoms === F.total && s.result.gold && s.result.wipeouts === 0 && s.result.timeTicks === want.timeTicks && sameResult(s.result, run.atExit.result), secs(s.result.timeTicks));
  let cg = await cardGeometry(page);
  check('results card fits on screen without scrolling; buttons at least 48 CSS px', cardReachable(cg), `card ${cg.card.w.toFixed(0)} x ${cg.card.h.toFixed(0)} in ${cg.vw} x ${cg.vh}${cg.scrolls ? ', scrolls' : ''}`);
  await shot(page, 'lunch-phone-results');
  const stored = JSON.parse(await page.evaluate((k) => localStorage.getItem(k), LUNCH_BEST_KEY));
  check('the cafeteria keeps its own best on the device', !!stored && stored.atoms === F.total && stored.timeTicks === s.result.timeTicks, JSON.stringify(stored));
  await sleep(600);
  await page.tap('#card-button');
  await waitFor(page, (x) => x.phase === 'play' && x.card === null, 2000, 'Replay');

  // A second pass on the same page, a few frames after Replay so its first frame has cleared the old run's caption.
  await sleep(150);
  s = await snap(page);
  check('second pass: the page title is right; still no caption', s.lang === 'en' && s.title === F.en.titleLunch && s.caption === '', `${s.title}; ${s.caption}`);
  const bar = await toolbarFits(page);
  check('second pass: toolbar labels are not clipped', bar.every((b) => !b.clipped && Math.min(b.w, b.h) >= 48), bar.map((b) => `${b.text} ${b.w.toFixed(0)}`).join(', '));
  // Every caption of the level, shown in turn by holding him in the air over its stretch.
  const lanes = await page.evaluate(async ([spots, y]) => {
    const Z = window.__zorn;
    const el = document.getElementById('caption');
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
    const out = [];
    for (const c of spots) {
      // A check-in can put its own message in the lane first: wait that out.
      for (let i = 0; i < 600 && (i < 4 || Z.snapshot().toast); i++) {
        Z.place(c.at / 16, y);
        await frame();
      }
      out.push({ key: c.touch, locked: c.locked, text: Z.snapshot().caption, clipped: el.scrollHeight > el.clientHeight + 1 });
    }
    Z.place(4, Z.level.floorY);
    return out;
  }, [F.captions, 96]);
  const wrong = lanes.filter((l) => l.text !== '' && !(l.locked && /Locked$/.test(l.locked) && l.text === F.en[l.locked]));
  const clipped = lanes.filter((l) => l.clipped);
  check(`second pass: over all ${lanes.length} hint stretches nothing is written but a locked-way message, which fits at 360 px`, lanes.length === F.captions.length && wrong.length === 0 && clipped.length === 0, [...wrong.map((l) => `wrong ${l.key}`), ...clipped.map((l) => `clipped ${l.key}`)].join(', '));
  await waitFor(page, (x) => !x.toast && x.mode === 'play', 8000, 'the caption lane to clear');
  await stand(page, F.solids.SC1.x - 40, F.floorY);
  await settle(page);
  await shot(page, 'lunch-phone-2');
  await reachService(page, F, thumb.hold, thumb.release);
  await pastLockout(page);
  await page.tap('#btn-skip');
  await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  cg = await cardGeometry(page);
  check('second pass: results card fits on screen without scrolling', cardReachable(cg) && (await page.textContent('#card-title')) === F.en.resultsTitleLunch, `card ${cg.card.w.toFixed(0)} x ${cg.card.h.toFixed(0)} in ${cg.vw} x ${cg.vh}${cg.scrolls ? ', scrolls' : ''}`);
  await shot(page, 'lunch-phone-results-2');
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();

  // The first tray on a phone, approached without a stop on a page that has not ridden a belt yet.
  const first = await openPage(browser, { width: 360, height: 740, touch: true, query: '&nointro&level=4' });
  const rig1 = await touchRig(first.page);
  const R1 = await rig1.centre('pad-right');
  const met = await approachFirstTray(first.page, F, F.en, () => rig1.down(1, R1), () => rig1.up(1));
  g = await pageGeometry(first.page);
  check('multi-touch, RIGHT held from the first belt on: he rides it, and nothing is written all the way to the tray', met.rode && met.silent, met.said.join(' | '));
  await shot(first.page, 'lunch-phone-first-tray-2');
  check('first tray: no console errors or warnings', first.log.console.length === 0, first.log.console.join(' | '));
  await first.ctx.close();

  // The arrival scene on a phone.
  const scene = await openPage(browser, { width: 360, height: 740, touch: true, query: '&level=4' });
  s = await snap(scene.page);
  g = await pageGeometry(scene.page);
  check('the arrival scene fits a 360 px phone: its caption is not clipped and nothing scrolls', s.phase === 'intro' && s.caption.includes(F.en.lunchIntro1) && !g.captionClipped && g.sw <= g.vw && g.sh <= g.vh, s.caption);
  await sleep(2400);
  await shot(scene.page, 'lunch-phone-intro-2');
  await scene.page.tap('#btn-skip');
  s = await waitFor(scene.page, (x) => x.phase === 'play', 3000, 'play after the scene');
  check('a tap on Skip starts the level', s.levelIndex === 3 && s.scene === null);
  check('arrival: no console errors or warnings', scene.log.console.length === 0, scene.log.console.join(' | '));
  await scene.ctx.close();

  // Landscape.
  const wide = await openPage(browser, { width: 740, height: 360, touch: true, query: '&nointro&level=4' });
  const rig2 = await touchRig(wide.page);
  const R2 = await rig2.centre('pad-right');
  const J2 = await rig2.centre('pad-jump');
  g = await pageGeometry(wide.page);
  check('landscape: the cafeteria fits with no scrolling and the pads sit beside the playfield', g.sw <= g.vw && g.sh <= g.vh && g.right.right <= g.canvas.x + 0.5 && g.jump.x >= g.canvas.right - 0.5, `${g.sw}x${g.sh} in ${g.vw}x${g.vh}`);
  await stand(wide.page, F.belts[3].x + 60, F.belts[3].y);
  await settle(wide.page);
  await shot(wide.page, 'lunch-landscape-belts');
  await reachService(wide.page, F, () => rig2.down(1, R2), () => rig2.up(1));
  await pastLockout(wide.page);
  await wide.page.tap('#btn-skip');
  await waitFor(wide.page, (x) => x.card === 'results', 1500, 'results');
  cg = await cardGeometry(wide.page);
  check('landscape: the results card fits on screen without scrolling', cardReachable(cg), `card ${cg.card.w.toFixed(0)} x ${cg.card.h.toFixed(0)} in ${cg.vw} x ${cg.vh}${cg.scrolls ? ', scrolls' : ''}`);
  await shot(wide.page, 'lunch-landscape-results');
  check('landscape: no console errors or warnings', wide.log.console.length === 0, wide.log.console.join(' | '));
  await wide.ctx.close();
}

// ---- A Level 4 sprite sheet that does not load -----------------------------------
// The galleria draws nothing from the Level 4 pack, so it starts and plays
// without it. The artwork card opens at the step into the cafeteria. All three
// Level 4 sheets are separate files; the room sheet is the one blocked here.

// Derrick, the cafeteria's security guard, is scenery: his sheet loads beside the cafeteria's and never gates it.
async function lunchGuardFails(browser) {
  const check = checker('lunch guard art fails');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const log = { console: [], failed: [], responses: [] };
  watch(page, log);
  const blocked = /\/assets\/lunch-guard-sheet[^/]*\.png/;
  await page.route(blocked, (route) => route.abort());
  await page.goto(`${PAGE}?debug=1&nostagecard&autostart&nointro&level=4`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__zorn && window.__zorn.game, null, { timeout: 8000 });
  const s = await waitFor(page, (x) => x.phase === 'play' && x.card === null, 4000, 'the cafeteria without Derrick');
  const c = await cardText(page);
  check('with only Derrick\'s sheet blocked, the cafeteria still starts and is drawn: no artwork card', s.levelIndex === 3 && !c.open && !c.blank, `phase ${s.phase}, card ${s.card}`);
  // By his post near the entrance: he points and radios in the simulation, but nothing of him is drawn.
  await page.evaluate(() => { const Z = window.__zorn; Z.place(12, Z.level.floorY); Z.game.sim.hp = Z.tune.health; });
  await sleep(2500);
  const g = await page.evaluate(() => { const Z = window.__zorn; return { post: Z.game.gags.post && Z.game.gags.post.t, mode: Z.game.sim.mode }; });
  check('his post is stepped as usual (he has pointed at Mr. Zorn), and play goes on without his art', g.post > 0 && g.mode === 'play', JSON.stringify(g));
  await shot(page, 'lunch-guard-art-fails');
  await ctx.close();
}

async function lunchArtFails(browser) {
  const check = checker('lunch art fails');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const log = { console: [], failed: [], responses: [] };
  watch(page, log);
  const asked = [];
  page.on('request', (r) => r.url().includes('/assets/lunch-') && asked.push(r.url().replace(PAGE, '')));
  const blocked = /\/assets\/lunch-cafeteria-[^/]*\.png/;
  const abort = (route) => route.abort();
  await page.route(blocked, abort);
  await page.goto(`${PAGE}?debug=1&nostagecard&allscenes&nointro&level=3`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
  await installRecorder(page);
  const G = await galleriaFacts(page);
  let s = await snap(page);
  let c = await cardText(page);
  check('with a Level 4 sheet blocked, the galleria starts: no card, the galleria is drawn', s.phase === 'play' && s.card === null && s.levelIndex === 2 && !c.open && !c.blank, `phase ${s.phase}, card ${s.card}`);
  await reachCafeteria(page, G, () => page.keyboard.down('ArrowRight'), () => page.keyboard.up('ArrowRight'));
  await pastLockout(page);
  await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  await sleep(600);
  check('the galleria can be cleared and offers Next level', s.focus === 'card-next' && s.result !== null && s.hasNext);
  asked.length = 0;
  await page.keyboard.press('Enter');
  s = await waitFor(page, (x) => x.card === 'loaderror', 3000, 'the artwork card at the step into Level 4');
  c = await cardText(page);
  check('Next level does not start the cafeteria without its sheet: the artwork card opens, in English only', s.levelIndex === 2 && c.open && c.title === G.en.loadErrorTitle && c.body.length === 1 && c.button === G.en.loadRetry, `${c.title} / ${c.button}`);
  const retried = asked.filter((u) => /retry=\d+$/.test(u));
  check('the card offers Try again and Replay, and asked again for the missing sheet only', s.cardButtons.join() === 'card-button,card-back' && retried.length === 1 && /lunch-cafeteria-[^/]*\.png\?retry=\d+$/.test(retried[0]), `${s.cardButtons.join()}; ${asked.join(' ')}`);
  await shot(page, 'lunch-art-fails');

  // The sheet comes back.
  await page.unroute(blocked, abort);
  await page.keyboard.press('Enter');
  s = await waitFor(page, (x) => x.levelIndex === 3 && x.card === null, 4000, 'the cafeteria once its sheet loads');
  await sleep(300);
  c = await cardText(page);
  const F = await lunchFacts(page);
  check('once the sheet loads, Try again starts the cafeteria, drawn', s.levelId === F.id && s.phase === 'play' && !c.blank && !c.open);
  // The terracotta band is visible only once the room atlas has loaded.
  await settle(page);
  const tiles = (await blockAt(page, 40, F.floorY + 14, 60, 14)).map((p) => p.split(',').map(Number));
  const terracotta = tiles.filter(([r, g, b]) => r > 145 && r < 190 && r - g > 27 && g - b > 12).length;
  await shot(page, 'lunch-art-recovered');
  check('the recovered cafeteria atlas draws the terracotta floor band', terracotta > tiles.length * 0.8, `${terracotta} of ${tiles.length} pixels are terracotta`);
  check('the only console errors are the blocked requests', log.console.length >= 2 && log.console.every((m) => /Failed to load resource|net::ERR_FAILED/.test(m)), log.console.join(' | '));
  await ctx.close();

  // Straight into Level 4 with its sheet blocked: the card opens before anything is drawn.
  const direct = await openBlocked(browser, { width: 1280, height: 800, query: '&nointro&level=4', sheet: 'lunch-cafeteria' });
  c = await cardText(direct.page);
  check('?level=4 with a cafeteria sheet blocked: the artwork card opens instead of the cafeteria, with Try again only', c.open && c.hook === 'undefined' && c.blank && c.focus === 'card-button' && !(await direct.page.isVisible('#card-back')), `hook ${c.hook}`);
  await direct.unblock();
  await direct.page.click('#card-button');
  await direct.page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
  s = await snap(direct.page);
  check('Try again starts the cafeteria once the sheet loads', s.card === null && s.levelIndex === 3 && s.phase === 'play');
  await direct.ctx.close();
}


// ---- A sprite sheet that does not load -------------------------------------------
// The request for one sheet is aborted in the browser. The game must not start
// with that art missing; it shows a card with a retry button.

function cardText(page) {
  return page.evaluate(() => ({
    open: !document.getElementById('overlay').hidden,
    title: document.getElementById('card-title').textContent,
    body: [...document.querySelectorAll('#card-body p')].map((p) => ({ text: p.textContent, lang: p.lang })),
    button: document.getElementById('card-button').textContent,
    busy: document.getElementById('card-button').getAttribute('aria-disabled') === 'true',
    focus: document.activeElement ? document.activeElement.id : '',
    hook: typeof window.__zorn,
    docLang: document.documentElement.lang,
    inert: document.getElementById('buttons').inert && document.getElementById('play').inert,
    // Nothing has been drawn if every pixel of the playfield is still black
    // (the canvas is opaque). It is read through a copy, so the game's own
    // canvas is never switched to slow readback.
    blank: (() => {
      const c = document.getElementById('game');
      const copy = document.createElement('canvas');
      copy.width = c.width;
      copy.height = c.height;
      const g = copy.getContext('2d', { willReadFrequently: true });
      g.drawImage(c, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      for (let i = 0; i < d.length; i += 4) if (d[i] | d[i + 1] | d[i + 2]) return false;
      return true;
    })(),
  }));
}

async function openBlocked(browser, { width, height, touch = false, query, sheet }) {
  const ctx = await browser.newContext(
    touch
      ? { viewport: { width, height }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }
      : { viewport: { width, height }, deviceScaleFactor: 1 },
  );
  const page = await ctx.newPage();
  const log = { console: [], failed: [], responses: [] };
  watch(page, log);
  const asked = [];
  page.on('request', (r) => r.url().includes('/assets/') && r.url().includes('.png') && asked.push(r.url().replace(PAGE, '')));
  const blocked = new RegExp(`/assets/${sheet}-[^/]*\\.png`);
  // A test can hold the blocked request open for a while, to look at the page while it is loading.
  const gate = { wait: null };
  const abort = async (route) => {
    if (gate.wait) await gate.wait;
    await route.abort();
  };
  await page.route(blocked, abort);
  await page.goto(`${PAGE}?debug=1&nostagecard&autostart&allscenes${query}`, { waitUntil: 'load' });
  await page.waitForSelector('#overlay:not([hidden])', { timeout: 5000 });
  const unblock = () => page.unroute(blocked, abort);
  return { ctx, page, log, asked, unblock, gate };
}

async function artFails(browser) {
  // Desktop, English: Mr. Zorn's sheet is blocked, as in the report.
  let check = checker('art fails to load, desktop');
  let { ctx, page, log, asked, unblock, gate } = await openBlocked(browser, { width: 1280, height: 800, query: '&nointro', sheet: 'zorn-sheet-60' });
  const first = await cardText(page);
  check('with Mr. Zorn’s sheet blocked, a card opens instead of the game', first.open && first.hook === 'undefined' && first.blank, `hook ${first.hook}, playfield ${first.blank ? 'blank' : 'drawn'}`);
  check('the card has focus and everything behind it is inert', first.focus === 'card-button' && first.inert, first.focus);
  await page.keyboard.down('ArrowRight');
  await sleep(500);
  await page.keyboard.up('ArrowRight');
  for (const k of ['KeyP', 'Escape', 'KeyR', 'Tab', 'Shift+Tab']) await page.keyboard.press(k);
  let c = await cardText(page);
  check('keys: holding Right, P, Escape, R and Tab leave the card up and nothing running', c.open && c.title === first.title && c.focus === 'card-button' && c.blank && c.hook === 'undefined');
  await shot(page, 'art-fail-en');

  // Retry while the sheet is still blocked: only the missing sheet is asked for again.
  const before = asked.length;
  let release;
  gate.wait = new Promise((r) => (release = r)); // the retry stays in flight until released
  await page.click('#card-button');
  const busy = await cardText(page);
  // A second press while it is loading does nothing. It is a raw mouse click at
  // the button's position, because page.click() waits for a busy button.
  const at = await page.evaluate(() => {
    const r = document.getElementById('card-button').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.click(at.x, at.y);
  await sleep(150);
  release();
  gate.wait = null;
  await page.waitForFunction(() => document.getElementById('card-button').getAttribute('aria-disabled') !== 'true', null, { timeout: 5000 });
  c = await cardText(page);
  const again = asked.slice(before);
  check('mouse: Try again asks once more for the missing sheet only, and the card stays when it fails again', again.length === 1 && /zorn-sheet-60-[^/]*\.png\?retry=1$/.test(again[0]) && c.open && c.button === first.button && c.blank && c.focus === 'card-button', again.join(' '));

  // Unblocked: Enter on the button starts the game from the entrance.
  await unblock();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
  await installRecorder(page);
  const F = await levelFacts(page);
  let s = await snap(page);
  check('the card is in English only', first.title === F.en.loadErrorTitle && first.body.length === 1 && first.body[0].text === F.en.loadErrorText && first.button === F.en.loadRetry, `${first.title} / ${first.button}`);
  check('while a retry is loading the button says so and cannot be pressed twice', busy.busy && busy.button === F.en.loadBusy, busy.button);
  check('keys: Enter on Try again starts the game at the entrance once the sheet loads', s.card === null && s.phase === 'play' && Math.abs(s.x - F.spawnX) <= 1 && s.runTicks < 30 && !s.behindInert && s.focus === 'game', `x ${s.x}, focus ${s.focus}`);
  const inked = await page.evaluate(() => {
    const scratch = document.createElement('canvas');
    scratch.width = 120;
    scratch.height = 100;
    const g = scratch.getContext('2d', { willReadFrequently: true });
    window.__zorn.art.drawZorn(g, 50, 30, 1, 'idle');
    const d = g.getImageData(0, 0, 120, 100).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] !== 0) n++;
    return n;
  });
  check('Mr. Zorn is drawn after the retry', inked > 500, `${inked} opaque pixels in his standing frame`);
  await page.keyboard.down('ArrowRight');
  s = await waitFor(page, (x) => x.x > F.spawnX + 24, 3000, 'him to walk after the retry');
  await page.keyboard.up('ArrowRight');
  check('keys: Right moves him after the retry', true, `x ${Math.round(s.x)}`);
  await shot(page, 'art-fail-recovered');
  const noise = log.console.filter((m) => !/Failed to load resource/.test(m));
  check('the only console errors are the two blocked requests', noise.length === 0 && log.console.length === 2, log.console.join(' | '));
  await ctx.close();

  // Small phone, opening scene: the prop sheet (atoms, cart, vents) is blocked.
  check = checker('art fails to load, phone 320x568');
  ({ ctx, page, log, asked, unblock } = await openBlocked(browser, { width: 320, height: 568, touch: true, sheet: 'prop-sheet' }));
  const es = await cardText(page);
  const cg = await cardGeometry(page);
  check('with the prop sheet blocked, the card opens before the opening scene', es.open && es.hook === 'undefined' && es.blank && es.docLang === 'en');
  check('the card fits on screen without scrolling', cardReachable(cg), `card ${cg.card.w.toFixed(0)} x ${cg.card.h.toFixed(0)} in ${cg.vw} x ${cg.vh}${cg.scrolls ? ', scrolls' : ''}`);
  await shot(page, 'art-fail-phone');
  await unblock();
  await page.tap('#card-button');
  await page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
  await installRecorder(page);
  const G = await levelFacts(page);
  s = await snap(page);
  check('the card is in English', es.title === G.en.loadErrorTitle && es.body[0].text === G.en.loadErrorText && es.body.length === 1 && es.button === G.en.loadRetry, `${es.title} / ${es.button}`);
  check('touch: Try again starts the opening scene, with Skip showing', s.card === null && s.phase === 'intro' && s.caption === G.en.intro1 && (await page.isVisible('#btn-skip')), `${s.phase}: ${s.caption}`);
  check('the only console error is the blocked request', log.console.length === 1 && /Failed to load resource/.test(log.console[0]), log.console.join(' | '));
  await ctx.close();
}

// ---- Life bar, second station, Staticling, burner, spill ------------------------------

const sim = (page, fn, arg) => page.evaluate(fn, arg);
const full = (s) => s.hud.segments.filter((c) => c.startsWith('seg full')).length;

/**
 * Hold Right from just before the second station until the first puddle hits him,
 * and report what the caption lane showed on every frame of the way.
 */
async function runStationToSpill(page, F, L, words) {
  const c2 = L.checkpoints[1];
  const sp = L.spills[0];
  const hint = L.spillHint;
  await restartFromPause(page, 'click');
  await page.evaluate(() => document.getElementById('game').focus());
  await place(page, c2.x / 16 - 1.5, F.floorY);
  await settle(page);
  await sleep(2800); // the first station's line, stamped by being placed past it, runs out
  await page.evaluate(() => {
    window.__walk = [];
    const Z = window.__zorn;
    const loop = () => {
      const z = Z.snapshot();
      window.__walk.push({ tick: z.tick, cx: z.x + Z.tune.playerWidth / 2, caption: z.caption, toast: z.toast, hp: z.hp, at: z.checkpointAt });
      if (z.hp === Z.tune.health && window.__walk.length < 900) requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  await page.keyboard.down('ArrowRight');
  await waitFor(page, (x) => x.hp < L.health, 5000, 'the first puddle');
  await page.keyboard.up('ArrowRight');
  const rows = await page.evaluate(() => window.__walk);
  const stamp = rows.find((r) => r.at === 1);
  const hit = rows[rows.length - 1];
  const stampLine = rows.filter((r) => r.caption === words.toastCheckpoint2);
  const hintRows = rows.filter((r) => r.caption === words.hintSpill);
  // One displayed frame can lag a simulation step behind his position.
  // The frame of the hit itself shows the hit's own caption, so it is not counted.
  const late = rows.filter((r) => r.hp === L.health && r.cx >= hint.from + 4 && r.caption !== words.hintSpill);
  return {
    stampToHit: hit.tick - stamp.tick,
    stampLineTicks: stampLine.length ? stampLine[stampLine.length - 1].tick - stampLine[0].tick : 0,
    hintLead: hintRows.length ? hit.tick - hintRows[0].tick : 0,
    hintFromX: hintRows.length ? hintRows[0].cx : NaN,
    late: late.length,
    puddleX: sp.x,
    silent: rows.every((r) => r.caption === ''),
  };
}

async function lifeAndThreats(browser) {
  const check = checker('life bar');
  const { ctx, page, log } = await openPage(browser, { width: 1280, height: 800, query: '&nointro' });
  const F = await levelFacts(page);
  const L = await page.evaluate(() => {
    const Z = window.__zorn;
    const lv = Z.level;
    return {
      health: Z.tune.health, checkpoints: lv.checkpoints, burners: lv.burners, staticlings: lv.staticlings, spills: lv.spills, staticWidth: Z.tune.staticWidth,
      spillHint: lv.captions.find((c) => c.keys === 'hintSpill'),
    };
  });
  let s = await snap(page);
  check('the HUD shows a full life bar of three segments', s.hp === 3 && L.health === 3 && s.hud.segments.join(',') === 'seg full,seg full,seg full' && s.hud.health === `${F.en.hudHealth}: 3 of 3`, `${s.hud.health} [${s.hud.segments}]`);
  check('the life bar is labelled in words', (await page.textContent('#lbl-health')) === F.en.hudLife);

  // A hit costs a segment, not an extra life.
  await place(page, F.ventTile, F.floorY);
  s = await waitFor(page, (x) => x.hp === 2, 9000, 'the first plume');
  const hitAt = s.tick;
  check('a hit costs one segment: no extra life spent, no respawn', s.hp === 2 && s.lives === 3 && s.wipeouts === 0 && s.mode === 'play', `hp ${s.hp}, lives ${s.lives}`);
  await sleep(80);
  s = await snap(page);
  check('the bar shows two full segments and one hollow', s.hud.segments.join(',') === 'seg full,seg full,seg' && s.hud.health === `${F.en.hudHealth}: 2 of 3`, `${s.hud.health} [${s.hud.segments}]`);
  check('the first hit shows on the bar and the chip says Recovering, with no caption', s.caption === '' && (await page.textContent('#chip-goggles')) === F.en.hudShield, s.caption);
  check('the hit knocks him back and shows the hit pose', s.flinch > 0 || s.tick - hitAt > 18, `flinch ${s.flinch}`);
  await shot(page, 'life-hit');
  // Stand in the same plume through the recovery: it cannot hit twice.
  await place(page, F.ventTile, F.floorY);
  s = await waitFor(page, (x) => x.shieldTimer <= 6 || x.hp < 2, 4000, 'the recovery to run down');
  check('during recovery the same plume cannot hit again', s.hp === 2 && s.shieldTimer <= 6, `hp ${s.hp}, recovery ${s.shieldTimer}`);
  s = await waitFor(page, (x) => x.hp === 1, 9000, 'the second hit');
  await sleep(80);
  s = await snap(page);
  check('the last segment is marked', s.hud.segments.join(',') === 'seg full last,seg,seg', `[${s.hud.segments}]`);
  await place(page, F.ventTile, F.floorY);
  s = await waitFor(page, (x) => x.wipeouts === 1, 9000, 'the hit that empties the bar');
  check('an empty bar is a wipeout: one extra life spent', s.lives === 2 && s.wipeouts === 1, `lives ${s.lives}`);
  s = await waitFor(page, (x) => x.mode === 'play' && x.hp === 3, 3000, 'the respawn');
  check('the respawn refills the bar', s.hp === 3 && full(s) === 3);
  // The first hit of an attempt is the only one explained.
  await capStart(page);
  await place(page, F.ventTile, F.floorY);
  await waitFor(page, (x) => x.hp === 2, 9000, 'another hit');
  await place(page, 10, F.floorY);
  await sleep(300);
  const again = await capStop(page);
  check('the life bar is explained once per attempt', !again.includes(F.en.toastHurt), JSON.stringify(again));

  // Safety Goggles: an extra segment that takes the next hit.
  await restartFromPause(page, 'click');
  await page.evaluate(() => document.getElementById('game').focus());
  await place(page, F.gogglesTile, F.gogglesFeet);
  s = await waitFor(page, (x) => x.goggles.worn, 1500, 'the goggles');
  await sleep(80);
  s = await snap(page);
  check('Safety Goggles add a fourth, round segment to the bar', s.hud.segments.join(',') === 'seg full,seg full,seg full,seg armor' && s.hud.health === `${F.en.hudHealth}: 3 of 3, ${F.en.hudHealthGoggles}`, `${s.hud.health} [${s.hud.segments}]`);
  await shot(page, 'life-goggles');
  await place(page, F.ventTile, F.floorY);
  s = await waitFor(page, (x) => !x.goggles.worn, 9000, 'the plume');
  await sleep(80);
  s = await snap(page);
  check('the goggles take the hit: their segment goes, the three stay', s.hp === 3 && s.hud.segments.join(',') === 'seg full,seg full,seg full' && s.lives === 3, `hp ${s.hp} [${s.hud.segments}]`);

  // Staticling: land on it to ground it; walking into a live one costs a segment.
  await restartFromPause(page, 'click');
  await page.evaluate(() => document.getElementById('game').focus());
  const z1 = L.staticlings[0];
  await place(page, z1.xMin / 16 - 5, z1.y);
  await settle(page);
  s = await snap(page);
  check('a Staticling patrols its stretch of floor', !s.staticlings[0].grounded && s.staticlings[0].x >= z1.xMin && s.staticlings[0].x + L.staticWidth <= z1.xMax, `x ${s.staticlings[0].x.toFixed(0)} in ${z1.xMin} to ${z1.xMax}`);
  await shot(page, 'threat-staticling');
  await capStart(page);
  // Drop onto it from above, wherever it has walked to.
  await sim(page, (w) => {
    const Z = window.__zorn;
    const z = Z.game.sim.staticlings[0];
    Z.place((z.x + w / 2) / 16, Z.level.staticlings[0].y - 30);
  }, L.staticWidth);
  s = await waitFor(page, (x) => x.staticlings[0].grounded, 2000, 'the landing on the Staticling');
  check('landing on a Staticling grounds it and bounces him, with no hit', s.staticlings[0].grounded && s.hp === 3 && s.shieldTimer === 0, `hp ${s.hp}`);
  await sleep(700);
  s = await snap(page);
  const heard = await capStop(page);
  check('grounding is not captioned', heard.length === 0, JSON.stringify(heard));
  await sim(page, (w) => {
    const Z = window.__zorn;
    Z.place((Z.game.sim.staticlings[0].x + w / 2) / 16, Z.level.staticlings[0].y);
  }, L.staticWidth);
  await sleep(400);
  s = await snap(page);
  check('a grounded Staticling is harmless and stays where it is', s.hp === 3 && s.staticlings[0].grounded);
  await shot(page, 'threat-staticling-grounded');
  await sim(page, (w) => {
    const Z = window.__zorn;
    Z.place((Z.game.sim.staticlings[1].x + w / 2) / 16, Z.level.staticlings[1].y);
  }, L.staticWidth);
  s = await waitFor(page, (x) => x.hp === 2, 1500, 'the touch of a live Staticling');
  check('touching a live Staticling from the side costs a segment', s.hp === 2 && !s.staticlings[1].grounded && s.lives === 3);

  // Spill: standing in it costs a segment.
  await waitFor(page, (x) => x.shieldTimer === 0, 3000, 'recovery to end');
  const sp = L.spills[0];
  await place(page, (sp.x + sp.w / 2) / 16 - 3, F.floorY);
  await settle(page);
  await shot(page, 'threat-spill');
  const dry = (await snap(page)).hp; // the bar as it is now
  await place(page, (sp.x + sp.w / 2) / 16, F.floorY);
  s = await waitFor(page, (x) => x.hp === dry - 1, 1500, 'the spill');
  check('standing in a spill costs a segment', s.hp === dry - 1 && s.lives === 3, `hp ${dry} -> ${s.hp}`);

  // Bunsen burner: safe while it warns, hurts while lit.
  const b = L.burners[0];
  // Out of the spill, a full bar and no leftover protection, all in one step. Done as
  // separate calls, a simulation step could fall between the refill and the move, and
  // the spill he was still standing in took a segment again.
  await stand(page, b.x - 32, b.baseY); // on the same table top, clear of the flame
  await settle(page);
  await waitFor(page, (x) => x.burners[0].phase === 'warn' && x.burners[0].t > 12, 6000, 'the burner to warn');
  await shot(page, 'threat-burner-warn');
  await waitFor(page, (x) => x.burners[0].phase === 'active' && x.burners[0].t > 6, 6000, 'the burner to light');
  await shot(page, 'threat-burner-lit');
  s = await snap(page);
  check('standing beside a lit burner is safe', s.hp === 3);
  await waitFor(page, (x) => x.burners[0].phase === 'warn', 6000, 'the next warning');
  await place(page, b.x / 16, b.baseY);
  await sleep(150);
  s = await snap(page);
  check('the burner does not hurt while it warns', s.hp === 3 && s.burners[0].phase === 'warn', `hp ${s.hp}, ${s.burners[0].phase}`);
  s = await waitFor(page, (x) => x.hp === 2, 3000, 'the flame');
  check('the lit flame costs a segment', s.hp === 2 && s.burners[0].phase === 'active', s.burners[0].phase);

  // Second attendance station: its own caption, no refill (Nick, Dec 14), and the respawn point.
  const c1 = L.checkpoints[0];
  const c2 = L.checkpoints[1];
  await restartFromPause(page, 'click');
  await page.evaluate(() => document.getElementById('game').focus());
  await sim(page, () => { window.__zorn.game.sim.staticlings[0].grounded = true; });
  await place(page, c1.x / 16 - 2, F.floorY);
  await page.keyboard.down('ArrowRight');
  await waitFor(page, (x) => x.checkpointAt === 0, 3000, 'the first station');
  await page.keyboard.up('ArrowRight');
  await sim(page, () => { window.__zorn.game.sim.hp = 1; });
  await place(page, c2.x / 16 - 2, F.floorY);
  await capStart(page);
  await page.keyboard.down('ArrowRight');
  s = await waitFor(page, (x) => x.checkpointAt === 1, 3000, 'the second station');
  await page.keyboard.up('ArrowRight');
  check('keys: the second station stamps and leaves the bar as it was', s.checkpointAt === 1 && s.hp === 1, `hp ${s.hp}`);
  await sleep(1200);
  const said = await capStop(page);
  check('the second station is not captioned', said.length === 0, JSON.stringify(said));
  await settle(page);
  await shot(page, 'checkpoint-2');
  s = await wipeoutOnVent(page, F);
  const back = await waitFor(page, (x) => x.mode === 'play' && x.wipeouts === s.wipeouts, 3000, 'the respawn');
  check('after the second station, the respawn is at the second station', Math.abs(back.x + F.w / 2 - c2.spawnX) <= 24 && back.checkpointAt === 1, `x ${back.x.toFixed(0)}, station ${c2.spawnX}`);
  check('a respawn wakes the grounded Staticling again', back.staticlings[0].grounded === false);
  check('the stations are ' + Math.round((c2.x - c1.x) / 16) + ' tiles apart, both before the exit', c1.x < c2.x && c2.x < F.exitTile * 16);

  // Right held from the station to the first puddle: the jump instruction is up before he gets there.
  let walk = await runStationToSpill(page, F, L, F.en);
  check('keys, Right held from the second station into the first puddle: nothing is written in the caption', walk.silent, `${walk.stampToHit} steps from the stamp to the hit`);
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();

  // The bar on the smallest phone, with both chips showing.
  const small = await openPage(browser, { width: 320, height: 568, touch: true, query: '&nointro' });
  await small.page.evaluate(() => {
    const g = window.__zorn.game.sim;
    g.goggles.worn = true;
    g.coffee.timer = 400;
  });
  await sleep(150);
  const fit = await small.page.evaluate(() => {
    const st = document.getElementById('status');
    const kids = [...st.children].filter((c) => !c.hidden).map((c) => c.getBoundingClientRect());
    return {
      right: Math.max(...kids.map((k) => k.right)), bottom: Math.max(...kids.map((k) => k.bottom)), box: st.getBoundingClientRect().bottom,
      vw: innerWidth, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, vh: innerHeight,
      label: document.getElementById('lbl-health').textContent, segs: document.getElementById('hud-health').children.length,
      canvasTop: document.getElementById('game').getBoundingClientRect().y,
    };
  });
  checker('phone 320x568 es')('life bar with goggles and both chips fits the status rows without moving the playfield', fit.right <= fit.vw && fit.bottom <= fit.box + 0.5 && fit.sw <= fit.vw && fit.sh <= fit.vh && fit.segs === 4 && fit.label === F.en.hudLife, JSON.stringify(fit));
  await shot(small.page, 'phone-320-lifebar-2');
  walk = await runStationToSpill(small.page, F, L, F.en);
  checker('phone 320x568 es')('Right held from the second station into the first puddle: nothing is written in the caption', walk.silent);
  await small.ctx.close();
}

// ---- Level 5: The Staff Office --------------------------------------------------------

function officeFacts(page) {
  return page.evaluate(() => {
    const Z = window.__zorn;
    const L = Z.level;
    return {
      id: L.id, floorY: L.floorY, jets: L.jets, roamer: L.roamer, jam: L.jam, tops: L.tops, carts: L.bookCarts, checkpoints: L.checkpoints, exit: L.exit, total: L.atoms.length,
      solids: Object.fromEntries(L.solids.map((b) => [b.id, b])),
      w: Z.tune.playerWidth, h: Z.tune.playerHeight, hp: Z.tune.health,
      en: Z.strings.en,
    };
  });
}

/** The jam cleared by hand, then Right held from just before the door. */
async function reachOfficeDoor(page, F, hold, release) {
  await page.evaluate((n) => { window.__zorn.game.sim.latch = n; }, F.jam.hits);
  await stand(page, F.exit.x - 40, F.floorY);
  await hold();
  const s = await waitFor(page, (x) => x.phase === 'outro', 5000, 'the office door');
  await release();
  return s;
}

const latchChip = (page) => page.evaluate(() => { const c = document.getElementById('chip-latch'); return c.hidden ? '' : c.textContent; });
const jetPhase = (page, id) => page.evaluate((j) => { const Z = window.__zorn; return Z.game.sim.jets[Z.level.jets.findIndex((d) => d.id === j)].phase; }, id);
/** Keep him safe from everything for a while (the protection after a hit, stretched), so a check can watch without being knocked about. Call it after stand(), which clears it. */
const safeFor = (page, s) => page.evaluate((n) => { window.__zorn.game.sim.shieldTimer = Math.round(n * 60); }, s);

async function officeDesktop(browser) {
  const check = checker('office desktop');
  const { ctx, page, log, go } = await openPage(browser, { width: 1280, height: 800, query: '&nointro&level=5' });
  const F = await officeFacts(page);
  let s = await snap(page);
  check('?level=5 opens the staff office, in play, with its own page title', s.levelId === F.id && s.levelIndex === 4 && s.phase === 'play' && s.title === F.en.titleOffice, `${s.levelId}, ${s.title}`);
  check('play opens with no caption', s.caption === '', s.caption);
  check('the gymnasium follows: Next level is offered beyond it', s.hasNext);
  const chip0 = await latchChip(page);
  check('no jam chip at the start: the jammed copier is not met yet', chip0 === '', chip0);
  await settle(page);
  await shot(page, 'office-desktop-opening');

  // The first copier, watched from safe floor: warning, then the burst. Its line is said once.
  const C1 = F.solids.C1;
  const C1L = F.jets.find((j) => j.id === 'C1L');
  await stand(page, C1L.x - 70, F.floorY);
  await settle(page);
  await capStart(page);
  await waitFor(page, (x) => x.mode === 'play', 1000, 'play');
  for (let i = 0; i < 40 && (await jetPhase(page, 'C1L')) !== 'safe'; i++) await sleep(50);
  for (let i = 0; i < 80 && (await jetPhase(page, 'C1L')) !== 'warn'; i++) await sleep(50);
  await sleep(300);
  await shot(page, 'office-desktop-burst-warning');
  for (let i = 0; i < 40 && (await jetPhase(page, 'C1L')) !== 'active'; i++) await sleep(50);
  await sleep(250);
  await shot(page, 'office-desktop-burst');
  const said = await capStop(page);
  check('the first burst warning writes nothing', said.length === 0, said.join(' | '));
  s = await snap(page);
  check('standing back from the band, the burst never touches him', s.hp === F.hp, `hp ${s.hp}`);

  // On the copier's lid through two whole cycles: always safe.
  await stand(page, C1.x + C1.w / 2 - F.w / 2, C1.y);
  await sleep(6600);
  s = await snap(page);
  check('the copier lid is safe through two whole burst cycles', s.hp === F.hp && s.y + F.h === C1.y, `hp ${s.hp}, feet ${s.y + F.h} vs lid ${C1.y}`);
  await shot(page, 'office-desktop-lid');

  // The first file cart: it stands, its lamp lights, it rolls.
  const K1 = F.carts.find((c) => c.id === 'K1');
  await stand(page, K1.xMin - 60, F.floorY);
  await settle(page);
  await capStart(page);
  const cued = await waitFor(page, (x) => x.carts[0].stopped && x.carts[0].t >= 12 && !x.carts[0].parked, 8000, 'the first cart’s lamp');
  await shot(page, 'office-desktop-cart-cue');
  await sleep(1200);
  const heard = await capStop(page);
  check('a stopped cart lights its lamp before it goes, with no caption', cued.carts[0].stopped && heard.length === 0, heard.join(' | '));

  // The row of desks over the second cart, the filing cabinets, copy alley.
  for (const [name, x, y] of [['desks', F.tops.find((t) => t.id === 'D7').x + 10, F.tops.find((t) => t.id === 'D7').y], ['filers', F.solids.F2.x, F.solids.F2.y], ['alley', F.solids.C3.x + 4, F.solids.C3.y]]) {
    await stand(page, x, y);
    await safeFor(page, 3);
    await settle(page);
    await shot(page, `office-desktop-${name}`);
  }

  // The jammed copier: up on the platform, then three landings on its lid, each one throwing him off.
  const pad = F.tops.find((t) => t.kind === 'shelf');
  await stand(page, pad.x + pad.w - F.w - 1, pad.y);
  await safeFor(page, 30);
  await settle(page);
  await shot(page, 'office-desktop-platform');
  const chip1 = await latchChip(page);
  check('in the jammed copier’s room the HUD counts the landings', chip1 === F.en.hudJam.replace('{n}', '0').replace('{of}', String(F.jam.hits)), chip1);
  const lidGoal = await page.evaluate(() => { const Z = window.__zorn; const r = Z.game.sim.roamer; return { goals: Z.goals(), x: r.x, y: Z.level.floorY - Z.level.roamer.h }; });
  check('the goal pointer is over the copier’s lid, wherever it is', lidGoal.goals.length === 1 && Math.abs(lidGoal.goals[0].x - lidGoal.x) < 4 && lidGoal.goals[0].y === lidGoal.y, JSON.stringify(lidGoal.goals));
  // Its side is random, so before it fires, sheets poke out of that side's tray: no symbol, and seen with the sound off.
  // He waits on the floor a little left of it, shielded, so both of its sides are in view.
  await page.evaluate(() => {
    const Z = window.__zorn;
    const g = Z.game;
    Z.teleport(g.sim.roamer.x - 90, g.level.floorY);
    g.sim.shieldTimer = 1800;
  });
  await sleep(800);
  for (const dir of [-1, 1]) {
    const look = async (phase) => page.evaluate(async ([phase, dir]) => {
      const Z = window.__zorn;
      const r = Z.game.sim.roamer;
      r.phase = phase;
      r.t = 0;
      r.dir = dir;
      r.fired = false;
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      const c = document.getElementById('game');
      const copy = document.createElement('canvas');
      copy.width = c.width;
      copy.height = c.height;
      const g = copy.getContext('2d', { willReadFrequently: true });
      g.drawImage(c, 0, 0);
      const k = c.width / 480;
      const def = Z.level.roamer;
      const x = Math.round(r.x) - Math.round(Z.game.sim.camera.x);
      const mouth = dir < 0 ? x : x + def.w;
      const y = Z.level.floorY - def.band.high + (def.band.high - def.band.low) / 2;
      const out = [];
      for (let ly = Math.round(y - 16); ly < Math.round(y); ly++) {
        for (let i = 0; i < 20; i++) {
          const lx = mouth + dir * (i + 1);
          out.push(Array.from(g.getImageData(Math.floor((lx + 0.5) * k), Math.floor((ly + 0.5) * k), 1, 1).data.slice(0, 3)).join());
        }
      }
      return { out, muted: Z.snapshot().muted, hp: Z.game.sim.hp, phase: r.phase };
    }, [phase, dir]);
    const rest = await look('safe');
    const warn = await look('warn');
    const changed = rest.out.filter((v, i) => v !== warn.out[i]).length;
    check(`muted, the jammed copier shows paper at its ${dir < 0 ? 'left' : 'right'} tray before it fires there`, warn.muted && warn.phase === 'warn' && changed > 80, `${changed} of ${rest.out.length} px changed; muted ${warn.muted}`);
  }
  await page.evaluate(() => { const r = window.__zorn.game.sim.roamer; r.phase = 'safe'; r.t = 0; });
  await capStart(page);
  for (let i = 0; i < F.jam.hits; i++) {
    await page.evaluate(() => {
      const Z = window.__zorn;
      const g = Z.game;
      const r = g.sim.roamer;
      Z.teleport(r.x + g.level.roamer.w / 2 - Z.tune.playerWidth / 2, g.level.floorY - g.level.roamer.h - 2);
      g.sim.shieldTimer = 1800;
    });
    if (i === 0) {
      await waitFor(page, (x) => x.latch === 1, 2000, 'the first landing');
      await sleep(100);
      s = await snap(page);
      check('a landing on its lid counts once and throws him off, away from the platform', s.latch === 1 && !s.grounded && s.vx > 0, `latch ${s.latch}, vx ${s.vx}`);
      await shot(page, 'office-desktop-jam-thrown');
      s = await waitFor(page, (x) => x.grounded, 4000, 'him to come down');
      check('he comes down on the floor, not back on the lid', s.y + F.h === F.floorY && s.latch === 1, `feet ${s.y + F.h}`);
    }
    await waitFor(page, (x) => x.grounded && x.latch === i + 1, 4000, `landing ${i + 1}`);
  }
  s = await snap(page);
  const seen = await capStop(page);
  const chip3 = await latchChip(page);
  check('three landings clear the jam, and only the cleared jam is announced', s.latch === F.jam.hits && seen.includes(F.en.toastJam) && seen.length === 1, `landings ${s.latch}; ${seen.join(' | ')}`);
  check('once the jam is cleared the jam chip goes away', chip3 === '', chip3);
  const r1 = await page.evaluate(() => ({ ...window.__zorn.game.sim.roamer }));
  await sleep(1500);
  const r2 = await page.evaluate(() => ({ ...window.__zorn.game.sim.roamer }));
  check('the jammed copier stops where it is and its paper stops', r1.x === r2.x && r2.phase === 'safe', `${r1.x} -> ${r2.x}, ${r2.phase}`);
  await shot(page, 'office-desktop-jam-cleared');

  // The door: through it, two panels, and the results.
  s = await reachOfficeDoor(page, F, () => page.keyboard.down('ArrowRight'), () => page.keyboard.up('ArrowRight'));
  check('the door ends the level and starts its exit scene', s.phase === 'outro' && s.caption.includes(F.en.officeOutro1), s.caption);
  await sleep(600);
  await shot(page, 'office-desktop-outro-1');
  await turnPage(page);
  s = await waitFor(page, (x) => x.phase !== 'outro' || x.caption.includes(F.en.officeOutro2), 8000, 'the second panel');
  await sleep(600);
  await shot(page, 'office-desktop-outro-2');
  await pastLockout(page).catch(() => null);
  if ((await snap(page)).phase === 'outro') await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 8000, 'results');
  const body = await page.textContent('#card-body');
  check('results card: Staff office cleared, Next level to the gym first and Replay', (await page.textContent('#card-title')) === F.en.resultsTitleOffice && !body.includes(F.en.resultsNextOffice) && !body.includes(F.en.resultsGoldHintOffice) && s.cardButtons.join() === 'card-next,card-button', s.cardButtons.join());
  await shot(page, 'office-desktop-results');

  // A fresh attempt: the door is locked while the jam is not cleared.
  await go();
  const G = await officeFacts(page);
  await stand(page, G.exit.x - 40, G.floorY);
  await safeFor(page, 30);
  await page.keyboard.down('ArrowRight');
  await sleep(1500);
  await page.keyboard.up('ArrowRight');
  s = await waitFor(page, (x) => !x.toast, 9000, 'the check-in lines to clear'); // placing him here passed both check-ins
  check('with the jam not cleared, the door is locked and the caption says why', s.phase === 'play' && s.caption === G.en.hintJamLocked, `${s.phase}; ${s.caption}`);
  await shot(page, 'office-desktop-locked');

  // The scripted player, by keys, all 49 atoms.
  await go();
  const run = await botToExit(page, 'all', 'keys');
  check('bot, keys: all atoms, three landings on the jammed copier, out the door with no wipeout', run.atExit.phase === 'outro' && run.atExit.atomCount === G.total && run.atExit.latch === 3 && run.atExit.wipeouts === 0, `${run.atExit.atomCount}/${G.total}, landings ${run.atExit.latch}, ${run.atExit.wipeouts} wipeouts`);
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();

  // Without nointro: the arrival scene, two panels, then Skip.
  const arrive = await openPage(browser, { width: 1280, height: 800, query: '&level=5' });
  s = await snap(arrive.page);
  check('without nointro the office opens on its arrival scene', s.phase === 'intro' && s.scene.id === 'officeIntro' && s.caption.includes(F.en.officeIntro1), `${s.phase}; ${s.caption}`);
  await sleep(800);
  await shot(arrive.page, 'office-desktop-intro-1');
  await turnPage(arrive.page);
  s = await waitFor(arrive.page, (x) => x.caption.includes(F.en.officeIntro2), 8000, 'the second panel');
  await sleep(800);
  await shot(arrive.page, 'office-desktop-intro-2');
  await arrive.page.click('#btn-skip');
  await waitFor(arrive.page, (x) => x.phase === 'play', 3000, 'play');
  await sleep(150); // one frame for the caption lane to follow
  s = await snap(arrive.page);
  check('Skip starts the level at its door, with no caption', s.levelIndex === 4 && s.scene === null && s.caption === '', s.caption);
  await arrive.ctx.close();
}

async function officePhone(browser) {
  const check = checker('office phone 360x740');
  const { ctx, page, log } = await openPage(browser, { width: 360, height: 740, touch: true, query: '&nointro&level=5' });
  const F = await officeFacts(page);
  const g = await pageGeometry(page);
  check('the office fits a 360 px wide phone with no scrolling; playfield at 16:9', g.sw <= g.vw && g.sh <= g.vh && Math.abs(g.canvas.w / g.canvas.h - 16 / 9) < 0.01, `${g.sw}x${g.sh} in ${g.vw}x${g.vh}`);
  await settle(page);
  await shot(page, 'office-phone-opening');

  // A desk by thumb: Right held, Jump tapped, he lands on it.
  const rig = await touchRig(page);
  const R = await rig.centre('pad-right');
  const J = await rig.centre('pad-jump');
  const D1 = F.tops.find((t) => t.id === 'D1');
  await stand(page, D1.x - 30, F.floorY);
  await settle(page);
  await rig.down(1, R);
  await sleep(100);
  await rig.down(2, J);
  await sleep(250);
  await rig.up(1); // let go of Right in the air, so he stops on the desk
  await sleep(100);
  await rig.up(2);
  await sleep(700);
  const s0 = await snap(page);
  check('two thumbs: Right held and Jump pressed puts him up on a desk', s0.grounded && s0.y + F.h === D1.y, `feet ${s0.y + F.h}, desk ${D1.y}`);
  await shot(page, 'office-phone-desk');

  // The scripted player by touch, main route.
  const fresh = await openPage(browser, { width: 360, height: 740, touch: true, query: '&nointro&level=5' });
  const run = await botToExit(fresh.page, 'main', 'touch');
  const mains = await fresh.page.evaluate(() => window.__zorn.level.atoms.filter((a) => a.kind === 'main').length);
  check('bot, touch: the main route to the door, three landings on the jammed copier, no wipeout', run.atExit.phase === 'outro' && run.atExit.atomCount === mains && run.atExit.latch === 3 && run.atExit.wipeouts === 0, `${run.atExit.atomCount}/${mains}, landings ${run.atExit.latch}`);
  await shot(fresh.page, 'office-phone-door');
  check('no console errors or warnings', log.console.length === 0 && fresh.log.console.length === 0, [...log.console, ...fresh.log.console].join(' | '));
  await fresh.ctx.close();
  await ctx.close();
}

async function officeArtFails(browser) {
  const check = checker('office art fails');
  const direct = await openBlocked(browser, { width: 1280, height: 800, query: '&nointro&level=5', sheet: 'office-play' });
  let c = await cardText(direct.page);
  check('?level=5 with the office sheet blocked: the artwork card opens instead of the office', c.open && c.hook === 'undefined' && c.blank, `hook ${c.hook}`);
  await shot(direct.page, 'office-art-fails');
  await direct.unblock();
  await direct.page.click('#card-button');
  await direct.page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
  const s = await snap(direct.page);
  check('Try again starts the office once the sheet loads', s.card === null && s.levelIndex === 4 && s.phase === 'play');
  await direct.ctx.close();
}

// ---- Level 6: the gymnasium -----------------------------------------------------------

function gymFacts(page) {
  return page.evaluate(() => {
    const Z = window.__zorn;
    const L = Z.level;
    const T = Z.tune;
    const boxes = [];
    for (let t = T.ballBounce; t < T.ballFlight - 1e-9; t += T.ballBounce) boxes.push(T.ballSpeed * t);
    return {
      id: L.id, floorY: L.floorY, launchers: L.launchers, tops: L.tops, hoops: L.task ? L.task.targets : [], ledges: L.ledges, checkpoints: L.checkpoints, exit: L.exit, total: L.atoms.length,
      mains: L.atoms.filter((a) => a.kind === 'main').length, boxes, span: T.ballSpeed * T.ballFlight,
      w: T.playerWidth, h: T.playerHeight, hp: T.health,
      en: Z.strings.en,
    };
  });
}

/** Right held from just before the backstage door, on the step it stands on. */
async function reachGymDoor(page, F, hold, release) {
  await stand(page, F.exit.x - 40, F.exit.y + F.exit.h);
  await hold();
  const s = await waitFor(page, (x) => x.phase === 'outro', 5000, 'the backstage door');
  await release();
  return s;
}

/** Wait until launcher `id` is showing its warning frame. */
const launcherWarns = (page, id) =>
  page.evaluate((j) => {
    const Z = window.__zorn;
    const d = Z.level.launchers.find((l) => l.id === j);
    const age = (((Z.game.sim.tick / 60 + d.offset) % Z.tune.ballPeriod) + Z.tune.ballPeriod) % Z.tune.ballPeriod;
    return age >= Z.tune.ballPeriod - Z.tune.ballWarn;
  }, id);

async function gymDesktop(browser) {
  const check = checker('gym desktop');
  const { ctx, page, log, go } = await openPage(browser, { width: 1280, height: 800, query: '&nointro&level=6' });
  const F = await gymFacts(page);
  const L = (id) => F.launchers.find((l) => l.id === id);
  const top = (id) => F.tops.find((t) => t.id === id);
  let s = await snap(page);
  check('?level=6 opens the gymnasium, in play, with its own page title', s.levelId === F.id && s.levelIndex === 5 && s.phase === 'play' && s.title === F.en.titleGym, `${s.levelId}, ${s.title}`);
  check('play opens with no caption', s.caption === '', s.caption);
  check('the auditorium follows: Next level is offered beyond it', s.hasNext);
  await settle(page);
  await shot(page, 'gym-desktop-opening');

  // Each hoop still to score says how to score it, live, and goes quiet once a jump puts him through its net (PR 95 review).
  for (const [i, hoop] of F.hoops.entries()) {
    await stand(page, hoop.x + hoop.w / 2 - F.w / 2, F.floorY);
    await settle(page);
    await sleep(300);
    s = await snap(page);
    check(`under hoop ${i + 1}, unscored, the caption says how to score it`, s.caption === F.en.hintHoopHere, s.caption);
    if (i === 1) await shot(page, 'gym-desktop-hoop-lit');
    await page.keyboard.down('Space');
    await sleep(600);
    await page.keyboard.up('Space');
    await sleep(700);
    s = await snap(page);
    const got = await page.evaluate((k) => window.__zorn.game.sim.task.got[k], i);
    check(`a full jump straight up scores hoop ${i + 1}, and its caption goes`, got && s.caption !== F.en.hintHoopHere, `${got}, "${s.caption}"`);
    if (i === 0) await shot(page, 'gym-desktop-hoop-scored');
  }

  // The first launcher, watched from the safe spot before its span: the warning and the ball. Its line is said once.
  const B1 = L('B1');
  await stand(page, B1.x - F.span - 3 * 16 - F.w / 2, F.floorY);
  await settle(page);
  await capStart(page);
  for (let i = 0; i < 80 && !(await launcherWarns(page, 'B1')); i++) await sleep(50);
  await sleep(250);
  await shot(page, 'gym-desktop-launcher-warning');
  await sleep(900);
  await shot(page, 'gym-desktop-ball');
  await sleep(1200);
  const said = await capStop(page);
  check('the first launcher warning writes nothing', said.length === 0, said.join(' | '));
  s = await snap(page);
  check('before the span, the ball never touches him', s.hp === F.hp, `hp ${s.hp}`);

  // In each safe box of B1 through two whole shots: never touched.
  for (const [i, d] of F.boxes.entries()) {
    await stand(page, B1.x - d - F.w / 2, F.floorY);
    await settle(page);
    await sleep(6200);
    s = await snap(page);
    check(`standing in B1’s ${i === 0 ? 'near' : 'far'} box through two shots, the ball passes over`, s.hp === F.hp && s.y + F.h === F.floorY, `hp ${s.hp}`);
    if (i === 1) await shot(page, 'gym-desktop-box');
  }

  // The climb in beat 1, the track over B1 with its runner, the pull-outs over the Staticlings, the balcony,
  // the running track over B2, the upper row, the track over the twins, the door on the floor.
  for (const [name, x, y] of [
    ['climb', top('U0').x + 10, top('U0').y],
    ['track-b1', top('R2').x + 140, top('R2').y],
    ['pullouts', F.ledges.find((l) => l.id === 'X2').x - 40, F.floorY],
    ['balcony', top('BAL').x + 20, top('BAL').y],
    ['upper-row', top('U1').x + 10, top('U1').y],
    ['track', top('R3').x + 60, top('R3').y],
    ['equipment', top('E3').x + 10, top('E3').y],
    ['rally', top('R5').x + 30, top('R5').y],
    ['track-twins', top('R7').x + 8, top('R7').y],
    ['exit', F.exit.x - 140, F.floorY],
  ]) {
    await stand(page, x, y);
    await safeFor(page, 3);
    await settle(page);
    await sleep(400);
    await shot(page, `gym-desktop-${name}`);
  }
  // On the running track over the span through two shots: the ball never reaches it.
  await stand(page, top('R3').x + 24, top('R3').y);
  await sleep(6200);
  s = await snap(page);
  check('up on the running track over B2, two shots pass underneath', s.hp === F.hp && s.y + F.h === top('R3').y, `hp ${s.hp}, feet ${s.y + F.h}`);
  check('the backstage door stands on the floor', F.exit.y + F.exit.h === F.floorY, `door foot ${F.exit.y + F.exit.h}, floor ${F.floorY}`);

  // The twins share a span; their boxes are still safe.
  const B4 = L('B4');
  await stand(page, B4.x - F.boxes[0] - F.w / 2, F.floorY);
  await settle(page);
  await sleep(6200);
  s = await snap(page);
  check('in the twin launchers’ near box through four balls, never touched', s.hp === F.hp, `hp ${s.hp}`);
  await shot(page, 'gym-desktop-twins');

  // The door: through it, two panels, and the results.
  s = await reachGymDoor(page, F, () => page.keyboard.down('ArrowRight'), () => page.keyboard.up('ArrowRight'));
  check('the backstage door ends the level and starts its exit scene', s.phase === 'outro' && s.caption.includes(F.en.gymOutro1), s.caption);
  await sleep(600);
  await shot(page, 'gym-desktop-outro-1');
  await turnPage(page);
  s = await waitFor(page, (x) => x.phase !== 'outro' || x.caption.includes(F.en.gymOutro2), 8000, 'the second panel');
  await sleep(600);
  await shot(page, 'gym-desktop-outro-2');
  await pastLockout(page).catch(() => null);
  if ((await snap(page)).phase === 'outro') await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 8000, 'results');
  const body = await page.textContent('#card-body');
  check('results card: Gymnasium cleared, Next level to the auditorium first and Replay', (await page.textContent('#card-title')) === F.en.resultsTitleGym && !body.includes(F.en.resultsNextGym) && !body.includes(F.en.resultsGoldHintGym) && s.hasNext && s.cardButtons.join() === 'card-next,card-button', s.cardButtons.join());
  await shot(page, 'gym-desktop-results');

  // The scripted player, by keys, all 44 atoms over the high road.
  await go();
  const run = await botToExit(page, 'all', 'keys');
  check('bot, keys: all atoms by the high road, out the door with no wipeout', run.atExit.phase === 'outro' && run.atExit.atomCount === F.total && run.atExit.wipeouts === 0, `${run.atExit.atomCount}/${F.total}, ${run.atExit.wipeouts} wipeouts`);
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();

  // Without nointro: the arrival scene, two panels, then Skip.
  const arrive = await openPage(browser, { width: 1280, height: 800, query: '&level=6' });
  s = await snap(arrive.page);
  check('without nointro the gym opens on its arrival scene', s.phase === 'intro' && s.scene.id === 'gymIntro' && s.caption.includes(F.en.gymIntro1), `${s.phase}; ${s.caption}`);
  await sleep(800);
  await shot(arrive.page, 'gym-desktop-intro-1');
  await turnPage(arrive.page);
  s = await waitFor(arrive.page, (x) => x.caption.includes(F.en.gymIntro2), 8000, 'the second panel');
  await sleep(800);
  await shot(arrive.page, 'gym-desktop-intro-2');
  await arrive.page.click('#btn-skip');
  await waitFor(arrive.page, (x) => x.phase === 'play', 3000, 'play');
  await sleep(150);
  s = await snap(arrive.page);
  check('Skip starts the level at its door, with no caption', s.levelIndex === 5 && s.scene === null && s.caption === '', s.caption);
  await arrive.ctx.close();
}

async function gymPhone(browser) {
  const check = checker('gym phone 360x740');
  const { ctx, page, log } = await openPage(browser, { width: 360, height: 740, touch: true, query: '&nointro&level=6' });
  const F = await gymFacts(page);
  const g = await pageGeometry(page);
  check('the gym fits a 360 px wide phone with no scrolling; playfield at 16:9', g.sw <= g.vw && g.sh <= g.vh && Math.abs(g.canvas.w / g.canvas.h - 16 / 9) < 0.01, `${g.sw}x${g.sh} in ${g.vw}x${g.vh}`);
  await settle(page);
  await shot(page, 'gym-phone-opening');

  // A low tier by thumb: Right held, Jump pressed, he lands on it.
  const rig = await touchRig(page);
  const R = await rig.centre('pad-right');
  const J = await rig.centre('pad-jump');
  const T1 = F.tops.find((t) => t.id === 'T1');
  await stand(page, T1.x - 40, F.floorY);
  await settle(page);
  await rig.down(1, R);
  await sleep(100);
  await rig.down(2, J);
  await sleep(300);
  await rig.up(1);
  await sleep(100);
  await rig.up(2);
  await sleep(700);
  const s0 = await snap(page);
  check('two thumbs: Right held and Jump pressed puts him up on a tier', s0.grounded && s0.y + F.h === T1.y, `feet ${s0.y + F.h}, tier ${T1.y}`);
  await shot(page, 'gym-phone-tier');

  // A span on the phone: the launcher, its rings and boxes in the view.
  const B1 = F.launchers.find((l) => l.id === 'B1');
  await stand(page, B1.x - F.boxes[1] - F.w / 2, F.floorY);
  await settle(page);
  await sleep(1500);
  await shot(page, 'gym-phone-span');

  // The scripted player by touch, the floor route.
  const fresh = await openPage(browser, { width: 360, height: 740, touch: true, query: '&nointro&level=6' });
  const run = await botToExit(fresh.page, 'main', 'touch');
  check('bot, touch: the floor route to the door with every main atom, no wipeout', run.atExit.phase === 'outro' && run.atExit.atomCount === F.mains && run.atExit.wipeouts === 0, `${run.atExit.atomCount}/${F.mains}`);
  await shot(fresh.page, 'gym-phone-door');
  // And the other way: the running track wherever there is one, past every runner, by touch.
  const high = await openPage(browser, { width: 360, height: 740, touch: true, query: '&nointro&level=6' });
  const trackRun = await botToExit(high.page, 'track', 'touch');
  check('bot, touch: the running track to the door past every runner, no hit', trackRun.atExit.phase === 'outro' && trackRun.atExit.wipeouts === 0 && trackRun.atExit.hp === F.hp, `${trackRun.atExit.phase}, hp ${trackRun.atExit.hp}`);
  check('no console errors or warnings', log.console.length === 0 && fresh.log.console.length === 0 && high.log.console.length === 0, [...log.console, ...fresh.log.console, ...high.log.console].join(' | '));
  await high.ctx.close();
  await fresh.ctx.close();
  await ctx.close();
}

async function gymArtFails(browser) {
  const check = checker('gym art fails');
  const direct = await openBlocked(browser, { width: 1280, height: 800, query: '&nointro&level=6', sheet: 'gym-play' });
  const c = await cardText(direct.page);
  check('?level=6 with the gym sheet blocked: the artwork card opens instead of the gym', c.open && c.hook === 'undefined' && c.blank, `hook ${c.hook}`);
  await shot(direct.page, 'gym-art-fails');
  await direct.unblock();
  await direct.page.click('#card-button');
  await direct.page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
  const s = await snap(direct.page);
  check('Try again starts the gym once the sheet loads', s.card === null && s.levelIndex === 5 && s.phase === 'play');
  await direct.ctx.close();

  // The painted back wall (Nick's Dec 18 panorama) is scenery: with only its sheet blocked, the gym and its scenes play on a plain wall (PR 105 review).
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const log = { console: [], failed: [], responses: [] };
    watch(page, log);
    await page.route(/\/assets\/gym-wall-[^/]*\.png/, (route) => route.abort());
    await page.goto(`${PAGE}?debug=1&nostagecard&autostart&allscenes&level=6`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
    let g = await waitFor(page, (x) => x.phase === 'intro' || x.phase === 'play' || x.card === 'loaderror', 5000, 'the gym to start or the artwork card');
    const gc = await cardText(page);
    check('with only the gym wall panorama blocked, the gym opens on its arrival scene and no artwork card opens', g.phase === 'intro' && g.levelId === 'gym' && g.card === null && !gc.open, `phase ${g.phase}, level ${g.levelId}, card ${g.card}`);
    await sleep(500);
    await shot(page, 'gym-wall-fails-intro');
    await page.click('#btn-skip');
    g = await waitFor(page, (x) => x.phase === 'play', 3000, 'play');
    check('with the panorama blocked, Skip reaches play in the gym', g.phase === 'play' && g.levelIndex === 5, g.phase);
    for (const [name, x] of [['start', 48], ['middle', 2700], ['end', 5300]]) {
      await page.evaluate((px) => window.__zorn.place(px, window.__zorn.level.floorY), x);
      await sleep(400);
      await shot(page, `gym-wall-fails-${name}`);
    }
    g = await snap(page);
    check('with the panorama blocked, the gym still plays across the room', g.phase === 'play' && g.card === null, `phase ${g.phase}, card ${g.card}`);
    const other = log.console.filter((m) => !/Failed to load resource/.test(m));
    check('with the panorama blocked, no console errors but the blocked request', other.length === 0, other.join(' | '));
    await ctx.close();
  }
}

// ---- Level 7: the auditorium ----------------------------------------------------------

function audFacts(page) {
  return page.evaluate(() => {
    const Z = window.__zorn;
    const L = Z.level;
    const T = Z.tune;
    return {
      id: L.id, floorY: L.floorY, flats: L.flats, booms: L.booms, tops: L.tops, task: L.task, checkpoints: L.checkpoints, exit: L.exit,
      total: L.atoms.length, mains: L.atoms.filter((a) => a.kind === 'main').length,
      flatW: T.flatWidth, cycle: T.flatCycle.reduce((a, b) => a + b, 0), w: T.playerWidth, h: T.playerHeight, hp: T.health,
      en: Z.strings.en,
    };
  });
}

/** Right held from just before the basement door, with the spotlights on. */
async function reachAudDoor(page, F, hold, release) {
  await stand(page, F.exit.x - 40, F.exit.y + F.exit.h);
  await hold();
  const s = await waitFor(page, (x) => x.phase === 'outro', 5000, 'the basement door');
  await release();
  return s;
}

/** The deck a spotlight hangs over: its box is 96 to 112 px above it. */
const spotDeck = (target) => target.y + target.h + 96;

async function audDesktop(browser) {
  const check = checker('auditorium desktop');
  const { ctx, page, log, go } = await openPage(browser, { width: 1280, height: 800, query: '&nointro&level=8' });
  const F = await audFacts(page);
  const flat = (id) => F.flats.find((f) => f.id === id);
  let s = await snap(page);
  check('?level=8 opens the auditorium, in play, with its own page title', s.levelId === F.id && s.levelIndex === 7 && s.phase === 'play' && s.title === F.en.titleAuditorium, `${s.levelId}, ${s.title}`);
  check('play opens with no caption', s.caption === '', s.caption);
  check('the Field House follows: Next level is offered beyond it', s.hasNext);
  await settle(page);
  await shot(page, 'aud-desktop-opening');

  // The first flat, watched from the bay before it through a whole cycle: it drops and lifts, he is never touched.
  const F1 = flat('F1');
  await stand(page, F1.x - 40, F.floorY);
  await settle(page);
  let sawDrop = false;
  const t0 = Date.now();
  while (Date.now() - t0 < (F.cycle + 0.5) * 1000) {
    s = await snap(page);
    if (s.flats[0].phase === 3 && !sawDrop) { // FLAT_PHASES[3] is 'down', resting on the stage
      sawDrop = true;
      await shot(page, 'aud-desktop-flat-down');
    }
    await sleep(60);
  }
  s = await snap(page);
  check('beside the first flat through a whole cycle: it comes down, and never touches him', sawDrop && s.hp === F.hp, `down seen ${sawDrop}, hp ${s.hp}`);

  // Under it, standing still: the flat comes down on him.
  await stand(page, F1.x + F.flatW / 2 - F.w / 2, F.floorY);
  await waitFor(page, (x) => x.hp < F.hp || x.mode !== 'play', (F.cycle + 0.5) * 1000, 'the flat to land on him');
  s = await snap(page);
  check('standing under a flat, it lands on him', s.hp < F.hp || s.mode !== 'play', `hp ${s.hp}, ${s.mode}`);
  await waitFor(page, (x) => x.mode === 'play' && x.flinch === 0, 6000, 'him to be back in play');

  // The first spotlight: from its catwalk, a jump straight up switches it on.
  const spot0 = F.task.targets[0];
  await stand(page, spot0.x + spot0.w / 2 - F.w / 2, spotDeck(spot0));
  await safeFor(page, 4);
  await settle(page);
  await capStart(page);
  await page.keyboard.down('Space'); // held: a tap is a short hop that stops below the lamp
  let top = 999;
  let onScreen = Infinity;
  for (let i = 0; i < 12; i++) { const z = await snap(page); top = Math.min(top, z.y); onScreen = Math.min(onScreen, z.y - z.cameraY); await sleep(50); }
  await page.keyboard.up('Space');
  await sleep(500);
  s = await snap(page);
  const said = await capStop(page);
  check('keys: a jump under the first spotlight switches it on, with no caption', s.task.got[0] && said.length === 0, said.join(' | '));
  check('the view climbs with the jump: his head never goes above the top of the screen', onScreen >= 0, `head ${onScreen.toFixed(1)} px below the top`);
  await shot(page, 'aud-desktop-spotlight-on');

  // A lighting boom on the second catwalk, and the prop room.
  const boom = F.booms[0];
  for (const [name, x, y] of [
    ['boom', boom.xMin - 40, boom.y],
    ['props', F.tops.find((t) => t.kind === 'riser' && t.x > boom.xMax).x + 20, F.tops.find((t) => t.kind === 'riser' && t.x > boom.xMax).y],
    ['flat-row', flat('F5').x - 30, F.floorY],
  ]) {
    await stand(page, x, y);
    await safeFor(page, 3);
    await settle(page);
    await sleep(400);
    await shot(page, `aud-desktop-${name}`);
  }

  // The basement door with two spotlights still off: it stays shut and names them.
  await page.evaluate(([x, y]) => {
    const Z = window.__zorn;
    Z.game.sim.task = { got: [true, false, false], n: 1, t: 0, done: false };
    Z.place(x / 16, y);
    Z.game.sim.hp = Z.tune.health;
  }, [F.exit.x - 60, F.floorY]);
  await page.keyboard.down('ArrowRight');
  await sleep(1200);
  await page.keyboard.up('ArrowRight');
  await waitFor(page, (x) => !x.toast, 6000, 'the caption lane to clear');
  s = await snap(page);
  const list = [F.en.whereSpotScene, F.en.whereSpotCurtain].join('; ');
  check('the basement door stays locked with spotlights off, and the hint names the ones still off', s.mode === 'play' && s.phase === 'play' && s.caption === F.en.hintSpotLocked.replace('{list}', list), `${s.phase}; ${s.caption}`);
  await shot(page, 'aud-desktop-dock-locked');

  // The door: through it, three panels, and the results.
  s = await reachAudDoor(page, F, () => page.keyboard.down('ArrowRight'), () => page.keyboard.up('ArrowRight'));
  check('the basement door ends the level and starts its exit scene', s.phase === 'outro' && s.caption.includes(F.en.auditoriumOutro1), s.caption);
  await sleep(600);
  await shot(page, 'aud-desktop-outro-1');
  for (const [n, key] of [[2, 'auditoriumOutro2'], [3, 'auditoriumOutro3']]) {
    await turnPage(page);
    s = await waitFor(page, (x) => x.phase !== 'outro' || x.caption.includes(F.en[key]), 8000, `panel ${n}`);
    await sleep(600);
    await shot(page, `aud-desktop-outro-${n}`);
  }
  await pastLockout(page).catch(() => null);
  if ((await snap(page)).phase === 'outro') await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 8000, 'results');
  const body = await page.textContent('#card-body');
  check('results card: Auditorium cleared, Next level to the Field House first and Replay', (await page.textContent('#card-title')) === F.en.resultsTitleAuditorium && !body.includes(F.en.resultsGoldHintAuditorium) && !body.includes(F.en.resultsNextAuditorium) && s.hasNext && s.cardButtons.join() === 'card-next,card-button', s.cardButtons.join());
  await shot(page, 'aud-desktop-results');

  // The scripted player, by keys, all 44 atoms and the three spotlights.
  await go();
  const run = await botToExit(page, 'all', 'keys');
  check('bot, keys: all atoms and three spotlights, out the basement door with no wipeout', run.atExit.phase === 'outro' && run.atExit.atomCount === F.total && run.atExit.wipeouts === 0, `${run.atExit.atomCount}/${F.total}, ${run.atExit.wipeouts} wipeouts`);
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();

  // Without nointro: the arrival scene, two panels, then Skip.
  const arrive = await openPage(browser, { width: 1280, height: 800, query: '&level=8' });
  s = await snap(arrive.page);
  check('without nointro the auditorium opens on its arrival scene', s.phase === 'intro' && s.scene.id === 'auditoriumIntro' && s.caption.includes(F.en.auditoriumIntro1), `${s.phase}; ${s.caption}`);
  await sleep(800);
  await shot(arrive.page, 'aud-desktop-intro-1');
  await turnPage(arrive.page);
  s = await waitFor(arrive.page, (x) => x.caption.includes(F.en.auditoriumIntro2), 8000, 'the second panel');
  await sleep(800);
  await shot(arrive.page, 'aud-desktop-intro-2');
  await arrive.page.click('#btn-skip');
  await waitFor(arrive.page, (x) => x.phase === 'play', 3000, 'play');
  await sleep(150);
  s = await snap(arrive.page);
  check('Skip starts the level at its door, with no caption', s.levelIndex === 7 && s.scene === null && s.caption === '', s.caption);
  await arrive.ctx.close();
}

async function audPhone(browser) {
  const check = checker('auditorium phone 360x740');
  const { ctx, page, log } = await openPage(browser, { width: 360, height: 740, touch: true, query: '&nointro&level=8' });
  const F = await audFacts(page);
  const g = await pageGeometry(page);
  check('the auditorium fits a 360 px wide phone with no scrolling; playfield at 16:9', g.sw <= g.vw && g.sh <= g.vh && Math.abs(g.canvas.w / g.canvas.h - 16 / 9) < 0.01, `${g.sw}x${g.sh} in ${g.vw}x${g.vh}`);
  const s0 = await snap(page);
  check('on a phone too, play opens with no caption', s0.caption === '', s0.caption);
  await settle(page);
  await shot(page, 'aud-phone-opening');

  // The first riser by thumb: Right held, Jump pressed, he lands on it.
  const rig = await touchRig(page);
  const R = await rig.centre('pad-right');
  const J = await rig.centre('pad-jump');
  const R1 = F.tops.find((t) => t.id === 'R1');
  await stand(page, R1.x - 40, F.floorY);
  await safeFor(page, 3);
  await settle(page);
  await rig.down(1, R);
  await sleep(100);
  await rig.down(2, J);
  await sleep(300);
  await rig.up(1);
  await sleep(100);
  await rig.up(2);
  await sleep(700);
  const s1 = await snap(page);
  check('two thumbs: Right held and Jump pressed puts him up on a riser', s1.grounded && s1.y + F.h === R1.y, `feet ${s1.y + F.h}, riser ${R1.y}`);
  await shot(page, 'aud-phone-riser');

  // The scripted player by touch, the main route.
  const fresh = await openPage(browser, { width: 360, height: 740, touch: true, query: '&nointro&level=8' });
  const run = await botToExit(fresh.page, 'main', 'touch');
  check('bot, touch: the main route to the basement door with every main atom and the spotlights on, no wipeout', run.atExit.phase === 'outro' && run.atExit.atomCount === F.mains && run.atExit.wipeouts === 0, `${run.atExit.atomCount}/${F.mains}`);
  await shot(fresh.page, 'aud-phone-dock');
  check('no console errors or warnings', log.console.length === 0 && fresh.log.console.length === 0, [...log.console, ...fresh.log.console].join(' | '));
  await fresh.ctx.close();
  await ctx.close();
}

async function audArtFails(browser) {
  const check = checker('auditorium art fails');
  const direct = await openBlocked(browser, { width: 1280, height: 800, query: '&nointro&level=8', sheet: 'auditorium-play-sheet' });
  const c = await cardText(direct.page);
  check('?level=8 with the auditorium sheet blocked: the artwork card opens instead of the auditorium', c.open && c.hook === 'undefined' && c.blank, `hook ${c.hook}`);
  await shot(direct.page, 'aud-art-fails');
  await direct.unblock();
  await direct.page.click('#card-button');
  await direct.page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
  const s = await snap(direct.page);
  check('Try again starts the auditorium once the sheet loads', s.card === null && s.levelIndex === 7 && s.phase === 'play');
  await direct.ctx.close();

  // Mr. Hoyt is scenery: the auditorium must start without his sheet, and play on past his stretch of stage.
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const log = { console: [], failed: [], responses: [] };
    watch(page, log);
    await page.route(/\/assets\/hoyt-sheet-[^/]*\.png/, (route) => route.abort());
    await page.goto(`${PAGE}?debug=1&nostagecard&autostart&nointro&level=8`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
    const h = await waitFor(page, (x) => x.phase === 'play' || x.card === 'loaderror', 5000, 'the auditorium to start or the artwork card');
    const hc = await cardText(page);
    check('with only Mr. Hoyt’s sheet blocked, the auditorium plays and no artwork card opens', h.phase === 'play' && h.levelId === 'auditorium' && h.card === null && !hc.open, `phase ${h.phase}, level ${h.levelId}, card ${h.card}`);
    // Stand on his stretch of stage: the frame draws without him and nothing throws.
    await page.evaluate(() => window.__zorn.place(307, window.__zorn.level.floorY));
    await page.waitForTimeout(400);
    const other = log.console.filter((m) => !/Failed to load resource/.test(m));
    check('with Mr. Hoyt’s sheet blocked, no console errors but the blocked request', other.length === 0, other.join(' | '));
    await ctx.close();
  }

  // The Instructional Playbook presenter is scenery too: without his sheet the auditorium plays, and his screen still hangs.
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const log = { console: [], failed: [], responses: [] };
    watch(page, log);
    await page.route(/\/assets\/presenter-sheet-[^/]*\.png/, (route) => route.abort());
    await page.goto(`${PAGE}?debug=1&nostagecard&autostart&nointro&level=8`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
    const h = await waitFor(page, (x) => x.phase === 'play' || x.card === 'loaderror', 5000, 'the auditorium to start or the artwork card');
    const hc = await cardText(page);
    check('with only the presenter’s sheet blocked, the auditorium plays and no artwork card opens', h.phase === 'play' && h.levelId === 'auditorium' && h.card === null && !hc.open, `phase ${h.phase}, level ${h.levelId}, card ${h.card}`);
    // Stand by his spot: the frame draws without him and nothing throws.
    await page.evaluate(() => window.__zorn.place(22, window.__zorn.level.floorY));
    await page.waitForTimeout(400);
    const other = log.console.filter((m) => !/Failed to load resource/.test(m));
    check('with the presenter’s sheet blocked, no console errors but the blocked request', other.length === 0, other.join(' | '));
    await ctx.close();
  }
}

// ---- Level 8: the Field House ----------------------------------------------------------

function fhFacts(page) {
  return page.evaluate(() => {
    const Z = window.__zorn;
    const L = Z.level;
    const T = Z.tune;
    return {
      id: L.id, floorY: L.floorY, carts: L.bookCarts, vents: L.vents, tops: L.tops, islands: L.solids.filter((x) => x.kind === 'island'), race: L.race, raceTicks: Math.round(L.race.seconds * 60), spawnX: L.spawn.x, checkpoints: L.checkpoints, exit: L.exit,
      total: L.atoms.length, mains: L.atoms.filter((a) => a.kind === 'main').length,
      w: T.playerWidth, h: T.playerHeight, hp: T.health,
      en: Z.strings.en,
    };
  });
}

/** Right held from just before the far door. */
async function reachFhDoor(page, F, hold, release) {
  await stand(page, F.exit.x - 40, F.exit.y + F.exit.h);
  await hold();
  const s = await waitFor(page, (x) => x.phase === 'outro', 5000, 'the far door');
  await release();
  return s;
}

async function fhDesktop(browser) {
  const check = checker('field house desktop');
  const { ctx, page, log, go } = await openPage(browser, { width: 1280, height: 800, query: '&nointro&level=7' });
  const F = await fhFacts(page);
  let s = await snap(page);
  check('?level=7 opens the Field House, in play, with its own page title', s.levelId === F.id && s.levelIndex === 6 && s.phase === 'play' && s.title === F.en.titleFieldhouse, `${s.levelId}, ${s.title}`);
  check('play opens with no caption', s.caption === '', s.caption);
  check('the basement comes after it: Next level is offered', s.hasNext);
  await settle(page);
  await shot(page, 'fh-desktop-opening');

  // The first equipment cart, watched from just short of its run for a whole lap: it reaches both ends and never touches him.
  const C1 = F.carts[0];
  await stand(page, C1.xMin - F.w - 4, F.floorY);
  await page.evaluate(() => { window.__zorn.game.sim.shieldTimer = 0; });
  await settle(page);
  let lo = Infinity;
  let hi = -Infinity;
  let moving = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 6500) {
    s = await snap(page);
    lo = Math.min(lo, s.carts[0].x);
    hi = Math.max(hi, s.carts[0].x);
    if (!moving && !s.carts[0].stopped && s.carts[0].x > C1.xMin + 100) {
      moving = true;
      await shot(page, 'fh-desktop-cart-rolling');
    }
    await sleep(50);
  }
  s = await snap(page);
  check('beside the first cart for a whole lap: it runs end to end and never touches him', lo <= C1.xMin + 2 && hi >= C1.xMax - C1.size.w - 2 && s.hp === F.hp, `x ${lo.toFixed(0)}..${hi.toFixed(0)} of ${C1.xMin}..${C1.xMax - C1.size.w}, hp ${s.hp}`);

  // In its run, standing still: it rolls into him.
  await stand(page, C1.xMin + 120, F.floorY);
  await page.evaluate(() => { window.__zorn.game.sim.shieldTimer = 0; window.__zorn.game.sim.goggles.worn = false; });
  await waitFor(page, (x) => x.hp < F.hp || x.mode !== 'play', 7000, 'the cart to reach him');
  s = await snap(page);
  check('standing in a cart’s run, it hits him', s.hp < F.hp || s.mode !== 'play', `hp ${s.hp}, ${s.mode}`);
  await waitFor(page, (x) => x.mode === 'play' && x.flinch === 0, 6000, 'him to be back in play');

  // The race: the coach waits at the start line with his stopwatch until the first input, then runs; if he reaches the
  // far door first the race is lost, the card says so, and Race him again starts the level over.
  await go();
  await settle(page);
  s = await snap(page);
  check('race: before the first input the coach waits and the chip says to race him', !s.runStarted && s.raceT === -1 && s.latchChip === F.en.hudRaceStart, `${s.raceT}; ${s.latchChip}`);
  await shot(page, 'fh-desktop-start-line');
  // A short step that stays behind the start line: the run clock starts, the coach does not.
  await page.keyboard.down('ArrowRight');
  await sleep(120);
  await page.keyboard.up('ArrowRight');
  await sleep(400);
  s = await snap(page);
  check('race: moving behind the start line does not start the coach', s.runStarted && s.raceT === -1 && s.x + F.w / 2 < F.race.line && s.latchChip === F.en.hudRaceStart, `centre ${(s.x + F.w / 2).toFixed(0)} of line ${F.race.line}, race ${s.raceT}`);
  await page.keyboard.down('ArrowRight');
  await sleep(1500);
  await page.keyboard.up('ArrowRight');
  s = await snap(page);
  check('race: across the line the coach is off, and the chip shows his lead over the coach', s.raceT > 0 && /Ahead of Coach by \d+ s|Neck and neck/.test(s.latchChip), s.latchChip);
  await shot(page, 'fh-desktop-race-start');
  await page.evaluate((t) => { window.__zorn.game.sim.race.t = t; }, F.raceTicks - 240);
  await sleep(1500);
  s = await snap(page);
  check('race: three seconds left and still near the start, the coach is far ahead', /Coach ahead by \d+ s/.test(s.latchChip), s.latchChip);
  await shot(page, 'fh-desktop-race-coach-ahead');
  await capStart(page);
  s = await waitFor(page, (x) => x.card === 'tardy', 9000, 'the race-lost card');
  const lostSaid = await capStop(page);
  check('race: the coach reaches the far door first: the race-lost card, and the whistle caption', s.phase === 'tardy' && (await page.textContent('#card-title')) === F.en.raceLostTitle && (await page.textContent('#card-button')) === F.en.raceLostRetry && lostSaid.includes(F.en.toastRaceLost), `${s.phase}; ${lostSaid.join(' | ')}`);
  await shot(page, 'fh-desktop-race-lost');
  await sleep(600);
  await page.click('#card-button');
  s = await waitFor(page, (x) => x.phase === 'play' && x.card === null, 4000, 'the race to start over');
  check('race: Race him again starts the level over, coach back at the line', s.runTicks === 0 && s.raceT === -1 && Math.abs(s.x - F.spawnX) <= 1, `x ${s.x}, race ${s.raceT}`);

  // A hurdle island: standing on it for a whole cart lap, nothing touches him.
  const I1 = F.islands[0];
  await stand(page, I1.x + I1.w / 2 - F.w / 2, I1.y);
  await page.evaluate(() => { window.__zorn.game.sim.shieldTimer = 0; window.__zorn.game.sim.goggles.worn = false; });
  const hp0 = (await snap(page)).hp;
  await sleep(6500);
  s = await snap(page);
  check('on a hurdle island for a whole lap, under the volleyball gap and beside a cart: never hit', s.hp === hp0 && s.mode === 'play', `hp ${hp0} -> ${s.hp}`);
  await shot(page, 'fh-desktop-island');

  // The volleyball gap: no box over it (Nick, Dec 11). Its ball machine is drawn at the left lip whether or not it is
  // firing; from the first active steps the ball is drawn where it hurts, and the top of the gap's air stays bare.
  const deck = (id) => F.tops.find((t) => t.id === id);
  {
    const i = F.vents.findIndex((v) => v.id === 'Z1');
    const v = F.vents[i];
    const zone = { x: v.x + 3, y: v.baseY - v.plumeHeight, w: v.w - 6, h: v.plumeHeight };
    await stand(page, deck('M3').x + deck('M3').w - 70, deck('M3').y);
    await safeFor(page, 6);
    await settle(page);
    // Set the vent, wait for it to be drawn, and read the boxes in that same frame: read in a later call, a slow
    // runner let the ball fly on out of its start box first (26% changed, Dec 19 and Dec 20 full runs).
    const force = (phase, t = 0, boxes = []) => page.evaluate(([n, p, t, boxes]) => new Promise((done) => {
      window.__zorn.game.sim.vents[n] = { phase: p, t };
      const read = ([x, y, bw, bh]) => {
        const z = window.__zorn.snapshot();
        const cv = document.getElementById('game');
        const copy = document.createElement('canvas');
        copy.width = cv.width;
        copy.height = cv.height;
        const g = copy.getContext('2d', { willReadFrequently: true });
        g.drawImage(cv, 0, 0);
        const k = cv.width / 480;
        const out = [];
        for (let j = 0; j < bh; j++) {
          for (let q = 0; q < bw; q++) {
            const px = g.getImageData(Math.floor((x + q - Math.round(z.cameraX) + 0.5) * k), Math.floor((y + j - Math.round(z.cameraY) + 0.5) * k), 1, 1).data;
            out.push(`${px[0]},${px[1]},${px[2]}`);
          }
        }
        return out;
      };
      requestAnimationFrame(() => requestAnimationFrame(() => done({ vent: { ...window.__zorn.game.sim.vents[n] }, px: boxes.map(read) })));
    }), [i, phase, t, boxes]);
    const top = [zone.x + 4, zone.y + 2, zone.w - 8, 4];
    const ball = { x: v.x + 4, y: v.baseY - 22 }; // where the ball's flight starts: volleyBallAt(v, base, 0)
    const ballBox = [ball.x + 6, ball.y + 6, 10, 10];
    const safe = await force('safe', 0, [top, [v.x - 12, v.baseY - 4, 14, 8], ballBox]);
    const [topSafe, machine, ballSafe] = safe.px;
    const active = await force('active', 0, [top, ballBox]);
    const now = active.vent;
    const [topActive, ballActive] = active.px;
    const diff = (a, b) => a.filter((c, j) => c !== b[j]).length / a.length;
    const kinds = new Set(machine).size;
    check('Z1: the ball machine is drawn at the left lip while it is not firing', kinds >= 3, `${kinds} colours`);
    check('Z1: from its first active steps the ball is drawn where it hurts, and no box covers the top of the gap', now.phase === 'active' && now.t <= 3 && diff(ballSafe, ballActive) >= 0.5 && diff(topSafe, topActive) === 0, `active step ${now.t}; ball ${(diff(ballSafe, ballActive) * 100).toFixed(0)}% changed, top ${(diff(topSafe, topActive) * 100).toFixed(0)}% changed`);
    await force('active', 30);
    await shot(page, 'fh-desktop-Z1-ball-in-flight');
    await force('safe');
  }

  // The fourth cart, a stair, the volley gap over the balcony, and the low mezzanine.
  for (const [name, x, y] of [
    ['cart4', F.carts[3].xMin - 40, F.floorY],
    ['stair', F.tops.find((t) => t.id === 'S2').x - 60, F.floorY],
    ['volley', deck('M3').x + deck('M3').w - 60, deck('M3').y],
    ['low', deck('L1').x + 20, deck('L1').y],
  ]) {
    await stand(page, x, y);
    await safeFor(page, 3);
    await settle(page);
    await sleep(400);
    await shot(page, `fh-desktop-${name}`);
  }

  // The far door: through it, two panels, and the results.
  s = await reachFhDoor(page, F, () => page.keyboard.down('ArrowRight'), () => page.keyboard.up('ArrowRight'));
  check('the far door ends the level and starts its exit scene', s.phase === 'outro' && s.caption.includes(F.en.fieldOutro1), s.caption);
  await sleep(600);
  await shot(page, 'fh-desktop-outro-1');
  await turnPage(page);
  s = await waitFor(page, (x) => x.phase !== 'outro' || x.caption.includes(F.en.fieldOutro2), 8000, 'panel 2');
  await sleep(600);
  await shot(page, 'fh-desktop-outro-2');
  await pastLockout(page).catch(() => null);
  if ((await snap(page)).phase === 'outro') await page.click('#btn-skip');
  s = await waitFor(page, (x) => x.card === 'results', 8000, 'results');
  const body = await page.textContent('#card-body');
  check('results card: Field House cleared, Next level first, then Replay', (await page.textContent('#card-title')) === F.en.resultsTitleFieldhouse && !body.includes(F.en.resultsGoldHintFieldhouse) && s.hasNext && s.cardButtons.join() === 'card-next,card-button', s.cardButtons.join());
  await shot(page, 'fh-desktop-results');

  // The scripted player, by keys, all 44 atoms, ahead of the coach.
  await go();
  const run = await botToExit(page, 'all', 'keys');
  check('bot, keys: all atoms, out the far door ahead of the coach with no wipeout', run.atExit.phase === 'outro' && run.atExit.atomCount === F.total && run.atExit.wipeouts === 0, `${run.atExit.atomCount}/${F.total}, ${run.atExit.wipeouts} wipeouts`);
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();

  // Without nointro: the arrival scene, two panels, then Skip.
  const arrive = await openPage(browser, { width: 1280, height: 800, query: '&level=7' });
  s = await snap(arrive.page);
  check('without nointro the Field House opens on its arrival scene', s.phase === 'intro' && s.scene.id === 'fieldIntro' && s.caption.includes(F.en.fieldIntro1), `${s.phase}; ${s.caption}`);
  await sleep(800);
  await shot(arrive.page, 'fh-desktop-intro-1');
  await turnPage(arrive.page);
  s = await waitFor(arrive.page, (x) => x.caption.includes(F.en.fieldIntro2), 8000, 'the second panel');
  await sleep(800);
  await shot(arrive.page, 'fh-desktop-intro-2');
  await arrive.page.click('#btn-skip');
  await waitFor(arrive.page, (x) => x.phase === 'play', 3000, 'play');
  await sleep(150);
  s = await snap(arrive.page);
  check('Skip starts the level at its door, with no caption', s.levelIndex === 6 && s.scene === null && s.caption === '', s.caption);
  await arrive.ctx.close();
}

async function fhPhone(browser) {
  const check = checker('field house phone 360x740');
  const { ctx, page, log } = await openPage(browser, { width: 360, height: 740, touch: true, query: '&nointro&level=7' });
  const F = await fhFacts(page);
  const g = await pageGeometry(page);
  check('the Field House fits a 360 px wide phone with no scrolling; playfield at 16:9', g.sw <= g.vw && g.sh <= g.vh && Math.abs(g.canvas.w / g.canvas.h - 16 / 9) < 0.01, `${g.sw}x${g.sh} in ${g.vw}x${g.vh}`);
  const s0 = await snap(page);
  check('on a phone too, play opens with no caption', s0.caption === '', s0.caption);
  await settle(page);
  await shot(page, 'fh-phone-opening');

  // The first stair by thumb: Right held, Jump pressed, he lands on it.
  const rig = await touchRig(page);
  const R = await rig.centre('pad-right');
  const J = await rig.centre('pad-jump');
  const S1 = F.tops.find((t) => t.id === 'S1');
  await stand(page, S1.x - 40, F.floorY);
  await safeFor(page, 3);
  await settle(page);
  await rig.down(1, R);
  await sleep(100);
  await rig.down(2, J);
  await sleep(300);
  await rig.up(1);
  await sleep(100);
  await rig.up(2);
  await sleep(700);
  const s1 = await snap(page);
  check('two thumbs: Right held and Jump pressed puts him up on the stair landing', s1.grounded && s1.y + F.h === S1.y, `feet ${s1.y + F.h}, landing ${S1.y}`);
  await shot(page, 'fh-phone-stair');

  // The scripted player by touch, the main route.
  const fresh = await openPage(browser, { width: 360, height: 740, touch: true, query: '&nointro&level=7' });
  const run = await botToExit(fresh.page, 'main', 'touch');
  check('bot, touch: the main route to the far door with every main atom, ahead of the coach, no wipeout', run.atExit.phase === 'outro' && run.atExit.atomCount === F.mains && run.atExit.wipeouts === 0, `${run.atExit.atomCount}/${F.mains}`);
  await shot(fresh.page, 'fh-phone-door');
  check('no console errors or warnings', log.console.length === 0 && fresh.log.console.length === 0, [...log.console, ...fresh.log.console].join(' | '));
  await fresh.ctx.close();
  await ctx.close();
}

// Review of PR 93: in a short landscape phone the status is a narrow side column, and the race chip's
// longest lines were cut off at its edge. Each race line must show in full, wrapped inside the column.
async function fhRaceChipLandscape(browser) {
  const check = checker('field house race chip, landscape 568x320 es');
  const { ctx, page, log } = await openPage(browser, { width: 568, height: 320, touch: true, query: '&nointro&level=7' });
  const S = await page.evaluate(() => window.__zorn.strings.en);
  for (const key of ['hudRaceStart', 'hudRaceTie', 'hudRaceLead', 'hudRaceBehind']) {
    const text = S[key].replace('{s}', '12');
    const m = await page.evaluate((t) => {
      const chip = document.getElementById('chip-latch');
      const status = document.getElementById('status');
      chip.hidden = false;
      chip.textContent = t;
      const c = chip.getBoundingClientRect();
      const st = status.getBoundingClientRect();
      // Every line of the chip: the text's own boxes, against the chip and the status column that clips it.
      const range = document.createRange();
      range.selectNodeContents(chip);
      const lines = [...range.getClientRects()];
      return {
        right: Math.max(...lines.map((r) => r.right)), bottom: Math.max(...lines.map((r) => r.bottom)),
        chipRight: c.right, chipOverflow: chip.scrollWidth - chip.clientWidth,
        statusRight: st.right, statusBottom: st.bottom, lines: lines.length,
      };
    }, text);
    check(`${key}: "${text}" shows in full inside the side column`, m.chipOverflow <= 0 && m.right <= m.statusRight + 0.5 && m.chipRight <= m.statusRight + 0.5 && m.bottom <= m.statusBottom + 0.5, JSON.stringify(m));
  }
  await shot(page, 'fh-landscape-race-chip');
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();
}

async function fhArtFails(browser) {
  const check = checker('field house art fails');
  const direct = await openBlocked(browser, { width: 1280, height: 800, query: '&nointro&level=7', sheet: 'fieldhouse-play-sheet' });
  const c = await cardText(direct.page);
  check('?level=7 with the Field House sheet blocked: the artwork card opens instead of the Field House', c.open && c.hook === 'undefined' && c.blank, `hook ${c.hook}`);
  await shot(direct.page, 'fh-art-fails');
  await direct.unblock();
  await direct.page.click('#card-button');
  await direct.page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
  const s = await snap(direct.page);
  check('Try again starts the Field House once the sheet loads', s.card === null && s.levelIndex === 6 && s.phase === 'play');
  await direct.ctx.close();
}

// ---- Level 9: the basement and the Brassman -------------------------------------------

function bsFacts(page) {
  return page.evaluate(() => {
    const Z = window.__zorn;
    const L = Z.level;
    const T = Z.tune;
    return {
      id: L.id, floorY: L.floorY, width: L.width, tops: L.tops, lifts: L.lifts, vents: L.vents, doors: L.doors, checkpoints: L.checkpoints, exit: L.exit, brass: L.brass,
      total: L.atoms.length, mains: L.atoms.filter((a) => a.kind === 'main').length,
      w: T.playerWidth, h: T.playerHeight, hp: T.health,
      en: Z.strings.en,
    };
  });
}

/** Put him at centre x with his feet at y, full health, and set the chamber as given. No challenge is passed for him. */
const bsPut = (page, x, feetY, chamber = {}) =>
  page.evaluate(([px, y, c]) => {
    const Z = window.__zorn;
    Z.place(px / 16, y);
    Z.game.sim.hp = Z.tune.health;
    Z.game.sim.shieldTimer = 0;
    Z.game.sim.flinch = 0;
    if (Z.game.sim.brass) Object.assign(Z.game.sim.brass, c);
    if (c.woke !== undefined) Z.game.sim.brassWoke = c.woke;
    if (c.dobok !== undefined) Z.game.sim.dobok = c.dobok;
  }, [x, feetY, chamber]);
/** The fight already on: he is in his dobok and FIGHT! has been and gone. */
const FIGHT_ON = { woke: true, dobok: true, intro: 0, introLen: 0, fightAt: 0 };

/** Out cold, the capsule on the floor ahead of him: walking into it takes it, which ends the level and starts the ending. */
async function takeCapsule(page, B) {
  const D = B.brass;
  const room = D.room.from;
  await bsPut(page, room + 208 - 60, B.floorY, { ...FIGHT_ON, phase: 'down', t: 600, hits: 3, capsule: 'loose', capX: room + 208, x: D.track.min, prevX: D.track.min, dir: -1 });
  await page.keyboard.down('ArrowRight');
  const s = await waitFor(page, (x) => x.phase === 'outro', 5000, 'the capsule');
  await page.keyboard.up('ArrowRight');
  return s;
}

/**
 * Watch the ending through, a picture of each panel near its end, and on to the title screen.
 * Returns the captions seen, in order, and the state once the title is up.
 */
async function watchEnding(page, B, lang, name) {
  const seen = [];
  for (let k = 1; k <= 6; k++) {
    const s = await waitFor(page, (x) => x.onTitle || (x.scene && x.scene.id === 'ending' && x.scene.panel === k - 1), 12000, `ending panel ${k}`);
    if (!s.scene) break;
    seen.push(s.caption);
    await nearPanelEnd(page);
    await sleep(150);
    await shot(page, `${name}-ending-${k}`);
  }
  const end = await waitFor(page, (x) => x.onTitle, 12000, 'the title screen');
  return { seen, end, wanted: [1, 2, 3, 4, 5, 6].map((k) => B[lang][`ending${k}`]) };
}

async function bsDesktop(browser) {
  const check = checker('basement desktop');
  const { ctx, page, log, go } = await openPage(browser, { width: 1280, height: 800, query: '&nointro&level=9' });
  const B = await bsFacts(page);
  const D = B.brass;
  const room = D.room.from;
  const top = (id) => B.tops.find((t) => t.id === id);
  const TL = top('TL');
  const TR = top('TR');
  let s = await snap(page);
  check('no middle platform in the arena: only the two side tiers stand above its floor (Nick, Dec 14)', B.tops.filter((t) => t.x >= room).map((t) => t.id).join() === 'TL,TR', B.tops.filter((t) => t.x >= room).map((t) => t.id).join());
  check('?level=9 opens the basement, in play, with its own page title', s.levelId === B.id && s.levelIndex === 8 && s.phase === 'play' && s.title === B.en.titleBasement, `${s.levelId}, ${s.title}`);
  check('play opens with no caption', s.caption === '', s.caption);
  check('the basement is the last level: no Next level beyond it', !s.hasNext);
  await settle(page);
  await shot(page, 'bs-desktop-opening');

  // The descent, a picture at each beat.
  const lift = (id) => B.lifts.find((l) => l.id === id);
  for (const [name, x, y] of [
    ['shelves', 44 * 16, B.floorY],
    ['lift', lift('L1').x - 30, B.floorY],
    ['landing', 88 * 16, B.floorY - 80],
    ['pipes', 140 * 16, B.floorY - 104],
    ['hatches', B.doors[0].x - 50, B.floorY],
    ['catwalk', top('C1').x + 90, top('C1').y],
    ['door-shelves', top('S7').x + 50, top('S7').y],
    ['door', room - 60, B.floorY - 52],
  ]) {
    await bsPut(page, x, y);
    await safeFor(page, 3);
    await settle(page);
    await sleep(300);
    await shot(page, `bs-desktop-${name}`);
  }

  // Radiation surges (Nick, Dec 18): on the floor past the stairs they shoot in from the right edge of the view and run left.
  await bsPut(page, 30 * 16, B.floorY);
  await page.evaluate(() => Object.assign(window.__zorn.game.sim, { surges: [], surgeT: -1 })); // none left over from the pictures above
  await settle(page);
  s = await waitFor(page, (x) => x.surges.length > 0, 4000, 'a radiation surge');
  const sx0 = s.surges[0].x;
  s = await waitFor(page, (x) => x.surges.length > 0 && x.surges[0].x < x.cameraX + 380, 3000, 'the surge on screen');
  await shot(page, 'bs-desktop-surge');
  check('a radiation surge comes in from the right of the view and runs left along the floor', s.surges.length > 0 && s.surges[0].x < sx0 && sx0 > s.cameraX + 400, `from ${Math.round(sx0 - s.cameraX)} to ${s.surges.length ? Math.round(s.surges[0].x - s.cameraX) : '-'}`);
  // Up on the catwalk in the old stone, they come along the catwalk at his height (Nick, Dec 18).
  const C1 = top('C1');
  await bsPut(page, C1.x + 90, C1.y);
  await settle(page);
  await page.evaluate(() => Object.assign(window.__zorn.game.sim, { surges: [], surgeT: -1 }));
  s = await waitFor(page, (x) => x.surges.length > 0 && x.surges[0].x < x.cameraX + 400, 4000, 'a surge along the catwalk');
  await shot(page, 'bs-desktop-surge-catwalk');
  check('up on the catwalk, a surge runs along the catwalk at his height, not the floor', s.surges[0].y === C1.y, `surge on ${B.floorY - s.surges[0].y} px, catwalk ${B.floorY - C1.y} px`);
  // Once he has been through the chamber door (woke) they stop for good.
  await bsPut(page, room - 30, B.floorY - 52, { woke: true });
  await sleep(4000);
  s = await snap(page);
  check('past the chamber door, no surges at all', s.surges.length === 0, `${s.surges.length}`);

  // Walking in from the sill: he changes into his dobok in a puff, then a red FIGHT!; neither of them moves meanwhile.
  await bsPut(page, room - 40, B.floorY - 52, { woke: true, dobok: false });
  await page.keyboard.down('ArrowRight');
  s = await waitFor(page, (x) => x.brass.intro >= 8 && x.brass.intro < x.brass.fightAt, 4000, 'the change');
  await page.keyboard.up('ArrowRight');
  await shot(page, 'bs-desktop-change');
  s = await waitFor(page, (x) => x.brass.intro >= x.brass.fightAt + 12, 3000, 'FIGHT!');
  await shot(page, 'bs-desktop-fight-title');
  check('walking in, he changes into his dobok and FIGHT! fills the screen while the Brassman waits', s.dobok === true && s.brass.x === D.startX && s.brass.fightAt > 0, `dobok ${s.dobok}, brass ${s.brass.x - room}`);
  // How the fight works is said as it starts, clear of the life bars at the top of the picture.
  const how = await page.evaluate(() => {
    const c = document.getElementById('caption').getBoundingClientRect();
    const g = document.getElementById('game').getBoundingClientRect();
    return { text: document.getElementById('caption-text').textContent, from: (c.top - g.top) / g.height, to: (c.bottom - g.top) / g.height };
  });
  check('as the fight starts the caption says how to win it, clear of the life bars', how.text === B.en.hintBrass1 && how.from > 0.12 && how.to <= 1, JSON.stringify(how));
  const x1 = s.x;
  await page.keyboard.down('ArrowRight');
  await sleep(150);
  s = await snap(page);
  await page.keyboard.up('ArrowRight');
  check('he cannot move until FIGHT! is gone', s.brass.intro >= s.brass.introLen || Math.abs(s.x - x1) < 3, `x ${s.x} vs ${x1}, intro ${s.brass.intro}/${s.brass.introLen}`);

  // Up on the left tier inside the arena, it waits: it does not come at him while he is off the floor.
  await bsPut(page, TL.x + 30, TL.y, { ...FIGHT_ON, phase: 'idle', t: 0, x: D.startX, prevX: D.startX, hits: 0 });
  await sleep(2500);
  s = await snap(page);
  check('on the tier for 2.5 s, the Brassman stays idle and he is untouched', s.brass.phase === 'idle' && s.hp === B.hp, `${s.brass.phase}, hp ${s.hp}`);
  await shot(page, 'bs-desktop-chamber');
  check("the whole arena is on screen: the camera has stopped at the level’s right edge", Math.round(s.cameraX) === B.width - 480, `camera ${s.cameraX}`);

  // Down onto the floor, back to the left tier's face: it rears back; he jumps up onto the tier (by key); the rocket
  // punch stops short of the stone below him; while it steams he jumps off the tier right over it, comes back
  // against its back and kicks (Nick, Dec 18: any other touch hurts).
  await capStart(page);
  await bsPut(page, TL.x + TL.w + 16, B.floorY, { ...FIGHT_ON, phase: 'idle', t: 60, x: room + 200, prevX: room + 200 });
  s = await waitFor(page, (x) => x.brass.phase === 'windup', 2000, 'the windup');
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.down('Space');
  await shot(page, 'bs-desktop-windup');
  await sleep(400);
  await page.keyboard.up('Space');
  await sleep(150);
  await page.keyboard.up('ArrowLeft');
  s = await waitFor(page, (x) => x.brass.phase === 'punch' && x.brass.t >= 6, 3000, 'the punch');
  await shot(page, 'bs-desktop-punch');
  s = await waitFor(page, (x) => x.brass.phase === 'recover', 3000, 'the recovery');
  check('the rocket punch runs into the stone under him, stuns it there, and never touches him', s.hp === B.hp && s.brass.x === D.track.min, `hp ${s.hp}, brass ${s.brass.x - room}`);
  await shot(page, 'bs-desktop-recover');
  const hpUp = s.hp;
  // From the tier's edge, a full jump out over its head.
  await page.evaluate(([x, y]) => window.__zorn.place(x / 16, y), [TL.x + TL.w - 18 - B.w / 2, TL.y]);
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('Space');
  await sleep(250);
  await shot(page, 'bs-desktop-over');
  await sleep(200);
  await page.keyboard.up('Space');
  await sleep(450);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.down('ArrowLeft');
  s = await waitFor(page, (x) => x.brass.hits === 1 || x.hp < hpUp, 3000, 'the kick');
  await page.keyboard.up('ArrowLeft');
  await shot(page, 'bs-desktop-kick');
  await sleep(250);
  await shot(page, 'bs-desktop-reel');
  s = await snap(page);
  const said = await capStop(page);
  check('over its head from the tier and back against its back: the kick lands, it reels, and he was never touched', s.brass.hits === 1 && (s.brass.phase === 'reel' || s.brass.phase === 'idle') && s.hp === B.hp, `hits ${s.brass.hits}, ${s.brass.phase}, hp ${s.hp}`);
  check('the caption lane says what the kick did', said.includes(B.en.hintBrass2), said.join(' | '));

  // Nick, Dec 18: touching it hurts. A jump over the rocket punch on the open floor meets its body (taller than his jump).
  await bsPut(page, room + 200, B.floorY, { ...FIGHT_ON, phase: 'idle', t: 60, x: room + 330, prevX: room + 330, hits: 0 });
  s = await waitFor(page, (x) => x.brass.phase === 'windup' && x.brass.t >= 42, 3000, 'late in the windup');
  await page.keyboard.down('Space');
  s = await waitFor(page, (x) => (x.brass.phase === 'punch' && x.brass.t >= 10) || x.hp < B.hp, 2000, 'the punch under him');
  await shot(page, 'bs-desktop-jump-over');
  await page.keyboard.up('Space');
  s = await waitFor(page, (x) => x.hp < B.hp || x.brass.phase === 'recover', 3000, 'the hit');
  check('a jump over the rocket punch on the open floor is a hit: its body is taller than his jump (Nick, Dec 18)', s.hp < B.hp, `hp ${s.hp}, brass ${s.brass.phase}`);

  // Stunned against the left wall: from the front (off the tier into its face) is a hit; from behind the kick lands.
  await bsPut(page, TL.x + TL.w - 6, TL.y, { ...FIGHT_ON, phase: 'recover', t: 0, x: D.track.min, prevX: D.track.min, dir: -1, hits: 0 });
  await page.keyboard.down('ArrowRight');
  s = await waitFor(page, (x) => x.hp < B.hp || x.brass.hits > 0, 3000, 'off the tier into its front');
  await page.keyboard.up('ArrowRight');
  check('stunned, walking into its front from the tier is a hit, not a kick', s.hp < B.hp && s.brass.hits === 0, `hp ${s.hp}, hits ${s.brass.hits}`);
  await bsPut(page, room + 220, B.floorY, { ...FIGHT_ON, phase: 'recover', t: 0, x: D.track.min, prevX: D.track.min, dir: -1, hits: 0 });
  await page.keyboard.down('ArrowLeft');
  s = await waitFor(page, (x) => x.brass.hits === 1 || x.hp < B.hp, 3000, 'the kick from behind');
  await page.keyboard.up('ArrowLeft');
  await shot(page, 'bs-desktop-kick-behind');
  check('while it is stunned he walks up behind it and the kick lands, untouched', s.brass.hits === 1 && s.hp === B.hp, `hits ${s.brass.hits}, hp ${s.hp}`);

  // Standing still in its reach, the punch lands: a life bar segment.
  await bsPut(page, room + 200, B.floorY, { ...FIGHT_ON, phase: 'idle', t: 60, x: room + 290, prevX: room + 290 });
  s = await waitFor(page, (x) => x.hp < B.hp, 4000, 'the punch landing');
  await sleep(120);
  await shot(page, 'bs-desktop-punched');
  check('standing still in its reach, the rocket punch costs a segment', s.hp === B.hp - 1, `hp ${s.hp}`);

  // Nothing by the chamber door ends the level without the capsule (Nick, Dec 12: no station, no device down here).
  await bsPut(page, TL.x + 10, TL.y);
  await page.keyboard.down('ArrowLeft');
  await sleep(700);
  await page.keyboard.up('ArrowLeft');
  s = await snap(page);
  check('by the chamber door without the capsule: nothing happens', s.phase === 'play' && s.mode === 'play', `${s.phase}, ${s.mode}`);

  // Out cold after the third kick, knocked to the right: a picture, from the left tier.
  await bsPut(page, TL.x + 30, TL.y, { ...FIGHT_ON, phase: 'down', t: 600, hits: 3, capsule: 'loose', capX: D.track.max + 20 + 50, x: D.track.max, prevX: D.track.max, dir: 1 });
  await sleep(500);
  await shot(page, 'bs-desktop-down');
  // Out cold after the third kick: the capsule on the floor, picked up by walking into it.
  await bsPut(page, room + 208 - 60, B.floorY, { ...FIGHT_ON, phase: 'down', t: 600, hits: 3, capsule: 'loose', capX: room + 208, x: D.track.min, prevX: D.track.min, dir: -1 });
  await safeFor(page, 3);
  await sleep(400);
  await shot(page, 'bs-desktop-capsule-loose');
  // Taking it ends the level at once: the ending starts, with the Brassman left out cold.
  s = await takeCapsule(page, B);
  check('walking into the capsule takes it, ends the level and starts the ending', s.phase === 'outro' && s.brass.capsule === 'carried' && s.scene.id === 'ending' && s.caption.includes(B.en.ending1) && s.brass.phase === 'down', `${s.phase}; ${s.caption}; ${s.brass.phase}`);
  check('the ending shows Skip but no page-turn cue: it plays by itself', await page.isVisible('#btn-skip') && (await page.locator('#scene-controls.auto').count()) === 1);
  // A press does not turn its page.
  await sleep(1200);
  await page.keyboard.press('Space');
  await sleep(200);
  s = await snap(page);
  check('a press does not turn the ending’s page', s.scene && s.scene.panel === 0, JSON.stringify(s.scene));
  const watched = await watchEnding(page, B, 'en', 'bs-desktop');
  check('the ending plays its six panels in order', watched.seen.length === 6 && watched.seen.every((c, i) => c.includes(watched.wanted[i])), watched.seen.join(' | '));
  check('after The End the title screen comes back, with no results card', watched.end.onTitle && watched.end.card === null && (await page.isVisible('#title-start')) && !(await page.isVisible('#game')), `${watched.end.phase}, card ${watched.end.card}`);
  check('back on the title, the game is ready for New Game at Level 1', watched.end.levelIndex === 0 && watched.end.campaign.banked === 0, `${watched.end.levelIndex}, ${watched.end.campaign.banked}`);
  await shot(page, 'bs-desktop-title-after');
  // New Game from that title starts the opening.
  await page.click('#title-start');
  s = await waitFor(page, (x) => !x.onTitle, 3000, 'the game');
  check('New Game from the title after the ending starts Level 1 (its opening is off in this nointro page)', s.levelIndex === 0 && s.levelId === 'lab' && !s.onTitle, `${s.levelId}, ${s.phase}`);

  // The scripted player, by keys, all 30 atoms and the fight.
  await go();
  const run = await botToExit(page, 'all', 'keys');
  check('bot, keys: all atoms, three kicks and the capsule taken, with no wipeout', run.atExit.phase === 'outro' && run.atExit.atomCount === B.total && run.atExit.wipeouts === 0 && run.atExit.brass.capsule === 'carried', `${run.atExit.atomCount}/${B.total}, ${run.atExit.wipeouts} wipeouts`);
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();

  // Without nointro: the arrival scene, then nothing at the chamber door (Nick, Dec 14: no cutscene before the fight).
  const arrive = await openPage(browser, { width: 1280, height: 800, query: '&level=9' });
  s = await snap(arrive.page);
  check('without nointro the basement opens on its arrival scene', s.phase === 'intro' && s.scene.id === 'basementIntro' && s.caption.includes(B.en.basementIntro1), `${s.phase}; ${s.caption}`);
  await sleep(800);
  await shot(arrive.page, 'bs-desktop-intro-1');
  await turnPage(arrive.page);
  s = await waitFor(arrive.page, (x) => x.caption.includes(B.en.basementIntro2), 8000, 'the second panel');
  await sleep(800);
  await shot(arrive.page, 'bs-desktop-intro-2');
  await arrive.page.click('#btn-skip');
  await waitFor(arrive.page, (x) => x.phase === 'play' || x.phase === 'stage', 3000, 'play');
  for (let i = 0; i < 20 && (await snap(arrive.page)).phase !== 'play'; i++) {
    await arrive.page.keyboard.press('Space');
    await sleep(300);
  }
  await bsPut(arrive.page, room - 40, B.floorY - 52);
  await arrive.page.keyboard.down('ArrowRight');
  s = await waitFor(arrive.page, (x) => x.brass.intro >= 0, 3000, 'the chamber door');
  await sleep(600);
  s = await snap(arrive.page);
  await arrive.page.keyboard.up('ArrowRight');
  check('at the chamber door no scene plays: he walks straight in to the change and FIGHT! (Nick, Dec 14)', s.phase === 'play' && s.scene === null && s.brassWoke === true, `${s.phase}, scene ${JSON.stringify(s.scene)}`);
  check('no console errors or warnings in the scenes', arrive.log.console.length === 0, arrive.log.console.join(' | '));
  await arrive.ctx.close();
}

async function bsPhone(browser) {
  const check = checker('basement phone 360x740');
  const { ctx, page, log } = await openPage(browser, { width: 360, height: 740, touch: true, query: '&nointro&level=9' });
  const B = await bsFacts(page);
  const g = await pageGeometry(page);
  check('the basement fits a 360 px wide phone with no scrolling; playfield at 16:9', g.sw <= g.vw && g.sh <= g.vh && Math.abs(g.canvas.w / g.canvas.h - 16 / 9) < 0.01, `${g.sw}x${g.sh} in ${g.vw}x${g.vh}`);
  const s0 = await snap(page);
  check('on a phone too, play opens with no caption', s0.caption === '', s0.caption);
  await settle(page);
  await shot(page, 'bs-phone-opening');
  const TL = B.tops.find((t) => t.id === 'TL');
  await bsPut(page, TL.x + 30, TL.y, FIGHT_ON);
  await safeFor(page, 3);
  await sleep(600);
  await shot(page, 'bs-phone-chamber');

  // The ending on the phone: every caption whole, nothing scrolls, then the title screen.
  await takeCapsule(page, B);
  const clipped = [];
  for (let k = 1; k <= 6; k++) {
    const s = await waitFor(page, (x) => x.onTitle || (x.scene && x.scene.id === 'ending' && x.scene.panel === k - 1), 12000, `ending panel ${k}`);
    if (!s.scene) break;
    await sleep(200);
    const pg = await pageGeometry(page);
    if (pg.captionClipped || pg.sw > pg.vw || pg.sh > pg.vh || !s.caption.includes(B.en[`ending${k}`])) clipped.push(`${k}: ${s.caption}`);
    if (k === 1 || k === 5) await shot(page, `bs-phone-ending-${k}`);
    await nearPanelEnd(page);
  }
  const back = await waitFor(page, (x) => x.onTitle, 12000, 'the title screen');
  check('the ending on a 360 px phone: six captions, none clipped, nothing scrolls, then the title', clipped.length === 0 && back.onTitle, clipped.join(' | '));
  await shot(page, 'bs-phone-title-after');

  // The scripted player by touch, the main route.
  const fresh = await openPage(browser, { width: 360, height: 740, touch: true, query: '&nointro&level=9' });
  const run = await botToExit(fresh.page, 'main', 'touch');
  check('bot, touch: the main route and the fight, every main atom, no wipeout', run.atExit.phase === 'outro' && run.atExit.atomCount === B.mains && run.atExit.wipeouts === 0, `${run.atExit.atomCount}/${B.mains}`);
  await shot(fresh.page, 'bs-phone-home');
  check('no console errors or warnings', log.console.length === 0 && fresh.log.console.length === 0, [...log.console, ...fresh.log.console].join(' | '));
  await fresh.ctx.close();
  await ctx.close();
}

async function bsArtFails(browser) {
  const check = checker('basement art fails');
  // The basement draws no phone students, so it never waits for their sheet.
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.route(/\/assets\/phone-students-sheet-[^/]*\.png/, (route) => route.abort());
    await page.goto(`${PAGE}?debug=1&nostagecard&nointro&autostart&level=9`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
    const s = await waitFor(page, (x) => x.phase === 'play' || x.card === 'loaderror', 5000, 'the basement to start');
    check('with the phone students’ sheet blocked, the basement still starts', s.phase === 'play' && s.card === null && s.levelId === 'basement', `phase ${s.phase}, card ${s.card}`);
    await ctx.close();
  }
  const direct = await openBlocked(browser, { width: 1280, height: 800, query: '&nointro&level=9', sheet: 'basement-play-sheet' });
  const c = await cardText(direct.page);
  check('?level=9 with the basement sheet blocked: the artwork card opens instead of the basement', c.open && c.hook === 'undefined' && c.blank, `hook ${c.hook}`);
  await shot(direct.page, 'bs-art-fails');
  await direct.unblock();
  await direct.page.click('#card-button');
  await direct.page.waitForFunction(() => window.__zorn, null, { timeout: 5000 });
  const s = await snap(direct.page);
  check('Try again starts the basement once the sheet loads', s.card === null && s.levelIndex === 8 && s.phase === 'play');
  await direct.ctx.close();

  // Back on the title after the ending, New Game checks Level 1's artwork again, as a fresh page does:
  // with the challenge atlas blocked (Level 1 needs it, the basement does not), the artwork card opens.
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const blocked = /\/assets\/challenge-sheet-[^/]*\.png/;
  const abort = (route) => route.abort();
  await page.route(blocked, abort);
  await page.goto(`${PAGE}?debug=1&nostagecard&autostart&nointro&level=9`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__zorn?.snapshot().phase === 'play');
  await takeCapsule(page, await bsFacts(page));
  // The ending is drawn with Level 1's sheets: with one of them missing it is skipped, straight to the title.
  const back = await waitFor(page, (x) => x.onTitle, 3000, 'the title screen');
  check('with Level 1’s challenge art missing, the ending is skipped straight to the title', back.onTitle && back.card === null);
  await page.click('#title-start');
  await page.waitForSelector('#overlay:not([hidden])', { timeout: 5000 });
  const c2 = await cardText(page);
  let s2 = await snap(page);
  check('after the ending, New Game with Level 1’s challenge art blocked opens the artwork card, and Level 1 does not run', c2.open && s2.levelIndex === 0 && !s2.onTitle, `${c2.title}; ${s2.phase}`);
  const t0 = (await snap(page)).tick;
  await sleep(500);
  check('while the card is up, the game does not step', (await snap(page)).tick === t0, `tick ${t0}`);
  await shot(page, 'bs-title-newgame-art-fails');
  await page.unroute(blocked, abort);
  await page.click('#card-button');
  s2 = await waitFor(page, (x) => x.card === null && x.levelIndex === 0 && x.phase === 'play', 6000, 'Level 1');
  check('Try again starts Level 1 once the atlas loads', s2.levelId === 'lab', s2.levelId);
  await ctx.close();
}

// ---- Level 1: an HDMI switch missed far back ------------------------------------------
// Switches 2 and 3 done, switch 1 (back in classroom 1) skipped: the hints near the exit
// must not send him to switch 3, and the locked door and the chip must name the one missed.

async function hdmiMissing(browser) {
  const check = checker('hdmi missed');
  for (const v of [{ width: 360, height: 740, touch: true, lang: 'en' }, { width: 1280, height: 800, touch: false, lang: 'en' }]) {
    const { ctx, page, log } = await openPage(browser, { width: v.width, height: v.height, touch: v.touch, query: '&nointro' });
    const F = await levelFacts(page);
    const S = F[v.lang];
    const at = async (tile) => {
      await page.evaluate((t) => {
        const Z = window.__zorn;
        Z.game.sim.task = { got: [false, true, true], n: 2, t: 0, done: false };
        Z.place(t, Z.level.floorY);
      }, tile);
      // Past any message in the caption lane (the checkpoints he was carried past), to the hint for where he stands.
      await sleep(300); // the checkpoints are stamped on the first steps after the move
      await waitFor(page, (x) => !x.toast, 6000, 'the caption lane to clear');
      await sleep(100);
      return page.evaluate(() => ({ caption: window.__zorn.snapshot().caption, chip: document.getElementById('chip-latch').hidden ? '' : document.getElementById('chip-latch').textContent }));
    };
    const near = await at(470);
    const goals = await page.evaluate(() => window.__zorn.goals().map((g) => g.x));
    const sw1 = await page.evaluate(() => window.__zorn.level.task.targets[0].x);
    check(`${v.width}x${v.height} ${v.lang}: approaching the exit with switch 1 missed, nothing is written and the pointer goes back to switch 1 only`, near.caption === '' && goals.length === 1 && goals[0] === sw1, `${near.caption}; goals ${goals}`);
    check(`${v.width}x${v.height} ${v.lang}: the chip counts the switches`, near.chip === 'HDMI 2/3', near.chip);
    const door = await at(F.exitTile - 2);
    check(`${v.width}x${v.height} ${v.lang}: the locked door names the missed switch and its room`, door.caption === S.hintHdmiLocked.replace('{list}', S.whereHdmiRoom1), door.caption);
    const locked = await page.evaluate(() => window.__zorn.game.sim.mode);
    check(`${v.width}x${v.height} ${v.lang}: the door stays locked`, locked === 'play', locked);
    check(`${v.width}x${v.height} ${v.lang}: no console errors or warnings`, log.console.length === 0, log.console.join(' | '));
    await ctx.close();
  }
}

// ---- A record saved by the first published build -------------------------------------

async function publishedRecord(browser) {
  const check = checker('published record');
  // 28.48 s with all 25 atoms on the shorter course, as that build saved it.
  const published = JSON.stringify({ score: 2500, atoms: 25, timeTicks: 1709 });
  const { ctx, page, log } = await openPage(browser, {
    width: 1280, height: 800, query: '&nointro',
    init: `try { if (!localStorage.getItem('${PUBLISHED_BEST_KEY}')) localStorage.setItem('${PUBLISHED_BEST_KEY}', '${published}'); } catch {}`,
  });
  const F = await levelFacts(page);
  check('the device holds the published build\'s record before the run', (await page.evaluate((k) => localStorage.getItem(k), PUBLISHED_BEST_KEY)) === published);
  const run = await botToExit(page, 'zero', 'keys');
  await pastLockout(page);
  await page.click('#btn-skip');
  const s = await waitFor(page, (x) => x.card === 'results', 3000, 'the results card');
  const body = await page.textContent('#card-body');
  check('bot, keys: first clear of the longer course', run.atExit.phase === 'outro' && s.result.atoms === 0, secs(s.result.timeTicks));
  check('its time is the best time: the 28 s record of the shorter course is not used', s.outcome.bests.timeTicks === s.result.timeTicks && s.outcome.isNew.time && !body.includes('0:28.4'), JSON.stringify(s.outcome.bests));
  check('old atom and score records are not carried over either', s.outcome.bests.atoms === 0 && s.outcome.bests.score === 0 && !body.includes('2,500') && !body.includes(`25/${F.total}`));
  const kept = await page.evaluate(([a, b]) => [localStorage.getItem(a), localStorage.getItem(b)], [PUBLISHED_BEST_KEY, BEST_KEY]);
  check('the old record is still on the device under its own key, and the new one is saved beside it', kept[0] === published && JSON.parse(kept[1]).timeTicks === s.result.timeTicks, JSON.stringify(kept));
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();
}


// ---- Continue: the campaign saved between visits ------------------------------------
// A clear in the campaign saves the next level, the score and the lives. The plain
// page then offers Continue first, and Start becomes New Game.

async function continueSave(browser) {
  const check = checker('continue');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const log = { console: [], failed: [], responses: [] };
  watch(page, log);
  await page.goto(`${PAGE}?debug=1&nostagecard&allscenes`, { waitUntil: 'load' });
  check('with no save, Continue is hidden and Start Game leads', !(await page.isVisible('#title-continue')) && (await page.textContent('#title-start')) === 'Start Game' && await page.evaluate(() => document.activeElement?.id === 'title-start'));
  const idleTitle = await ctx.newPage();
  await idleTitle.goto(PAGE, { waitUntil: 'load' });
  await page.click('#title-start');
  await page.waitForFunction(() => window.__zorn);
  await installRecorder(page);
  await page.click('#btn-skip');
  await waitFor(page, (x) => x.phase === 'play', 2000, 'play');
  const exit = await page.evaluate(() => ({ x: window.__zorn.level.exit.x, floorY: window.__zorn.level.floorY }));
  await stand(page, exit.x - 40, exit.floorY);
  await page.keyboard.down('ArrowRight');
  await waitFor(page, (x) => x.phase === 'outro', 5000, 'the lab exit');
  await page.keyboard.up('ArrowRight');
  await pastLockout(page);
  await page.click('#btn-skip');
  let s = await waitFor(page, (x) => x.card === 'results', 1500, 'results');
  // R straight away is inside the card's half-second lockout, like its buttons.
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR', key: 'r', bubbles: true })));
  s = await snap(page);
  check('R in the first half second of the results card does nothing', s.card === 'results' && !s.standalone, `card ${s.card}, attempt ${s.attempt}`);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('zornscience.campaign.v1')));
  check('clearing the lab saves the campaign at Level 2 with its score and lives', saved && saved.level === 1 && saved.banked === s.campaign.banked && saved.carry === s.campaign.carry, JSON.stringify(saved));
  await idleTitle.waitForFunction(() => document.querySelector('#title-continue')?.textContent === 'Continue: Stage 2', null, { timeout: 5000 });
  check('an open title updates and focuses Continue when another tab saves', (await idleTitle.textContent('#title-start')) === 'New Game' && await idleTitle.evaluate(() => document.activeElement?.id === 'title-continue'));
  await idleTitle.close();

  await page.goto(PAGE, { waitUntil: 'load' });
  check('the plain page leads with Continue, focused, and names the stage', (await page.textContent('#title-continue')) === 'Continue: Stage 2' && await page.evaluate(() => document.activeElement?.id === 'title-continue'));
  check('Start becomes New Game beside it', (await page.textContent('#title-start')) === 'New Game');
  await shot(page, 'title-continue');
  await page.goto(`${PAGE}?debug=1&nostagecard&allscenes`, { waitUntil: 'load' });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__zorn);
  s = await snap(page);
  check('Continue starts Level 2 with the saved score and extra lives', s.levelIndex === 1 && s.shownScore === saved.banked && s.lives === saved.carry && !s.standalone, `level ${s.levelIndex}, score ${s.shownScore}, lives ${s.lives}`);
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();

  // A link that skips the title never writes the save: a later save survives a lab cleared that way.
  const later = JSON.stringify({ level: 4, banked: 13900, carry: 7 });
  for (const query of ['&nointro', '']) {
    const direct = await openPage(browser, { width: 1280, height: 800, query, init: `localStorage.setItem('zornscience.campaign.v1', ${JSON.stringify(later)})` });
    if (query === '') {
      await direct.page.click('#btn-skip');
      await waitFor(direct.page, (x) => x.phase === 'play', 2000, 'play');
    }
    const end = await direct.page.evaluate(() => ({ x: window.__zorn.level.exit.x, floorY: window.__zorn.level.floorY }));
    await stand(direct.page, end.x - 40, end.floorY);
    await direct.page.keyboard.down('ArrowRight');
    await waitFor(direct.page, (x) => x.phase === 'outro', 5000, 'the lab exit');
    await direct.page.keyboard.up('ArrowRight');
    const kept = await direct.page.evaluate(() => localStorage.getItem('zornscience.campaign.v1'));
    check(`a lab cleared from ?autostart${query} leaves a Stage 5 save as it was`, kept === later, kept);
    await direct.ctx.close();
  }

  // Two tabs on one device both Continue at Stage 2. The one that gets further keeps its save:
  // the other tab's older clear does not roll it back.
  const shared = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const tabA = await shared.newPage();
  const url = `${PAGE}?debug=1&nostagecard&allscenes`;
  await tabA.goto(url, { waitUntil: 'load' });
  await tabA.evaluate(() => localStorage.setItem('zornscience.campaign.v1', JSON.stringify({ level: 1, banked: 0, carry: 3, rev: 1 })));
  const tabB = await shared.newPage();
  for (const tab of [tabA, tabB]) {
    await tab.goto(url, { waitUntil: 'load' });
    await tab.click('#title-continue');
    await tab.waitForFunction(() => window.__zorn);
    await installRecorder(tab);
  }
  const clearHere = async (tab) => {
    await waitFor(tab, (x) => x.phase === 'play', 3000, 'play');
    const e = await tab.evaluate(() => window.__zorn.level.exit);
    await stand(tab, e.x - 40, e.y + e.h);
    await tab.keyboard.down('ArrowRight');
    await waitFor(tab, (x) => x.phase === 'outro', 5000, 'the exit');
    await tab.keyboard.up('ArrowRight');
    await pastLockout(tab);
    await tab.click('#btn-skip');
    await waitFor(tab, (x) => x.card === 'results', 1500, 'results');
    await sleep(600); // the card's lockout
  };
  const stage = (tab) => tab.evaluate(() => JSON.parse(localStorage.getItem('zornscience.campaign.v1')).level + 1);
  await clearHere(tabA);
  await tabA.click('#card-next');
  await clearHere(tabA);
  check('tab A clears Stages 2 and 3: the save is at Stage 4', (await stage(tabA)) === 4, `Stage ${await stage(tabA)}`);
  await clearHere(tabB);
  check('tab B, still on its Stage 2 run, clears it: the save stays at Stage 4', (await stage(tabB)) === 4, `Stage ${await stage(tabB)}`);
  await tabB.goto(PAGE, { waitUntil: 'load' });
  check('the title offers Continue: Stage 4', (await tabB.textContent('#title-continue')) === 'Continue: Stage 4');
  // New Game sets the old campaign aside at once: a reload before any clear offers no Continue.
  await tabB.click('#title-start');
  check('New Game asks for confirmation', await tabB.isVisible('#title-confirm-panel'));
  await tabB.click('#title-confirm-cancel');
  check('Cancel keeps the campaign', (await stage(tabB)) === 4);
  await tabB.click('#title-start');
  await tabB.click('#title-confirm-yes');
  await tabB.goto(PAGE, { waitUntil: 'load' });
  check('after New Game, a reload offers Start Game and no Continue', !(await tabB.isVisible('#title-continue')) && (await tabB.textContent('#title-start')) === 'Start Game');

  // Changes from this document do not fire a storage event here, so each
  // click sees the same stale UI it would see before a cross-tab event arrives.
  const campaignKey = 'zornscience.campaign.v1';
  const newlySaved = JSON.stringify({ level: 4, banked: 13900, carry: 7, rev: 100 });
  await tabB.evaluate(([key, value]) => localStorage.setItem(key, value), [campaignKey, newlySaved]);
  await tabB.click('#title-start');
  check('a stale Start Game keeps the new save and updates the title', await tabB.isVisible('#title-continue') &&
    (await tabB.textContent('#title-continue')) === 'Continue: Stage 5' &&
    await tabB.evaluate(([key, value]) => localStorage.getItem(key) === value, [campaignKey, newlySaved]));

  const advanced = JSON.stringify({ level: 5, banked: 15000, carry: 7, rev: 101 });
  await tabB.evaluate(([key, value]) => localStorage.setItem(key, value), [campaignKey, advanced]);
  await tabB.click('#title-start');
  check('a stale New Game keeps the newer checkpoint', (await tabB.textContent('#title-continue')) === 'Continue: Stage 6' &&
    await tabB.evaluate(([key, value]) => localStorage.getItem(key) === value, [campaignKey, advanced]));

  await tabB.evaluate((key) => localStorage.setItem(key, JSON.stringify({ done: true, rev: 102 })), campaignKey);
  await tabB.click('#title-continue');
  check('a stale Continue stays on the title when the campaign ends', await tabB.isVisible('#title-start') &&
    !(await tabB.isVisible('#title-continue')) && (await tabB.textContent('#title-start')) === 'Start Game' &&
    await tabB.evaluate(() => document.activeElement?.id === 'title-start'));
  await shared.close();
}

// ---- Drawing cost on every level -------------------------------------------------
// The painted sheets of Levels 4 to 6 are far heavier than Level 1's. Each level
// is drawn at five places along its length, each frame finished (flushed) before
// the clock stops. Headless Chromium draws in software, so this guards against a
// regression; it is not a measurement of any phone.

async function drawCosts(browser) {
  const check = checker('draw cost');
  for (let n = 1; n <= 6; n++) {
    const { ctx, page, log } = await openPage(browser, { width: 1280, height: 800, query: `&nointro&level=${n}` });
    const costs = await page.evaluate(() => {
      const Z = window.__zorn;
      const L = Z.level;
      const out = [];
      Z.drawCostFlushed(20); // warm the sprite caches
      for (let k = 0; k < 5; k++) {
        Z.teleport(L.spawn.x + ((L.width - 600) * k) / 4, L.floorY);
        Z.drawCostFlushed(10);
        out.push(Z.drawCostFlushed(60));
      }
      return { id: L.id, costs: out };
    });
    const worst = Math.max(...costs.costs);
    check(`${costs.id}: a finished frame takes well under the 16.7 ms frame budget at every point sampled (headless, software drawing)`, worst < 8, costs.costs.map((c) => c.toFixed(2)).join(' / ') + ' ms');
    // The one-pixel reads above are this check's own, and Chromium warns about repeated reads. Anything else counts.
    const own = /Multiple readback operations using getImageData/;
    check(`${costs.id}: no console errors or warnings`, log.console.every((m) => own.test(m)), log.console.join(' | '));
    await ctx.close();
  }
}

// ---- Level warm-up (warm.ts) -----------------------------------------------------------------
// Each level's sprites are built off screen while its objective card is up, so nothing new has to be cut, painted
// or read back in the middle of play (a hitch on a phone). Checked on a phone-sized touch page with the card shown.

async function warmUp(browser) {
  const check = checker('warm-up');
  for (const n of [1, 2, 4]) {
    const ctx = await browser.newContext({ viewport: { width: 915, height: 412 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    await ctx.addInitScript(() => {
      window.__canvases = 0;
      const make = document.createElement.bind(document);
      document.createElement = (tag, ...rest) => {
        if (String(tag).toLowerCase() === 'canvas') window.__canvases += 1;
        return make(tag, ...rest);
      };
    });
    const page = await ctx.newPage();
    const log = { console: [], failed: [], responses: [] };
    watch(page, log);
    await page.goto(`${PAGE}?debug=1&autostart&nointro&level=${n}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__zorn);
    const t0 = Date.now();
    await page.waitForFunction(() => window.__zorn.warmLeft() === 0, null, { timeout: 15000, polling: 50 }).catch(() => {});
    const done = await page.evaluate(() => ({ left: window.__zorn.warmLeft(), phase: window.__zorn.game.phase, id: window.__zorn.level.id }));
    check(`${done.id}: the whole level is drawn off screen while its objective card is still up`, done.left === 0 && done.phase === 'stage', `${done.left} left after ${Date.now() - t0} ms, phase ${done.phase}`);
    // Past the card, then the scripted player runs the level for ten seconds.
    await page.waitForFunction(() => window.__zorn.game.dismissStageCard() || window.__zorn.game.phase === 'play', null, { timeout: 5000, polling: 100 }).catch(() => {});
    const before = await page.evaluate(() => window.__canvases);
    await page.evaluate(() => window.__zorn.runBot('main', 'touch'));
    await sleep(10000);
    const built = (await page.evaluate(() => window.__canvases)) - before;
    check(`${done.id}: ten seconds of play build almost no new sprites (each one a possible hitch on a phone)`, built <= 8, `${built} new canvases`);
    check(`${done.id}: no console errors`, log.console.length === 0, log.console.join(' | '));
    await ctx.close();
  }
}

// ---- Between-level scenes off ----------------------------------------------------------

/** Clear the level on screen at once, with no atoms: the challenge done, Mr. Zorn at the exit. */
async function jumpToExit(page) {
  await page.evaluate(() => {
    const Z = window.__zorn;
    const g = Z.game;
    if (g.level.jam) g.sim.latch = g.level.jam.hits;
    if (g.level.task) g.sim.task = { got: g.level.task.targets.map(() => true), n: g.level.task.targets.length, t: 600, done: true };
    const e = g.level.exit;
    Z.teleport(e.x + e.w / 2 - 10, e.y + e.h);
  });
}

async function betweenScenesOff(browser) {
  const check = checker('between-level scenes off');
  const { ctx, page } = await openPage(browser, { width: 1280, height: 800, query: '&noscenes' });
  let s = await snap(page);
  check('the opening still plays before Level 1, as ten panels', s.phase === 'intro' && s.scene && s.scene.id === 'intro' && (await page.evaluate(() => window.__zorn.scenes.intro.length)) === 10);
  // Left alone, the opening turns its own pages: the first panel goes when its animation and reading time are up.
  const hold = await page.evaluate(() => Math.round(window.__zorn.autoPanelSeconds(window.__zorn.scenes.intro[0]) * 60));
  s = await waitFor(page, (x) => x.scene && x.scene.panel === 1, 15000, 'the opening to turn its first page by itself');
  check('the opening turns its first page by itself, once the caption has had its reading time', s.scene.t >= hold && s.scene.t <= hold + 30, `turned at step ${s.scene.t - s.scene.panelT} of ${hold}`);
  // No rapid flashing: through the plug-in beat (panel 7) and the Brassman waking (panel 10), a wall pixel
  // may darken or brighten once, slowly, but never pulse (WCAG 2.3.1: at most three flashes in any second).
  // Panel 7 is drawn closed in (1.25x, shifted 24 px left), so its wall pixel, art (400, 100), sits at (470, 125) on
  // screen; sampling (400, 100) on screen would land in the portal's swirl instead.
  for (const panel of [6, 9]) {
    while ((await snap(page)).scene.panel < panel) await turnPage(page);
    const lum = [];
    const start = Date.now();
    while (Date.now() - start < 6500) {
      lum.push(await page.evaluate(([lx, ly]) => {
        const c = document.getElementById('game');
        const copy = document.createElement('canvas');
        copy.width = c.width;
        copy.height = c.height;
        const g = copy.getContext('2d', { willReadFrequently: true });
        g.drawImage(c, 0, 0);
        const k = c.width / 480;
        const d = g.getImageData(Math.floor(lx * k), Math.floor(ly * k), 1, 1).data;
        return 0.2126 * d[0] + 0.7152 * d[1] + 0.0722 * d[2];
      }, panel === 6 ? [470, 125] : [203, 28]));
      await sleep(30);
    }
    // Count reversals of a swing bigger than 10% of full brightness.
    let swings = 0;
    let dir = 0;
    let ref = lum[0];
    for (const v of lum) {
      if (Math.abs(v - ref) < 25) continue;
      const d = v > ref ? 1 : -1;
      if (d !== dir) swings++;
      dir = d;
      ref = v;
    }
    check(`opening panel ${panel + 1}: no flashing, at most one slow dim and recover`, swings <= 2, `${swings} swings over ${lum.length} samples, brightness ${Math.round(Math.min(...lum))} to ${Math.round(Math.max(...lum))}`);
  }
  await page.click('#btn-skip');
  await waitFor(page, (x) => x.phase === 'play', 2000, 'play after the opening');
  await jumpToExit(page);
  s = await waitFor(page, (x) => x.card === 'results', 3000, 'the Level 1 results card');
  check('Level 1: the exit goes straight to the results card, with no exit scene', s.phase === 'results' && s.scene === null && s.hasNext, s.phase);
  await sleep(600);
  await page.keyboard.press('Enter');
  s = await waitFor(page, (x) => x.levelId !== 'lab' && x.phase !== 'results', 3000, 'Level 2');
  check('Next level starts the hall with no scene in between', s.levelId === 'hall' && s.scene === null && s.phase === 'play', `${s.levelId} ${s.phase}`);
  // The last level keeps its ending.
  await page.goto(`${PAGE}?debug=1&nostagecard&autostart&level=9`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__zorn?.snapshot().phase === 'play');
  s = await snap(page);
  check('Level 9 opens with no arrival scene', s.levelId === 'basement' && s.scene === null, s.phase);
  s = await takeCapsule(page, await bsFacts(page));
  check('Level 9, the last level: its exit scene (the ending) still plays', s.phase === 'outro' && s.scene && s.scene.id === 'ending', `${s.phase} ${s.scene && s.scene.id}`);
  await ctx.close();
}

// ---- Scene page-turn cue -----------------------------------------------------------

async function sceneReadyCue(browser) {
  for (const [w, h, touch, lang] of [[320, 568, true, 'en'], [360, 740, true, 'en'], [1280, 800, false, 'en']]) {
    const check = checker(`page-turn cue ${w}x${h} ${lang}`);
    const { ctx, page, go } = await openPage(browser, { width: w, height: h, touch, query: '' });
    const cue = () => page.evaluate(() => {
      const box = (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, right: b.right, bottom: b.bottom, h: b.height }; };
      const ready = document.getElementById('scene-ready');
      const controls = document.getElementById('scene-controls');
      const cap = document.getElementById('caption');
      const lineH = parseFloat(getComputedStyle(cap).lineHeight);
      return {
        visible: getComputedStyle(ready).visibility === 'visible' && ready.textContent.length > 0,
        text: ready.textContent,
        ready: box(ready), caption: box(cap), skip: box(document.getElementById('btn-skip')), lines: Math.round((cap.getBoundingClientRect().height - 12) / lineH),
        controlsClip: controls.scrollHeight > controls.clientHeight + 0.5 || controls.scrollWidth > controls.clientWidth + 0.5,
        vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
      };
    });
    const apart = (a, b) => a.right <= b.x || b.right <= a.x || a.bottom <= b.y || b.bottom <= a.y;
    await sleep(100);
    let c = await cue();
    check('the opening never shows it: it turns its own pages', !c.visible);
    for (let i = 0; i < 8; i++) await turnPage(page);
    await waitFor(page, (x) => x.scene && x.scene.panelT > 55, 3000, 'the ninth panel to play');
    c = await cue();
    check('still hidden on the opening\'s ninth panel after its drawing has played', !c.visible && (await snap(page)).phase === 'intro');
    // A scene the reader pages through: the staff office's arrival, whose first caption runs to more than one line on a phone.
    await go('&level=5');
    await waitFor(page, (x) => x.scene && x.scene.id === 'officeIntro', 3000, 'the office arrival scene');
    c = await cue();
    check('hidden while the new panel ignores presses', !c.visible);
    await waitFor(page, (x) => x.scene && x.scene.panelT > 55, 3000, 'the panel to take a press');
    c = await cue();
    check('lit once a press will turn the page, beside the hint, clear of the caption and Skip, inside the page', c.visible && apart(c.ready, c.caption) && apart(c.ready, c.skip) && c.ready.bottom <= c.vh && c.ready.right <= c.vw && !c.controlsClip && c.sw <= c.vw && c.sh <= c.vh, JSON.stringify({ text: c.text, lines: c.lines, ready: c.ready, caption: c.caption, clip: c.controlsClip }));
    if (touch) check('the caption on that panel runs to more than one line', c.lines >= 2, `${c.lines} lines`);
    await shot(page, `scene-ready-${w}-${lang}`);
    await ctx.close();
  }
}

// ---- Results tally ----------------------------------------------------------------

/** Walk out of the level in play with this many atoms counted, skip its exit scene, and return the moment the results card opens. */
async function clearWithAtoms(page, atoms) {
  await page.evaluate((n) => {
    const Z = window.__zorn;
    const g = Z.game;
    g.sim.atomCount = n;
    g.sim.score = n * Z.tune.atomPoints;
    if (g.level.jam) g.sim.latch = g.level.jam.hits; // the office door opens once the jam is cleared
    if (g.level.task) g.sim.task = { got: g.level.task.targets.map(() => true), n: g.level.task.targets.length, t: 600, done: true }; // and each level's challenge is done
    const e = g.level.exit;
    Z.teleport(e.x + e.w / 2 - 10, e.y + e.h);
  }, atoms);
  await waitFor(page, (x) => x.phase === 'outro', 3000, 'the exit');
  await pastLockout(page);
  await page.click('#btn-skip');
  return waitFor(page, (x) => x.card === 'results', 1500, 'the results card');
}

const tallyText = (page) => page.evaluate(() => ({
  atoms: document.getElementById('tally-atoms').textContent,
  score: document.getElementById('tally-score').textContent,
  label: document.querySelector('#tally .tally-total .tally-label').textContent,
  done: document.getElementById('tally').classList.contains('done'),
  flying: document.querySelectorAll('#card .tally-fly').length,
  colour: getComputedStyle(document.getElementById('tally-score')).color,
  aria: document.getElementById('tally').getAttribute('aria-label'),
}));

async function resultsTally(browser) {
  const check = checker('results tally');
  // Full motion here: every other section asks for reduced motion.
  const { ctx, page, log } = await openPage(browser, { width: 1280, height: 800, query: '&nointro', motion: 'no-preference' });
  const F = await levelFacts(page);

  let s = await clearWithAtoms(page, 23);
  let t = await tallyText(page);
  check('the card opens counting from nothing: 0 atoms, score 0, not yet stamped', t.atoms === `0/${F.total}` && t.score === '0' && !t.done && s.tally && !s.tally.done, JSON.stringify(t));
  check('the card is read out with its final numbers, not the count', t.aria === `${F.en.resultsAtoms} 23/${F.total}. ${F.en.resultsScore} 2,300`, t.aria);
  s = await waitFor(page, (x) => x.tally && x.tally.counted >= 8 && x.tally.counted < 20, 3000, 'the count to be under way');
  t = await tallyText(page);
  const counted = Number(t.atoms.split('/')[0]);
  check('mid-count: each atom adds 100 to the score as it is counted; nothing flies across the card (kept simple, Dec 10)', counted >= 8 && counted <= 23 && t.score === (counted * 100).toLocaleString('en') && t.flying === 0 && !t.done, JSON.stringify(t));
  await shot(page, 'results-tally-counting');
  const started = s.nowMs - s.cardAgeMs;
  s = await waitFor(page, (x) => x.tally && x.tally.done, 5000, 'the count to finish');
  t = await tallyText(page);
  check('the count ends on 23 atoms and 2,300, stamped gold', t.atoms === `23/${F.total}` && t.score === '2,300' && t.done && t.colour === 'rgb(242, 193, 78)', JSON.stringify(t));
  check('23 atoms take about two and a half seconds from the card opening', s.cardAgeMs > 1500 && s.cardAgeMs < 4000, `${Math.round(s.cardAgeMs)} ms (card at ${Math.round(started)})`);
  await sleep(800);
  check('no flying atoms are left behind', (await tallyText(page)).flying === 0);
  await shot(page, 'results-tally-done');

  // A press while it counts finishes the count instead of leaving.
  await page.click('#card-button'); // Replay
  await waitFor(page, (x) => x.phase === 'play', 2000, 'Replay');
  s = await clearWithAtoms(page, 30);
  await sleep(650); // past the card's own half-second lockout
  s = await snap(page);
  check('Replay: a stand-alone run counts its own score from zero', s.tally && !s.tally.done && s.tally.score < 3000, JSON.stringify(s.tally));
  await page.keyboard.press('Enter'); // Next level has focus
  await sleep(100);
  s = await snap(page);
  t = await tallyText(page);
  check('keys: Enter during the count finishes it and stays on the card, the score stamped', s.card === 'results' && s.tally.done && t.score === '3,000' && t.done, JSON.stringify(s.tally));
  await page.keyboard.press('Enter');
  s = await waitFor(page, (x) => x.levelIndex === 1 && x.card === null, 3000, 'the next level');
  check('keys: the next Enter goes on to the next level', s.levelIndex === 1);
  await waitFor(page, (x) => x.phase === 'play', 4000, 'the hall');

  // In the campaign, the count adds this level's atoms to the score carried in.
  const banked = (await snap(page)).campaign.banked;
  s = await clearWithAtoms(page, 5);
  t = await tallyText(page);
  check('Level 2: the score starts at the campaign score carried in and is named as the campaign score', t.score === banked.toLocaleString('en') && t.label === F.en.resultsCampaign, JSON.stringify({ banked, ...t }));
  s = await waitFor(page, (x) => x.tally && x.tally.done, 5000, 'the count to finish');
  t = await tallyText(page);
  check('Level 2: five atoms add 500 to it', t.score === (banked + 500).toLocaleString('en') && s.result.campaignScore === banked + 500, JSON.stringify(t));
  check('no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();

  // The smallest phone, mid-count and stamped: the card still fits.
  const small = await openPage(browser, { width: 320, height: 568, touch: true, query: '&nointro', motion: 'no-preference' });
  await clearWithAtoms(small.page, 40);
  await waitFor(small.page, (x) => x.tally && x.tally.counted > 10, 3000, 'the count to be under way');
  let cg = await cardGeometry(small.page);
  const mid = cardReachable(cg);
  await shot(small.page, 'phone-320-tally-2');
  await waitFor(small.page, (x) => x.tally && x.tally.done, 5000, 'the count to finish');
  await sleep(800);
  cg = await cardGeometry(small.page);
  t = await tallyText(small.page);
  check('320 x 568, all 40 atoms: the card fits without scrolling while counting and once stamped', mid && cardReachable(cg) && t.score === (4000).toLocaleString('en') && t.done, `card ${cg.card.w.toFixed(0)} x ${cg.card.h.toFixed(0)} in ${cg.vw} x ${cg.vh}${cg.scrolls ? ', scrolls' : ''}; ${t.score}`);
  await shot(small.page, 'phone-320-tally-es-done');
  await small.ctx.close();
}

// Levels 1 to 8: the Brassman runs out through the exit ahead of him the first time the exit is in view, and is
// seen nowhere else; Level 9 has no run. He is put a little short of each exit, at the exit's own height, and walks on.
async function chaseRuns(browser) {
  const check = checker('chaseRuns');
  const { ctx, page, go } = await openPage(browser, { width: 960, height: 540, query: '&nointro&level=1' });
  const short = [300, 210, 160, 300, 300, 300, 300, 300]; // px short of the exit: clear of the hall's lockers and the galleria's beam gap
  const place = (back) => {
    const Z = window.__zorn;
    const g = Z.game;
    const e = g.level.exit;
    const p = g.sim.player;
    p.x = e.x - back;
    p.prevX = p.x;
    p.y = e.y + e.h - Z.tune.playerHeight;
    p.prevY = p.y;
    p.vx = 0;
    p.vy = 0;
    g.sim.camera.x = p.x - 200;
    g.sim.camera.prevX = g.sim.camera.x;
  };
  for (let n = 1; n <= 9; n++) {
    await go(`&nointro&level=${n}`);
    await waitFor(page, (x) => x.phase === 'play' && !x.scene, 20000, `Level ${n} in play`);
    await sleep(1500); // it borrows the Level 9 poses, fetched behind play
    const before = await page.evaluate(() => {
      const c = window.__zorn.game.gags.chase;
      return c ? { ...c } : null;
    });
    if (n === 9) {
      check('Level 9: no Brassman waits at the exit; it waits in its chamber', before === null, JSON.stringify(before));
      continue;
    }
    check(`Level ${n}: the Brassman is waiting just short of the exit from the start`, before !== null && before.t === -1 && before.to - before.from >= 36 && before.to - before.from <= 72, JSON.stringify(before));
    // A locked exit keeps it standing there, even with him right beside it.
    const locked = await page.evaluate((place) => {
      const g = window.__zorn.game;
      if (!g.level.task && !g.level.jam) return null;
      if (g.level.task) g.sim.task.done = false;
      if (g.level.jam) g.sim.latch = 0;
      new Function(`return (${place})`)()(120);
      return true;
    }, place.toString());
    if (locked) {
      await sleep(400);
      const still = await page.evaluate(() => window.__zorn.game.gags.chase.t);
      check(`Level ${n}: with the exit locked, it stays standing there as he comes near`, still === -1, `t ${still}`);
      await shot(page, `chase-level-${n}-locked`);
    }
    await page.evaluate((args) => {
      const g = window.__zorn.game;
      if (g.level.task) g.sim.task.done = true;
      if (g.level.jam) g.sim.latch = g.level.jam.hits;
      new Function(`return (${args.place})`)()(args.back);
    }, { place: place.toString(), back: short[n - 1] ?? 300 });
    await sleep(200);
    await shot(page, `chase-level-${n}-waiting`);
    // The galleria's beam gap sits too close to its exit to start him out of reach: there it goes at once.
    const waiting = await page.evaluate(() => window.__zorn.game.gags.chase.t);
    if (n !== 3) check(`Level ${n}: it keeps waiting while he is still well short of it`, waiting === -1, `t ${waiting}`);
    await page.keyboard.down('ArrowRight');
    let run = null;
    const start = Date.now();
    while (Date.now() - start < 3500) {
      run = await page.evaluate(() => {
        const g = window.__zorn.game;
        const c = g.gags.chase;
        return c && c.t >= 0 ? { ...c, centre: g.sim.player.x + window.__zorn.tune.playerWidth / 2 } : null;
      });
      if (run) break;
      await sleep(30);
    }
    await page.keyboard.up('ArrowRight');
    check(`Level ${n}: as he nears, it sets off from ahead of him toward the exit`, run !== null && run.from > run.centre + 40 && run.to > run.from, run ? `from ${run.from.toFixed(0)}, to ${run.to}, him ${run.centre.toFixed(0)}` : 'no run');
    await sleep(350);
    await shot(page, `chase-level-${n}`);
    const done = await waitFor(page, (x) => x.gags.chase && x.gags.chase.t >= x.gags.chase.startle + Math.ceil((x.gags.chase.to - x.gags.chase.from) / x.gags.chase.speed), 4000, 'the run to finish').catch(() => null);
    check(`Level ${n}: it goes through the exit and is gone`, done !== null, '');
  }
  await ctx.close();
}

// ---- A phone held upright: the rotate hint (Nick, Dec 16) -------------------------
async function rotateHint(browser) {
  const check = checker('rotate hint');
  const box = (page) => page.evaluate(() => {
    const h = document.getElementById('rotate-hint');
    const r = h.getBoundingClientRect();
    const c = document.getElementById('game').getBoundingClientRect();
    const pads = ['pad-left', 'pad-right', 'pad-jump'].map((id) => document.getElementById(id).getBoundingClientRect());
    const shown = getComputedStyle(h).display !== 'none' && getComputedStyle(h).visibility === 'visible' && r.height > 0;
    return { shown, text: h.textContent, top: r.top, bottom: r.bottom, canvasBottom: c.bottom, padsTop: Math.min(...pads.map((p) => p.top)), events: getComputedStyle(h).pointerEvents };
  });
  for (const [w, h, lang] of [[360, 740, 'en'], [412, 915, 'en']]) {
    const { ctx, page, log } = await openPage(browser, { width: w, height: h, touch: true, query: '&nointro' });
    await waitFor(page, (x) => x.phase === 'play', 4000, 'play');
    const b = await box(page);
    const words = 'Turn your phone sideways';
    check(`${w}x${h} ${lang}: upright, the hint shows between the picture and the pads`, b.shown && b.text.startsWith(words) && b.top >= b.canvasBottom && b.bottom <= b.padsTop, JSON.stringify(b));
    check(`${w}x${h} ${lang}: the hint lets touches through to the zones`, b.events === 'none', b.events);
    if (w === 412) await shot(page, 'rotate-hint-412');
    await page.setViewportSize({ width: h, height: w });
    await sleep(200);
    const side = await box(page);
    check(`${w}x${h} ${lang}: turned sideways, the hint is gone`, !side.shown, JSON.stringify(side));
    check(`${w}x${h} ${lang}: no console errors or warnings`, log.console.length === 0, log.console.join(' | '));
    await ctx.close();
  }
  // A squarer upright screen (Nick's review, Dec 16): at 615 x 640 the hint covered the top of Jump. It stays away there,
  // and at the narrowest shape that still shows it, the hall's bell clock and the pads stay clear of it.
  {
    const { ctx, page, log } = await openPage(browser, { width: 615, height: 640, touch: true, query: '&nointro&level=2' });
    await waitFor(page, (x) => x.phase === 'play', 4000, 'play');
    const b = await box(page);
    check('615x640 es, the hall: no rotate hint on a squarer upright screen, so nothing covers Jump', !b.shown, JSON.stringify(b));
    check('615x640 es: no console errors or warnings', log.console.length === 0, log.console.join(' | '));
    await ctx.close();
  }
  {
    const { ctx, page, log } = await openPage(browser, { width: 360, height: 640, touch: true, query: '&nointro&level=2' });
    await waitFor(page, (x) => x.phase === 'play', 4000, 'play');
    const b = await box(page);
    const clock = await page.evaluate(() => document.getElementById('bell-clock').getBoundingClientRect().bottom);
    check('360x640 es, the hall (the squarest shape that shows it): the hint shows below the bell clock and above the pads', b.shown && b.top >= clock && b.bottom <= b.padsTop, `${JSON.stringify(b)}, clock ends ${clock}`);
    check('360x640 es: no console errors or warnings', log.console.length === 0, log.console.join(' | '));
    await ctx.close();
  }
  const { ctx, page } = await openPage(browser, { width: 412, height: 915, query: '&nointro' });
  await waitFor(page, (x) => x.phase === 'play', 4000, 'play');
  check('a mouse-and-keyboard window shaped like a phone shows no rotate hint', !(await box(page)).shown);
  await ctx.close();
}

async function releasePolish(browser) {
  const check = checker('release polish');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(PAGE);
  const original = JSON.stringify({ level: 3, banked: 4000, carry: 4, rev: 1, order: 2 });
  await page.evaluate((save) => {
    localStorage.setItem('zornscience.campaign.v1', save);
    localStorage.setItem('zornscience.level1.best.v4', JSON.stringify({ score: 100, atoms: 1, timeTicks: 60 }));
  }, original);
  await page.goto(PAGE);
  await page.click('#title-options');
  await page.click('#title-music');
  await page.click('#title-effects');
  const reduced = await page.getAttribute('#title-reduced', 'aria-pressed');
  await page.click('#title-reduced');
  await page.reload();
  await page.click('#title-options');
  check('independent audio and effects settings persist', await page.getAttribute('#title-music', 'aria-pressed') === 'false' && await page.getAttribute('#title-effects', 'aria-pressed') === 'false' && (await page.getAttribute('#title-reduced', 'aria-pressed')) !== reduced);
  await page.click('#title-options-back');
  await page.click('#title-replay');
  check('only completed stages are offered', await page.locator('#title-replay-list button').count() === 1);
  await page.locator('#title-replay-list button').first().click();
  await page.waitForSelector('#stage-goal-start[aria-disabled="false"]');
  await page.click('#stage-goal-start');
  await page.click('#btn-pause');
  await page.click('#card-menu');
  check('the quit prompt warns that current stage progress is lost', (await page.textContent('#card-body')).includes('lost'));
  await page.click('#card-button');
  check('Cancel returns to the pause menu', await page.isVisible('#card-menu'));
  await page.click('#card-menu');
  await page.click('#card-back');
  check('quit returns to title and leaves the checkpoint intact', await page.isVisible('#title-continue') && await page.evaluate((save) => localStorage.getItem('zornscience.campaign.v1') === save, original));
  await page.goto(PAGE + '?level=2.5&nointro&debug=1');
  await page.waitForFunction(() => window.__zorn);
  check('fractional stage URL safely starts Stage 1', await page.evaluate(() => window.__zorn.level.id === 'lab'));
  await ctx.close();

  // All nine stages done on a short phone held sideways: the list scrolls, and keyboard focus stays in view.
  const small = await browser.newContext({ viewport: { width: 568, height: 320 } });
  const sp = await small.newPage();
  await sp.goto(PAGE);
  await sp.evaluate(() => {
    const keys = ['level1.best.v4', 'level2.best.v3', 'level3.best.v3', 'level4.best.v2', 'level5.best.v1', 'level6.best.v1', 'level7.best.v1', 'level8.best.v1', 'level9.best.v1'];
    for (const key of keys) localStorage.setItem(`zornscience.${key}`, JSON.stringify({ score: 100, atoms: 1, timeTicks: 60 }));
  });
  await sp.goto(PAGE);
  await sp.focus('#title-replay');
  await sp.keyboard.press('Enter');
  await sp.waitForSelector('#title-replay-list button');
  const count = await sp.locator('#title-replay-list button').count();
  let hidden = [];
  for (let i = 0; i < count; i += 1) {
    await sp.keyboard.press('ArrowDown');
    const v = await sp.evaluate(() => {
      const list = document.getElementById('title-replay-list').getBoundingClientRect();
      const f = document.activeElement.getBoundingClientRect();
      return { text: document.activeElement.textContent, ok: f.top >= list.top - 1 && f.bottom <= list.bottom + 1 && f.bottom <= innerHeight };
    });
    if (!v.ok) hidden.push(v.text);
  }
  const last = await sp.evaluate(() => document.activeElement.textContent);
  check('568x320, nine stages done: Replay Stages offers all nine and Down keeps each focused stage in view', count === 9 && /^Stage 9/.test(last) && hidden.length === 0, `${count} stages, focus ${last}, out of view: ${hidden.join(' | ') || 'none'}`);
  await small.close();
}

// Regression test: a browser can fail pointer capture, so release/cancel may
// land on the body rather than on the control zone. Two fingers stay independent.
async function pointerReleaseFallback(browser) {
  const check = checker('pointer release fallback');
  const { ctx, page } = await openPage(browser, { width: 844, height: 390, touch: true, query: '&nointro' });
  const result = await page.evaluate(() => {
    const z = window.__zorn;
    const move = document.getElementById('zone-move'), jump = document.getElementById('zone-jump');
    const right = document.getElementById('pad-right').getBoundingClientRect();
    const event = (type, id, x) => new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, bubbles: true, cancelable: true });
    // Reproduce the explicitly supported setPointerCapture failure path.
    move.setPointerCapture = () => { throw new Error('capture unavailable'); };
    jump.setPointerCapture = move.setPointerCapture;
    move.dispatchEvent(event('pointerdown', 11, right.x + right.width / 2));
    jump.dispatchEvent(event('pointerdown', 12, 0));
    const initial = [z.input.dir, z.input.isHeld('jump')];
    document.body.dispatchEvent(event('pointerup', 11, 0));
    const after = [z.input.dir, z.input.isHeld('jump')];
    document.body.dispatchEvent(event('pointercancel', 12, 0));
    return { initial, after, final: [z.input.dir, z.input.isHeld('jump')] };
  });
  check('outside release stops Right while Jump stays held; outside cancel releases Jump', JSON.stringify(result) === JSON.stringify({ initial: [1, true], after: [0, true], final: [0, false] }), JSON.stringify(result));
  await ctx.close();
}

// ---- Run ------------------------------------------------------------------------

(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, 'serve.mjs'), '--dir', 'dist-check', '--port', String(PORT), '--base', BASE], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (d) => String(d).includes('Press Ctrl+C') && resolve());
    server.on('exit', (code) => reject(new Error('preview server exited with code ' + code)));
  });
  const outside = await fetch(ORIGIN + '/').then((r) => r.status);
  checker('delivery')('server gives 404 outside the nested path, so root-relative assets would fail', outside === 404, `GET / -> ${outside}`);

  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE || undefined });
  // Pages ask for reduced motion unless a section says otherwise, so the
  // results card shows its final numbers at once and its buttons answer the
  // first press. The resultsTally section opens pages with full motion to check the count itself.
  const newContext = browser.newContext.bind(browser);
  browser.newContext = (options = {}) => newContext({ reducedMotion: 'reduce', ...options });
  const all = [delivery, releasePolish, pointerReleaseFallback, stageCards, titleMenu, titleStamp, titleMusic, desktopIntro, desktopRules, desktopClears, jokesAndArt, storageBlocked, artFails, lifeAndThreats, hdmiMissing, publishedRecord, phonePortrait, rotateHint, phoneSmall, phoneLandscape, phoneLandscapeShort, phoneTurn, hallDesktop, campaign, hallPhone, hallClock, hallArtFails, prepArtFails, teacherArtFails, openingArtFails, galleriaDesktop, galleriaPhone, galleriaArtFails, challengeArt, lunchDesktop, lunchPhone, lunchArtFails, lunchGuardFails, officeDesktop, officePhone, officeArtFails, gymDesktop, gymPhone, gymArtFails, audDesktop, audPhone, audArtFails, fhDesktop, fhPhone, fhRaceChipLandscape, fhArtFails, bsDesktop, bsPhone, bsArtFails, chaseRuns, continueSave, resultsTally, sceneReadyCue, betweenScenesOff, warmUp, drawCosts];
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null; // ONLY=lifeAndThreats runs one section while working on it
  const sections = only ? all.filter((fn) => only.includes(fn.name)) : all;
  const crashes = [];
  const runOne = (fn) => fn(browser).catch((err) => crashes.push(`${fn.name}: ${err.message}`));
  // A few sections at a time: the timing checks (a held touch, a mid-air second jump) need
  // the page to keep its frame rate, and every section at once starves them on a small machine.
  const jobs = process.env.SERIAL ? 1 : Math.max(1, Number(process.env.JOBS) || 6);
  const queue = sections.slice();
  await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, async () => {
    for (let fn = queue.shift(); fn; fn = queue.shift()) await runOne(fn);
  }));
  await browser.close();
  server.kill();

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length} passed, ${failed.length} failed. Screenshots: ${path.relative(process.cwd(), OUT)}/`);
  for (const f of failed) console.log(`FAILED  ${f.name}${f.detail !== '' ? '  [' + f.detail + ']' : ''}`);
  for (const c of crashes) console.error(`STOPPED EARLY  ${c}`);
  process.exit(failed.length || crashes.length ? 1 : 0);
})();
