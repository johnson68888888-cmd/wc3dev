// @vitest-environment happy-dom
// Status rows: soldiers, the hero and buildings show only the effects that are on them now.
import { rngStream } from '@wc3dev/core';
import { h, render } from 'preact';
import { beforeEach, expect, test } from 'vitest';
import { mutationStep } from '../ai/horde-research.ts';
import { placeBuilding } from '../buildings/buildings.ts';
import { FACTION } from '../data/factions.ts';
import { MUTATIONS } from '../data/mutations.ts';
import { Q } from '../data/quality.ts';
import { SKILL } from '../data/skills.ts';
import { STATUS } from '../data/status.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { freshGame, withHero } from '../dev/test-fixtures.ts';
import { rollGear } from '../gear/gear.ts';
import { CMD } from '../sim/commands.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { uSpawn } from '../units/units.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { zombieCombat } from './sel-stats.ts';
import { buildingStatus, StatusRow, soldierStatus, zombieStatus } from './status-row.tsx';

beforeEach(() => freshGame(true));

const keys = (s: ReturnType<typeof uSpawn>): string[] => soldierStatus(s).map((x) => x.k);

test('a fresh soldier has no negative debuffs and gains the hero aura when nearby', () => {
  const { hero } = withHero();
  const r = uSpawn('ranger', hero.x + 2, hero.z);
  expect(keys(r)).toEqual([]);
  G.hero.skills.aura = 1;
  expect(keys(r)).toEqual(['aura']);
});

test('a status names every source that applies it (slows share one factor; either aura skill speeds attacks)', () => {
  expect(STATUS.slow.from).toContain(SKILL.frostnova.name);
  expect(STATUS.aura.from).toContain(SKILL.bloodlust.name);
});

test('the iron guard mending aura shows on buildings inside it only; the hero curses show while carried', () => {
  const { hero, altar, shop } = withHero('iron');
  expect(buildingStatus(altar).map((x) => x.k)).toEqual([]);
  G.hero.skills.mend = 1;
  hero.x = altar.x;
  hero.z = altar.z;
  expect(buildingStatus(altar).map((x) => x.k)).toContain('mend');
  const far = Math.hypot(shop.x - hero.x, shop.z - hero.z) > SKILL.mend.r + 2;
  if (far) expect(buildingStatus(shop).map((x) => x.k)).not.toContain('mend');
  expect(keys(hero)).not.toContain('thirst');
  G.hero.items[0] = { ...rollGear(Q.purple, 5, rngStream(3, 't')), curse: 'thirst' };
  expect(keys(hero)).toContain('thirst');
  expect(keys(hero)).not.toContain('bleed');
});

test('a kill streak shows on every soldier while it runs', () => {
  const r = uSpawn('ranger', 30, 30);
  expect(keys(r)).not.toContain('streak');
  G.streakTier = 0;
  G.streakT = 3;
  expect(keys(r)).toContain('streak');
});

test('only a scouted pool shows timed research, then only horde zombies show its permanent icon', () => {
  newGame(2.2, 3);
  const b = placeBuilding('pool', 30, 30, true);
  const i = zSpawn(ZTYPE.walker, 10, 10);
  const j = zSpawn(ZTYPE.walker, 11, 10);
  Z.f[j] = FACTION.neutral;
  const f = FACTION.horde;
  const d = MUTATIONS.hide;
  wallet(f).essence = d.essence;
  expect(CMD.exec(G, { t: 'horde', op: 'mutate', key: 'hide', pool: b.id, f }) ?? '').toBe('');
  G.time += d.time / 2;
  expect(buildingStatus(b)).toHaveLength(0);
  b.seen = true;
  const el = document.createElement('div');
  render(h(StatusRow, { list: buildingStatus(b) }), el);
  expect(el.querySelector('[data-status=hide] .ic')).toBeTruthy();
  expect(el.textContent).toContain(`${d.name} 50%`);
  expect(el.querySelector('.sec')?.textContent).toBe(`${d.time / 2}s`);
  expect(zombieStatus(i)).toHaveLength(0);
  G.time += d.time / 2;
  mutationStep(1 / SIM_HZ);
  expect(buildingStatus(b)).toHaveLength(0);
  expect(zombieStatus(i)).toEqual([{ k: 'hide', left: -1, share: 1, n: 1 }]);
  expect(zombieStatus(j)).toHaveLength(0);
  render(null, el);
});

test('the attack tip uses the siege bonus against buildings for a walker and the King, never a guard', () => {
  newGame(2.2, 3);
  const pool = placeBuilding('pool', 30, 30, true);
  const f = FACTION.horde;
  const d = MUTATIONS.siege;
  wallet(f).essence = d.essence;
  expect(CMD.exec(G, { t: 'horde', op: 'mutate', key: 'siege', pool: pool.id, f }) ?? '').toBe('');
  G.time += d.time;
  mutationStep(1 / SIM_HZ);
  for (const type of [ZTYPE.walker, ZTYPE.boss] as const) {
    const i = zSpawn(type, 10, 10);
    const line = `对建筑攻击 ${Math.round(ZT[type].bdmg * d.factor)}`;
    expect(zombieCombat(i).atk?.lines()).toContain(line);
    Z.f[i] = FACTION.neutral;
    expect(zombieCombat(i).atk?.lines()).not.toContain(line);
  }
});
