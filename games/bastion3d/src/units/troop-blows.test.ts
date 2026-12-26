// Area and line hits, repeated jumps, displacement and reflection use stable ids and current positions.
import { expect, test } from 'vitest';
import type { TroopAction, TroopRule } from '../data/army-rules.ts';
import { ZTYPE } from '../data/zombies.ts';
import { dummy, freshGame, openGround } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { CELL, cellIdx, gBlock } from '../world/grid.ts';
import { Z, ZSTATE, zRemove, zSpawn } from '../zombies/zombies.ts';
import { setUnitBoost } from './army-boost.ts';
import { troopBlows } from './troop-blows.ts';
import { fieldHit } from './troop-hit.ts';
import { troopEvent } from './troop-trigger.ts';
import { uDamage, uSpawn } from './units.ts';

const origin = 10;
const burst = { type: 'burst', center: 'victim', points: 12, radius: 2, targets: 2 } as const;

function ground(action: TroopAction) {
  freshGame(true);
  openGround(0, origin, 10);
  const s = uSpawn('guardsman', 0, origin - 2);
  setUnitBoost('guardsman', { rules: [{ id: 1, on: 'hit', action }] });
  const i = dummy(0, origin);
  return { s, i };
}

const loss = (i: number) => Z.mhp[i] - Z.hp[i];

test('a victim burst picks nearest enemies by stable id in ties, skipping the dead, allies and the original', () => {
  const { s, i } = ground(burst);
  const ally = dummy(0, origin + 0.1);
  Z.f[ally] = HUMAN;
  const dead = dummy(0, origin + 0.2);
  Z.state[dead] = ZSTATE.dying;
  const first = dummy(2, origin);
  const second = dummy(-2, origin);
  const nearest = dummy(0, origin - 1);
  const outside = dummy(0, origin + 2.01);
  troopEvent(s, 'hit', i, 20);
  troopBlows();
  expect([i, ally, dead, second, outside].map(loss)).toEqual([0, 0, 0, 0, 0]);
  expect(loss(first)).toBeGreaterThan(0);
  expect(loss(nearest)).toBe(loss(first));
});

test('a delayed contact freezes the point and radius at cast time, then finds current occupants after loading', () => {
  const { s, i } = ground(burst);
  setUnitBoost('guardsman', {
    size: 0.5,
    skillRadius: 0.5,
    rules: [{ id: 2, on: 'hit', action: { ...burst, center: 'self', contact: true, delay: 0.75, targets: 5 } }],
  });
  const edge = dummy(4.5, s.z);
  const late = dummy(6, s.z);
  const gone = dummy(3, s.z);
  troopEvent(s, 'hit', i);
  setUnitBoost('guardsman');
  s.x = 7;
  G.time += 0.7;
  troopBlows();
  expect(loss(i)).toBe(0);
  expect(G.troopWar.queue[0]).toMatchObject({ radius: 4.5, x: 0, z: origin - 2, seconds: 0.75 });
  const hash = stateHash();
  const saved = saveGame();
  G.troopWar.queue[0].radius += 1;
  expect(stateHash()).not.toBe(hash);
  loadGame(saved);
  expect(stateHash()).toBe(hash);
  Z.x[late] = 3;
  Z.x[gone] = 4.51;
  G.time += 0.05;
  EV.clear();
  troopBlows();
  expect(G.troopWar.queue).toHaveLength(0);
  const n = EV.kind.indexOf(E.troopBurst);
  expect(n).toBeGreaterThanOrEqual(0);
  expect(n).toBeLessThan(EV.n);
  expect([EV.x[n], EV.z[n], EV.v[n]]).toEqual([0, origin - 2, 4.5]);
  for (const victim of [edge, late, i]) expect(loss(victim)).toBeGreaterThan(0);
  expect(loss(gone)).toBe(0);
});

