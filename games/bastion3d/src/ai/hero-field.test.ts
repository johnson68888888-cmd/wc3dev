// Hero field orders: risk, timing, sight, crowd aim, equipment and supplies.
import { expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { BAG0, POT0 } from '../data/hero.ts';
import { HERO_AI as A } from '../data/hero-ai.ts';
import { SKILL } from '../data/skills.ts';
import { dummy, freeNear, withHero } from '../dev/test-fixtures.ts';
import type { Gear } from '../gear/gear.ts';
import { dropGear } from '../gear/loot.ts';
import { heroRefresh } from '../heroes/hero.ts';
import { autocastStep } from '../heroes/hero-autocast.ts';
import { command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { vVisible } from '../world/vision.ts';
import { think } from './brain.ts';
import { heroPilot } from './control-state.ts';
import { HERO_BRAIN as brain } from './hero-brain.ts';

const bow = (v: number): Gear => ({ base: 'bow', lv: 1, q: 0, aff: [{ k: 'dmg', v }] });
const camp = (x: number, tier = 0) => ({ x, z: 0, tier, left: 1, refilledAt: 0 });
function setup() {
  const { hero } = withHero();
  command({ t: 'heroPilot', on: true });
  vVisible.fill(1);
  G.camps = [camp(60)];
  return hero;
}
function act(): void {
  if (brain.sense()) think(brain);
}

test('camp ranking rejects overwhelming strength and prefers the nearer weak camp, then comes home', () => {
  const s = setup();
  G.camps = [camp(24, 2)];
  act();
  expect(heroPilot().camp).toBe(-1);
  G.camps.push(camp(-80), camp(60));
  act();
  expect(heroPilot().camp).toBe(2);
  expect(s.order).toMatchObject({ kind: 'attack', x: 60 });
  s.x = 60;
  G.camps[2].left = 0;
  act();
  expect(s.order.kind).toBe('move');
  expect(Math.abs(s.order.x)).toBeLessThan(20);
});

test('recall when the way home takes the time left, and all night, favours visible attackers', () => {
  const s = setup();
  s.x = 50;
  const way = (x: number): number => (2 * Math.abs(x - s.x) + 50) * (A.detour / s.def.spd) + A.defendBefore;
  G.nextWave = G.time + way(G.camps[0].x) + A.fight + 5;
  act();
  expect(heroPilot().camp).toBe(0);
  dummy(0, -13);
  G.nextWave = G.time + way(s.x) - 1;
  act();
  expect(heroPilot().camp).toBe(-1);
  expect(s.order).toMatchObject({ kind: 'move', z: -A.post });
  vVisible.fill(0);
  G.nextWave += 100;
  G.night = true;
  act();
  const [x, z] = freeNear(A.post, 0);
  expect(s.order).toMatchObject({ kind: 'move', x, z });
  expect(heroPilot().camp).toBe(-1);
});

test('retreat starts below threshold, stays latched until recovery and uses the nearer brazier', () => {
  const s = setup();
  s.x = 30;
  s.z = 0;
  const b = placeBuilding('brazier', 20, 0, true);
  s.hp = s.def.hp * A.retreat;
  act();
  expect(heroPilot().retreat).toBe(false);
  s.hp--;
  act();
  expect(heroPilot().retreat).toBe(true);
  expect(s.order.kind).toBe('move');
  expect(Math.abs(s.order.x - b.x)).toBeLessThan(A.arrived);
  s.x = b.x + 1;
  s.hp = s.def.hp * A.resume - 1;
  act();
  act();
  expect(s.order.kind).toBe('hold');
  expect(heroPilot().retreat).toBe(true);
  s.hp = s.def.hp * A.resume;
  act();
  expect(heroPilot().retreat).toBe(false);
  expect(s.order.kind).toBe('attack');
});

test('a visible encirclement forces even a healthy hero back', () => {
  const s = setup();
  for (let i = 0; i < A.surroundCount; i++) {
    const a = (i * Math.PI * 2) / A.surroundCount;
    dummy(s.x + Math.cos(a), s.z + Math.sin(a));
  }
  vVisible.fill(0);
  act();
  expect(heroPilot().retreat).toBe(false);
  vVisible.fill(1);
  act();
  expect(heroPilot().retreat).toBe(true);
  expect(s.order.kind).toBe('move');
});

test('pickup needs sight and space and skips player drops', () => {
  const s = setup();
  const g = bow(2);
  dropGear(bow(1), s.x, s.z, true);
  dropGear(g, s.x, s.z);
  vVisible.fill(0);
  act();
  expect(G.loot.drops).toHaveLength(2);
  vVisible.fill(1);
  act();
  expect(G.hero.items[0]).toBe(g);
  expect(G.loot.drops).toHaveLength(1);
  for (let i = BAG0; i < POT0; i++) G.hero.items[i] = bow(1);
  dropGear(bow(3), s.x, s.z);
  act();
  expect(G.loot.drops).toHaveLength(2);
  act();
  expect(G.loot.drops).toHaveLength(1);
});

test('only a positive gear gain is equipped. Only the weakest spare in a full bag is salvaged', () => {
  setup();
  const h = G.hero;
  const better = bow(12);
  h.items[0] = bow(7);
  h.items[BAG0] = better;
  heroRefresh();
  act();
  expect(h.items[0]).toBe(better);
  act();
  expect(h.items[0]).toBe(better);
  expect(h.items[BAG0]).not.toBeNull();
  for (let i = BAG0 + 1; i < POT0; i++) h.items[i] = bow(4);
  h.items[POT0 - 2] = bow(1);
  act();
  expect(h.items[POT0 - 2]).toBeNull();
  expect(EV.kind.subarray(0, EV.n)).toContain(E.salvaged);
  act();
  expect(h.items.slice(BAG0, POT0).filter(Boolean)).toHaveLength(POT0 - BAG0 - 1);
});

test('buys only up to the potion target and drinks on injury away from town', () => {
  const s = setup();
  act();
  act();
  expect(G.hero.counts[POT0]).toBe(A.bottles);
  s.x = 40;
  s.hp = s.def.hp * A.drink;
  act();
  expect(G.hero.counts[POT0]).toBe(A.bottles);
  s.hp--;
  act();
  expect(G.hero.counts[POT0]).toBe(A.bottles - 1);
  expect(s.hp).toBeGreaterThan(s.def.hp * A.drink);
  act();
  expect(G.hero.counts[POT0]).toBe(A.bottles - 1);
});

test('delegated autocast obeys the visible enemy threshold, aims at a cluster and leaves toggles untouched', () => {
  const s = setup();
  const h = G.hero;
  h.skills.flare = 1;
  h.auto.pierce = true;
  const saved = { ...h.auto };
  dummy(s.x + 2, s.z);
  for (let i = 1; i < SKILL.flare.auto.n - 1; i++) dummy(s.x + 10, s.z);
  act();
  expect(h.zones).toHaveLength(0);
  dummy(s.x + 10, s.z);
  vVisible.fill(0);
  act();
  expect(h.zones).toHaveLength(0);
  vVisible.fill(1);
  act();
  expect(h.zones[0].x).toBeCloseTo(s.x + 10);
  expect(h.auto).toEqual(saved);
  command({ t: 'halt', kind: 'hold', ids: [s.id] });
  h.cd.flare = 0;
  act();
  autocastStep();
  expect(h.zones).toHaveLength(1);
});

test('equal crowds favour the tower front, with cooldown and mana enforced', () => {
  const s = setup();
  G.hero.skills.pierce = 1;
  placeBuilding('tower', s.x - 10, s.z + 2, true);
  dummy(s.x - 10, s.z);
  dummy(s.x + 10, s.z);
  const mana = G.hero.mp;
  G.hero.mp = 0;
  act();
  expect(G.hero.cd.pierce).toBe(0);
  G.hero.mp = mana;
  act();
  expect(G.hero.cd.pierce).toBeGreaterThan(0);
  expect(Math.sin(s.yaw)).toBeLessThan(0);
  const left = G.hero.mp;
  act();
  expect(G.hero.mp).toBe(left);
});
