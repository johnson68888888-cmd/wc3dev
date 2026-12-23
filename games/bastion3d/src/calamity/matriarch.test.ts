// The matriarch's rules: each move lands on whom it should and no more, heroes and walls resist, what is cut off does
// not strike, and she leaves her nest only by a free way.
import { beforeEach, describe, expect, it } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { BURROW, HUNGER, JAWS, MATRIARCH, type MatriarchMove, matriarchClip } from '../data/calamity-matriarch.ts';
import { Proving, type TargetKey } from '../dev/calamity/arena-fixture.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { simStep } from '../sim/sim.ts';
import { SOL } from '../units/units.ts';
import { ARENA } from './arena.ts';
import { HUNTERS } from './calamity.ts';
import type { Matriarch, MatriarchDrill } from './matriarch.ts';
import { GROWS, HATCH, NEST } from './nest.ts';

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
const she = (): Matriarch => HUNTERS[0] as Matriarch;
const drill = (d: MatriarchDrill, target: TargetKey = 'pack'): void => field.start(d, target);
const of = (kind: string) => ARENA.omens.filter((o) => o.kind === kind);
beforeEach(() => {
  freshGame(true, 'off');
  made ??= new Proving();
  field = made;
});

describe('the matriarch', () => {
  it.each(['Bite', 'Sweep', 'Spit', 'Siphon', 'Burrow', 'Devour'] as MatriarchMove[])('lands %s', (move) => {
    drill(move);
    const seen = new Set<string>();
    run(9, () => seen.add(she().clip));
    expect(seen).toContain(move === 'Burrow' ? 'Breach' : move);
    expect(ARENA.dealt).toBeGreaterThan(MATRIARCH.dmg * 3);
  });
  it('hurts nobody before the ground shuts, and each of them once', () => {
    drill('Devour');
    until(() => of('jaws').length > 0);
    const [o] = of('jaws');
    until(() => ARENA.time > o.at + JAWS.bite - 0.1);
    expect(of('hit')).toHaveLength(0);
    run(0.3);
    const hits = of('hit');
    expect(hits.length).toBeGreaterThan(8);
    run(1.5);
    expect(of('hit').filter((h) => h.at > o.at + JAWS.bite + 0.2)).toHaveLength(0);
    expect(she().hunger).toBe(HUNGER.full);
  });
  it('drags men into the throat but no building', () => {
    drill('Devour', 'fort');
    const where = BLD.map((b) => b && [b.x, b.z]);
    until(() => of('jaws').length > 0);
    run(JAWS.bite + 0.2);
    expect(BLD.map((b) => b && [b.x, b.z])).toEqual(where);
  });
});
describe('under the ground', () => {
  it('fixes the way of her burrow before she is gone', () => {
    drill('Burrow', 'flee');
    until(() => she().clip === 'Dive' && she().t > BURROW.lock);
    const { x, z } = she().aim;
    until(() => of('breach').length > 0);
    expect(of('breach')[0].x).toBeCloseTo(x, 5);
    expect(of('breach')[0].z).toBeCloseTo(z, 5);
  });
  it('holds a hero only for a moment and spares his place', () => {
    drill('Burrow', 'hero');
    until(() => of('breach').length > 0);
    const [hero] = SOL;
    const [x, z] = [hero.x, hero.z];
    run(1);
    expect(Math.hypot(hero.x - x, hero.z - z)).toBeLessThan(BURROW.push / 2 + 0.6);
    expect(hero.alive).toBe(true);
  });
});
describe('what is cut short', () => {
  it('bites nobody with the ground once she is dead', () => {
    drill('Devour');
    until(() => of('jaws').length > 0);
    run(1);
    she().fall();
    run(2);
    expect(ARENA.dealt).toBe(0);
    expect(of('jaws')[0].cut).toBeDefined();
  });
  it('stops drinking when she is broken off', () => {
    drill('broken');
    until(() => she().clip === 'Stagger');
    const { dealt } = ARENA;
    run(matriarchClip('Stagger').seconds - 0.2);
    expect(ARENA.dealt).toBe(dealt);
  });
  it('fights an army to an end', () => {
    drill('free', 'army');
    run(25);
    expect(ARENA.dealt).toBeGreaterThan(MATRIARCH.dmg * 10);
    expect(she().hp).toBeLessThan(MATRIARCH.hp);
  });
});
describe('her nest', () => {
  it('has her groping under the hatch and lying before it once she is out', () => {
    drill('birth');
    run(GROWS / 2);
    expect(she().clip).toBe('Brood');
    until(() => she().clip === 'Birth');
    run(matriarchClip('Birth').seconds + 0.1);
    expect(she().clip).not.toBe('Birth');
    expect(she().x - NEST.x).toBeGreaterThan(HATCH + 10);
  });
  it('lets her out when grown', () => {
    drill('birth');
    run(GROWS - 0.2);
    expect(NEST.state).toBe('grow');
    run(4);
    expect(she().x - NEST.x).toBeGreaterThan(NEST.mouth);
  });
  it('keeps her while walls stand in the way', () => {
    drill('birth');
    field.bar();
    run(GROWS + 4);
    expect(NEST.state).toBe('wait');
    const { x } = she();
    run(1);
    expect(she().x).toBe(x);
    field.bar();
    run(0.1);
    expect(NEST.state).toBe('out');
  });
  it('is empty once called off', () => {
    drill('birth');
    run(2);
    field.callOffBirth();
    run(GROWS);
    expect(HUNTERS).toHaveLength(0);
    expect(NEST.state).toBe('off');
  });
});
