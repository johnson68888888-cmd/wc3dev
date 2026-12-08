// The hero's artifact: crafted at an altar once the hero reaches heroLv, for essence and gold; it turns pierce into
// chain lightning from the first zombie on the line and lengthens dawn's stun.
import { expect, test } from 'vitest';
import { command } from './commands.ts';
import { MORNINGSTAR as M } from './data/artifact.ts';
import { SKILL } from './data/skills.ts';
import { ZTYPE } from './data/zombies.ts';
import { G } from './game-state.ts';
import { type Gear, gearName } from './gear.ts';
import { runSim, withHero } from './test-fixtures.ts';
import { SOL } from './units.ts';
import { Z, zIndex, zSpawn } from './zombies.ts';

/** A hero of heroLv at an altar with the essence and gold to craft. */
function ready(): ReturnType<typeof withHero> {
  const w = withHero();
  G.hero.level = M.heroLv;
  G.mats.essence = M.essence;
  G.gold = M.gold;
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
  G.gold = M.gold - 1;
  expect(command({ t: 'craft' })).toBe('noGold');
  G.gold = M.gold;
  expect(command({ t: 'craft' })).toBe('');
  const g = G.hero.items.find((it) => typeof it === 'object' && it?.art) as Gear;
  expect(g.base).toBe(M.base);
  expect(g.q).toBe(M.q);
  expect(gearName(g).startsWith(M.name)).toBe(true);
  expect(G.mats.essence).toBe(0);
  expect(G.gold).toBe(0);
  G.mats.essence = M.essence;
  G.gold = M.gold;
  expect(command({ t: 'craft' })).toBe(`artHeld:${M.name}`);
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
