// The calamities as fighters of a match: what a blow costs them, what they are to each other, whose turn it is to
// strike, whom they leave alone, and how they gather for the assault.
import { hypot } from '@wc3dev/core';
import { beforeEach, describe, expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import type { Calamity } from '../calamity/calamity.ts';
import { mayToll, toll } from '../calamity/chorus.ts';
import { KINDS } from '../data/calamity-nests.ts';
import { ANSWERS, BOND, CHORUS, HARD, HUNT, WARHOST } from '../data/calamity-war.ts';
import { cradle, fiendOf, hasten, openGame, pass, placeOf } from '../dev/seal-fixture.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { uSpawn } from '../units/units.ts';
import { CAMP } from '../world/grid.ts';
import { zStatusAdd } from '../zombies/status.ts';
import { shoveZombie, zDamage } from '../zombies/zombie-damage.ts';
import { Z, zRowOf } from '../zombies/zombies.ts';

/** All five out and on their feet, in the hard game. */
function five(): Calamity[] {
  openGame();
  G.unsealed.closed = true;
  for (const c of G.unsealed.cradles) hasten(c, 5.6);
  pass(17);
  return KINDS.map((k) => fiendOf(cradle(k)));
}
const rowOf = (m: Calamity): number => zRowOf(m.key, -1);
/** Life one blow of `dmg` costs m. */
function cost(m: Calamity, dmg: number): number {
  const { hp } = m;
  zDamage(rowOf(m), dmg, 'chaos', false, true);
  pass(0.05);
  return hp - m.hp;
}

let all: Calamity[] = [];
describe('five at a time', () => {
  beforeEach(() => {
    all = five();
  });
  test('live together, each at its own size', () => {
    expect(all.map((m) => m.hand.lens.k)).toEqual(all.map((m) => m.nature.scale));
    expect(new Set(all.map((m) => m.hand.lens.k)).size).toBe(3);
    for (const m of all) expect(rowOf(m)).toBeGreaterThanOrEqual(0);
  });
  test('no blow costs more than a small share of a life, however hard it is', () => {
    for (const m of all) expect(cost(m, 1e6)).toBeCloseTo(m.full * HARD.wound, 0);
  });
  test('the more of them live the harder they strike and the less they feel', () => {
    const [m, other] = all;
    const small = cost(m, 100);
    expect(m.hand.might).toBeCloseTo(HARD.might[2] * (1 + 4 * BOND.might));
    other.fall();
    pass(0.1);
    expect(m.hand.might).toBeCloseTo(HARD.might[2] * (1 + 3 * BOND.might));
    expect(small / cost(m, 100)).toBeCloseTo((1 - 4 * BOND.hide) / (1 - 3 * BOND.hide), 1);
  });
  test('nothing stuns or throws them, and a chill slows them a little at most', () => {
    const [m] = all;
    const [x, z] = placeOf(m);
    zStatusAdd(rowOf(m), 'stun', 30);
    zStatusAdd(rowOf(m), 'slow', 30, 0.2);
    shoveZombie(rowOf(m), 20, 0, 20);
    pass(0.1);
    expect(Z.stun[rowOf(m)]).toBe(0);
    expect(hypot(placeOf(m)[0] - x, placeOf(m)[1] - z)).toBeLessThan(1);
    expect(m.duty?.pace).toBeGreaterThanOrEqual(HARD.slowed);
  });
});

describe('five that act as one', () => {
  beforeEach(() => {
    all = five();
  });
  test('one great move at a place: the next waits until it has landed', () => {
    const [emperor, , , , engine] = all;
    emperor.start('Uproot');
    const { toll: heard } = G.unsealed;
    expect(heard?.who).toBe(emperor.who);
    if (!heard) return;
    engine.mark = { kind: 'man', key: 0, x: 0, z: 0, r: 0 };
    const at = (x: number, z: number) => Object.assign(heard, { x, z });
    at(0, 0);
    expect(mayToll(engine)).toBe(false);
    expect(engine.waits('Beats')).toBeGreaterThan(0);
    at(CHORUS.place + 5, 0);
    expect(mayToll(engine)).toBe(true);
    at(0, 0);
    G.unsealed.toll = { ...heard, lands: G.time - CHORUS.gap[0] };
    expect(mayToll(engine)).toBe(true);
    // a small move that somebody answers is heard too
    heard.lands = 0;
    G.unsealed.toll = heard;
    emperor.begin('Cage');
    toll(emperor, 'Cage');
    expect(ANSWERS[G.unsealed.toll.move]?.by).toBe('N02');
  });
  test('gather on their sides and set out together, two at most from one', () => {
    pass(1);
    const { cradles } = G.unsealed;
    expect(G.unsealed.called).toBeGreaterThan(0);
    const lanes = cradles.map((c) => c.lane);
    for (const k of lanes) expect(lanes.filter((l) => l === k).length).toBeLessThanOrEqual(WARHOST.perSide);
    pass(110, () => cradles.every((c) => c.goes && c.goes < G.time));
    const there = new Map<string, number>();
    pass(60, () => {
      for (const m of all) {
        const [x, z] = placeOf(m);
        if (!there.has(m.form) && hypot(x - CAMP.x, z - CAMP.z) < 22) there.set(m.form, G.time);
      }
      return there.size === all.length;
    });
    expect(there.size).toBe(all.length);
    expect(Math.max(...there.values()) - Math.min(...there.values())).toBeLessThan(25);
  });
});

describe('alone', () => {
  function lone(): Calamity {
    openGame(1.5, 4);
    const c = cradle('R01');
    hasten(c, 5.6);
    pass(17);
    return fiendOf(c);
  }
  test('it mends only after a while in peace, and slowly', () => {
    const m = lone();
    m.hp = Math.round(m.full / 2);
    m.calm = 0;
    pass(HARD.calm - 1);
    expect(m.hp).toBeCloseTo(m.full / 2, 0);
    pass(11);
    expect(m.hp - m.full / 2).toBeCloseTo(m.full * HARD.mends * 10, -2);
  });
  test('weak and without its kin it goes home, once', () => {
    const m = lone();
    const c = cradle('R01');
    m.hp = m.full * 0.2;
    m.x += 30;
    pass(0.5);
    expect(c.fled).toBe(true);
    expect(m.duty?.post.how).toBe('flee');
    c.flees = false;
    pass(0.5);
    expect(m.duty?.post.how).toBe('hold');
  });
  test('it gives up a mark it cannot reach', () => {
    const m = lone();
    const [x, z] = placeOf(m);
    const s = uSpawn('guardsman', x + 20, z + 6, HUMAN);
    s.hp = 1e6;
    const { post } = m.duty ?? { post: { x, z } };
    const back = (): void => {
      // he is always on the other side of the place it keeps
      const [mx, mz] = placeOf(m);
      const d = hypot(mx - post.x, mz - post.z) || 1;
      s.x = post.x - ((mx - post.x) / d) * 18;
      s.z = post.z - ((mz - post.z) / d) * 18;
    };
    let given = false;
    pass(HUNT.gives + 12, () => {
      back();
      given ||= (m.duty?.spurned.size ?? 0) > 0;
      return given;
    });
    expect(given).toBe(true);
  });
  test('no tree, rock or water holds it for good on its way to the city', () => {
    const m = lone();
    cradle('R01').born = -1000;
    expect(BLD[0].alive).toBe(true);
    expect(pass(140, () => hypot(placeOf(m)[0] - CAMP.x, placeOf(m)[1] - CAMP.z) < 16)).toBe(true);
  });
});
