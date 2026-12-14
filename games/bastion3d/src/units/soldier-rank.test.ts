// Soldier ranks: kills promote (thresholds, cumulative bonuses from data), health grows with the rank, the event fires
// once per step up, ranks survive a save and a garrison, heroes never rank.
import { expect, test } from 'vitest';
import { type Building, placeBuilding } from '../buildings/buildings.ts';
import { BDEF } from '../data/buildings.ts';
import { GARRISON, RANK_CRIT_MUL, RANKS, UDEF } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freeNear, freeNearFp, freshGame, openGround, runSim, withHero } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { rollShot } from './combat-stats.ts';
import { strike } from './projectiles.ts';
import { rankedDef, rankOf } from './soldier-rank.ts';
import { SOL, type Soldier, uSpawn } from './units.ts';

const sum = (n: number, f: (r: (typeof RANKS)[number]) => number): number =>
  RANKS.slice(0, n).reduce((a, r) => a + f(r), 0);
const promotions = (): number[] => [...Array(EV.n).keys()].filter((k) => EV.kind[k] === E.promoted).map((k) => EV.v[k]);

/** s kills one sleeping walker: a strike big enough to drop it. */
function kill(s: Soldier): void {
  const i = zSpawn(ZTYPE.walker, ...freeNear(s.x + 3, s.z), false);
  strike(i, Z.hp[i] * 100, UDEF[s.def.key].atkType, false, s);
}
const ranger = (): Soldier => {
  freshGame(true);
  return uSpawn('ranger', ...freeNear(0, 7));
};

test('rank follows the kill thresholds in data', () => {
  expect(rankOf(0)).toBe(0);
  RANKS.forEach((r, k) => {
    expect(rankOf(r.kills - 1)).toBe(k);
    expect(rankOf(r.kills)).toBe(k + 1);
  });
  expect(rankOf(1e6)).toBe(RANKS.length);
});

test('rankedDef adds the bonuses of every rank up to it; the base def stays; the object is cached', () => {
  const base = UDEF.ranger;
  const dmg0 = base.dmg;
  for (let r = 1; r <= RANKS.length; r++) {
    const d = rankedDef(base, r);
    expect(d.dmg).toBeCloseTo(base.dmg * (1 + sum(r, (x) => x.dmg)));
    expect(d.hp).toBeCloseTo(base.hp * (1 + sum(r, (x) => x.hp)));
    expect(d.crit).toBeCloseTo((base.crit ?? 0) + sum(r, (x) => x.crit));
    expect(d.critMul).toBe(base.critMul ?? RANK_CRIT_MUL);
    expect(rankedDef(base, r)).toBe(d);
  }
  expect(rankedDef(base, 0)).toBe(base);
  expect(base.dmg).toBe(dmg0);
});

test('a kill that reaches a threshold promotes: def, health and one event; other kills change nothing', () => {
  const s = ranger();
  const first = RANKS[0].kills;
  s.kills = first - 2;
  EV.clear();
  kill(s);
  expect([s.kills, s.def, promotions()]).toEqual([first - 1, UDEF.ranger, []]);
  s.hp = UDEF.ranger.hp - 30;
  kill(s);
  const d = rankedDef(UDEF.ranger, 1);
  expect(s.def).toBe(d);
  expect(promotions()).toEqual([1]);
  expect(s.hp).toBeCloseTo(UDEF.ranger.hp - 30 + d.hp - UDEF.ranger.hp);
  kill(s);
  expect(promotions()).toEqual([1]);
});

test('a ranked soldier shoots with the ranked damage and crit odds', () => {
  const s = ranger();
  s.kills = RANKS[1].kills - 1;
  kill(s);
  const d = rankedDef(UDEF.ranger, 2);
  expect(s.def.dmg).toBeGreaterThan(UDEF.ranger.dmg);
  let crits = 0;
  for (let i = 0; i < 400; i++) {
    const shot = rollShot(s);
    expect(shot.dmg).toBe(shot.crit ? d.dmg * (d.critMul ?? 1) : d.dmg);
    crits += +shot.crit;
  }
  expect(crits).toBeGreaterThan(0);
});

test('heroes do not rank', () => {
  const { hero } = withHero();
  hero.kills = 1e3;
  const def = hero.def;
  kill(hero);
  expect(hero.def).toBe(def);
});

test('rank survives a save and load', () => {
  const s = ranger();
  s.kills = RANKS[2].kills - 1;
  kill(s);
  const want = rankedDef(UDEF.ranger, 3);
  expect(s.def).toBe(want);
  const [hp, id] = [s.hp, s.id];
  loadGame(saveGame());
  const back = SOL.find((u) => u.id === id);
  expect([back?.def, back?.hp]).toEqual([want, hp]);
});

test('rank survives a garrison: out comes the same def and health', () => {
  freshGame(true);
  const [x, z] = freeNearFp('tower', 12, 0);
  openGround(x, z, (BDEF.tower.range ?? 0) + GARRISON.range * 1.5 + 3);
  const b: Building = placeBuilding('tower', x, z, true);
  const s = uSpawn('ranger', ...freeNear(x - 4, z + 4));
  s.kills = RANKS[0].kills - 1;
  kill(s);
  const [hp, id] = [s.hp, s.id];
  expect(command({ t: 'garrison', ids: [id], id: b.id })).toBe('');
  expect(runSim(20, () => b.garN === 1)).toBe(true);
  expect(command({ t: 'unload', id: b.id })).toBe('');
  const out = SOL.find((u) => u.alive && u.def.key === 'ranger');
  expect([out?.kills, out?.def, out?.hp]).toEqual([RANKS[0].kills, rankedDef(UDEF.ranger, 1), hp]);
});
