// The two armies on parade: everybody is there, on ground of his own, and stays asleep; every single piece can be
// shown.
import { expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { BDEF } from '../data/buildings.ts';
import { COLONY_KEYS } from '../data/horde-sites.ts';
import { HOST } from '../data/legion.ts';
import { CAMPS_ON_PARADE } from '../data/parade.ts';
import { SOL } from '../units/units.ts';
import { Z } from '../zombies/zombies.ts';
import type { Drill } from './drill-fixture.ts';
import { campParade } from './parade-fixture.ts';
import { postDrills } from './post-drill-fixture.ts';
import { emptyPlain, FIELD_MAP } from './sky/field-fixture.ts';
import { freshGame, runSim } from './test-fixtures.ts';

const sides = Object.values(CAMPS_ON_PARADE);
const posts = (k: number) => sides[k].zones.flatMap((z) => z.posts);
function field(): void {
  freshGame(false, 'off', FIELD_MAP);
  emptyPlain();
}

test('the horde shows every fighter of the legion and all it can build', () => {
  const at = posts(1);
  const hosts = at.flatMap((p) => ('host' in p ? [p.host] : []));
  expect(hosts.sort()).toEqual(HOST.map((h) => h.id).sort());
  const sites = at.flatMap((p) => ('building' in p ? [p.building as string] : []));
  expect(COLONY_KEYS.filter((k) => !sites.includes(k))).toEqual([]);
});

test('no two buildings of a parade share ground, and troops stand in front of them', () => {
  for (const k of [0, 1]) {
    const built = posts(k).flatMap((p) => ('building' in p ? [{ ...p, w: BDEF[p.building].w }] : []));
    for (const [i, a] of built.entries())
      for (const b of built.slice(i + 1)) {
        const gap = (a.w + b.w) / 2;
        expect(Math.abs(a.x - b.x) >= gap || Math.abs(a.z - b.z) >= gap, `${a.name} ${b.name}`).toBe(true);
      }
    const troops = posts(k).filter((p) => !('building' in p));
    expect(Math.min(...troops.map((p) => p.z))).toBeGreaterThan(Math.max(...built.map((b) => b.z)));
  }
});

test('a parade stands still', () => {
  for (const camp of sides) {
    field();
    campParade(camp).play(0);
    const where = () => [
      ...Array.from({ length: Z.n }, (_, i) => [Z.x[i], Z.z[i]]),
      ...SOL.filter((s) => s.alive).map((s) => [s.x, s.z]),
    ];
    const before = where();
    const standing = BLD.filter((b) => b.alive).length;
    runSim(20);
    const after = where();
    expect(after).toHaveLength(before.length);
    for (const [i, [x, z]] of before.entries()) expect(Math.hypot(after[i][0] - x, after[i][1] - z)).toBeLessThan(1);
    expect(BLD.filter((b) => b.alive)).toHaveLength(standing);
  }
});

/** Plays round `k`; whether anybody was hit in it. */
function round(d: Drill, k: number): boolean {
  d.play(k);
  const whole = Array.from({ length: Z.n }, (_, i) => Z.hp[i]);
  runSim(d.moves[k].name === '开火' ? 9 : 0.5, undefined, () => d.step?.());
  return whole.some((hp, i) => Z.hp[i] < hp) || SOL.some((s) => s.alive && s.hp < 1e6);
}
test('every piece plays each of its rounds, and what can shoot does', () => {
  for (const zone of sides.flatMap((c) => c.zones)) {
    for (const d of postDrills(zone)) {
      // as on the page: a clean field for each
      field();
      d.enter();
      for (const [k, m] of d.moves.entries()) {
        const hit = round(d, k);
        if (m.name === '开火') expect(hit, d.name).toBe(true);
      }
    }
  }
});
