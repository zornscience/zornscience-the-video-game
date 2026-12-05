// Prints the jump table from the real simulation. Run with `npm run measure`.
import { describe, expect, it } from 'vitest';
import { LEVEL, solidById } from '../src/level';
import { measureBonkedJump, measureJump, measureReach, type Takeoff } from '../src/measure';
import { TUNE, frames, gravity, jumpSpeed } from '../src/tunables';

const f = (n: number, d = 1): string => n.toFixed(d);

describe('measured movement (60 Hz simulation)', () => {
  it('prints the jump table', () => {
    const lines: string[] = [];
    lines.push('');
    lines.push('ZornScience movement test: measured at 60 Hz');
    lines.push(`gravity ${f(gravity(TUNE))} px/s^2, launch ${f(jumpSpeed(TUNE))} px/s, top speed ${TUNE.maxSpeed} px/s`);
    lines.push(
      `coyote ${frames(TUNE.coyoteTime)} steps (${f((frames(TUNE.coyoteTime) / 60) * 1000, 0)} ms), ` +
        `buffer ${frames(TUNE.jumpBuffer)} steps (${f((frames(TUNE.jumpBuffer) / 60) * 1000, 0)} ms)`,
    );
    lines.push('');
    lines.push('Jump height by how long the button is held');
    lines.push('  hold (steps / ms)   apex px   time to apex s   air time s');
    for (const hold of [1, 3, 4, 5, 6, 8, 10, 12, Infinity]) {
      const j = measureJump(TUNE, hold);
      const label = hold === Infinity ? 'full hold' : `${hold} / ${f((hold / 60) * 1000, 0)}`;
      lines.push(`  ${label.padEnd(18)}  ${f(j.apex).padStart(6)}   ${f(j.timeToApex, 3).padStart(8)}        ${f(j.airTime, 3)}`);
    }

    lines.push('');
    lines.push('Widest gap that still lands, by how far the landing is above the takeoff');
    lines.push('  rise px   standing   running (jump at lip)   running (last step on ledge)');
    const takeoffs: Takeoff[] = ['standing', 'running', 'runningLate'];
    const reach = new Map<string, number>();
    for (const rise of [0, 16, 32, 48, 64]) {
      const r = takeoffs.map((t) => measureReach(TUNE, rise, t));
      takeoffs.forEach((t, i) => reach.set(`${rise}:${t}`, r[i]!));
      lines.push(`  ${String(rise).padStart(5)}     ${String(r[0]).padStart(5)}      ${String(r[1]).padStart(8)}                ${String(r[2]).padStart(8)}`);
    }

    const stool = solidById(LEVEL, 'stool');
    const table = solidById(LEVEL, 'table');
    const crate = solidById(LEVEL, 'crate');
    const counter = solidById(LEVEL, 'counter');
    const shelf = solidById(LEVEL, 'shelf');
    const ceiling = solidById(LEVEL, 'low-ceiling');
    const headroom = LEVEL.floorY - (ceiling.y + ceiling.h) - TUNE.playerHeight;
    const full = measureJump(TUNE, Infinity).apex;
    const bonked = measureBonkedJump(TUNE, headroom);

    lines.push('');
    lines.push('Required jumps on the route');
    lines.push('  jump                rise px   gap px   spare height px   standing reach px   spare reach px');
    const required = [
      { name: 'floor to stool', gap: 0, rise: stool.h },
      { name: 'stool to table', gap: table.x - (stool.x + stool.w), rise: table.h - stool.h },
      { name: 'floor to table', gap: 0, rise: table.h },
      { name: 'floor to crate', gap: 0, rise: crate.h },
      { name: 'floor to counter', gap: 0, rise: counter.h },
      { name: 'counter to shelf', gap: shelf.x - (counter.x + counter.w), rise: shelf.h - counter.h },
    ];
    for (const j of required) {
      const standing = measureReach(TUNE, j.rise, 'standing');
      lines.push(
        `  ${j.name.padEnd(18)}  ${String(j.rise).padStart(5)}   ${String(j.gap).padStart(6)}   ${f(full - j.rise).padStart(12)}   ${String(standing).padStart(14)}   ${String(standing - j.gap).padStart(12)}`,
      );
      expect(standing).toBeGreaterThanOrEqual(j.gap);
    }
    lines.push('');
    lines.push(`Low ceiling: headroom ${headroom} px. A full jump is stopped at ${f(bonked.apex)} px (air time ${f(bonked.airTime, 3)} s); the crate is ${crate.h} px.`);
    lines.push(`Vent plume: ${LEVEL.vent.plumeHeight} px tall against a ${f(full)} px full jump, so it is waited out.`);
    lines.push('');
    console.log(lines.join('\n'));

    expect(full).toBeGreaterThan(67);
    expect(reach.get('0:running')!).toBeGreaterThan(reach.get('0:standing')!);
    expect(reach.get('48:standing')!).toBeGreaterThan(0);
  });
});
