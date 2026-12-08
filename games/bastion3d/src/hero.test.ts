// Hero rules: the altar summons one hero at a time, revives it cheaper with level and items kept; kills nearby
// level it up; items bought near a shop add their stats, potions heal and are used up, selling refunds part.
import { expect, test } from 'vitest';
import { BLD, placeBuilding } from './buildings.ts';
import { command } from './commands.ts';
import { BDEF } from './data/buildings.ts';
import { HERO, HERO_KINDS, HEROES } from './data/hero.ts';
import { IDEF } from './data/items.ts';
import { UDEF } from './data/units.ts';
import { ZT, ZTYPE } from './data/zombies.ts';
import { G } from './game-state.ts';
import { heroUnit } from './hero.ts';
import { loadGame, saveGame } from './save.ts';
import { findSpot, freshGame, runSim, withHero } from './test-fixtures.ts';
import { SOL, uDamage } from './units.ts';
import { zKill, zSpawn } from './zombies.ts';

test('one hero: a second summon is refused, at this altar or another, until it falls', () => {
  const { altar, hero } = withHero();
  expect(hero.def.hp).toBe(UDEF.hero.hp);
  expect(command({ t: 'train', id: altar.id, unit: 'hero' })).toBe('英雄只能有一位');
  const other = placeBuilding('altar', ...findSpot('altar'), true);
  expect(command({ t: 'train', id: other.id, unit: 'hero' })).toBe('英雄只能有一位');
  const barracks = placeBuilding('barracks', ...findSpot('barracks'), true);
  expect(command({ t: 'train', id: barracks.id, unit: 'hero' })).toBe('无法训练');
  expect(command({ t: 'train', id: altar.id, unit: 'ranger' })).toBe('无法训练');
});

test('the altar trains one hero per kind; the summon fixes the kind, whose unit gives the base stats', () => {
  expect(BDEF.altar.trains).toEqual(HERO_KINDS.map((k) => HEROES[k].unit));
  const { hero } = withHero();
  expect(G.hero.kind).toBe(HERO_KINDS[0]);
  expect(hero.def.key).toBe(HEROES[G.hero.kind].unit);
  expect(hero.def.hp).toBe(UDEF[HEROES[G.hero.kind].unit].hp);
  expect(G.hero.talents).toHaveLength(HEROES[G.hero.kind].talents.length);
});

test('a fallen hero leaves no walker; the altar revives it for less, keeping level and items', () => {
  const { altar, hero } = withHero();
  command({ t: 'buy', item: 'armor' });
  G.hero.xp = HERO.xpTo[0];
  runSim(0.1);
  const lv = G.hero.level;
  const zombies = G.infected;
  uDamage(hero, 1e6, 'chaos');
  runSim(HERO.bodyT + 1);
  expect(G.infected).toBe(zombies);
  expect(SOL.some((s) => (s.dying || s.alive ? s.def.hero : false))).toBe(false);
  const g0 = G.gold;
  expect(command({ t: 'train', id: altar.id, unit: 'hero' })).toBe('');
  expect(g0 - G.gold).toBe(Math.round(UDEF.hero.gold * HERO.revive));
  runSim(UDEF.hero.bt + 0.5);
  const back = heroUnit();
  expect(G.hero.level).toBe(lv);
  expect(back?.def.hp).toBe(UDEF.hero.hp + HERO.perLevel.hp + (IDEF.armor.hp ?? 0));
  expect(back?.hp).toBe(back?.def.hp);
});

test('kills within xpRange of the hero give xp by zombie health; enough xp levels up with stats', () => {
  const { hero } = withHero();
  const near = zSpawn(ZTYPE.fat, hero.x + 3, hero.z, true);
  zKill(near);
  expect(G.hero.xp).toBe(Math.round(ZT[ZTYPE.fat].hp * HERO.xpPerHp));
  const far = zSpawn(ZTYPE.fat, hero.x + HERO.xpRange + 5, hero.z, true);
  zKill(far);
  expect(G.hero.xp).toBe(Math.round(ZT[ZTYPE.fat].hp * HERO.xpPerHp));
  G.hero.xp = HERO.xpTo[2];
  runSim(0.1);
  expect(G.hero.level).toBe(4);
  expect(hero.def.dmg).toBe(UDEF.hero.dmg + 3 * HERO.perLevel.dmg);
  expect(hero.hp).toBe(hero.def.hp);
});

test('shopping: near a shop only; items add stats; a full pack refuses; selling refunds part', () => {
  const { shop, hero } = withHero();
  const g0 = G.gold;
  expect(command({ t: 'buy', item: 'sword' })).toBe('');
  expect(G.gold).toBe(g0 - IDEF.sword.gold);
  expect(hero.def.dmg).toBe(UDEF.hero.dmg + (IDEF.sword.dmg ?? 0));
  command({ t: 'buy', item: 'gloves' });
  expect(hero.def.rate).toBeCloseTo(UDEF.hero.rate * (IDEF.gloves.rate ?? 1));
  for (let k = 2; k < HERO.slots; k++) expect(command({ t: 'buy', item: 'boots' })).toBe('');
  expect(command({ t: 'buy', item: 'potion' })).toBe('背包已满');
  const g1 = G.gold;
  expect(command({ t: 'sell', slot: 0 })).toBe('');
  expect(G.gold).toBe(g1 + Math.floor(IDEF.sword.gold * HERO.sell));
  expect(hero.def.dmg).toBe(UDEF.hero.dmg);
  hero.x = shop.x + shop.def.w / 2 + HERO.shopR + 4;
  runSim(0.05);
  expect(command({ t: 'buy', item: 'potion' })).toBe('英雄需要在商店附近');
  expect(command({ t: 'sell', slot: 1 })).toBe('英雄需要在商店附近');
});

test('a potion heals up to full and is used up; equipment cannot be used; slots can be rearranged', () => {
  const { hero } = withHero();
  command({ t: 'buy', item: 'potion' });
  command({ t: 'buy', item: 'armor' });
  expect(command({ t: 'use', slot: 0 })).toBe('生命已满');
  expect(command({ t: 'use', slot: 1 })).toBe('装备携带即生效');
  hero.hp = 10;
  expect(command({ t: 'use', slot: 0 })).toBe('');
  expect(hero.hp).toBe(10 + (IDEF.potion.heal ?? 0));
  expect(G.hero.items[0]).toBe(null);
  expect(command({ t: 'moveItem', from: 1, to: 5 })).toBe('');
  expect(G.hero.items[5]).toBe('armor');
  expect(command({ t: 'moveItem', from: 1, to: 9 })).toBe('没有这一格');
});

test('a save keeps the hero: kind, level, items and its derived stats', () => {
  const { hero } = withHero();
  command({ t: 'buy', item: 'scope' });
  G.hero.xp = HERO.xpTo[0];
  runSim(0.1);
  const s = saveGame();
  const def = { ...hero.def };
  const kind = G.hero.kind;
  expect(s.g.hero.kind).toBe(kind);
  freshGame();
  expect(BLD.some((b) => b.def.key === 'altar')).toBe(false);
  (G.hero as { kind: string }).kind = 'none';
  loadGame(s);
  expect(G.hero.kind).toBe(kind);
  expect(heroUnit()?.def).toEqual(def);
  expect(G.hero.items[0]).toBe('scope');
});
