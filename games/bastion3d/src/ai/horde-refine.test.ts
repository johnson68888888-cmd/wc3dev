// The colony refines its horde without an end, on the same curve as the city (data/research.ts REFINE).
import { expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { HELL } from '../data/game.ts';
import { HORDE_REFINE } from '../data/horde-industry.ts';
import { REFINE, refineMul, TECH_KEYS } from '../data/research.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { freeNearFp, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { newGame } from '../sim/game.ts';
import { wallet } from '../sim/game-state.ts';
import { waveHp } from '../zombies/wave-growth.ts';
import { zPow } from '../zombies/zombie-power.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { HORDE_F as H, horde } from './horde-state.ts';

test('a finished level strengthens claws, hides and walls, costs more next time and survives a reload', () => {
  newGame(HELL.v, 4);
  const h = horde();
  if (!h) throw Error('no colony');
  h.industry.tech.push(...TECH_KEYS.map((k) => HORDE_REFINE[k].need));
  const hive = BLD.find((b) => b.f === H && b.def.key === 'hive');
  if (!hive) throw Error('no hive');
  const before = { hp: hive.mhp, pow: zPow(zSpawn(ZTYPE.walker, 10, 10, true, 3)) };
  const fill = () => Object.assign(wallet(H), { essence: 9999, bone: 9999, soul: 9999 });
  const spent: number[] = [];
  for (const n of [1, 2])
    for (const key of TECH_KEYS) {
      const lab = placeBuilding(
        HORDE_REFINE[key].lab,
        ...freeNearFp(HORDE_REFINE[key].lab, n === 1 ? 34 : -34, 34),
        true,
        H,
      );
      fill();
      expect(command({ t: 'horde', op: 'work', f: H, site: lab.id, product: key })).toBe('');
      if (key === 'weapon') spent.push(9999 - wallet(H).essence);
      expect(runSim(REFINE.seconds * 4, () => h.industry.refined[key] === n)).toBe(true);
    }
  expect(spent[1]).toBeGreaterThan(spent[0]);
  const walker = zSpawn(ZTYPE.walker, 12, 10, true, 3);
  expect(zPow(walker)).toBeCloseTo(before.pow * refineMul(2));
  expect(Z.mhp[walker]).toBeCloseTo(ZT[ZTYPE.walker].hp * waveHp(3) * refineMul(2));
  expect(hive.mhp).toBe(Math.round(before.hp * refineMul(2)));
  const hash = stateHash();
  loadGame(saveGame());
  expect(stateHash()).toBe(hash);
  expect(zPow(walker)).toBeCloseTo(before.pow * refineMul(2));
}, 90000);
