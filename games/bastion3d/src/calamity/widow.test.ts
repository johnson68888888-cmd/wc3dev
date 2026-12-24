// The widow's rules: every move of both forms lands, the shadow is safe until her fingers snap, her retinue fights and
// dies with her, her pact is spent once and heals her, and she wakes once with her wounds.

import { beforeEach, describe, expect, it } from 'vitest';
import { CRIMSON_NATURE, type CrimsonMove } from '../data/calamity-crimson.ts';
import { NATURES } from '../data/calamity-natures.ts';
import { WALTZ } from '../data/calamity-waltz.ts';
import { BLOOD_PACT, PALE_NATURE, SUMMON, VIGIL, WIDOW, type WidowMove } from '../data/calamity-widow.ts';
import { Proving, type TargetKey } from '../dev/calamity/arena-fixture.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { simStep } from '../sim/sim.ts';
import { SOL } from '../units/units.ts';
import { Z } from '../zombies/zombies.ts';
import { ARENA } from './arena.ts';

import { isOurs } from './host.ts';
import { worldX, worldZ } from './lens.ts';
import { PACTS } from './marks.ts';
import { GROWS } from './nest.ts';
import { airOf, manOf, preyNear } from './prey.ts';
import { HUNTERS } from './roll.ts';
import { stilled } from './stilled.ts';
import type { PaleWidow } from './widow.ts';
import { callIn } from './widow-kit.ts';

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
const she = (): PaleWidow => HUNTERS[0] as PaleWidow;
const drill = (d: string, target: TargetKey = 'pack', id: 'V12' | 'V13' = 'V12'): void => field.start(d, target, id);
const of = (kind: string) => ARENA.omens.filter((o) => o.kind === kind);
beforeEach(() => {
  freshGame(true, 'off');
  made ??= new Proving();
  field = made;
  PACTS.clear();
});

