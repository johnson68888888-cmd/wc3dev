// Timed queues, inheritance and all nine one-time battlefield effects.
import { beforeEach, expect, test } from 'vitest';
import { DOCTRINES, type Doctrine, PROJECTS } from '../data/studies.ts';
import { SOLDIER } from '../data/units.ts';
import { ZOMBIE, ZTYPE } from '../data/zombies.ts';
import { completeStudy, findSpot, freshGame, openGround } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, sight, wallet } from '../sim/game-state.ts';
import { firePotBurst, mortarBurst } from '../units/firebearer.ts';
import { fireAtSol, foeLand } from '../units/proj-foe.ts';
import { shotNoise } from '../units/proj-store.ts';
import { fireProj, P, stepProjs } from '../units/projectiles.ts';
import { uSpawn } from '../units/units.ts';
import { cellIdx } from '../world/grid.ts';
import { tauntRange } from '../zombies/guard.ts';
import { zKill } from '../zombies/zombie-damage.ts';
import { Z, zIndex, zSpawn } from '../zombies/zombies.ts';
import { BLD, bDamage, placeBuilding } from './buildings.ts';
import { researchStep } from './research.ts';

beforeEach(() => freshGame(true));
test('same-type construction, new sites, independent projects, save and cancellation', () => {
  const cc = BLD[0];
  const t = placeBuilding('tower', ...findSpot('tower'), true);
  const u = placeBuilding('tower', ...findSpot('tower'), true);
  const h = placeBuilding('house', ...findSpot('house'), true);
  for (const b of [t, h, cc]) expect(command({ t: 'upgrade', id: b.id })).toBe('');
  expect(command({ t: 'upgrade', id: u.id })).not.toBe('');
  expect(command({ t: 'research', key: 'fort', id: cc.id })).toBe('');
  expect(command({ t: 'research', key: 'beacon', id: cc.id })).not.toBe('');
  const gold = wallet(HUMAN).gold;
  expect(command({ t: 'cancelResearch', id: cc.id, key: 'cc' })).toBe('');
  expect(wallet(HUMAN).gold - gold).toBe(PROJECTS.cc[0][0]);
  expect(G.research.map((j) => j.key)).toEqual(['tower', 'house', 'fort']);
  const rising = placeBuilding('tower', ...findSpot('tower'), false);
  const save = saveGame();
  const hash = stateHash();
  loadGame(save);
  expect(stateHash()).toBe(hash);
  G.time += 19;
  researchStep(0);
  expect(BLD[t.id].lv).toBe(1);
  G.time++;
  researchStep(0);
  const future = placeBuilding('tower', ...findSpot('tower'), true);
  for (const b of [t, u, rising, future])
    expect(BLD[b.id]).toMatchObject({ lv: 2, st: { model: 'tower2', range: 17 } });
  expect(BLD[h.id].lv).toBe(1);
  completeStudy('house');
  expect(BLD[h.id].lv).toBe(2);
});
function learn(key: Doctrine): void {
  const d = DOCTRINES[key];
  const b = d.building === 'cc' ? BLD[0] : placeBuilding('barracks', ...findSpot('barracks'), true);
  const c = { t: 'research' as const, id: b.id, key };
  if (d.keep) {
    expect(command(c)).toContain('要塞');
    expect(command({ t: 'upgrade', id: b.id })).toBe('');
    completeStudy('cc');
  }
  const w = wallet(HUMAN);
  const gold = w.gold;
  const wood = w.wood;
  expect(command(c)).toBe('');
  expect([gold - w.gold, wood - w.wood]).toEqual([d.gold, d.wood]);
  G.time += 29;
  researchStep(0);
  expect(G.doctrines[key]).toBeUndefined();
  G.time++;
  researchStep(0);
  expect(G.doctrines[key]).toBe(true);
  expect(command(c)).not.toBe('');
}
test('tower shields extend taunt and reduce incoming projectile damage', () => {
  const s = uSpawn('guardsman', 30, 10);
  function shot() {
    const hp = s.hp;
    fireAtSol(30, 1, 10, s.slot, 30, 'chaos', SOLDIER.arrow, 1);
    foeLand(P.n - 1);
    return hp - s.hp;
  }
  expect(tauntRange(s)).toBe(6);
  const base = shot();
  learn('shield');
  expect(tauntRange(s)).toBe(8);
  expect(shot()).toBeCloseTo(base * 0.6);
});
function ranged(key: 'sniper' | 'ranger') {
  const s = uSpawn(key, 30, 10);
  const z = zSpawn(ZTYPE.fat, 30, 14, false);
  zIndex();
  fireProj(30, 1.55, 10, z, 20, 'chaos', key === 'sniper' ? SOLDIER.sniperShot : SOLDIER.rangerShot, s.slot);
  stepProjs(0.1);
  return z;
}
test('piercing sniper rounds remove the fat zombie armour', () => {
  learn('pierce');
  const i = ranged('sniper');
  expect(Z.mhp[i] - Z.hp[i]).toBeCloseTo(20);
});
test('barbed ranger arrows slow on contact', () => {
  learn('barb');
  const i = ranged('ranger');
  expect(Z.slow[i]).toBeCloseTo(1.5);
  expect(Z.slowK[i]).toBeCloseTo(0.85);
});
test('controlled pot and mortar fires leave contained ground patches', () => {
  learn('alchemy');
  openGround(30, 10, 9);
  firePotBurst(30, 10);
  mortarBurst(36, 10);
  for (const x of [30, 36]) expect(G.contained[cellIdx(x, 10)]).toBe(true);
});
test('silencing only affects our shots', () => {
  learn('quiet');
  expect(shotNoise(HUMAN)).toBe(0.6);
  expect(shotNoise(HUMAN + 1)).toBe(1);
});
test('watch fires restore a tenth of daytime sight at night', () => {
  G.night = false;
  const day = sight();
  G.night = true;
  expect(sight()).toBeCloseTo(day * 0.8);
  learn('beacon');
  expect(sight()).toBeCloseTo(day * 0.9);
  expect(sight(HUMAN + 1)).toBeCloseTo(day * 0.8);
});
test('militia cuts infections from a destroyed timber home', () => {
  learn('militia');
  const b = placeBuilding('house', ...findSpot('house'), true);
  const before = G.infected;
  bDamage(b, 1e6, 'chaos');
  expect(G.infected - before).toBe(2);
});
test('keep merlons expand both existing and future garrisons', () => {
  const tower = placeBuilding('tower', ...findSpot('tower'), true);
  learn('merlon');
  const lookout = placeBuilding('lookout', ...findSpot('lookout'), true);
  for (const b of [tower, lookout]) expect([b.st.garrison, b.garU.length]).toEqual([3, 3]);
});
test('consecrated oil leaves no usable bodies after tower or fire kills', () => {
  learn('oil');
  for (const fire of [true, false]) {
    const i = zSpawn(ZTYPE.walker, 30, 10, false);
    zKill(i, fire, !fire);
    expect(Z.mt[i]).toBeGreaterThan(ZOMBIE.corpseT);
  }
});
