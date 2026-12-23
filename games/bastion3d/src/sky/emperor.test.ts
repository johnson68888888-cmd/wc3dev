// The boss of the sky forge: every great move of both forms lands, the first form turns into the second and never
// back while it lives, and the sleeper waits to be woken.
import { beforeEach, describe, expect, it } from 'vitest';
import { END, type FormId, INVERT, MOVES, TURNS } from '../data/sky-boss.ts';
import { UNIT, unitClip } from '../data/sky-units.ts';
import { Range } from '../dev/sky/range-fixture.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { simStep } from '../sim/sim.ts';
import { aloft } from '../zombies/aloft.ts';
import { Z } from '../zombies/zombies.ts';
import type { SkyDrill } from './drills.ts';
import { Emperor } from './emperor.ts';
import { FIGHTERS } from './roster.ts';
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
const lord = (): Emperor => {
  const f = FIGHTERS[0];
  if (!(f instanceof Emperor)) throw Error('No emperor on the stage');
  return f;
};
beforeEach(() => {
  freshGame(true, 'off');
  // one only: each adds its rules to those before it
  made ??= new Range();
  range = made;
  range.clear();
});
const all = (Object.keys(MOVES) as FormId[]).flatMap((form) =>
  MOVES[form].map((m, k) => [form, m.name, m.clip, `move${k + 1}` as SkyDrill] as const),
);

describe('the emperor', () => {
  it.each(all)('%s lands %s', (form, _name, clip, drill) => {
    range.drill(form, drill, 'pack');
    const seen = new Set<string>();
    run(11, () => seen.add(lord().clip));
    expect(seen).toContain(clip);
    expect(WAR.dealt).toBeGreaterThan(UNIT[form].dmg * 8);
    expect(Number.isFinite(lord().x + lord().z + lord().yaw)).toBe(true);
  });
  it.each(['J2', 'J3'] as const)('%s strikes with either hand', (form) => {
    range.drill(form, 'blow', 'pack');
    const seen = new Set<string>();
    run(7, () => seen.add(lord().clip));
    expect([...seen]).toEqual(expect.arrayContaining(['Attack', 'AttackL']));
    expect(WAR.dealt).toBeGreaterThan(UNIT[form].dmg * 3);
  });
  it('opens his heart at every third blow', () => {
    range.drill('J2', 'blow', 'pack');
    let chains = 0;
    run(12, () => {
      chains = Math.max(chains, WAR.notes.filter((n) => n.kind === 'chain').length);
    });
    expect(chains).toBeGreaterThan(0);
  });
});
describe('the wings of the second form', () => {
  it('lights one with every great move, and spends all four on the next', () => {
    range.drill('J3', 'move1', 'pack');
    const f = lord();
    f.charge = 3;
    let falls = 0;
    let was = '';
    let top = 0;
    run(12, () => {
      if (f.clip === 'Dive' && was !== 'Dive') falls++;
      was = f.clip;
      top = Math.max(top, f.charge);
      if (f.full) expect(f.charge).toBe(0);
    });
    expect(top).toBe(4);
    expect(falls).toBeGreaterThan(1);
  });
  it('takes the crowd off the ground and puts it back', () => {
    range.drill('J3', 'move3', 'pack');
    const f = lord();
    let high = 0;
    const highest = () => Math.max(0, ...Array.from({ length: Z.n }, (_, i) => aloft(Z.id[i])));
    run(9, () => {
      const now = highest();
      high = Math.max(high, now);
      if (f.clip === 'Invert' && f.t > INVERT.down + 0.15) expect(now).toBe(0);
    });
    expect(high).toBeGreaterThan(4);
    range.clear();
    expect(highest()).toBe(0);
  });
});
describe('the emperor in the whole fight', () => {
  it('always lives to see his second form, however hard the last blow of the first', () => {
    range.drill('J2', 'free', 'one');
    const f = lord();
    f.take(1e9);
    expect(f.clip).toBe('Ascend');
    run(unitClip('J2', 'Ascend').seconds + 0.2);
    expect(f.form).toBe('J3');
    expect(f.hp).toBe(UNIT.J3.hp);
  });
  it('turns into his second form, whole again, and cannot be hurt meanwhile', () => {
    range.drill('J2', 'free', 'one');
    const f = lord();
    f.take(UNIT.J2.hp * (1 - TURNS) + 1);
    expect(f.clip).toBe('Ascend');
    f.take(1e6);
    run(unitClip('J2', 'Ascend').seconds + 0.2);
    expect(f.form).toBe('J3');
    expect(f.clip).toBe('Born');
    expect(f.hp).toBe(UNIT.J3.hp);
    run(4);
    f.take(1e6);
    expect(f.down).toBe(true);
    run(unitClip('J3', 'Death').seconds + 5.5);
    expect(f.form).toBe('J2');
  });
  it('fights the whole fight against the horde: both forms, one after the other', () => {
    range.bosses(true);
    const forms = new Set<string>();
    run(50, () => {
      forms.add(lord().form);
      expect(Z.n).toBeLessThanOrEqual(200);
    });
    expect([...forms]).toEqual(['J2', 'J3']);
    expect(WAR.felled).toBeGreaterThan(40);
  });
});
describe('the emperor between two fights', () => {
  it('holds everything still under the last night', () => {
    range.drill('J3', 'move4', 'walk');
    run(1);
    let went = 0;
    let old = new Map<number, number>();
    run(9, () => {
      const f = lord();
      const now = new Map(Array.from({ length: Z.n }, (_, i) => [Z.id[i], Z.x[i]]));
      if (f.clip === 'End' && f.t > END.still + 0.1 && f.t < END.press - 0.05)
        for (const [id, x] of now) if (Math.hypot(x - f.focus.x) < 8) went += Math.abs(x - (old.get(id) ?? x));
      old = now;
    });
    expect(went).toBeLessThan(0.5);
  });
  it('sleeps before the shrine until he is woken', () => {
    range.sleeper();
    run(9);
    expect(lord().clip).toBe('Sleep');
    range.rouse();
    run(2);
    expect(lord().clip).toBe('Wake');
    run(6);
    expect(lord().clip).toBe('Idle');
  });
});
