// Stealth: shades out of detector reach can't be targeted (towers, soldiers, queries) or picked; detectors reveal
// them within their radius; the list is derived (rebuilt on load) and the spawn roll is deterministic.
import { expect, test } from 'vitest';
import { BLD, bDestroy, placeBuilding } from './buildings.ts';
import { command } from './commands.ts';
import { BLD_RULES } from './data/building-rules.ts';
import { BDEF } from './data/buildings.ts';
import { UDEF } from './data/units.ts';
import { SHADE, ZRANK, ZTYPE } from './data/zombies.ts';
import { bLit, detectUpdate, isDetected } from './detect.ts';
import { DET } from './detect-state.ts';
import type { ZombieId } from './ids.ts';
import { loadGame, saveGame } from './save.ts';
import { freeNearFp, freshGame, openGround, runSim } from './test-fixtures.ts';
import { uSpawn } from './units.ts';
import { shadeRoll } from './waves.ts';
import { zNearest } from './z-nearest.ts';
import { Z, ZSTATE, zIndex, zSpawn } from './zombies.ts';

const TOWER = BDEF.tower;
const DETECT = TOWER.detect ?? 0;
const RANGE = TOWER.range;

/** A finished tower far from the camp centre (its own detector, BDEF.cc.detect) and the origin. */
function towerAt(): { x: number; z: number } {
  freshGame(true);
  const [x, z] = freeNearFp('tower', 45, 0);
  openGround(x, z, RANGE + 3);
  placeBuilding('tower', x, z, true);
  detectUpdate();
  return { x, z };
}
/** A sleeping shade (or plain walker) that stays put and survives. */
function sleeper(x: number, z: number, rank: number = ZRANK.shade): number {
  const i = zSpawn(ZTYPE.walker, x, z, false);
  Z.rank[i] = rank;
  Z.hp[i] = Z.mhp[i] = 1e6;
  zIndex();
  return i;
}

test('the detect radius is inside the tower range, so there is a ring a tower sees nothing in', () => {
  expect(DETECT).toBeGreaterThan(0);
  expect(RANGE).toBeGreaterThan(DETECT);
});

test('a shade is targetable only within a detector radius; plain zombies always', () => {
  const { x, z } = towerAt();
  const near = sleeper(x + DETECT - 2, z);
  const ring = sleeper(x, z + DETECT + 2);
  const plain = sleeper(x, z - (DETECT + 2), ZRANK.none);
  expect(isDetected(near)).toBe(true);
  expect(isDetected(ring)).toBe(false);
  expect(isDetected(plain)).toBe(true);
  expect(zNearest(x, z, RANGE)).toBe(near);
  Z.state[near] = ZSTATE.dying;
  expect(zNearest(x, z, RANGE)).toBe(plain);
  Z.state[plain] = ZSTATE.dying;
  expect(zNearest(x, z, RANGE)).toBe(-1);
});

test('a tower shoots a shade it detects and leaves one in the ring alone', () => {
  const { x, z } = towerAt();
  const hidden = sleeper(x, z + DETECT + 2);
  runSim(6);
  expect(Z.hp[hidden]).toBe(Z.mhp[hidden]);
  const seen = sleeper(x + DETECT - 2, z);
  runSim(6);
  expect(Z.hp[seen]).toBeLessThan(Z.mhp[seen]);
});

test('a soldier ignores a hidden shade and shoots it once a detector reaches', () => {
  freshGame(true);
  const far = 60;
  const s = uSpawn('ranger', far, far);
  const i = sleeper(far + UDEF.ranger.range * 0.5, far);
  runSim(5);
  expect(Z.hp[i]).toBe(Z.mhp[i]);
  placeBuilding('tower', ...freeNearFp('tower', far + 4, far - 6), true);
  detectUpdate();
  expect(s.alive).toBe(true);
  expect(isDetected(i)).toBe(true);
  runSim(5);
  expect(Z.hp[i]).toBeLessThan(Z.mhp[i]);
});

test('unfinished and destroyed detectors reveal nothing once the list is rebuilt', () => {
  freshGame(true);
  const [x, z] = freeNearFp('tower', 45, 0);
  const site = placeBuilding('tower', x, z);
  const i = sleeper(x + 2, z);
  detectUpdate();
  expect(isDetected(i)).toBe(false);
  site.done = true;
  detectUpdate();
  expect(isDetected(i)).toBe(true);
  bDestroy(site);
  detectUpdate();
  expect(isDetected(i)).toBe(false);
  expect(BLD.filter((b) => b.alive && bLit(b)).length).toBe(DET.n);
});

test('a brazier and a burning house detect shades within their full sight, not beyond', () => {
  freshGame(true);
  const r = BDEF.brazier.sight;
  const [x, z] = freeNearFp('brazier', 45, 0);
  placeBuilding('brazier', x, z, true);
  const inside = sleeper(x + r - 1, z);
  const outside = sleeper(x - (r + 1), z);
  detectUpdate();
  expect(isDetected(inside)).toBe(true);
  expect(isDetected(outside)).toBe(false);

  freshGame(true);
  const s = BDEF.house.sight;
  const [hx, hz] = freeNearFp('house', 45, 0);
  const house = placeBuilding('house', hx, hz, true);
  const near = sleeper(hx + s - 1, hz);
  const far = sleeper(hx - (s + 1), hz);
  detectUpdate();
  expect(isDetected(near)).toBe(false);
  house.hp = house.mhp * BLD_RULES.ignite * 0.5;
  detectUpdate();
  expect(isDetected(near)).toBe(true);
  expect(isDetected(far)).toBe(false);
});

test('the detector list is derived: a loaded game rebuilds it', () => {
  const { x, z } = towerAt();
  const i = sleeper(x + 1, z);
  const save = saveGame();
  DET.n = 0;
  expect(isDetected(i)).toBe(false);
  loadGame(save);
  expect(isDetected(Z.id.indexOf(Z.id[i]))).toBe(true);
});

test('the shade roll is a pure function of type, wave and id, at the data share, walkers from SHADE.from', () => {
  let n = 0;
  const total = 20000;
  for (let id = 1; id <= total; id++) {
    expect(shadeRoll(ZTYPE.walker, SHADE.from, id)).toBe(shadeRoll(ZTYPE.walker, SHADE.from, id));
    if (shadeRoll(ZTYPE.walker, SHADE.from, id)) n++;
    expect(shadeRoll(ZTYPE.walker, SHADE.from - 1, id)).toBe(false);
    expect(shadeRoll(ZTYPE.runner, SHADE.from, id)).toBe(false);
  }
  expect(Math.abs(n / total - SHADE.share)).toBeLessThan(0.02);
});

test('an attack order on a shade is refused while hidden, and a chase drops the shade once detection ends', () => {
  freshGame(true);
  const far = 60;
  const s = uSpawn('ranger', far, far);
  const i = sleeper(far + UDEF.ranger.range * 0.5, far);
  const zid = Z.id[i] as ZombieId;
  expect(command({ t: 'attack', ids: [s.id], zid })).toBe('targetHidden');
  const tower = placeBuilding('tower', ...freeNearFp('tower', far + 4, far - 6), true);
  detectUpdate();
  expect(command({ t: 'attack', ids: [s.id], zid })).toBe('');
  expect(s.order.kind).toBe('target');
  runSim(0.5);
  expect(s.order.kind).toBe('target');
  bDestroy(tower);
  detectUpdate();
  expect(isDetected(i)).toBe(false);
  runSim(0.5);
  expect(s.order.kind).not.toBe('target');
  expect(s.tid).toBe(-1);
});