describe('the pale widow', () => {
  const pale: WidowMove[] = ['Talons', 'Shower', 'Banquet'];
  const crimson: CrimsonMove[] = ['Rip', 'Lance', 'Swarm', 'Puppets', 'Banquet'];
  it.each([...pale.map((m) => ['V12', m] as const), ...crimson.map((m) => ['V13', m] as const)])(
    'lands a move of %s: %s',
    (id, move) => {
      drill(move, 'pack', id);
      const seen = new Set<string>();
      run(7, () => seen.add(she().clip));
      expect(seen).toContain(move);
      expect(ARENA.dealt).toBeGreaterThan(WIDOW.dmg);
    },
  );
  it('holds and opens only those who are on her floor when time stops', () => {
    drill('Banquet', 'pack', 'V13');
    until(() => she().clip === 'Banquet' && she().t > WALTZ.lays);
    const [o] = of('waltz');
    const men = SOL.filter((s) => s.alive);
    // one of them gets away in time
    const [gone] = men;
    const whole = gone.hp;
    until(() => she().t > WALTZ.stops - 0.1);
    gone.x = gone.px = worldX(o.x) + WALTZ.r + 8;
    until(() => she().t > WALTZ.ends);
    expect(ARENA.dealt).toBe(0);
    const held = stilled();
    expect(SOL.filter((s) => held?.(s)).length).toBeGreaterThan(3);
    expect(held?.(gone)).toBe(false);
    // the snap of her fingers cuts everyone many times and kill nobody; the end does
    until(() => she().t > WALTZ.runs - 0.05);
    expect(ARENA.dealt).toBeGreaterThan(0);
    expect(ARENA.felled).toBe(0);
    until(() => of('encore').length > 0);
    expect(ARENA.dealt).toBeGreaterThan(WIDOW.dmg * 4);
    expect(gone.hp).toBe(whole);
  });
  it('cannot be stopped in her dance by wounds', () => {
    drill('Banquet', 'pack', 'V13');
    until(() => she().clip === 'Banquet' && she().t > WALTZ.dances);
    she().take(she().nature.hp * 0.2);
    run(0.2);
    expect(she().clip).toBe('Banquet');
    until(() => of('encore').length > 0);
    expect(ARENA.dealt).toBeGreaterThan(0);
  });
  it('hurts nobody under the court before it lands, and nobody who has left its shadow', () => {
    drill('Banquet');
    until(() => of('vigil').length > 0);
    const [o] = of('vigil');
    until(() => ARENA.time - o.at > VIGIL.snap);
    expect(ARENA.dealt).toBe(0);
    for (const s of SOL) if (s.alive) s.x = s.px = o.x + VIGIL.wave + 6;
    run(1.2);
    expect(ARENA.dealt).toBe(0);
  });
});
describe('her blood', () => {
  it('drops nothing when she falls before her fingers snap', () => {
    drill('Banquet');
    until(() => of('vigil').length > 0);
    she().fall();
    run(2.6);
    expect(ARENA.dealt).toBe(0);
  });
  it('calls in a full pact once and drinks of it', () => {
    drill('idle', 'pack');
    field.start('Talons', 'one', 'V12');
    const m = she();
    m.hp = 1000;
    const [p] = preyNear(m.x, m.z, 60);
    for (let k = 0; k < BLOOD_PACT.full; k++) PACTS.add(p);
    callIn(m, [p]);
    expect(ARENA.dealt).toBeGreaterThan(0);
    expect(m.hp).toBeCloseTo(1000 + ARENA.dealt * BLOOD_PACT.heals, 3);
    callIn(m, [p]);
    expect(of('bloom')).toHaveLength(1);
  });
  it('lifts whom her threads hold, and lets them down again', () => {
    drill('Puppets', 'pack', 'V13');
    until(() => she().drinks.length > 0);
    const [p] = she().drinks;
    const man = manOf(p);
    if (!man) throw Error('nobody');
    run(0.6);
    expect(airOf(man, ARENA.time)).toBeGreaterThan(0.3);
    until(() => !she().drinks.length);
    run(1.5);
    expect(airOf(man, ARENA.time)).toBe(0);
  });
  it('scatters into bats and is somewhere else', () => {
    drill('Swap');
    until(() => she().clip === 'Swap');
    const { x, z } = she();
    until(() => she().clip === 'Swap' && she().buried);
    until(() => she().clip !== 'Swap');
    expect(Math.hypot(she().x - x, she().z - z)).toBeGreaterThan(8);
  });
});
describe('her retinue', () => {
  it('rises, fights, can be struck and goes when its time is up', () => {
    drill('Summon');
    until(() => she().retinue.servants.length === 3);
    expect(
      she()
        .retinue.servants.map((s) => s.id)
        .sort(),
    ).toEqual(['R21', 'R22', 'R25']);
    run(6);
    expect(ARENA.dealt).toBeGreaterThan(0);
    const [guard] = she().retinue.servants;
    const before = guard.hp;
    const row = Array.from({ length: Z.n }, (_, i) => i).filter(
      (i) => isOurs(i) && Math.hypot(Z.x[i] - worldX(guard.x), Z.z[i] - worldZ(guard.z)) < 0.6,
    );
    expect(row).toHaveLength(1);
    Z.hp[row[0]] -= 500;
    run(DT * 2);
    expect(guard.hp).toBeLessThan(before - 400);
    she().drill = 'idle';
    run(SUMMON.lasts);
    expect(she().retinue.servants).toHaveLength(0);
  });
  it('keeps the one in whose coffin was broken before its lid fell', () => {
    drill('Summon');
    until(() => she().retinue.coffins.length === 3);
    she().drill = 'idle';
    she().retinue.coffins[1].hp = 0;
    run(2);
    expect(
      she()
        .retinue.servants.map((s) => s.id)
        .sort(),
    ).toEqual(['R21', 'R22']);
  });
});
describe('each of her retinue', () => {
  it('each of the three shows his own skill', () => {
    drill('Summon', 'army');
    const seen = new Set<string>();
    until(() => she().retinue.servants.length === 3);
    she().drill = 'idle';
    run(12, () => {
      for (const s of she().retinue.servants) if (s.clip === 'Feat') seen.add(s.id);
    });
    expect([...seen].sort()).toEqual(['R21', 'R22', 'R25']);
  });
  it('steps out of her train', () => {
    drill('Summon');
    until(() => she().retinue.servants.length === 3 && she().clip !== 'Summon');
    const [s] = she().retinue.servants;
    she().drill = 'idle';
    until(() => !s.buried);
    Object.assign(s, { x: she().x - Math.sin(she().yaw) * 3, z: she().z - Math.cos(she().yaw) * 3 });
    run(1.2);
    expect(Math.hypot(s.x - she().x, s.z - she().z)).toBeGreaterThan(4.5);
  });
  it('ends with her, but outlives her waking', () => {
    drill('Summon');
    until(() => she().retinue.servants.length === 3);
    she().drill = 'idle';
    she().awaken();
    until(() => she().awake && she().still);
    expect(she().retinue.servants.length).toBeGreaterThan(0);
    she().fall();
    run(3.2);
    expect(she().retinue.servants).toHaveLength(0);
  });
});
describe('her coming and her waking', () => {
  it.each(['V12', 'V13'] as const)('comes down the stairs in white between two guards: %s', (id) => {
    drill('birth', 'army', id);
    run(GROWS - 0.2);
    expect(she().retinue.servants.map((s) => s.clip)).toEqual(['Kneel', 'Kneel']);
    until(() => she().clip === 'Birth');
    expect(she().nature).toBe(PALE_NATURE);
    until(() => she().drill === 'free');
    expect(she().retinue.servants.every((s) => !s.post)).toBe(true);
  });
  it('fights an army to an end and wakes in it with her wounds', () => {
    drill('free', 'army');
    const seen = new Set<string>();
    run(6, () => seen.add(she().clip));
    expect(seen).not.toContain('Redden');
    she().take(WIDOW.hp * (1 - WIDOW.wakes));
    run(30, () => seen.add(she().clip));
    expect(seen).toContain('Redden');
    expect(seen).toContain('Unfurl');
    expect(she().nature).toBe(CRIMSON_NATURE);
    expect(she().hp).toBeLessThan(WIDOW.hp * 0.8);
    expect(ARENA.felled).toBeGreaterThan(10);
  });
});
it('no great move of a calamity can be broken off', () => {
  for (const { moves, frail, broken } of Object.values(NATURES)) {
    const longest = Math.max(...Object.values(moves).map((m) => m.wait));
    for (const key of [...frail, broken.move]) expect(moves[key]?.wait).toBeLessThan(longest);
    expect(frail).toContain(broken.move);
  }
});
