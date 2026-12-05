#!/usr/bin/env node
// Plays the BUILT game in headless Chromium from a nested URL path.
//
// Optional developer tool. It needs Playwright with a Chromium build, which is
// not a dependency of this project:  npm i -D playwright && npx playwright install chromium
// Run:  npm run build && npm run check:browser
//
// Everything here is automated input. Keyboard events are synthesized by the
// browser automation layer, touches are emulated multi-touch (Chrome DevTools
// Protocol), and focus/visibility changes are dispatched events. None of it
// replaces a thumb on a real phone.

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

const PORT = 4199;
const BASE = '/zornscience/movement-test/';
const ORIGIN = `http://127.0.0.1:${PORT}`;
const URL = `${ORIGIN}${BASE}?debug=1`;
const OUT = path.resolve(__dirname, '..', 'test-results', 'browser-check');
mkdirSync(OUT, { recursive: true });

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  [' + detail + ']' : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const snap = (page) => page.evaluate(() => window.__zorn.snapshot());
const shot = (page, name) => page.screenshot({ path: path.join(OUT, name + '.png') });

async function waitFor(page, predicate, timeoutMs, label) {
  const start = Date.now();
  for (;;) {
    const s = await snap(page);
    if (predicate(s)) return s;
    if (Date.now() - start > timeoutMs) throw new Error(`Timed out waiting for ${label}: ${JSON.stringify(s)}`);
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

// ---- A simple player ---------------------------------------------------------
// Holds Right, holds Jump when a step blocks the way, jumps from the lip of the
// counter, and (when patient) waits in the marked area for the vent.
// `controls` hides whether keys or touches are used.

async function playRoute(page, controls, { patient, stopAt = null, timeoutMs = 60000 }) {
  const level = await page.evaluate(() => {
    const L = window.__zorn.level;
    const find = (id) => L.solids.find((s) => s.id === id);
    return { counter: find('counter'), zone: L.vent.waitZone, vent: L.vent, w: window.__zorn.tune.playerWidth, h: window.__zorn.tune.playerHeight };
  });
  const start = Date.now();
  let right = false;
  let jump = false;
  let blocked = 0;
  let waiting = patient;
  const setRight = async (on) => {
    if (on !== right) {
      right = on;
      await controls.right(on);
    }
  };
  const setJump = async (on) => {
    if (on !== jump) {
      jump = on;
      await controls.jump(on);
    }
  };
  let s = await snap(page);
  try {
    while (s.mode !== 'cleared') {
      if (Date.now() - start > timeoutMs) throw new Error('route timeout ' + JSON.stringify(s));
      if (stopAt && stopAt(s)) break;
      let wantRight = true;
      const inZone = s.grounded && s.x >= level.zone.x && s.x + level.w <= level.zone.x + level.zone.w;
      if (waiting && inZone) {
        wantRight = false;
        if (s.vent.phase === 'safe' && s.vent.t <= 12 && Math.abs(s.vx) < 1) waiting = false;
      }
      await setRight(wantRight && s.mode === 'play');

      if (s.mode === 'play') {
        blocked = s.grounded && right && Math.abs(s.vx) < 1 ? blocked + 1 : 0;
        const onCounter = s.grounded && Math.abs(s.y + level.h - level.counter.y) < 0.01;
        const atLip = onCounter && s.x + level.w >= level.counter.x + level.counter.w - 8;
        if (!jump && s.grounded && (blocked >= 3 || atLip)) {
          await setJump(true);
          blocked = 0;
        } else if (jump && (s.vy > 0 || (s.grounded && blocked === 0 && s.vy === 0 && !atLip))) {
          await setJump(false);
        }
      }
      await sleep(8);
      s = await snap(page);
    }
  } finally {
    await setRight(false);
    await setJump(false);
  }
  return s;
}

function keyboardControls(page) {
  return {
    right: (on) => (on ? page.keyboard.down('ArrowRight') : page.keyboard.up('ArrowRight')),
    jump: (on) => (on ? page.keyboard.down('Space') : page.keyboard.up('Space')),
  };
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

async function touchControls(page, rig) {
  const rightAt = await rig.centre('pad-right');
  const jumpAt = await rig.centre('pad-jump');
  return {
    right: (on) => (on ? rig.down(1, rightAt) : rig.up(1)),
    jump: (on) => (on ? rig.down(2, jumpAt) : rig.up(2)),
  };
}

// ---- Checks -------------------------------------------------------------------

async function desktop(browser) {
  console.log('\n== Desktop 1280 x 800, keyboard (synthesized key events) ==');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const log = { console: [], failed: [], responses: [] };
  watch(page, log);
  await page.goto(URL, { waitUntil: 'load' });
  await sleep(400);

  // Delivery
  const urls = log.responses.map((r) => r.url);
  const total = log.responses.reduce((n, r) => n + r.bytes, 0);
  check('all requests stay under the nested path', urls.every((u) => u.startsWith(ORIGIN + BASE)), urls.map((u) => u.replace(ORIGIN, '')).join(' '));
  check('every response is 200', log.responses.every((r) => r.status === 200), log.responses.map((r) => r.status).join(','));
  check('no failed requests', log.failed.length === 0, log.failed.join(' '));
  check('first load is under 3 MB', total < 3 * 1024 * 1024, `${log.responses.length} requests, ${total} bytes uncompressed`);

  let s = await snap(page);
  check('starts muted', s.muted === true && (await page.getAttribute('#btn-mute', 'aria-pressed')) === 'true');
  check('starts unpaused in play mode', s.mode === 'play' && !s.paused);
  check('touch deck is hidden on a keyboard-and-mouse desktop', !(await page.isVisible('#pad-left')));
  await shot(page, 'desktop-start');

  // Restart / Pause / Mute are reachable with Tab and work with Enter or Space.
  await page.keyboard.press('Tab');
  const first = await page.evaluate(() => document.activeElement.id);
  await page.keyboard.press('Tab');
  const second = await page.evaluate(() => document.activeElement.id);
  await page.keyboard.press('Tab');
  const third = await page.evaluate(() => document.activeElement.id);
  check('Tab order is Restart, Pause, Mute', first === 'btn-restart' && second === 'btn-pause' && third === 'btn-mute', `${first}, ${second}, ${third}`);
  await page.keyboard.press('Enter');
  check('Mute toggles from the keyboard', (await snap(page)).muted === false && (await page.textContent('#btn-mute')) === 'Sound on');
  await page.keyboard.press('Space');
  s = await snap(page);
  check('Space on a focused button activates the button and does not jump', s.muted === true && s.grounded && s.runTicks === 0);
  await page.focus('#btn-pause');
  await page.keyboard.press('Enter');
  check('Pause works from the keyboard and shows the card', (await snap(page)).paused && (await page.isVisible('#overlay')));
  check('opening the pause card moves focus to Resume', (await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'card-button' && (await page.textContent('#card-button')) === 'Resume', (await page.evaluate(() => document.activeElement && document.activeElement.id)));
  await shot(page, 'desktop-paused');
  const t0 = (await snap(page)).tick;
  await sleep(300);
  check('nothing advances while paused', (await snap(page)).tick === t0);
  await page.keyboard.press('KeyP');
  check('P resumes', !(await snap(page)).paused && !(await page.isVisible('#overlay')));
  check('closing the card returns focus to the control that opened it', (await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'btn-pause', (await page.evaluate(() => document.activeElement && document.activeElement.id)));
  await page.evaluate(() => document.activeElement && document.activeElement.blur());

  // Card focus when nothing was focused, and when another control was.
  await page.keyboard.press('KeyP');
  check('P from the playfield: focus goes straight to Resume', (await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'card-button', (await page.evaluate(() => document.activeElement && document.activeElement.id)));
  await page.keyboard.press('Enter');
  check('Enter on Resume resumes and focus lands on the playfield', !(await snap(page)).paused && (await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'game', (await page.evaluate(() => document.activeElement && document.activeElement.id)));
  await page.keyboard.press('Space');
  await sleep(60);
  check('Space is Jump again after the card closes', !(await snap(page)).paused && !(await snap(page)).grounded);
  await waitFor(page, (v) => v.grounded, 2000, 'landing');
  await page.focus('#btn-mute');
  await page.keyboard.press('Escape');
  check('Esc with Mute focused: focus moves to Resume', (await snap(page)).paused && (await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'card-button', (await page.evaluate(() => document.activeElement && document.activeElement.id)));
  await page.keyboard.press('Escape');
  check('closing returns focus to Mute', !(await snap(page)).paused && (await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'btn-mute', (await page.evaluate(() => document.activeElement && document.activeElement.id)));
  await page.keyboard.press('KeyP');
  await page.keyboard.press('Shift+Tab');
  const movedTo = (await page.evaluate(() => document.activeElement && document.activeElement.id));
  await page.keyboard.press('KeyP');
  check('focus the player moved while paused is left where they put it', movedTo !== 'card-button' && (await page.evaluate(() => document.activeElement && document.activeElement.id)) === movedTo, `${movedTo} -> ${(await page.evaluate(() => document.activeElement && document.activeElement.id))}`);
  await page.evaluate(() => document.activeElement && document.activeElement.blur());

  // A Jump key held while the card takes focus must not press Resume.
  await page.keyboard.down('Space');
  await sleep(40);
  await page.keyboard.press('KeyP');
  await page.keyboard.down('Space'); // still physically down: auto-repeat, now aimed at Resume
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  await sleep(60);
  check('a Jump key held across the pause does not press Resume', (await snap(page)).paused && (await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'card-button', (await page.evaluate(() => document.activeElement && document.activeElement.id)));
  await page.keyboard.press('Space');
  await sleep(60);
  let afterSpace = await snap(page);
  check('a fresh Space on Resume resumes without jumping', !afterSpace.paused && (await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'game');
  await waitFor(page, (v) => v.grounded, 2000, 'landing');

  // Mouse: closing the card by click hands Space back to Jump.
  await page.click('#btn-pause');
  check('Pause by mouse click moves focus to Resume', (await snap(page)).paused && (await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'card-button', (await page.evaluate(() => document.activeElement && document.activeElement.id)));
  await page.click('#card-button');
  check('Resume by mouse click puts focus on the playfield, not on a button', !(await snap(page)).paused && (await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'game', (await page.evaluate(() => document.activeElement && document.activeElement.id)));

  // Movement keys
  await page.keyboard.down('KeyD');
  await sleep(250);
  s = await snap(page);
  check('D moves right', s.vx > 0 && s.dir === 1);
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyA');
  await sleep(250);
  s = await snap(page);
  check('A moves left', s.dir === -1);
  await page.keyboard.up('KeyA');
  await sleep(150);
  for (const key of ['Space', 'KeyW', 'ArrowUp']) {
    await page.keyboard.down(key);
    const up = await waitFor(page, (v) => !v.grounded, 1000, key + ' jump').catch(() => null);
    await page.keyboard.up(key);
    check(`${key} jumps`, !!up);
    await waitFor(page, (v) => v.grounded, 2000, 'landing');
  }

  // Keyboard clear of the whole route.
  await page.keyboard.press('KeyR');
  s = await snap(page);
  check('R restarts at the start with the clock at zero', s.x < 60 && s.runTicks === 0 && s.hits === 0);
  page.evaluate(() => window.__zorn.resetMaxSteps());
  const cleared = await playRoute(page, keyboardControls(page), { patient: true });
  check('keyboard clear: reached the exit with no vent hits', cleared.mode === 'cleared' && cleared.hits === 0, `${(cleared.runTicks / 60).toFixed(1)} s`);
  check('results card is shown', (await page.isVisible('#overlay')) && (await page.textContent('#card-title')) === 'Route clear', await page.textContent('#card-text'));
  check('the results card takes focus on Play again', (await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'card-button' && (await page.textContent('#card-button')) === 'Play again', (await page.evaluate(() => document.activeElement && document.activeElement.id)));
  check('no frame ran a burst of steps during the run', cleared.maxStepsInFrame <= 6, `max ${cleared.maxStepsInFrame} steps in one frame`);
  await shot(page, 'desktop-clear');

  // Replay with a fresh Jump press.
  await sleep(700);
  await page.keyboard.press('Space');
  await sleep(100);
  s = await snap(page);
  check('a fresh Jump press on the results card replays', s.mode === 'play' && s.runTicks < 30 && !(await page.isVisible('#overlay')));

  // Vent hit and recovery.
  const vent = await page.evaluate(() => window.__zorn.level.vent);
  await playRoute(page, keyboardControls(page), { patient: false, stopAt: (v) => v.x >= vent.x + 6 && v.x < vent.x + vent.w });
  s = await snap(page);
  check('walked onto the vent', s.x >= vent.x && s.x <= vent.x + vent.w, `x ${s.x.toFixed(0)}`);
  if (s.mode === 'play') {
    await shot(page, 'desktop-on-vent');
    await waitFor(page, (v) => v.mode === 'hit', 5000, 'vent hit');
  }
  const hitAt = Date.now();
  await page.keyboard.down('ArrowRight'); // direction held through the pause
  await page.keyboard.press('Space'); // jump pressed during the pause: must be discarded
  await shot(page, 'desktop-hit');
  const back = await waitFor(page, (v) => v.mode === 'play', 2000, 'control back');
  const delay = Date.now() - hitAt;
  check('control returns within about 0.65 s of the hit', delay <= 700, `${delay} ms wall clock, includes polling`);
  check('retry starts in the waiting area with the vent reset to safe', back.x >= vent.waitZone.x && back.x <= vent.waitZone.x + vent.waitZone.w + 8 && back.vent.phase === 'safe' && back.vent.t < 12, `x ${back.x.toFixed(0)}, vent ${back.vent.phase} t${back.vent.t}`);
  let airborne = false;
  let moved = false;
  for (let i = 0; i < 25; i++) {
    const v = await snap(page);
    if (!v.grounded) airborne = true;
    if (v.x > back.x + 4) moved = true;
    await sleep(8);
  }
  check('the direction still held moves the player right away', moved);
  check('the jump pressed during the pause was discarded', !airborne);
  await page.keyboard.up('ArrowRight');
  const after = await playRoute(page, keyboardControls(page), { patient: false });
  await page.keyboard.press('Space'); // straight away, with Play again focused
  const tooSoon = await snap(page);
  check('finished the route after the hit', after.mode === 'cleared' && after.hits === 1, `${after.hits} hit, ${(after.runTicks / 60).toFixed(1)} s`);
  check('Space in the first half second of the results card does not replay', tooSoon.mode === 'cleared' && (await page.isVisible('#overlay')));
  await sleep(600);

  // Focus loss: held keys are dropped and stay dropped.
  await page.click('#card-button');
  check('Play again by mouse click puts focus on the playfield', (await page.evaluate(() => document.activeElement && document.activeElement.id)) === 'game' && (await snap(page)).mode === 'play', (await page.evaluate(() => document.activeElement && document.activeElement.id)));
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('Space');
  await sleep(200);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  s = await snap(page);
  check('focus loss (dispatched blur) pauses and clears held input', s.paused && s.dir === 0 && !s.jumpHeld);
  await page.keyboard.down('ArrowRight'); // the key is still physically down: this is auto-repeat
  await page.keyboard.down('Space');
  await page.keyboard.press('KeyP');
  await sleep(150);
  await page.keyboard.down('ArrowRight');
  s = await snap(page);
  const xHeld = s.x;
  await sleep(250);
  s = await snap(page);
  check('after resuming, the still-held keys stay cleared until pressed again', !s.paused && s.dir === 0 && !s.jumpHeld && Math.abs(s.x - xHeld) < 6 && Math.abs(s.vx) < 1);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('Space');
  await page.keyboard.down('ArrowRight');
  await sleep(120);
  check('a fresh press works again', (await snap(page)).dir === 1);
  await page.keyboard.up('ArrowRight');

  // Hidden tab: no simulation while hidden, no catch-up afterwards.
  await page.keyboard.down('ArrowRight');
  await sleep(100);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const hiddenTick = (await snap(page)).tick;
  await sleep(1500);
  s = await snap(page);
  check('hidden tab (dispatched visibilitychange): paused, input cleared, nothing simulated', s.paused && s.dir === 0 && s.tick === hiddenTick);
  await page.evaluate(() => {
    window.__zorn.resetMaxSteps();
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await sleep(200);
  s = await snap(page);
  check('coming back stays paused with no catch-up steps', s.paused && s.tick === hiddenTick);
  await page.keyboard.up('ArrowRight');
  await page.click('#card-button');
  await sleep(200);
  s = await snap(page);
  check('resume after returning runs at normal pace', !s.paused && s.maxStepsInFrame <= 2 && s.tick - hiddenTick < 30, `${s.tick - hiddenTick} steps in ~200 ms, max ${s.maxStepsInFrame} per frame`);

  // A frozen main thread (long frame) must not be replayed as a burst.
  const before = (await snap(page)).tick;
  await page.evaluate(() => {
    window.__zorn.resetMaxSteps();
    const end = performance.now() + 1500;
    while (performance.now() < end);
  });
  await sleep(100);
  s = await snap(page);
  check('a 1.5 s stall is not caught up', s.tick - before < 30 && s.maxStepsInFrame <= 6, `${s.tick - before} steps after a 1.5 s stall, max ${s.maxStepsInFrame} in one frame`);

  // Browser shortcuts are left alone.
  const prevented = await page.evaluate(() => {
    const e = new KeyboardEvent('keydown', { code: 'KeyR', key: 'r', ctrlKey: true, cancelable: true, bubbles: true });
    window.dispatchEvent(e);
    return e.defaultPrevented;
  });
  check('Ctrl+R is not intercepted', prevented === false && (await snap(page)).tick > 5);

  check('desktop: no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();
}

async function phonePortrait(browser, width, height) {
  console.log(`\n== Phone portrait ${width} x ${height}, emulated multi-touch ==`);
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const log = { console: [], failed: [], responses: [] };
  watch(page, log);
  await page.goto(URL, { waitUntil: 'load' });
  await sleep(400);
  const tag = `portrait-${width}`;

  const g = await page.evaluate(() => {
    const r = (id) => {
      const b = document.getElementById(id).getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom, right: b.right };
    };
    const ta = (id) => getComputedStyle(document.getElementById(id)).touchAction;
    return {
      canvas: r('game'), left: r('pad-left'), right: r('pad-right'), jump: r('pad-jump'),
      zoneMove: r('zone-move'), zoneJump: r('zone-jump'),
      restart: r('btn-restart'), pause: r('btn-pause'), mute: r('btn-mute'), caption: r('caption'),
      vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight,
      touchAction: { body: getComputedStyle(document.body).touchAction, canvas: ta('game'), zoneMove: ta('zone-move'), zoneJump: ta('zone-jump'), buttons: ta('btn-pause'), caption: ta('caption') },
      zonePaddingBottom: getComputedStyle(document.getElementById('zone-move')).paddingBottom,
      captionText: document.getElementById('caption').textContent,
    };
  });
  check('page fits the viewport with no scrolling', g.sw <= g.vw && g.sh <= g.vh, `${g.sw}x${g.sh} in ${g.vw}x${g.vh}`);
  check('playfield spans the width at 16:9', Math.abs(g.canvas.w - g.vw) <= 1 && Math.abs(g.canvas.w / g.canvas.h - 16 / 9) < 0.01, `${g.canvas.w} x ${g.canvas.h}`);
  check('touch deck sits below the playfield, outside it', g.zoneMove.y >= g.canvas.bottom - 0.5 && g.zoneJump.y >= g.canvas.bottom - 0.5 && g.left.y > g.canvas.bottom);
  const minPad = Math.min(g.left.w, g.left.h, g.right.w, g.right.h, g.jump.w, g.jump.h);
  const minBtn = Math.min(g.restart.w, g.restart.h, g.pause.w, g.pause.h, g.mute.w, g.mute.h);
  check('LEFT, RIGHT, JUMP pads are at least 48 CSS px', minPad >= 48, `smallest side ${minPad.toFixed(0)} px`);
  check('Restart, Pause, Mute are at least 48 CSS px', minBtn >= 48, `smallest side ${minBtn.toFixed(0)} px`);
  check('pads stay inside the viewport with a bottom margin', g.jump.right <= g.vw && g.left.x >= 0 && g.left.bottom <= g.vh - 8, `bottom gap ${(g.vh - g.left.bottom).toFixed(0)} px, zone padding-bottom ${g.zonePaddingBottom}`);
  check('gesture blocking is limited to the playfield and the touch deck', g.touchAction.body === 'auto' && g.touchAction.caption === 'auto' && g.touchAction.canvas === 'none' && g.touchAction.zoneMove === 'none' && g.touchAction.zoneJump === 'none' && g.touchAction.buttons === 'manipulation', JSON.stringify(g.touchAction));
  check('captions use touch wording on a touch device', /thumb/i.test(g.captionText), g.captionText);
  await shot(page, `${tag}-start`);

  const rig = await touchRig(page);
  const L = await rig.centre('pad-left');
  const R = await rig.centre('pad-right');
  const J = await rig.centre('pad-jump');

  // Two thumbs at once, released one at a time.
  await rig.down(1, R);
  await sleep(120);
  let s = await snap(page);
  check('touch RIGHT moves right', s.dir === 1 && s.vx > 0);
  await rig.down(2, J);
  await sleep(60);
  s = await snap(page);
  check('RIGHT held + JUMP held: both active together', s.dir === 1 && s.jumpHeld && !s.grounded);
  await shot(page, `${tag}-two-thumbs`);
  await rig.up(2);
  await sleep(60);
  s = await snap(page);
  check('releasing JUMP leaves RIGHT active', s.dir === 1 && !s.jumpHeld && s.vx > 0);
  await rig.down(2, J);
  await sleep(40);
  await rig.up(1);
  await sleep(60);
  s = await snap(page);
  check('releasing RIGHT leaves JUMP active', s.dir === 0 && s.jumpHeld);
  await rig.up(2);
  await sleep(60);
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
  // Sliding off the pad vertically keeps the direction.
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
  await sleep(300);
  s = await snap(page);
  check('movement stops and stays stopped after the cancel', Math.abs(s.vx) < 1 && s.dir === 0);

  // Cancel only one of two touches. The emulation can only cancel every touch
  // at once, so a single-finger cancel is a pointercancel event dispatched for
  // that finger's pointer id.
  await page.evaluate(() => {
    window.__ids = {};
    for (const id of ['zone-move', 'zone-jump']) {
      document.getElementById(id).addEventListener('pointerdown', (e) => (window.__ids[id] = e.pointerId));
    }
    window.__cancel = (id) =>
      document.getElementById(id).dispatchEvent(new PointerEvent('pointercancel', { pointerId: window.__ids[id], pointerType: 'touch', bubbles: true }));
  });
  await rig.down(1, R);
  await rig.down(2, J);
  await sleep(60);
  await page.evaluate(() => window.__cancel('zone-move'));
  await sleep(40);
  s = await snap(page);
  check('pointercancel on the RIGHT touch only (dispatched): JUMP stays held', s.dir === 0 && s.jumpHeld);
  await rig.move(1, { x: R.x + 3, y: R.y });
  await rig.move(1, { x: L.x, y: L.y });
  await sleep(40);
  check('the cancelled touch does not come back when the finger keeps moving', (await snap(page)).dir === 0);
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
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await rig.cancelAll();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await sleep(100);
  s = await snap(page);
  check('app switch while holding RIGHT (dispatched): returns paused with nothing held', s.paused && s.dir === 0);
  await shot(page, `${tag}-paused`);
  await page.tap('#card-button');
  await sleep(250);
  s = await snap(page);
  check('after Resume the player stands still until touched again', !s.paused && s.dir === 0 && Math.abs(s.vx) < 1);

  // Top buttons by touch.
  await page.tap('#btn-pause');
  check('Pause works by touch', (await snap(page)).paused);
  await page.tap('#btn-pause');
  await page.tap('#btn-mute');
  check('Mute toggles by touch', (await snap(page)).muted === false);
  await page.tap('#btn-mute');
  await page.tap('#btn-restart');
  await sleep(60);
  s = await snap(page);
  check('Restart works by touch', s.runTicks === 0 && s.x < 60);

  // Full route with emulated thumbs, stopping to photograph the vent states.
  const controls = await touchControls(page, rig);
  const zone = await page.evaluate(() => window.__zorn.level.vent.waitZone);
  await playRoute(page, controls, { patient: true, stopAt: (v) => v.grounded && v.x >= zone.x + 14 && v.x <= zone.x + zone.w });
  await sleep(250);
  await waitFor(page, (v) => v.vent.phase === 'safe' && v.vent.t > 30, 5000, 'vent safe');
  await shot(page, `${tag}-vent-1-safe`);
  await waitFor(page, (v) => v.vent.phase === 'warn' && v.vent.t >= 6, 5000, 'vent warn early');
  await shot(page, `${tag}-vent-2-warning-early`);
  await waitFor(page, (v) => v.vent.phase === 'warn' && v.vent.t >= 30, 5000, 'vent warn late');
  await shot(page, `${tag}-vent-3-warning-late`);
  await waitFor(page, (v) => v.vent.phase === 'active' && v.vent.t >= 10, 5000, 'vent active');
  await shot(page, `${tag}-vent-4-active`);
  s = await snap(page);
  check('standing in the waiting area through a full cycle takes no hit', s.hits === 0);
  const done = await playRoute(page, controls, { patient: true });
  check('touch clear: reached the exit with no vent hits', done.mode === 'cleared' && done.hits === 0, `${(done.runTicks / 60).toFixed(1)} s`);
  await shot(page, `${tag}-clear`);
  await sleep(600); // Play again ignores presses for the first half second
  await page.tap('#card-button');
  await sleep(100);
  check('Play again works by touch', (await snap(page)).mode === 'play');

  check(`${tag}: no console errors or warnings`, log.console.length === 0, log.console.join(' | '));
  await ctx.close();
}

async function phoneLandscape(browser) {
  console.log('\n== Phone landscape 740 x 360, emulated multi-touch ==');
  const ctx = await browser.newContext({ viewport: { width: 740, height: 360 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const log = { console: [], failed: [], responses: [] };
  watch(page, log);
  await page.goto(URL, { waitUntil: 'load' });
  await sleep(400);
  const g = await page.evaluate(() => {
    const r = (id) => {
      const b = document.getElementById(id).getBoundingClientRect();
      return { x: b.x, y: b.y, w: b.width, h: b.height, bottom: b.bottom, right: b.right };
    };
    return { canvas: r('game'), left: r('pad-left'), right: r('pad-right'), jump: r('pad-jump'), pause: r('btn-pause'), vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight };
  });
  check('landscape: page fits with no scrolling', g.sw <= g.vw && g.sh <= g.vh);
  check('landscape: playfield is fully visible at 16:9', g.canvas.x >= 0 && g.canvas.right <= g.vw && g.canvas.bottom <= g.vh + 0.5 && Math.abs(g.canvas.w / g.canvas.h - 16 / 9) < 0.01, `${g.canvas.w.toFixed(0)} x ${g.canvas.h.toFixed(0)}`);
  check('landscape: pads sit beside the playfield, not over it', g.right.right <= g.canvas.x + 0.5 && g.jump.x >= g.canvas.right - 0.5);
  check('landscape: pads and buttons are at least 48 CSS px', Math.min(g.left.w, g.left.h, g.right.w, g.jump.w, g.jump.h, g.pause.w, g.pause.h) >= 48, `smallest ${Math.min(g.left.w, g.left.h, g.right.w, g.jump.w, g.jump.h, g.pause.w, g.pause.h).toFixed(0)} px`);
  const rig = await touchRig(page);
  const controls = await touchControls(page, rig);
  await shot(page, 'landscape-start');
  const done = await playRoute(page, controls, { patient: true });
  check('landscape touch clear', done.mode === 'cleared' && done.hits === 0, `${(done.runTicks / 60).toFixed(1)} s`);
  await shot(page, 'landscape-clear');
  check('landscape: no console errors or warnings', log.console.length === 0, log.console.join(' | '));
  await ctx.close();
}

(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, 'serve.mjs'), '--port', String(PORT), '--base', BASE], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (d) => String(d).includes('Press Ctrl+C') && resolve());
    server.on('exit', (code) => reject(new Error('preview server exited with code ' + code)));
  });
  const outside = await fetch(ORIGIN + '/').then((r) => r.status);
  check('server gives 404 outside the nested path, so root-relative assets would fail', outside === 404, `GET / -> ${outside}`);

  const browser = await chromium.launch();
  let crashed = null;
  try {
    await desktop(browser);
    await phonePortrait(browser, 360, 740);
    await phonePortrait(browser, 320, 568);
    await phoneLandscape(browser);
  } catch (err) {
    crashed = err;
  }
  await browser.close();
  server.kill();

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length} passed, ${failed.length} failed. Screenshots: ${path.relative(process.cwd(), OUT)}/`);
  if (crashed) console.error('\nStopped early: ' + crashed.message);
  process.exit(failed.length || crashed ? 1 : 0);
})();
