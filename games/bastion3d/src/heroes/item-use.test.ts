// WC3 shop items: orb of frost slows zombies around the target, vampiric mask steals life, haste scroll buffs army,
// town portal recalls the hero and nearby allies to the command centre.
import { expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { POT0 } from '../data/hero.ts';
import { ARMY_BUFF, IDEF } from '../data/items.ts';
import { ZTYPE } from '../data/zombies.ts';
import { runSim, withHero } from '../dev/test-fixtures.ts';
import { heroShotLanded, heroSteal } from '../gear/legend.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { uSpawn } from '../units/units.ts';
import { soldierSpeed } from '../world/slope-speed.ts';
import { zStatusLeft } from '../zombies/status.ts';
import { zIndex, zSpawn } from '../zombies/zombies.ts';

test('orb of frost slows zombies around the hit target and vampiric mask heals on damage dealt', () => {
  const { hero } = withHero();
  wallet(HUMAN).gold = 2000;
  expect(command({ t: 'buy', item: 'frostOrb' })).toBe('');
  expect(command({ t: 'buy', item: 'vampMask' })).toBe('');
  const zi = zSpawn(ZTYPE.fat, hero.x + 4, hero.z, true);
  const near = zSpawn(ZTYPE.walker, hero.x + 5, hero.z, true);
  zIndex();
  heroShotLanded(zi);
  expect(zStatusLeft(zi, 'slow')).toBeGreaterThan(0);
  expect(zStatusLeft(near, 'slow')).toBeGreaterThan(0);
  hero.hp = 100;
  heroSteal(200);
  expect(hero.hp).toBeCloseTo(100 + 200 * (IDEF.vampMask.lifesteal ?? 0), 6);
});

test('scroll of haste activates army haste buff and cools down', () => {
  const { hero } = withHero();
  wallet(HUMAN).gold = 1000;
  const r = uSpawn('ranger', hero.x + 3, hero.z);
  const baseSpd = soldierSpeed(r, 1, 0);
  expect(command({ t: 'buy', item: 'scrollHaste' })).toBe('');
  expect(command({ t: 'use', slot: POT0 })).toBe('');
  expect(G.buffs.haste).toBe(IDEF.scrollHaste.haste);
  expect(soldierSpeed(r, 1, 0)).toBeCloseTo(baseSpd * ARMY_BUFF.hasteSpd, 4);
  expect(G.hero.itemCd.haste).toBe(IDEF.scrollHaste.cd);
  runSim((IDEF.scrollHaste.haste ?? 0) + 0.5);
  expect(G.buffs.haste).toBe(0);
});

test('scroll of town portal recalls hero and nearby allies to the command centre and heals them', () => {
  const { hero } = withHero();
  wallet(HUMAN).gold = 1000;
  expect(command({ t: 'buy', item: 'scrollTp' })).toBe('');
  const cc = BLD.find((b) => b.alive && b.def.key === 'cc');
  expect(cc).toBeDefined();
  hero.x = (cc?.x ?? 0) + 40;
  hero.z = (cc?.z ?? 0) + 40;
  hero.hp = 50;
  const ally = uSpawn('ranger', hero.x + 2, hero.z);
  ally.hp = 20;
  expect(command({ t: 'use', slot: POT0 })).toBe('');
  expect(Math.hypot(hero.x - (cc?.x ?? 0), hero.z - (cc?.z ?? 0))).toBeLessThan(12);
  expect(Math.hypot(ally.x - (cc?.x ?? 0), ally.z - (cc?.z ?? 0))).toBeLessThan(12);
  expect(hero.hp).toBe(50 + (IDEF.scrollTp.tpHeal ?? 0));
  expect(ally.hp).toBe(ally.def.hp);
});
