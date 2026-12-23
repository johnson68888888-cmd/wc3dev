// The forge's machines: every part their motion names exists in the model files, and every tower really kills.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { type SKY, SKY_IDS } from '../data/sky-lab.ts';
import { MOUTH, TOWER, type TowerId } from '../data/sky-war.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freeNear, freshGame } from '../dev/test-fixtures.ts';
import { rowOf } from '../units/foes.ts';
import { Z, zIndex, zSpawn } from '../zombies/zombies.ts';
import { clearForge, stepForge } from './forge.ts';
import { TOWERS } from './roster.ts';
import { Tower } from './tower.ts';
import { WAR } from './war.ts';

function nodes(id: string): string[] {
  const file = readFileSync(new URL(`../assets/sky/${id}.glb`, import.meta.url));
  const json = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))) as { nodes: { name?: string }[] };
  return json.nodes.map((n) => n.name ?? '');
}
const NEEDS: Partial<Record<keyof typeof SKY, readonly string[]>> = {
  B01B: ['armR', 'fore', 'claw', 'armL', 'drill'],
  B02: ['crystal'],
  B03: ['core', 'wingR', 'wingL'],
  B04C: ['visor', 'doorR', 'doorL'],
  B05: ['hub', 'inner', 'outer'],
  P01: ['wheel', 'piston'],
  P02: ['core', 'ring'],
  P03: ['armR', 'foreR', 'armL', 'foreL'],
  P04: ['crystal', 'coil0', 'coil5', 'lever'],
  P05: ['clawR', 'clawL'],
  P06: ['orb'],
  T01: ['turret', 'barrel', 'gearR', 'gearL'],
  T02: ['turret', 'gun', 'barrel'],
  T03: ['turret', 'gun', 'barrel'],
  T04: ['orb'],
  T05: ['armR', 'armL'],
  T06: ['turret', 'gun', 'gear', 'ring0', 'ring1', 'ring2'],
  T07: ['turret', 'rocket0', 'rocket3'],
  T08: ['turret', 'pods', 'tipsR', 'tipsL'],
  T09: ['turret', 'rack', 'missile'],
  T10: ['turret', 'barrel', 'wingR', 'wingL', 'finR', 'finL'],
};
describe('the models of the sky forge', () => {
  it.each(SKY_IDS)('%s has the parts that move', (id) => {
    const names = nodes(id);
    for (const part of NEEDS[id] ?? []) expect(names).toContain(part);
  });
});

describe('the towers of the sky forge', () => {
  beforeEach(() => {
    freshGame(true, 'off');
    clearForge();
  });
  const ids = Object.keys(TOWER) as TowerId[];
  /** Runs one tower against one standing zombie 13 m off for `sec` seconds; returns its loss of life. */
  function shoot(id: TowerId, supply: 'on' | 'off', sec: number): number {
    const [x, z] = freeNear(0, 30);
    const w = new Tower(id, x, z, 0);
    w.supply = supply;
    TOWERS.push(w);
    const i = zSpawn(ZTYPE.walker, x + 13, z);
    Z.hp[i] = Z.mhp[i] = 1e5;
    const zid = Z.id[i];
    zIndex();
    for (let t = 0; t < sec; t += 1 / 30) stepForge(1 / 30);
    const row = rowOf(zid);
    return 1e5 - Z.hp[row];
  }
  it.each(ids)('%s turns onto a zombie beside it and hits it', (id) => {
    const loss = shoot(id, 'on', 14);
    expect(loss).toBeGreaterThan(TOWER[id].dmg * 0.5);
    expect(WAR.dealt).toBeCloseTo(loss, 0);
    if (TOWER[id].turn) expect(Math.abs(TOWERS[0].yaw - Math.PI / 2)).toBeLessThan(0.1);
  });
  it.each(ids)('%s is silent without current', (id) => {
    expect(shoot(id, 'off', 6)).toBe(0);
  });
  it.each(ids)('%s fires from its mouth, never from its middle', (id) => {
    for (const [ahead, up] of MOUTH[id].mouths) expect(Math.hypot(ahead, up - 1)).toBeGreaterThan(2);
  });
});
