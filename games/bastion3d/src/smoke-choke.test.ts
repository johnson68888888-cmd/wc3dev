// Smoke inhalation (smoke-choke.ts): soldiers in a cloud lose hp each smoke tick; others, the hero and zombies do not.
import { beforeEach, expect, test } from 'vitest';
import { dmgMul } from './data/damage.ts';
import { SMOKE_SIM } from './data/smoke.ts';
import { SMOKE_CHOKE } from './data/smoke-choke.ts';
import { G } from './game-state.ts';
import { heroUnit } from './hero.ts';
import { smokeLoad } from './smoke.ts';
import { smokeChokeStep } from './smoke-choke.ts';
import { withHero } from './test-fixtures.ts';
import { armorTake, uSpawn } from './units.ts';

const DT = 0.05;
const TICKS = 4;

/** Clock just past a smoke tick, then one choke step. */
function tick(): void {
  G.time = Math.ceil(G.time / SMOKE_SIM.tick + 1) * SMOKE_SIM.tick + DT / 2;
  smokeChokeStep(DT);
}

function soldierAt(x: number, z: number) {
  const s = uSpawn('ranger', x, z);
  s.hp = s.def.hp;
  return s;
}

beforeEach(() => {
  withHero();
  smokeLoad({ x: Float64Array.of(0), z: Float64Array.of(0), r: Float64Array.of(2), ttl: Float64Array.of(100) });
});

test('a soldier in a cloud loses dps × tick per smoke tick, one outside loses none', () => {
  const inside = soldierAt(0, 0);
  const outside = soldierAt(10, 0);
  const hit = SMOKE_CHOKE.dps * SMOKE_SIM.tick * dmgMul(SMOKE_CHOKE.atk, inside.def.armorType) * armorTake(inside.def);
  for (let i = 0; i < TICKS; i++) tick();
  expect(inside.hp).toBeCloseTo(inside.def.hp - hit * TICKS, 5);
  expect(outside.hp).toBe(outside.def.hp);
});

test('the hero standing in a cloud takes nothing', () => {
  const hero = heroUnit();
  if (!hero) throw new Error('no hero');
  hero.x = 0;
  hero.z = 0;
  const hp = hero.hp;
  const mate = soldierAt(0, 0);
  for (let i = 0; i < TICKS; i++) tick();
  expect(hero.hp).toBe(hp);
  expect(mate.hp).toBeLessThan(mate.def.hp);
});

test('no damage without a smoke tick', () => {
  const s = soldierAt(0, 0);
  G.time = SMOKE_SIM.tick * 8.5;
  smokeChokeStep(DT);
  expect(s.hp).toBe(s.def.hp);
});
