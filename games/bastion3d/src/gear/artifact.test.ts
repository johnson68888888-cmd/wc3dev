// The hero's artifact: crafted at an altar once the hero reaches heroLv, for essence and gold; watcher's bow turns
// pierce into chain lightning and lengthens dawn's stun, iron guard's shield widens / ignites stomp and mends on
// unbowed.
import { expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { FORGESHIELD as F, MORNINGSTAR as M } from '../data/artifact.ts';
import { HERO, HEROES } from '../data/hero.ts';
import { Q } from '../data/quality.ts';
import { SKILL } from '../data/skills.ts';
import type { UnitKey } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freeNearFp, runSim, withHero } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { Z, zIndex, zSpawn } from '../zombies/zombies.ts';
import { type Gear, gearName } from './gear.ts';

/** A hero of heroLv at an altar with the essence and gold to craft. */
function ready(unit: UnitKey = HEROES.watcher.unit): ReturnType<typeof withHero> {
  const w = withHero(unit);
  const A = unit === HEROES.iron.unit ? F : M;
  G.hero.level = A.heroLv;
  G.mats.essence = A.essence;
  wallet(HUMAN).gold = A.gold;
  return w;
}
/** An awake, stunned walker at (x, z) too tough to die, indexed for queries; its row. */
function dummy(x: number, z: number): number {
  const i = zSpawn(ZTYPE.walker, x, z, true);
  Z.hp[i] = Z.mhp[i] = 1e6;
  Z.stun[i] = 1e3;
  zIndex();
  return i;
}
const lost = (i: number): number => Z.mhp[i] - Z.hp[i];

test('crafting needs the hero level, the altar, the price and a free slot; it pays and gives the bow', () => {
  ready();
  G.hero.level = M.heroLv - 1;
  expect(command({ t: 'craft' })).toBe(`craftLv:${M.heroLv}`);
  G.hero.level = M.heroLv;
  wallet(HUMAN).gold = M.gold - 1;
  expect(command({ t: 'craft' })).toBe('noGold');
  wallet(HUMAN).gold = M.gold;
  expect(command({ t: 'craft' })).toBe('');
  const g = G.hero.items.find((it) => typeof it === 'object' && it?.art) as Gear;
  expect(g.base).toBe(M.base);
  expect(g.q).toBe(M.q);
  expect(gearName(g).startsWith(M.name)).toBe(true);
  expect(G.mats.essence).toBe(0);
  expect(wallet(HUMAN).gold).toBe(0);
  G.mats.essence = M.essence;
  wallet(HUMAN).gold = M.gold;
  expect(command({ t: 'craft' })).toBe(`artHeld:${M.name}`);
  // stashed in the backpack it is still held: no second copy
  const at = G.hero.items.indexOf(g);
  const bag = G.hero.items.indexOf(null, HERO.slots);
  expect(command({ t: 'moveItem', from: at, to: bag })).toBe('');
  expect(command({ t: 'craft' })).toBe(`artHeld:${M.name}`);
});

test('a crafted weapon artifact beside an equipped weapon lands in the backpack (one weapon equipped)', () => {
  ready();
  const bow: Gear = { base: 'crossbow', q: Q.white, lv: 1, aff: [] };
  G.hero.items[0] = bow;
  expect(command({ t: 'craft' })).toBe('');
  const at = G.hero.items.findIndex((it) => typeof it === 'object' && it?.art);
  expect(at).toBeGreaterThanOrEqual(HERO.slots);
});

test('away from an altar the hero cannot craft', () => {
  const { hero } = ready();
  hero.x += 40;
  expect(command({ t: 'craft' })).toBe('nearAltar');
});

test('with the bow, pierce strikes the first zombie on its line and jumps on from there', () => {
  const { hero } = ready();
  command({ t: 'craft' });
  command({ t: 'learn', skill: 'pierce' });
  for (const u of SOL) if (u !== hero) u.alive = false;
  const near = dummy(hero.x + 6, hero.z);
  const far = dummy(hero.x + 12, hero.z);
  const side = dummy(hero.x + 6, hero.z + 4);
  const lone = dummy(hero.x + 21, hero.z);
  expect(command({ t: 'cast', skill: 'pierce', x: hero.x + 10, z: hero.z })).toBe('');
  const dmg = SKILL.pierce.dmg[0] * M.dmg;
  expect(lost(near)).toBe(dmg);
  expect(lost(far)).toBe(dmg);
  expect(lost(side)).toBe(dmg);
  expect(lost(lone)).toBe(0); // on the line but out of every jump's reach: no pierce line any more
});

test('with the bow, dawn stuns stun s longer', () => {
  const { hero } = ready();
  command({ t: 'craft' });
  G.hero.skills.dawn = 1;
  const i = zSpawn(ZTYPE.fat, hero.x + 5, hero.z, true);
  Z.hp[i] = Z.mhp[i] = 1e6;
  zIndex();
  expect(command({ t: 'cast', skill: 'dawn', x: 0, z: 0 })).toBe('');
  expect(Z.stun[i]).toBe(SKILL.dawn.stun + M.stun);
  runSim(0.1);
});

test('the iron guard crafts its shield; stomp widens and ignites, unbowed lasts longer and mends buildings', () => {
  const { hero } = ready(HEROES.iron.unit);
  expect(command({ t: 'craft' })).toBe('');
  const g = G.hero.items.find((it) => typeof it === 'object' && it?.art) as Gear;
  expect(g.base).toBe(F.base);
  expect(g.q).toBe(F.q);
  expect(gearName(g).startsWith(F.name)).toBe(true);
  command({ t: 'learn', skill: 'stomp' });
  for (const u of SOL) if (u !== hero) u.alive = false;
  // stands past base stomp radius but inside the widened artifact radius
  const outer = dummy(hero.x + SKILL.stomp.r[0] + F.stompR * 0.7, hero.z);
  const far = dummy(hero.x + SKILL.stomp.r[0] + F.stompR + 2, hero.z);
  expect(command({ t: 'cast', skill: 'stomp', x: 0, z: 0 })).toBe('');
  expect(lost(outer)).toBe(SKILL.stomp.dmg[0]);
  expect(Z.burn[outer]).toBe(F.burn);
  expect(lost(far)).toBe(0);
  const nearPt = freeNearFp('house', hero.x + 6, hero.z);
  const bNear = placeBuilding('house', nearPt[0], nearPt[1], true);
  const farPt = freeNearFp('house', hero.x + SKILL.unbowed.r + 6, hero.z);
  const bFar = placeBuilding('house', farPt[0], farPt[1], true);
  bNear.hp = 10;
  bFar.hp = 10;
  G.hero.skills.unbowed = 1;
  expect(command({ t: 'cast', skill: 'unbowed', x: 0, z: 0 })).toBe('');
  expect(G.hero.st.unbowed).toBe(SKILL.unbowed.dur[0] + F.unbowedDur);
  expect(bNear.hp).toBe(Math.min(bNear.mhp, 10 + F.mend));
  expect(bFar.hp).toBe(10);
});
