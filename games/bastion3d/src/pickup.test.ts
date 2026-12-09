// Gear and the hero: picked up when it walks by with a free slot or is sent to it, one weapon at most, items left too
// long fly to it, gear put down is not picked up again until the hero walks off, selling gear at a shop pays its price.
import { expect, test } from 'vitest';
import { command } from './commands.ts';
import { HERO, HERO_TOTAL_SLOTS } from './data/hero.ts';
import { LOOT } from './data/loot.ts';
import { E, EV } from './events.ts';
import { type Drop, G } from './game-state.ts';
import { type Gear, gearSell } from './gear.ts';
import type { DropId } from './ids.ts';
import { dropGear } from './loot.ts';
import { carryCheck } from './pickup.ts';
import { SIM_HZ, simStep } from './sim.ts';
import { freeNear, runSim, withHero } from './test-fixtures.ts';

const ring: Gear = { base: 'ring', q: 2, lv: 3, aff: [{ k: 'dmg', v: 4 }] };
const bow: Gear = { base: 'bow', q: 1, lv: 3, aff: [{ k: 'dmg', v: 6 }] };
const firstDrop = (): DropId => (G.loot.drops[0] as Drop).id;

test('the hero picks up gear at its feet and gains its stats', () => {
  const { hero } = withHero();
  const dmg = hero.def.dmg;
  dropGear(structuredClone(ring), hero.x, hero.z);
  runSim(0.1);
  expect(G.loot.drops.length).toBe(0);
  expect(G.hero.items[0]).toEqual(ring);
  expect(hero.def.dmg).toBe(dmg + 4);
});

test('extra weapons and overflow items land in the passive backpack (no stats); full backpack refuses', () => {
  const { hero } = withHero();
  const baseDmg = hero.def.dmg;
  G.hero.items[0] = structuredClone(bow);
  const bow2: Gear = { base: 'bow', q: 2, lv: 3, aff: [{ k: 'dmg', v: 12 }] };
  expect(carryCheck(bow2)).toBe('');
  dropGear(structuredClone(bow2), hero.x, hero.z);
  runSim(0.1);
  expect(G.loot.drops.length).toBe(0);
  expect(G.hero.items[HERO.slots]).toEqual(bow2);
  expect(hero.def.dmg).toBe(baseDmg); // backpack slot grants no carried stats
  expect(command({ t: 'moveItem', from: HERO.slots, to: 1 })).toBe('oneWeapon');
  expect(command({ t: 'moveItem', from: HERO.slots, to: 0 })).toBe(''); // swapping weapons directly works
  expect(hero.def.dmg).toBe(baseDmg + 12);
  for (let s = HERO.slots; s < HERO_TOTAL_SLOTS; s++) G.hero.items[s] = 'potion';
  expect(carryCheck(bow)).toBe('oneWeapon');
  dropGear(structuredClone(bow), hero.x, hero.z);
  runSim(0.1);
  expect(G.loot.drops.length).toBe(1);
  G.hero.items.fill('potion');
  expect(carryCheck(ring)).toBe('bagFull');
});

test('an item left flyAfter s flies to the hero', () => {
  const { hero } = withHero();
  G.hero.items.fill('potion');
  dropGear(structuredClone(ring), hero.x + 20, hero.z);
  runSim(LOOT.flyAfter - 1);
  expect(Math.hypot((G.loot.drops[0]?.x ?? 0) - hero.x, (G.loot.drops[0]?.z ?? 0) - hero.z)).toBeGreaterThan(10);
  runSim(1.5);
  expect(Math.hypot((G.loot.drops[0]?.x ?? 0) - hero.x, (G.loot.drops[0]?.z ?? 0) - hero.z)).toBeLessThan(LOOT.pickR);
  G.hero.items[5] = null;
  runSim(0.1);
  expect(G.hero.items[5]).toEqual(ring);
});

test('gear put down stays down until the hero walks off; shop items cannot be put down', () => {
  const { hero } = withHero();
  G.hero.items[0] = structuredClone(ring);
  G.hero.items[1] = 'potion';
  expect(command({ t: 'dropItem', slot: 1 })).toBe('shopSellOnly');
  expect(command({ t: 'dropItem', slot: 0 })).toBe('');
  runSim(0.5);
  expect(G.loot.drops.length).toBe(1);
  expect(G.hero.items[0]).toBe(null);
  hero.x += LOOT.pickR * 2;
  runSim(0.1);
  hero.x -= LOOT.pickR * 2;
  runSim(0.1);
  expect(G.hero.items[0]).toEqual(ring);
});

test('selling gear at a shop pays its price', () => {
  withHero();
  G.hero.items[0] = structuredClone(ring);
  const g0 = G.gold;
  expect(command({ t: 'sell', slot: 0 })).toBe('');
  expect(G.gold).toBe(g0 + gearSell(ring));
  expect(G.hero.items[0]).toBe(null);
});

test('the pickup event names the slot the gear went into (the first free one, not the last gear carried)', () => {
  const { hero } = withHero();
  G.hero.items[1] = structuredClone(bow);
  dropGear(structuredClone(ring), hero.x, hero.z);
  EV.clear();
  simStep(1 / SIM_HZ);
  let slot = -1;
  for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.itemPick) slot = EV.id[i] as number;
  expect(slot).toBe(0);
  expect(G.hero.items[slot]).toEqual(ring);
});

test('the pickup command walks the hero to a drop and the item lands in the first free slot', () => {
  const { hero } = withHero();
  G.hero.items[0] = structuredClone(bow);
  dropGear(structuredClone(ring), ...freeNear(hero.x + 8, hero.z));
  const drop = firstDrop();
  runSim(0.5);
  expect(G.loot.drops.length).toBe(1);
  expect(command({ t: 'pickup', drop })).toBe('');
  expect(runSim(LOOT.flyAfter / 2, () => G.loot.drops.length === 0)).toBe(true);
  expect(G.hero.items[1]).toEqual(ring);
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
