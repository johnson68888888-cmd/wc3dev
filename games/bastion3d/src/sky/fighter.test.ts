// The forge's machines in the fight: every blow and skill lands, the horde can bring them down, the healer mends, and
// the hive sends its machines out.
import { beforeEach, describe, expect, it } from 'vitest';
import { UNIT, UNIT_IDS, unitClip } from '../data/sky-units.ts';
import { Range } from '../dev/sky/range-fixture.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { simStep } from '../sim/sim.ts';
import { FIGHTERS } from './decoy.ts';
import { TOWERS } from './forge.ts';
import { WAR } from './war.ts';

const DT = 1 / 30;
let made: Range | undefined;
let range: Range;
const run = (seconds: number, watch: () => void = () => {}): void => {
  for (let t = 0; t < seconds; t += DT) {
    simStep(DT);
    watch();
  }
};
beforeEach(() => {
  freshGame(true, 'off');
  // one only: each adds its rules to those before it
  made ??= new Range();
  range = made;
  range.clear();
});

describe('machines', () => {
  it.each(UNIT_IDS)('%s strikes', (id) => {
    range.drill(id, 'blow', 'pack');
    run(9);
    if (id === 'U04') expect(WAR.mended).toBeGreaterThan(100);
    else expect(WAR.dealt).toBeGreaterThan(UNIT[id].dmg * 2);
  });
  it.each(UNIT_IDS)('%s casts its skill on the crowd', (id) => {
    range.drill(id, 'skill', 'pack');
    const kinds = new Set<string>();
    run(7, () => {
      for (const n of WAR.notes) kinds.add(n.kind);
    });
    expect(WAR.dealt).toBeGreaterThan(UNIT[id].dmg * 4);
    expect(kinds.size).toBeGreaterThan(0);
    for (const f of FIGHTERS) expect(Number.isFinite(f.x + f.z + f.yaw + f.hp)).toBe(true);
  });
  it.each(UNIT_IDS.filter((id) => id !== 'U02'))('%s is found and hurt by the horde', (id) => {
    range.drill(id, 'free', 'horde');
    const f = FIGHTERS[0];
    f.drill = 'idle';
    run(24);
    expect(f.hp).toBeLessThan(UNIT[id].hp);
  });
  it('falls, and stands up again', () => {
    range.drill('U01', 'free', 'one');
    const f = FIGHTERS[0];
    f.take(1e5);
    expect(f.down).toBe(true);
    run(unitClip('U01', 'Death').seconds + 5.5);
    expect(f.down).toBe(false);
    expect(f.hp).toBe(UNIT.U01.hp);
  });
  it('goes to war as a whole, towers behind the eight and the emperor before them', () => {
    range.war([], 'on');
    run(14);
    expect(TOWERS).toHaveLength(10);
    expect(FIGHTERS).toHaveLength(9);
    expect(WAR.felled).toBeGreaterThan(20);
    expect(TOWERS.some((t) => t.shots > 0)).toBe(true);
  });
  it('beats the horde as a company', () => {
    range.company(true);
    run(20);
    expect(WAR.felled).toBeGreaterThan(40);
    expect(FIGHTERS.filter((f) => !f.down).length).toBeGreaterThan(5);
  });
});