test('piercing travels forward only, in a strip, and stops at terrain', () => {
  const { s, i } = ground({ type: 'pierce', halfWidth: 0.5, share: 0.5, radius: 6, targets: 5 });
  const back = dummy(0, origin - 1);
  const side = dummy(0.55, origin + 2);
  const start = dummy(0, origin + 1);
  const next = dummy(0.5, origin + 2);
  const blocked = dummy(0, origin + 5);
  const far = dummy(0, origin + 7);
  gBlock[cellIdx(0, origin + 3)] = CELL.tree;
  EV.clear();
  troopEvent(s, 'hit', i, 30);
  expect(G.troopWar.queue[0].dmg).toBe(15);
  troopBlows();
  expect([EV.kind[0], EV.kind[1]]).toEqual([E.rayStart, E.rayEnd]);
  expect([EV.x[0], EV.z[0], EV.x[1], EV.z[1]]).toEqual([0, origin, Z.x[next], Z.z[next]]);
  expect([back, side, i, blocked, far].map(loss)).toEqual([0, 0, 0, 0, 0]);
  expect(loss(start)).toBeGreaterThan(0);
  expect(loss(next)).toBe(loss(start));
});

test('the fifth damaging primary hit chains from victim to victim without recursion or extra healing', () => {
  const { s, i } = ground(burst);
  const rules: TroopRule[] = [
    { id: 3, on: 'hit', every: 5, action: { type: 'chain', points: 12, radius: 2, targets: 3 } },
  ];
  setUnitBoost('guardsman', { rules, leech: 0.5 });
  const targets = [2, 4, 6, 8].map((x) => dummy(x, origin));
  s.hp -= 30;
  const before = s.hp;
  fieldHit(s, i, Z.hp[i], 10, s.x, s.z);
  for (let k = 0; k < 4; k++) {
    Z.hp[i] -= 4;
    fieldHit(s, i, Z.hp[i] + 4, 10, s.x, s.z);
  }
  expect(G.troopWar.queue).toHaveLength(0);
  expect(s.hp - before).toBe(8);
  Z.hp[i] = -100;
  Z.state[i] = ZSTATE.dying;
  fieldHit(s, i, 6, 106, s.x, s.z);
  expect(s.hp - before).toBe(11);
  expect(G.troopWar.queue).toHaveLength(1);
  EV.clear();
  troopBlows();
  const links: number[][] = [];
  for (let k = 0; k < EV.n; k++) if (EV.kind[k] === E.chain) links.push([EV.x[k], EV.v[k]]);
  expect(links).toEqual([
    [0, 0],
    [2, 1],
    [4, 2],
    [6, 3],
  ]);
  expect(loss(targets[0])).toBeGreaterThan(0);
  expect(targets.map(loss)).toEqual([loss(targets[0]), loss(targets[0]), loss(targets[0]), 0]);
  expect(s.hp - before).toBe(11);
  expect(s.battle?.clocks[0]).toMatchObject({ count: 0, fired: 1 });
  expect(G.troopWar.queue).toHaveLength(0);
});

test('simultaneous impacts resolve before one strongest shove. Bosses are immune to the displacement', () => {
  const { s, i } = ground({ ...burst, push: 2, targets: 5 });
  const walker = zSpawn(ZTYPE.walker, 1, origin);
  const boss = dummy(-1, origin, ZTYPE.boss);
  troopEvent(s, 'hit', i);
  troopEvent(s, 'hit', i);
  troopBlows();
  expect(Z.x[walker]).toBeCloseTo(3);
  expect(Z.x[boss]).toBe(-1);
  expect(loss(boss)).toBeGreaterThan(0);
  const damage = loss(walker);
  Z.x[walker] = 1;
  troopEvent(s, 'hit', i);
  troopBlows();
  expect(loss(walker)).toBeCloseTo(1.5 * damage, 3);
});

test('a reflection follows the attacker through swap removal and never hits a replacement in its old row', () => {
  const { s, i } = ground(burst);
  setUnitBoost('guardsman', { reflect: 0.5 });
  const attacker = dummy(1, origin);
  uDamage(s, 20, 'chaos', Z.f[attacker], true, attacker);
  zRemove(i);
  const replacement = dummy(-1, origin);
  troopBlows();
  expect(loss(i)).toBeCloseTo(10);
  expect(loss(replacement)).toBe(0);
  uDamage(s, 20, 'chaos', Z.f[i], true, i);
  zRemove(i);
  troopBlows();
  expect(loss(i)).toBe(0);
});
