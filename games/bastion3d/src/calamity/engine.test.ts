// The runaway god-body's rules: both waves of a move land, the great move spares whoever leaves the lane and cannot be
// broken off, a full grip strikes both waves at once, and he leaves the furnace only by a free way.
import { beforeEach, describe, expect, it } from 'vitest';
import {
  CHARGE_THRICE,
  ENGINE,
  type EngineMove,
  engineClip,
  GRIP,
  HEARTBEATS,
  SPIKES,
} from '../data/calamity-engine.ts';
import { Proving, type TargetKey } from '../dev/calamity/arena-fixture.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { simStep } from '../sim/sim.ts';
import { SOL } from '../units/units.ts';
import { ARENA } from './arena.ts';
import { HUNTERS } from './calamity.ts';
import { EngineGod } from './engine.ts';
import { ownX, ownZ } from './lens.ts';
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
const he = (): EngineGod => {
  const [m] = HUNTERS;
  if (!(m instanceof EngineGod)) throw Error('It is not he');
  return m;
};
const drill = (d: string, target: TargetKey = 'pack'): void => field.start(d, target, 'R01');
const of = (kind: string) => ARENA.omens.filter((o) => o.kind === kind);
beforeEach(() => {
  freshGame(true, 'off');
  made ??= new Proving();
  field = made;
});

describe('the runaway god-body', () => {
  it.each(['Fury', 'Spikes', 'Ram', 'Overload', 'Beats'] as EngineMove[])('lands %s', (move) => {
    drill(move);
    const seen = new Set<string>();
    run(8, () => seen.add(he().clip));
    expect(seen).toContain(move);
    expect(ARENA.dealt).toBeGreaterThan(ENGINE.dmg);
  });
  it('rams three times and never leaves the field', () => {
    drill('Ram');
    until(() => of('dash').length === CHARGE_THRICE.passes.length);
    expect(of('dig').length).toBeGreaterThan(1);
    run(3);
    expect(Math.hypot(he().x - he().home.x, he().z - he().home.z)).toBeLessThan(75);
  });
  it('shuts the triangle on the crowd, and not if he is broken off', () => {
    drill('Spikes');
    until(() => of('spikes').length > 0);
    const [first = 0, second = 0] = engineClip('Spikes').hits ?? [];
    run(SPIKES.flight + 0.2);
    const { dealt } = ARENA;
    he().breakOff();
    run(second - first + 0.2);
    expect(of('noose')).toHaveLength(0);
    expect(ARENA.dealt).toBe(dealt);
  });
  it('closes its ribs with each move and then strikes both waves at once', () => {
    drill('Overload');
    until(() => he().clip === 'Overload');
    he().grip = GRIP.full;
    he().start('Overload');
    expect(he().both).toBe(true);
    expect(he().grip).toBe(0);
    until(() => of('blowoff').length > 0);
    until(() => of('homing').length > 0, 0.5);
  });
});
describe('the great move', () => {
  it('strikes the lane twice and nobody beside it', () => {
    drill('Beats', 'one');
    until(() => of('lane').length > 0);
    const { dealt } = ARENA;
    run(1);
    const once = ARENA.dealt;
    expect(once).toBeGreaterThan(dealt + ENGINE.dmg * HEARTBEATS.share * 0.8);
    run(1);
    expect(ARENA.dealt).toBeGreaterThan(once + ENGINE.dmg);
    const m = he();
    for (const s of SOL) if (s.alive) Object.assign(s, { x: s.x, z: s.z + 40 });
    expect(Math.hypot(ownX(SOL[0].x) - m.x, ownZ(SOL[0].z) - m.z)).toBeGreaterThan(HEARTBEATS.half);
  });
  it('goes on however hard he is struck', () => {
    drill('Beats');
    until(() => he().clip === 'Beats' && he().t > 0.8);
    he().take(ENGINE.hp * 0.4);
    expect(he().clip).toBe('Beats');
    until(() => of('echo').length > 0, 3);
  });
});
describe('leaving the furnace', () => {
  it('comes out once the way is free, plates and all, and then hunts', () => {
    drill('birth');
    field.bar();
    run(GROWS + 1);
    expect(NEST.state).toBe('wait');
    expect(he().buried).toBe(true);
    field.bar();
    until(() => he().clip === 'Birth', 2);
    expect(he().buried).toBe(false);
    run(engineClip('Birth').seconds + 0.2);
    expect(['rearmed', 'hammer', 'uproar'].every((k) => of(k).length > 0)).toBe(true);
    expect(he().drill).toBe('free');
  });
  it('is nowhere once the breeding is called off', () => {
    drill('birth');
    run(1);
    field.callOffBirth();
    run(GROWS + 1);
    expect(HUNTERS).toHaveLength(0);
  });
});
