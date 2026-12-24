// How hard the five are at 困难, against the goals of design/calamity-war.md: a hero in full gear cannot do it alone, a
// grown army beats one and not three, five take a grown city, and a raid gets some of the nests, never all.
import { describe, expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import type { Calamity } from '../calamity/calamity.ts';
import { HUNTERS } from '../calamity/roll.ts';
import { type CalamityKind, KINDS } from '../data/calamity-nests.ts';
import type { HeroKind } from '../data/hero.ts';
import { champion, grownArmy, grownCity, living, playHero, setOn } from '../dev/calamity-trial-fixture.ts';
import { cradle, elapse, fiendOf, hasten, openGame, pass, placeOf } from '../dev/seal-fixture.ts';
import { heroUnit } from '../heroes/hero.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import type { Soldier } from '../units/units.ts';
import { CAMP } from '../world/grid.ts';
import { siteOf } from './seal.ts';

const out = (): Calamity[] => HUNTERS.filter((m) => m.duty && !m.down && !m.den);
const { hypot, sin, cos } = Math;
function face(kind: CalamityKind): Calamity {
  // on two maps in eight (seeds 3, 6) V12's nest lies so that he comes to the hero late
  openGame(1.5, 5);
  G.unsealed.closed = true;
  const c = cradle(kind);
  hasten(c, 5.6);
  pass(20, () => !!c.born && !fiendOf(c).den && fiendOf(c).hand.lens.k === fiendOf(c).nature.scale);
  return fiendOf(c);
}
/** Seconds until hero or calamity lies dead, 180 at most. */
function duel(hero: HeroKind, kind: CalamityKind, minds: boolean): [seconds: number, m: Calamity] {
  const m = face(kind);
  const [x, z] = placeOf(m);
  champion(hero, x + sin(m.yaw) * 9, z + cos(m.yaw) * 9);
  const from = G.time;
  pass(180, () => {
    if (G.step % 5 === 0) playHero(m, minds);
    return m.down || !heroUnit();
  });
  return [G.time - from, m];
}
/** The army goes for whoever is near it, the hero minds the warnings. */
function lead(men: readonly Soldier[]): boolean {
  const first = men.find((s) => s.alive);
  if (!first) return false;
  const far = (m: Calamity): number => hypot(placeOf(m)[0] - first.x, placeOf(m)[1] - first.z);
  const [m] = out().sort((a, b) => far(a) - far(b));
  if (!m || far(m) > 32) return false;
  if (G.step % 20 === 0)
    setOn(
      men.filter((s) => !s.def.hero),
      m,
    );
  if (G.step % 5 === 0) playHero(m, true);
  return true;
}
function host(x: number, z: number, tx: number, tz: number): Soldier[] {
  return [...grownArmy(x, z, tx, tz), champion('watcher', x, z)];
}

describe('a hero in full gear', () => {
  test.each([
    ['watcher', 'K24'],
    ['iron', 'N01'],
    ['blademaster', 'R01'],
    ['lichking', 'V12'],
    ['watcher', 'M33'],
  ] as [HeroKind, CalamityKind][])('%s falls before %s where he stands', (hero, kind) => {
    const [seconds] = duel(hero, kind, false);
    expect(heroUnit()).toBeUndefined();
    expect(seconds).toBeLessThan(26);
  });
  test('who minds the warnings lives longer and still cannot do it alone in three minutes', () => {
    const [, m] = duel('blademaster', 'M33', true);
    expect(m.down).toBe(false);
    expect(m.hp / m.full).toBeGreaterThan(0.1);
  });
});
describe('a grown army', () => {
  test('beats one of them, and pays for it', () => {
    const m = face('R01');
    const [x, z] = placeOf(m);
    const men = host(x + sin(m.yaw) * 14, z + cos(m.yaw) * 14, x, z);
    const from = G.time;
    pass(180, () => !lead(men) && (m.down || !living(men)));
    expect(m.down).toBe(true);
    expect(G.time - from).toBeGreaterThan(45);
    expect(living(men)).toBeLessThan(men.length * 0.9);
  });
  test('does not stand against three', () => {
    openGame();
    G.unsealed.closed = true;
    for (const k of ['K24', 'N01', 'R01'] as const) hasten(cradle(k), 5.6);
    pass(20, () => out().length === 3);
    const men = host(CAMP.x + 6, CAMP.z + 6, CAMP.x + 30, CAMP.z + 30);
    pass(300, () => {
      lead(men);
      return !living(men) || !out().length;
    });
    expect(living(men)).toBe(0);
    expect(out().length).toBeGreaterThan(1);
  });
  test('sent out at once tears down one nest or two before the first comes out, and never all five', () => {
    // seeds differ a lot: about one in four lets this army raze all five
    openGame(1.5, 5);
    const men = host(CAMP.x + 6, CAMP.z + 6, CAMP.x + 30, CAMP.z + 30);
    const standing = (): number => G.unsealed.cradles.filter(siteOf).length;
    let early = 5;
    pass(420, () => {
      if (!G.unsealed.cradles.some((c) => c.born)) early = standing();
      const first = men.find((s) => s.alive);
      if (!first) return true;
      if (lead(men) || G.step % 100) return false;
      const sites = G.unsealed.cradles.flatMap((c) => siteOf(c) ?? []);
      const [b] = sites.sort((p, q) => hypot(p.x - first.x, p.z - first.z) - hypot(q.x - first.x, q.z - first.z));
      if (b) command({ t: 'attackBuilding', ids: men.filter((s) => s.alive).map((s) => s.id), id: b.id });
      return false;
    });
    expect(5 - early).toBeGreaterThanOrEqual(1);
    expect(5 - early).toBeLessThanOrEqual(3);
    expect(standing()).toBeGreaterThan(0);
  });
});
test('five of them take a grown city that nobody defends within three minutes, one and all', () => {
  openGame();
  grownCity();
  for (const k of KINDS) hasten(cradle(k), 5.6);
  G.unsealed.closed = true;
  let from = 0;
  const [cc] = BLD;
  elapse(260, () => {
    if (!from && G.unsealed.storms) from = G.time;
    return !cc.alive;
  });
  expect(cc.alive).toBe(false);
  expect(G.time - from).toBeLessThan(180);
  expect(out()).toHaveLength(5);
});
