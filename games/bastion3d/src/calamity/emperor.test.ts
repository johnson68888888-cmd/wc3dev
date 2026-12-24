// The bone emperor's rules: each move lands on whom it should and once, the count on the bones is spent, buildings stay
// where they are, what is cut off does not strike, and he leaves the citadel only by a free way.
import { beforeEach, describe, expect, it } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { CAGE, EMPEROR, type EmperorMove, KNELL_WAVE, UPROOT } from '../data/calamity-emperor.ts';
import { Proving, type TargetKey } from '../dev/calamity/arena-fixture.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { simStep } from '../sim/sim.ts';
import { SOL } from '../units/units.ts';
import { ARENA } from './arena.ts';
import type { Calamity } from './calamity.ts';
import { TOLLS } from './marks.ts';
import { GROWS, NEST } from './nest.ts';
import { HUNTERS } from './roll.ts';

const DT = 1 / 30;
let made: Proving | undefined;
let field: Proving;
const run = (seconds: number, watch: () => void = () => {}): void => {
  for (let t = 0; t < seconds; t += DT) {
    simStep(DT);
    watch();
  }
};
const until = (done: () => boolean, limit = 20): void => {
  for (let t = 0; t < limit && !done(); t += DT) simStep(DT);
  expect(done()).toBe(true);
};
const he = (): Calamity => HUNTERS[0];
const drill = (d: string, target: TargetKey = 'pack'): void => field.start(d, target, 'K24');
const of = (kind: string) => ARENA.omens.filter((o) => o.kind === kind);
beforeEach(() => {
  freshGame(true, 'off');
  made ??= new Proving();
  field = made;
});

describe('the bone emperor', () => {
  it.each(['Decree', 'Rake', 'Cage', 'Knell', 'Uproot'] as EmperorMove[])('lands %s', (move) => {
    drill(move);
    const seen = new Set<string>();
    run(6, () => seen.add(he().clip));
    expect(seen).toContain(move);
    expect(ARENA.dealt).toBeGreaterThan(EMPEROR.dmg);
  });
  it('breaks a bone on the fourth blow and starts the count again', () => {
    drill('Decree', 'one');
    let most = 0;
    until(() => {
      for (const m of TOLLS.all()) most = Math.max(most, m.n);
      return of('toll').length > 0;
    }, 30);
    expect(most).toBe(3);
    expect(TOLLS.all()).toHaveLength(0);
  });
  it('hurts nobody before the fist shuts', () => {
    drill('Cage');
    until(() => of('cage').length > 0);
    run(CAGE.shuts - 0.1);
    expect(ARENA.dealt).toBe(0);
    run(0.25);
    expect(of('hit').length).toBeGreaterThan(8);
  });
  it('strikes everybody on the slab twice and moves no building', () => {
    drill('Uproot', 'fort');
    const where = BLD.map((b) => b && [b.x, b.z]);
    until(() => of('uproot').length > 0);
    run(UPROOT.heave + 0.1);
    const { dealt } = ARENA;
    expect(dealt).toBeGreaterThan(0);
    run(UPROOT.slam - UPROOT.heave);
    expect(ARENA.dealt).toBeGreaterThan(dealt + EMPEROR.dmg * UPROOT.wall);
    expect(BLD.map((b) => b && [b.x, b.z])).toEqual(where);
  });
  it('fights an army to an end', () => {
    drill('free', 'army');
    const seen = new Set<string>();
    run(25, () => seen.add(he().clip));
    expect(seen.size).toBeGreaterThan(4);
    expect(ARENA.dealt).toBeGreaterThan(EMPEROR.dmg * 10);
    expect(he().hp).toBeLessThan(EMPEROR.hp);
  });
});
describe('the second wave', () => {
  it('bursts the fist once it has held them, and not if he falls first', () => {
    drill('Cage');
    until(() => of('cage').length > 0);
    run(CAGE.lasts - 0.1);
    const { dealt } = ARENA;
    run(0.3);
    expect(ARENA.dealt).toBeGreaterThan(dealt);
    drill('Cage');
    until(() => of('cage').length > 0);
    run(CAGE.shuts + 0.2);
    const held = ARENA.dealt;
    he().fall();
    run(1.5);
    expect(ARENA.dealt).toBe(held);
  });
  it('sends the toll round nobody who stands behind him', () => {
    expect(KNELL_WAVE.r).toBeLessThan(KNELL_WAVE.ahead);
  });
});
describe('what is cut short', () => {
  it('throws no ground once he is dead', () => {
    drill('Uproot');
    until(() => of('uproot').length > 0);
    run(1);
    he().fall();
    run(3);
    expect(ARENA.dealt).toBe(0);
    expect(of('uproot')[0].cut).toBeDefined();
  });
  it('lets go when he is broken off', () => {
    drill('broken');
    until(() => he().clip === 'Stagger');
    run(1.5);
    expect(ARENA.dealt).toBe(0);
  });
});
describe('the citadel', () => {
  it('lets him out by the gate and no other way', () => {
    drill('birth');
    run(GROWS - 0.2);
    expect(NEST.state).toBe('grow');
    field.bar();
    run(2);
    expect(NEST.state).toBe('wait');
    field.bar();
    run(7);
    expect(he().drill).toBe('free');
    expect(he().x - NEST.x).toBeGreaterThan(NEST.mouth);
    expect(SOL.some((s) => s.alive)).toBe(true);
  });
});
