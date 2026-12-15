// Quest gear: some purple drops carry a sealed condition (data/quests.ts); meeting it awakens the item and its
// affixes grow × mult.
import { rngStream } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { HERO_KINDS, HEROES } from '../data/hero.ts';
import { Q } from '../data/quality.ts';
import { QUEST, QUESTS } from '../data/quests.ts';
import { SKILL } from '../data/skills.ts';
import { ZTYPE } from '../data/zombies.ts';
import { runSim, withHero } from '../dev/test-fixtures.ts';
import { heroRefresh } from '../heroes/hero.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { Z, zIndex, zSpawn } from '../zombies/zombies.ts';
import { type Gear, gearName, gearStats, rollGear } from './gear.ts';
import { heroKill } from './legend.ts';
import { questDawn, questNight } from './quests.ts';

/** Quest gear of key k in slot 0, damage 10 as its main affix. */
function carry(k: Gear['quest']): Gear {
  const g: Gear = { base: 'ring', q: Q.purple, lv: 5, aff: [{ k: 'dmg', v: 10 }], quest: k };
  G.hero.items[0] = g;
  heroRefresh();
  return g;
}

test('some purple drops carry a quest; other qualities and cursed ones never', () => {
  const r = rngStream(9, 't');
  let n = 0;
  for (let k = 0; k < 400; k++) {
    const g = rollGear(Q.purple, 6, r);
    if (g.quest) {
      n++;
      expect(g.curse).toBeUndefined();
    }
    expect(rollGear(Q.blue, 6, r).quest).toBeUndefined();
  }
  expect(n).toBeGreaterThan(400 * QUESTS.chance * 0.5);
  expect(n).toBeLessThan(400 * QUESTS.chance * 1.5);
});

test.each(HERO_KINDS)('%s: a night without a hit awakens unhurt; a hit spoils it', (kind) => {
  const { hero } = withHero(HEROES[kind].unit);
  const g = carry('unhurt');
  G.time = 100;
  questNight();
  hero.hitT = 101;
  questDawn();
  expect(g.woke).toBeUndefined();
  G.time = 200;
  questNight();
  questDawn();
  expect(g.woke).toBe(true);
  expect(gearStats(g).dmg).toBeCloseTo(10 * QUESTS.mult);
  expect(gearName(g).startsWith('觉醒·')).toBe(true);
});

test.each(['iron', 'blademaster', 'lichking'] as const)('%s can awaken dawn without talents', (kind) => {
  const { hero } = withHero(HEROES[kind].unit);
  const g = carry('dawn');
  const skill = { iron: 'stomp', blademaster: 'bladestorm', lichking: 'frostnova' } as const;
  G.hero.skills[skill[kind]] = 1;
  G.night = true;
  questNight();
  for (let n = 0; n < QUEST.dawn.need; n++) zSpawn(ZTYPE.walker, hero.x + 1, hero.z, true);
  zIndex();
  expect(command({ t: 'cast', skill: skill[kind], x: hero.x, z: hero.z })).toBe('');
  if (kind === 'blademaster') runSim(0.1);
  expect(g.woke).toBe(true);
});

test('dawn stunning `need` zombies in one night awakens dawn', () => {
  const { hero } = withHero();
  const g = carry('dawn');
  G.hero.skills.dawn = 1;
  G.night = true;
  questNight();
  for (let k = 0; k < QUEST.dawn.need; k++) {
    const i = zSpawn(ZTYPE.walker, hero.x + 3 + (k % 10) * 0.8, hero.z + Math.floor(k / 10) * 0.8 - 4, true);
    Z.hp[i] = Z.mhp[i] = 1e6;
  }
  zIndex();
  expect(command({ t: 'cast', skill: 'dawn', x: 0, z: 0 })).toBe('');
  expect(g.woke).toBe(true);
  expect(SKILL.dawn.r).toBeGreaterThan(12);
});

test.each(HERO_KINDS)('%s: a boss killed below the hp mark awakens brink', (kind) => {
  const { hero } = withHero(HEROES[kind].unit);
  const g = carry('brink');
  const i = zSpawn(ZTYPE.boss, hero.x + 20, hero.z, true);
  heroKill(i);
  expect(g.woke).toBeUndefined();
  hero.hp = hero.def.hp * QUEST.brink.hp * 0.5;
  heroKill(i);
  expect(g.woke).toBe(true);
});
