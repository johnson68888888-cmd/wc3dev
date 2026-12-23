// The fallen emperor's rules: each move lands, the seam is safe when the panes fall, his stone fills and empties, he
// wakes once with his wounds, and he leaves the crystal only by a free way.
import { beforeEach, describe, expect, it } from 'vitest';
import { CLEAVE, ECLIPSE, type EclipseMove, FACETS, QUILLS, STAR_STEP, SUNDER } from '../data/calamity-eclipse.ts';
import { FLASH, SUNFALL, type SunMove } from '../data/calamity-sun.ts';
import { Proving, type TargetKey } from '../dev/calamity/arena-fixture.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { simStep } from '../sim/sim.ts';
import { SOL } from '../units/units.ts';
import { ARENA } from './arena.ts';
import { HUNTERS } from './calamity.ts';
import type { FallenEmperor } from './eclipse.ts';
import { quillLane } from './eclipse-acts.ts';
import { GROWS, NEST } from './nest.ts';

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
const he = (): FallenEmperor => HUNTERS[0] as FallenEmperor;
const drill = (d: string, target: TargetKey = 'pack', id: 'N01' | 'N02' = 'N01'): void => field.start(d, target, id);
const of = (kind: string) => ARENA.omens.filter((o) => o.kind === kind);
/** Metres to the side of the line ahead of him. */
const aside = (p: { x: number; z: number }): number =>
  Math.abs((p.x - he().x) * Math.cos(he().yaw) - (p.z - he().z) * Math.sin(he().yaw));
beforeEach(() => {
  freshGame(true, 'off');
  made ??= new Proving();
  field = made;
});

describe('the fallen emperor', () => {
  const moves: EclipseMove[] = ['Cleave', 'Rift', 'Quills', 'Starfall', 'Sunder'];
  const suns: SunMove[] = ['Reap', 'Pyre', 'Blades', 'Flash', 'Fall'];
  const all = [...moves.map((m) => ['N01', m] as const), ...suns.map((m) => ['N02', m] as const)];
  it.each(all)('lands a move of %s: %s', (id, move) => {
    drill(move, 'pack', id);

    const seen = new Set<string>();
    run(6, () => seen.add(he().clip));
    expect(seen).toContain(move);
    expect(ARENA.dealt).toBeGreaterThan(ECLIPSE.dmg);
  });
  it('fills his stone by casts that hit and throws the blade once', () => {
    drill('Cleave', 'one');
    he().facets = FACETS.full;
    until(() => of('sliver').length > 0);
    expect(he().facets).toBe(0);
    drill('Rift', 'one');
    until(() => he().facets === 1);
  });
  it('fights an army to an end and wakes in it', () => {
    drill('free', 'army');
    he().hp = ECLIPSE.hp * (ECLIPSE.wakes + 0.01);
    const seen = new Set<string>();
    run(30, () => seen.add(he().clip));
    expect(seen).toContain('Shroud');
    expect(seen).toContain('Arise');
    expect(he().awake).toBe(true);
    expect(he().hp).toBeLessThan(ECLIPSE.hp * 0.7);
    expect(ARENA.dealt).toBeGreaterThan(ECLIPSE.dmg * 10);
  });
  it('comes down with his point where he aimed', () => {
    drill('Starfall');
    until(() => of('crater').length > 0);
    const [o] = of('crater');
    expect(Math.hypot(o.x - he().x, o.z - he().z)).toBeCloseTo(STAR_STEP.ahead, 0);
    expect(Math.hypot(he().x - he().home.x, he().z - he().home.z)).toBeGreaterThan(5);
  });
});
describe('the great move', () => {
  it('spares the seam when the panes come down', () => {
    drill('Sunder');
    until(() => of('sunder').length > 0);
    run(SUNDER.slam - 0.2);
    const line = SOL.filter((s) => s.alive && aside(s) < SUNDER.safe).map((s) => [s, s.hp] as const);
    const under = SOL.filter((s) => s.alive && aside(s) > SUNDER.safe + 1);
    const was = ARENA.dealt;
    expect(under.length).toBeGreaterThan(3);
    run(1);
    expect(ARENA.dealt).toBeGreaterThan(was);
    // they heal a little by themselves
    for (const [s, hp] of line) expect(s.hp).toBeGreaterThanOrEqual(hp);
  });
  it('drops nothing once he is broken off', () => {
    drill('broken');
    until(() => he().clip === 'Stagger');
    run(2);
    expect(ARENA.dealt).toBe(0);
  });
  it('holds the panes up if he falls between the cut and the crash', () => {
    drill('Sunder');
    until(() => of('sunder').length > 0);
    run(0.3);
    const { dealt } = ARENA;
    he().fall();
    run(2);
    expect(ARENA.dealt).toBe(dealt);
    expect(of('sunder')[0].cut).toBeDefined();
  });
});
describe('second waves', () => {
  it('breaks the air he cut on the same bodies', () => {
    drill('Cleave', 'one');
    until(() => of('cleft').length > 0);
    run(0.1);
    const { dealt } = ARENA;
    run(CLEAVE.breaks + 0.1);
    expect(ARENA.dealt).toBeGreaterThan(dealt);
  });
  it('leaves a gap between the two wings and crosses no lanes', () => {
    const turns = [0, 1, 2].flatMap((k) =>
      Array.from({ length: QUILLS.each * 2 }, (_, i) => Math.abs(quillLane(k, i).turn)),
    );
    expect(Math.min(...turns)).toBeGreaterThan(0.15);
    expect(new Set(turns.map((t) => t.toFixed(3))).size).toBe(QUILLS.each * 3);
  });
});
describe('the sword that drank the sun', () => {
  it('spares the seam when the halves of the sun come down', () => {
    drill('Fall', 'pack', 'N02');
    until(() => he().clip === 'Fall' && he().t > 2.4);
    run(SUNFALL.slam - 0.3);
    const line = SOL.filter((s) => s.alive && aside(s) < SUNFALL.safe).map((s) => [s, s.hp] as const);
    const was = ARENA.dealt;
    run(1.2);
    expect(ARENA.dealt).toBeGreaterThan(was);
    for (const [s, hp] of line) expect(s.hp).toBeGreaterThanOrEqual(hp);
  });
  it('comes back behind those it has cut through', () => {
    drill('Flash', 'pack', 'N02');
    until(() => of('burst').length > 0);
    const { left, aim } = he();
    const way = Math.hypot(aim.x - left.x, aim.z - left.z);
    expect(Math.hypot(he().x - left.x, he().z - left.z)).toBeGreaterThan(way + FLASH.past - 2);
  });
  it('closes the ring only if he is still there to close it', () => {
    drill('Blades', 'pack', 'N02');
    until(() => of('blades').length > 0);
    run(0.9);
    he().fall();
    run(2);
    expect(of('burst')).toEqual([]);
  });
});
describe('the crystal', () => {
  it('lets him out over the stairs and only by a free way', () => {
    drill('birth');
    run(GROWS - 0.2);
    expect(he().buried).toBe(true);
    field.bar();
    run(2);
    expect(NEST.state).toBe('wait');
    field.bar();
    run(7);
    expect(he().drill).toBe('free');
    expect(he().buried).toBe(false);
    expect(he().x - NEST.x).toBeGreaterThan(NEST.mouth);
  });
});
