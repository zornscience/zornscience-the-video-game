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
    lines.push('ZornScience Level 1: measured at 60 Hz');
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

    const full = measureJump(TUNE, Infinity).apex;
    const top = (id: string): number => LEVEL.floorY - solidById(LEVEL, id).y;
    const between = (name: string, fromId: string, toId: string) => {
      const from = solidById(LEVEL, fromId);
      const to = solidById(LEVEL, toId);
      return { name, gap: to.x - (from.x + from.w), rise: from.y - to.y };
    };

    lines.push('');
    lines.push('Required and optional jumps in Level 1');
    lines.push('  jump                         rise px   gap px   spare height px   standing reach px   spare reach px');
    const required = [
      { name: 'floor to stool', gap: 0, rise: top('S1') },
      { name: 'floor to table', gap: 0, rise: top('T1') },
      { name: 'floor to counter', gap: 0, rise: top('C1') },
      between('stool to table (S2-T2)', 'S2', 'T2'),
      between('table to table over vent', 'T3', 'T4'),
      between('table to ledge (T4-SH1)*', 'T4', 'SH1'),
      between('table to ledge (T5-SH2)*', 'T5', 'SH2'),
      between('counter to ledge (C1-SH3)*', 'C1', 'SH3'),
      between('ledge to ledge (SH3-SH4)*', 'SH3', 'SH4'),
      between('ledge to ledge (SH4-SH5)*', 'SH4', 'SH5'),
      between('table to ledge (T8-SH6)*', 'T8', 'SH6'),
    ];
    for (const j of required) {
      const standing = measureReach(TUNE, j.rise, 'standing');
      lines.push(
        `  ${j.name.padEnd(27)}  ${String(j.rise).padStart(5)}   ${String(j.gap).padStart(6)}   ${f(full - j.rise).padStart(12)}   ${String(standing).padStart(14)}   ${String(standing - j.gap).padStart(12)}`,
      );
      expect(standing).toBeGreaterThanOrEqual(j.gap);
    }
    lines.push('  * optional detour');
    const sh1 = solidById(LEVEL, 'SH1');
    const headroom = LEVEL.floorY - (sh1.y + sh1.h) - TUNE.playerHeight;
    const bonked = measureBonkedJump(TUNE, headroom);
    lines.push('');
    lines.push(`Under a 5-tile ledge: headroom ${headroom} px. A full jump is stopped at ${f(bonked.apex)} px (air time ${f(bonked.airTime, 3)} s); a cart is ${TUNE.projectorHeight} px tall.`);
    lines.push(`Vent plumes: ${LEVEL.vents.map((v) => `${v.id} ${v.plumeHeight}`).join(', ')} px against a ${f(full)} px full jump, so vents are waited out.`);
    lines.push(`Cart: warning ${TUNE.projectorWarn} s, charge ${TUNE.projectorChargeSpeed} px/s, recovery ${TUNE.projectorRecover} s, body ${TUNE.projectorWidth} x ${TUNE.projectorHeight} px.`);
    lines.push('');
    console.log(lines.join('\n'));

    expect(full).toBeGreaterThan(67);
    expect(reach.get('0:running')!).toBeGreaterThan(reach.get('0:standing')!);
    expect(reach.get('48:standing')!).toBeGreaterThan(0);
  });
});
