// Hero rules: the altar summons one hero at a time, revives it with level and items kept; kills nearby
// level it up; gear bought near a shop is worn in its slot, potions heal and are used up, selling refunds part;
// stackable items share a slot up to their stack, are sold and drunk one at a time, and their group cools down.
import { expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { heroRevives, trainCost } from '../buildings/train.ts';
import { BDEF } from '../data/buildings.ts';
import { BAG0, HERO, HERO_KINDS, HERO_TOTAL_SLOTS, HEROES, POT0 } from '../data/hero.ts';
import { IDEF } from '../data/items.ts';
import { UDEF } from '../data/units.ts';
import { HERO_ATTRS, PER_POINT } from '../data/vitals.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { findSpot, freshGame, runSim, withHero } from '../dev/test-fixtures.ts';
import type { Gear } from '../gear/gear.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SOL, uDamage } from '../units/units.ts';
import { zKill } from '../zombies/zombie-damage.ts';
import { zSpawn } from '../zombies/zombies.ts';
import { heroUnit, stackOf } from './hero.ts';

/** The armor slot (index in GEAR_SLOTS). */
const ARMOR = 3;

test('one hero: a second summon is refused, at this altar or another, until it falls', () => {
  const { altar, hero } = withHero();
  expect(hero.def.hp).toBe(UDEF.hero.hp);
  expect(command({ t: 'train', id: altar.id, unit: 'hero' })).toBe('heroOne');
  const other = placeBuilding('altar', ...findSpot('altar'), true);
  expect(command({ t: 'train', id: other.id, unit: 'hero' })).toBe('heroOne');
  const barracks = placeBuilding('barracks', ...findSpot('barracks'), true);
  expect(command({ t: 'train', id: barracks.id, unit: 'hero' })).toBe('cantTrain');
  expect(command({ t: 'train', id: altar.id, unit: 'ranger' })).toBe('cantTrain');
});

test('the altar trains one hero per kind; the summon fixes the kind, whose unit gives the base stats', () => {
  expect(BDEF.altar.trains).toEqual(HERO_KINDS.map((k) => HEROES[k].unit));
  const { hero } = withHero();
  expect(G.hero.kind).toBe(HERO_KINDS[0]);
  expect(hero.def.key).toBe(HEROES[G.hero.kind].unit);
  expect(hero.def.hp).toBe(UDEF[HEROES[G.hero.kind].unit].hp);
  expect(G.hero.talents).toHaveLength(HEROES[G.hero.kind].talents.length);
});

test.each(HERO_KINDS)('%s can be picked with no resources and cancelling earns nothing', (kind) => {
  freshGame();
  const altar = placeBuilding('altar', ...findSpot('altar'), true);
  const w = wallet(HUMAN);
  w.gold = w.wood = 0;
  expect(command({ t: 'train', id: altar.id, unit: HEROES[kind].unit })).toBe('');
  expect([w.gold, w.wood]).toEqual([0, 0]);
  expect(command({ t: 'cancelTrain', id: altar.id, index: 0 })).toBe('');
  expect([w.gold, w.wood]).toEqual([0, 0]);
});

test('a fallen hero leaves no walker; the altar charges a fixed revival fee, keeping level and items', () => {
  const { altar, hero } = withHero();
  command({ t: 'buy', item: 'armor' });
  G.hero.xp = HERO.xpTo[0];
  runSim(0.1);
  const lv = G.hero.level;
  G.hero.upgrades[G.hero.kind][0] = 7;
  const zombies = G.infected;
  uDamage(hero, 1e6, 'chaos');
  runSim(HERO.bodyT + 1);
  expect(G.infected).toBe(zombies);
  expect(SOL.some((s) => (s.dying || s.alive ? s.def.hero : false))).toBe(false);
  // Only the summoned hero kind may revive; unchosen hero kinds never turn into "revive".
  expect(heroRevives(UDEF.hero)).toBe(true);
  expect(heroRevives(UDEF.iron)).toBe(false);
  expect(heroRevives(UDEF.blademaster)).toBe(false);
  expect(trainCost(UDEF.iron).gold).toBe(UDEF.iron.gold);
  expect(trainCost(UDEF.blademaster).gold).toBe(UDEF.blademaster.gold);
  expect(command({ t: 'train', id: altar.id, unit: 'blademaster' })).toBe('heroOne');
  const g0 = wallet(HUMAN).gold;
  const wood0 = wallet(HUMAN).wood;
  expect(command({ t: 'train', id: altar.id, unit: 'hero' })).toBe('');
  expect(g0 - wallet(HUMAN).gold).toBe(HERO.revive.gold);
  expect(wood0 - wallet(HUMAN).wood).toBe(HERO.revive.wood);
  runSim(UDEF.hero.bt + 0.5);
  const back = heroUnit();
  expect(G.hero.upgrades[G.hero.kind][0]).toBe(7);
  expect(G.hero.level).toBe(lv);
  const W = HERO_ATTRS.watcher;
  expect(back?.def.hp).toBeCloseTo(UDEF.hero.hp + W.gain.str * PER_POINT.hp + (IDEF.armor.hp ?? 0), 6);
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
  expect(hero.def.dmg).toBeCloseTo(UDEF.hero.dmg + 3 * HERO_ATTRS.watcher.gain.agi * PER_POINT.dmg, 6);
  expect(hero.hp).toBe(hero.def.hp);
});

test('shopping: near a shop only; gear to its slot, else the backpack; a full pack refuses; selling refunds', () => {
  const { shop, hero } = withHero();
  const g0 = wallet(HUMAN).gold;
  wallet(HUMAN).gold = 1e5;
  expect(command({ t: 'buy', item: 'sword' })).toBe('');
  expect(wallet(HUMAN).gold).toBe(1e5 - IDEF.sword.gold);
  expect((G.hero.items[0] as Gear).shop).toBe('sword');
  expect(hero.def.dmg).toBe(UDEF.hero.dmg + (IDEF.sword.dmg ?? 0));
  command({ t: 'buy', item: 'gloves' });
  expect((G.hero.items[1] as Gear).shop).toBe('gloves');
  expect(hero.def.rate).toBeCloseTo(UDEF.hero.rate * (IDEF.gloves.rate ?? 1));
  for (let k = 0; k <= POT0 - BAG0; k++) expect(command({ t: 'buy', item: 'boots' })).toBe('');
  expect(command({ t: 'buy', item: 'boots' })).toBe('bagFull');
  expect(command({ t: 'buy', item: 'potion' })).toBe(''); // the consumable bar is apart
  expect(command({ t: 'sell', slot: 0 })).toBe('vaultFull');
  wallet(HUMAN).gold = 1000;
  const g1 = wallet(HUMAN).gold;
  expect(command({ t: 'sell', slot: 0 })).toBe('');
  expect(wallet(HUMAN).gold).toBe(g1 + Math.floor(IDEF.sword.gold * HERO.sell));
  expect(hero.def.dmg).toBe(UDEF.hero.dmg);
  hero.x = shop.x + shop.def.w / 2 + HERO.shopR + 4;
  runSim(0.05);
  expect(command({ t: 'buy', item: 'potion' })).toBe('nearShop');
  expect(command({ t: 'sell', slot: 1 })).toBe('nearShop');
  expect(g0).toBeGreaterThan(0);
});

test('a potion heals up to full and is used up; gear cannot be used; worn gear moves only to its slot', () => {
  const { hero } = withHero();
  command({ t: 'buy', item: 'potion' });
  command({ t: 'buy', item: 'armor' });
  expect(command({ t: 'use', slot: POT0 })).toBe('hpFull');
  expect(command({ t: 'use', slot: ARMOR })).toBe('gearEffect');
  hero.hp = 10;
  expect(command({ t: 'use', slot: POT0 })).toBe('');
  expect(hero.hp).toBe(10 + (IDEF.potion.heal ?? 0));
  expect(G.hero.items[POT0]).toBe(null);
  expect(command({ t: 'moveItem', from: ARMOR, to: 0 })).toBe('wrongSlot');
  expect(command({ t: 'moveItem', from: ARMOR, to: BAG0 })).toBe('');
  expect(hero.def.armor).toBe(UDEF.hero.armor);
  expect(command({ t: 'moveItem', from: BAG0, to: ARMOR })).toBe('');
  expect(hero.def.armor).toBe((UDEF.hero.armor ?? 0) + (IDEF.armor.armor ?? 0));
  expect(command({ t: 'moveItem', from: 1, to: HERO_TOTAL_SLOTS + 1 })).toBe('noSlot');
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
  expect((G.hero.items[5] as Gear).shop).toBe('scope');
});

const P = IDEF.potion;
const counts = (): number[] => [...G.hero.counts];

test('potions stack: a buy fills a stack before a new slot, even with a full bar; selling takes one', () => {
  withHero();
  wallet(HUMAN).gold = 100 * P.gold * stackOf('potion');
  for (let k = 0; k < stackOf('potion'); k++) expect(command({ t: 'buy', item: 'potion' })).toBe('');
  expect(G.hero.items[POT0]).toBe('potion');
  expect(counts()[POT0]).toBe(stackOf('potion'));
  expect(G.hero.items[POT0 + 1]).toBe(null);
  command({ t: 'buy', item: 'potion' }); // a full stack splits into the next free slot
  expect(G.hero.items[POT0 + 1]).toBe('potion');
  expect(counts()[POT0 + 1]).toBe(1);
  command({ t: 'buy', item: 'scrollTp' });
  expect(command({ t: 'buy', item: 'potion' })).toBe('');
  expect(counts()[POT0 + 1]).toBe(2);
  expect(command({ t: 'buy', item: 'scrollHaste' })).toBe('bagFull');
  wallet(HUMAN).gold = 1000;
  const g = wallet(HUMAN).gold;
  const S = POT0 + 1;
  expect(command({ t: 'sell', slot: S })).toBe('');
  expect(wallet(HUMAN).gold).toBe(g + Math.floor(P.gold * HERO.sell));
  expect([G.hero.items[S], counts()[S]]).toEqual(['potion', 1]);
  command({ t: 'sell', slot: S });
  expect([G.hero.items[S], counts()[S]]).toEqual([null, 0]);
});

test('moving a potion stack onto another merges what fits; a full stack or another item swaps', () => {
  withHero();
  const [A, B, C] = [POT0, POT0 + 1, POT0 + 2];
  wallet(HUMAN).gold = 100 * P.gold * stackOf('potion');
  for (let k = 0; k < stackOf('potion') + 2; k++) command({ t: 'buy', item: 'potion' });
  wallet(HUMAN).gold = 1000;
  command({ t: 'sell', slot: A });
  expect(command({ t: 'moveItem', from: B, to: A })).toBe(''); // 2 onto a stack one short: 1 moves, 1 stays
  expect(counts().slice(A, C)).toEqual([stackOf('potion'), 1]);
  command({ t: 'moveItem', from: A, to: B }); // a full stack onto a single one: room for all but one
  expect(counts().slice(A, C)).toEqual([1, stackOf('potion')]);
  command({ t: 'buy', item: 'scrollTp' });
  command({ t: 'moveItem', from: B, to: C });
  expect(G.hero.items.slice(A, C + 1)).toEqual(['potion', 'scrollTp', 'potion']);
  expect(counts().slice(A, C + 1)).toEqual([1, 1, stackOf('potion')]);
  command({ t: 'moveItem', from: A, to: C }); // onto a full stack: swap
  expect(counts().slice(A, C + 1)).toEqual([stackOf('potion'), 1, 1]);
});

test('drinking takes one of the stack and cools the heal group down; the last one empties the slot', () => {
  const { hero } = withHero();
  wallet(HUMAN).gold = 100 * P.gold;
  command({ t: 'buy', item: 'potion' });
  command({ t: 'buy', item: 'potion' });
  hero.hp = 10;
  expect(command({ t: 'use', slot: POT0 })).toBe('');
  expect(hero.hp).toBe(10 + (P.heal ?? 0));
  expect(counts()[POT0]).toBe(1);
  expect(G.hero.itemCd.heal).toBe(P.cd);
  hero.hp = 10;
  expect(command({ t: 'use', slot: POT0 })).toBe('itemCd');
  runSim((P.cd ?? 0) - 0.5);
  expect(command({ t: 'use', slot: POT0 })).toBe('itemCd');
  runSim(0.6);
  hero.hp = 10;
  expect(command({ t: 'use', slot: POT0 })).toBe('');
  expect([G.hero.items[POT0], counts()[POT0]]).toEqual([null, 0]);
});

test('stack counts and item cooldowns are in the state hash and the save', () => {
  const { hero } = withHero();
  wallet(HUMAN).gold = 100 * P.gold;
  command({ t: 'buy', item: 'potion' });
  command({ t: 'buy', item: 'potion' });
  hero.hp = 10;
  command({ t: 'use', slot: POT0 });
  const h = stateHash();
  G.hero.counts[POT0]++;
  expect(stateHash()).not.toBe(h);
  G.hero.counts[POT0]--;
  G.hero.itemCd.heal /= 2;
  expect(stateHash()).not.toBe(h);
  G.hero.itemCd.heal *= 2;
  expect(stateHash()).toBe(h);
  const s = saveGame();
  freshGame();
  loadGame(s);
  expect(stateHash()).toBe(h);
  expect([G.hero.counts[POT0], G.hero.itemCd.heal]).toEqual([1, P.cd]);
});
