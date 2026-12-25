// The court's towers in the player's hands: what must be held to raise them, and that their spells live and die with
// their buildings, through a save too.
import { beforeEach, describe, expect, test } from 'vitest';
import { type Building, bDamage, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { reqMissing } from '../buildings/tech.ts';
import { SPIRE_DOME } from '../data/arcane-lab.ts';
import { SPIRE_KEYS, type SpireKey } from '../data/arcane-spires.ts';
import { BDEF } from '../data/buildings.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freeNearFp, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { CAMP, CELL, gBlock } from '../world/grid.ts';
import { Z, zIndex, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { WELLS } from './marks.ts';
import { spireOf } from './spire-roll.ts';
import { SPIRES } from './spires.ts';

const college = (): number => LAYER.doc?.sites.findIndex((s) => s.appearance === 'arcane-college') ?? -1;
const put = (key: SpireKey, dx = 9, dz = 0): Building =>
  placeBuilding(key, ...freeNearFp(key, CAMP.x + dx, CAMP.z + dz), true);
/** A zombie that stands still and lasts. */
function dummy(x: number, z: number): number {
  const i = zSpawn(ZTYPE.fat, x, z);
  Z.hp[i] = Z.mhp[i] = 1e5;
  Z.stun[i] = 90;
  zIndex();
  return Z.id[i];
}
beforeEach(() => {
  newGame(1, 1, { ...MAP_PRESETS.find((p) => p.id === 'mist_highlands')?.map, fog: 'off' } as never);
  foundBaseAt(CAMP.x, CAMP.z, false);
  for (let c = 0; c < gBlock.length; c++) if (gBlock[c] === CELL.tree) gBlock[c] = CELL.free;
  zIndex();
  command({ t: 'deputy', on: false });
});

describe('the towers of the court', () => {
  const need = (key: SpireKey) => reqMissing(HUMAN, BDEF[key]);
  test('the college teaches them, the high tower only once the master has fallen', () => {
    expect([need('frost-obelisk'), need('doom-obelisk')]).toEqual(['needCollege', 'needMaster']);
    G.scn.own[college()] = 1;
    for (const key of SPIRE_KEYS) expect(need(key), key).toBe(key === 'doom-obelisk' ? 'needMaster' : '');
    put('arcane-barrier');
    put('arcane-barrier', -9);
    expect(need('arcane-barrier')).toBe('mechCap:2');
  });
  test.each(['ember-obelisk', 'storm-obelisk', 'frost-obelisk', 'arcane-lance'] as const)(
    '%s fells what comes',
    (key) => {
      const b = put(key);
      const id = dummy(b.x + 14, b.z);
      runSim(8);
      expect(Z.hp[zRowOf(id, -1)]).toBeLessThan(1e5);
    },
  );
  test('the high tower fills without a spring', () => {
    const b = put('doom-obelisk');
    runSim(5);
    expect(spireOf(b)?.charge).toBeGreaterThan(0.05);
  });
});

describe('what goes with the building', () => {
  test('a spring and a barrier leave with their buildings', () => {
    const well = put('arcane-well');
    const dome = put('arcane-barrier', -9);
    runSim(1);
    expect(WELLS).toHaveLength(1);
    expect(spireOf(dome)?.dome).toBeDefined();
    bDestroy(well);
    bDestroy(dome);
    runSim(0.2);
    expect([WELLS.length, SPIRES.length]).toEqual([0, 0]);
  });
  test('the barrier spares buildings under it until it has borne its fill', () => {
    const dome = put('arcane-barrier');
    runSim(1);
    const before = dome.hp;
    bDamage(dome, 100, 'normal');
    const taken = before - dome.hp;
    expect(taken).toBeGreaterThan(0);
    expect(taken).toBeLessThan(60);
    dome.hp = dome.mhp = 1e6;
    for (let k = 0; k < 40; k++) bDamage(dome, 400, 'normal');
    runSim(0.5);
    expect(spireOf(dome)?.dome).toBeUndefined();
    runSim(SPIRE_DOME.back + 1);
    expect(spireOf(dome)?.dome).toBeDefined();
  });
  test('a save keeps every tower as it stood', () => {
    put('arcane-well');
    put('arcane-barrier', -9);
    const b = put('ember-obelisk', 0, 12);
    dummy(b.x + 14, b.z);
    runSim(3);
    const save = structuredClone(saveGame());
    const run = (): string => {
      runSim(6);
      return String(stateHash());
    };
    const first = run();
    loadGame(save);
    expect(WELLS).toHaveLength(1);
    expect(run()).toBe(first);
  });
});
