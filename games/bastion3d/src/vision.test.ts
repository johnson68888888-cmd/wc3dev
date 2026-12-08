// Fog of war rules: sight covers weapon range, explored only grows, sight follows soldiers, night shrinks it, the
// grid survives save / load, and a map with fog off sees everything.
import { expect, test } from 'vitest';
import { BLD, type Building, placeBuilding } from './buildings.ts';
import { command } from './commands.ts';
import { BDEF, BLD_RULES, type BuildingKey, UPG } from './data/buildings.ts';
import { VISION } from './data/game.ts';
import { DEFAULT_MAP } from './data/map.ts';
import { NIGHT } from './data/night.ts';
import { UDEF } from './data/units.ts';
import { newGame } from './game.ts';
import { G, sight } from './game-state.ts';
import { HALF } from './grid.ts';
import { loadGame, saveGame } from './save.ts';
import { SIM_HZ } from './sim.ts';
import { freeNearFp, freshGame, runSim } from './test-fixtures.ts';
import { SOL, uSpawn } from './units.ts';
import { explored, fogOn, inSight, VNN, vExplored, visionUpdate, vVisible, zHiddenByFog } from './vision.ts';
import { Z, ZSTATE, zSpawn } from './zombies.ts';

const C = VISION.cell;
/** World x / z of vision cell column (or row) k's centre. */
const centre = (k: number): number => (k + 0.5) * C - HALF;
/** A ranger alone on a vision cell centre far east of the camp; returns its column. */
function loneRanger(): number {
  freshGame(true);
  const k = Math.floor((HALF + 50) / C);
  uSpawn('ranger', centre(k), centre(Math.floor(HALF / C)));
  return k;
}

test('every def sees at least as far as it shoots, upgrades included', () => {
  for (const u of Object.values(UDEF)) expect(u.sight, u.key).toBeGreaterThanOrEqual(u.range);
  for (const b of Object.values(BDEF)) {
    const ranges = ['range' in b ? b.range : 0, ...(UPG[b.key] ?? []).map((l) => l.range ?? 0)];
    expect(b.sight, b.key).toBeGreaterThanOrEqual(Math.max(...ranges));
  }
});

test('a new game sees around the camp, not the map edge', () => {
  newGame(1);
  expect(fogOn()).toBe(true);
  expect(inSight(0, 0)).toBe(true);
  expect(explored(HALF - 1, HALF - 1)).toBe(false);
  expect(inSight(HALF - 1, 0)).toBe(false);
});

test('explored only grows; visible follows a walking soldier and is always explored', () => {
  freshGame();
  const ids = SOL.map((s) => s.id);
  const target = 64;
  expect(command({ t: 'order', kind: 'move', ids, x: target, z: 0 })).toBe('');
  const prev = new Uint8Array(VNN);
  let lost = 0;
  let unexplored = 0;
  runSim(30, () => {
    for (let c = 0; c < VNN; c++) {
      lost += +(prev[c] > vExplored[c]);
      unexplored += +(vVisible[c] > vExplored[c]);
    }
    prev.set(vExplored);
    return SOL[0].x > target - 4;
  });
  expect(SOL[0].x).toBeGreaterThan(target - 4);
  runSim(VISION.step / SIM_HZ);
  expect([lost, unexplored]).toEqual([0, 0]);
  expect(inSight(SOL[0].x, SOL[0].z)).toBe(true);
  const passed = target - UDEF.ranger.sight - 2 * C; // behind every ranger's sight, beyond the camp's
  expect(passed).toBeGreaterThan(BDEF.cc.sight + C);
  expect(explored(passed, 0)).toBe(true);
  expect(inSight(passed, 0)).toBe(false);
});

test('night shrinks sight by NIGHT.sight', () => {
  const k = loneRanger();
  const z = SOL.find((s) => s.alive)?.z ?? 0;
  const far = Math.floor(UDEF.ranger.sight / C);
  expect(Math.floor((UDEF.ranger.sight * NIGHT.sight) / C)).toBeLessThan(far); // the data makes the edge cell differ
  G.night = false;
  visionUpdate();
  expect(inSight(centre(k + far), z)).toBe(true);
  G.night = true;
  visionUpdate();
  expect(inSight(centre(k + far), z)).toBe(false);
  expect(inSight(centre(k), z)).toBe(true);
});

/** In-sight flags of the cells b's full sight reaches but a sight shrunk by sight() does not (asserted non-empty). */
function ring(b: Building): boolean[] {
  const r = b.def.sight / C;
  const lo = (r * sight()) ** 2;
  const out: boolean[] = [];
  for (let dz = -Math.floor(r); dz <= r; dz++)
    for (let dx = -Math.floor(r); dx <= r; dx++) {
      const d = dx * dx + dz * dz;
      if (d > lo && d <= r * r) out.push(inSight(b.x + dx * C, b.z + dz * C));
    }
  expect(out.length, b.def.key).toBeGreaterThan(0);
  return out;
}

test('at night lit buildings (brazier, cc, a burning house) keep full sight; an intact house shrinks', () => {
  freshGame(true);
  const at = (key: BuildingKey, x: number, z: number): Building => placeBuilding(key, ...freeNearFp(key, x, z), true);
  const brazier = at('brazier', 45, 0);
  const cc = at('cc', -45, 0);
  const burning = at('house', 0, 45);
  const intact = at('house', 0, -45);
  burning.hp = burning.mhp * BLD_RULES.ignite * 0.5;
  G.night = true;
  expect(sight()).toBeLessThan(1);
  visionUpdate();
  for (const b of [brazier, cc, burning]) expect(ring(b), b.def.key).not.toContain(false);
  expect(ring(intact)).not.toContain(true);
});

test('save round-trip keeps the vision grid', () => {
  newGame(1, 3);
  runSim(5);
  const s = saveGame();
  const exp = vExplored.slice();
  const vis = vVisible.slice();
  newGame(1, 4);
  for (const b of BLD) b.alive = false;
  visionUpdate();
  loadGame(s);
  expect(vExplored).toEqual(exp);
  expect(vVisible).toEqual(vis);
  expect(saveGame().vis).toEqual(s.vis);
});

test('fog off: everything is in sight and explored', () => {
  newGame(1, 1, { ...DEFAULT_MAP, fog: 'off' });
  expect(fogOn()).toBe(false);
  expect(inSight(HALF - 1, HALF - 1)).toBe(true);
  expect(explored(-HALF + 1, HALF - 1)).toBe(true);
});

test('the 3D view hides zombies, corpses included, only out of sight and only with fog on', () => {
  freshGame(true);
  const near = zSpawn(0, 0, 0);
  const far = zSpawn(0, HALF - 2, 0);
  Z.state[far] = ZSTATE.dying;
  expect([zHiddenByFog(near), zHiddenByFog(far)]).toEqual([false, true]);
  Z.state[near] = ZSTATE.dying;
  expect(zHiddenByFog(near)).toBe(false);
  newGame(1, 1, { ...DEFAULT_MAP, fog: 'off' });
  const edge = zSpawn(0, HALF - 2, 0);
  expect(zHiddenByFog(edge)).toBe(false);
});
