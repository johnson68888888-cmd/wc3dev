// Gear and the hero: explicit manual pickup via click / pickup command (never auto-picked up on walk-by or after
// dropping), passive backpack overflow, one active weapon limit, selling gear at a shop pays its price.
import { expect, test } from 'vitest';
import { HERO, HERO_TOTAL_SLOTS } from '../data/hero.ts';
import { LOOT } from '../data/loot.ts';
import { freeNear, runSim, withHero } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { type Drop, G } from '../sim/game-state.ts';
import type { DropId } from '../sim/ids.ts';
import { type Gear, gearSell } from './gear.ts';
import { dropGear } from './loot.ts';
import { carryCheck } from './pickup.ts';

const ring: Gear = { base: 'ring', q: 2, lv: 3, aff: [{ k: 'dmg', v: 4 }] };
const bow: Gear = { base: 'bow', q: 1, lv: 3, aff: [{ k: 'dmg', v: 6 }] };
const firstDrop = (): DropId => (G.loot.drops[0] as Drop).id;

test('gear at hero feet is never auto-picked up; explicit pickup command takes it and grants stats', () => {
  const { hero } = withHero();
  const dmg = hero.def.dmg;
  dropGear(structuredClone(ring), hero.x, hero.z);
  runSim(0.5);
  expect(G.loot.drops.length).toBe(1);
  expect(G.hero.items[0]).toBe(null);

  EV.clear();
  expect(command({ t: 'pickup', drop: firstDrop() })).toBe('');
  expect(G.loot.drops.length).toBe(0);
  expect(G.hero.items[0]).toEqual(ring);
  expect(hero.def.dmg).toBe(dmg + 4);
  let slot = -1;
  for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.itemPick) slot = EV.id[i] as number;
  expect(slot).toBe(0);
});

test('extra weapons and overflow items land in the passive backpack (no stats); full backpack refuses', () => {
  const { hero } = withHero();
  const baseDmg = hero.def.dmg;
  G.hero.items[0] = structuredClone(bow);
  const bow2: Gear = { base: 'bow', q: 2, lv: 3, aff: [{ k: 'dmg', v: 12 }] };
  expect(carryCheck(bow2)).toBe('');
  dropGear(structuredClone(bow2), hero.x, hero.z);
  expect(command({ t: 'pickup', drop: firstDrop() })).toBe('');
  expect(G.loot.drops.length).toBe(0);
  expect(G.hero.items[HERO.slots]).toEqual(bow2);
  expect(hero.def.dmg).toBe(baseDmg); // backpack slot grants no carried stats
  expect(command({ t: 'moveItem', from: HERO.slots, to: 1 })).toBe('oneWeapon');
  expect(command({ t: 'moveItem', from: HERO.slots, to: 0 })).toBe(''); // swapping weapons directly works
  expect(hero.def.dmg).toBe(baseDmg + 12);
  for (let s = HERO.slots; s < HERO_TOTAL_SLOTS; s++) G.hero.items[s] = 'potion';
  expect(carryCheck(bow)).toBe('oneWeapon');
  dropGear(structuredClone(bow), hero.x, hero.z);
  expect(command({ t: 'pickup', drop: firstDrop() })).toBe('oneWeapon');
  expect(G.loot.drops.length).toBe(1);
  G.hero.items.fill('potion');
  expect(carryCheck(ring)).toBe('bagFull');
});

test('dropped gear stays on the ground permanently even if the hero walks away and walks back over it', () => {
  const { hero } = withHero();
  G.hero.items[0] = structuredClone(ring);
  G.hero.items[1] = 'potion';
  expect(command({ t: 'dropItem', slot: 1 })).toBe('shopSellOnly');
  expect(command({ t: 'dropItem', slot: 0 })).toBe('');
  runSim(0.5);
  expect(G.loot.drops.length).toBe(1);
  expect(G.hero.items[0]).toBe(null);
  hero.x += LOOT.pickR * 3;
  runSim(1);
  hero.x -= LOOT.pickR * 3;
  runSim(5);
  // never auto-re-picked up or magnet-teleported
  expect(G.loot.drops.length).toBe(1);
  expect(G.hero.items[0]).toBe(null);
});

test('selling gear at a shop pays its price', () => {
  withHero();
  G.hero.items[0] = structuredClone(ring);
  const g0 = G.gold;
  expect(command({ t: 'sell', slot: 0 })).toBe('');
  expect(G.gold).toBe(g0 + gearSell(ring));
  expect(G.hero.items[0]).toBe(null);
});

test('the pickup event names the first free slot, not the last gear carried', () => {
  const { hero } = withHero();
  G.hero.items[1] = structuredClone(bow);
  dropGear(structuredClone(ring), hero.x, hero.z);
  EV.clear();
  expect(command({ t: 'pickup', drop: firstDrop() })).toBe('');
  let slot = -1;
  for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.itemPick) slot = EV.id[i] as number;
  expect(slot).toBe(0);
  expect(G.hero.items[slot]).toEqual(ring);
});

test('the pickup command walks the hero to a distant drop and only picks up the ordered item', () => {
  const { hero } = withHero();
  G.hero.items[0] = structuredClone(bow);
  const [tx, tz] = freeNear(hero.x + 8, hero.z);
  dropGear(structuredClone(ring), tx, tz);
  dropGear(structuredClone(ring), hero.x + 3, hero.z); // lies along the path; must NOT be auto-picked up
  const target = (G.loot.drops[0] as Drop).id;
  runSim(0.5);
  expect(G.loot.drops.length).toBe(2);
  expect(command({ t: 'pickup', drop: target })).toBe('');
  expect(runSim(12, () => G.loot.drops.length === 1)).toBe(true);
  expect(G.hero.items[1]).toEqual(ring);
  expect(G.hero.items[2]).toBe(null);
});

test('issuing another move order cancels a pending pickup order', () => {
  const { hero } = withHero();
  const [tx, tz] = freeNear(hero.x + 8, hero.z);
  dropGear(structuredClone(ring), tx, tz);
  expect(command({ t: 'pickup', drop: firstDrop() })).toBe('');
  expect(G.hero.pickId).toBe(firstDrop());
  command({ t: 'order', ids: [hero.id], kind: 'move', x: hero.x - 4, z: hero.z });
  expect(G.hero.pickId).toBe(0);
});

test('with a full pack the pickup command is refused and the item stays on the ground', () => {
  const { hero } = withHero();
  G.hero.items.fill('potion');
  dropGear(structuredClone(ring), ...freeNear(hero.x + 8, hero.z));
  expect(command({ t: 'pickup', drop: firstDrop() })).toBe('bagFull');
  runSim(2);
  expect(G.loot.drops.length).toBe(1);
  expect(G.hero.items.every((it) => it === 'potion')).toBe(true);
});

test('the pickup command takes gear the hero put down at its feet', () => {
  withHero();
  G.hero.items[0] = structuredClone(ring);
  expect(command({ t: 'dropItem', slot: 0 })).toBe('');
  expect(command({ t: 'pickup', drop: firstDrop() })).toBe('');
  expect(G.hero.items[0]).toEqual(ring);
  expect(command({ t: 'pickup', drop: 999 as DropId })).toBe('dropGone');
});
