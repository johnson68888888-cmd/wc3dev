// A fort keeps its own launch and contact even when the victim moves or the shooter falls.
import { expect, test } from 'vitest';
import { HORDE_F } from '../ai/horde-state.ts';
import { openGround } from '../dev/test-fixtures.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { P, PERCH_SOURCE, TK } from '../units/proj-store.ts';
import { stepProjs } from '../units/projectiles.ts';
import { uClear, uSpawn } from '../units/units.ts';
import { zClear, zIndex } from '../zombies/zombies.ts';
import { bUpdate } from './building-step.ts';
import { BLD, bDestroy, placeBuilding } from './buildings.ts';

function field(key: 'D03' | 'D04' | 'D05') {
  newGame(1, 4);
  uClear();
  zClear();
  zIndex();
  for (const b of BLD) if (b.alive && Math.hypot(b.x - 12, b.z - 12) < 23) bDestroy(b, true);
  openGround(12, 12, 9);
  const tower = placeBuilding(key, 12, 12, true, HORDE_F);
  tower.cd = 0;
  EV.clear();
  return tower;
}
for (const key of ['D03', 'D04', 'D05'] as const) {
  test.each([true, false])(`${key} carries its site to a single contact, soldier %s`, (soldier) => {
    const tower = field(key);
    const s = soldier ? uSpawn('guardsman', 12, 18, HUMAN) : null;
    const victim = s ?? placeBuilding('swall', 12, 18, true, HUMAN);
    const hp = victim.hp;
    bUpdate(1 / 30);
    const source = PERCH_SOURCE[key];
    const row = P.own.subarray(0, P.n).indexOf(source);
    expect(row).toBeGreaterThanOrEqual(0);
    expect(P.oid[row]).toBe(tower.id);
    expect(P.tk[row]).toBe(s ? TK.sol : TK.bld);
    expect(tower.shotT).toBe(G.time);
    if (s) s.x += 0.75;
    bDestroy(tower, true);
    for (let i = 0; i < 18; i++) stepProjs(1 / 30);
    const contacts: number[][] = [];
    for (let i = 0; i < EV.n; i++)
      if (EV.kind[i] === E.fortContact && EV.id[i] === tower.id) contacts.push([EV.x[i], EV.z[i], EV.v[i]]);
    expect(contacts).toEqual([[victim.x, victim.z, source]]);
    expect(victim.hp).toBeLessThan(hp);
    if (s) expect(s.bind).toBe(key === 'D04' ? 2 : 0);
  });
}
