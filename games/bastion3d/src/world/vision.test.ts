// Fog of war rules: sight covers weapon range, explored only grows, sight follows soldiers, night shrinks it, burning
// ground lights it, the grid survives save / load, and a map with fog off sees everything.
import { expect, test } from 'vitest';
import { BLD, type Building, placeBuilding } from '../buildings/buildings.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF, type BuildingDef, type BuildingKey } from '../data/buildings.ts';
import { VISION } from '../data/game.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { NIGHT } from '../data/night.ts';
import { SKILL } from '../data/skills.ts';
import { UDEF } from '../data/units.ts';
import { UPG } from '../data/upgrades.ts';
import { freeNearFp, freshGame, openGround, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { command } from '../sim/commands.ts';
import { newGame } from '../sim/game.ts';
import { G, sight } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { Z, ZSTATE, zSpawn } from '../zombies/zombies.ts';
import { CELL, gBlock, gLevel, HALF, N } from './grid.ts';
import {
  explored,
  fogOn,
  inSight,
  VNN,
  vExplored,
  visionUpdate,
  vVisible,
  zFogFrame,
  zHiddenByFog,
  zHiddenByFogFast,
} from './vision.ts';

const C = VISION.cell;
/** World x / z of vision cell column (or row) k's centre. */
const centre = (k: number): number => (k + 0.5) * C - HALF;
/** A ranger alone on a vision cell centre far east of the camp, on open ground; returns its column. */
function loneRanger(): number {
  freshGame(true);
  const k = Math.floor((HALF + 50) / C);
  openGround(centre(k), centre(Math.floor(HALF / C)), 30);
  uSpawn('ranger', centre(k), centre(Math.floor(HALF / C)));
  return k;
}

test('every def sees at least as far as it shoots, upgrades included', () => {
  for (const u of Object.values(UDEF)) expect(u.sight, u.key).toBeGreaterThanOrEqual(u.range);
  for (const b of Object.values(BDEF)) {
    const ranges = [(b as BuildingDef).range ?? 0, ...(UPG[b.key] ?? []).map((l) => l.range ?? 0)];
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
  for (const [x, z] of [
    [45, 0],
    [-45, 0],
    [0, 45],
    [0, -45],
  ])
    openGround(x, z, 36);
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

test('per-frame fog predicate matches zHiddenByFog on 3000 random zombies, fog on and off', () => {
  for (const fog of ['on', 'off'] as const) {
    newGame(1, 1, { ...DEFAULT_MAP, fog });
    vVisible.fill(0);
    let seed = 12345;
    const rnd = (): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    // half the vision cells in sight; spawns also fall slightly off the map
    for (let c = 0; c < VNN; c++) vVisible[c] = rnd() < 0.5 ? 1 : 0;
    const rows: number[] = [];
    for (let k = 0; k < 3000; k++) rows.push(zSpawn(0, (rnd() * 2.1 - 1.05) * HALF, (rnd() * 2.1 - 1.05) * HALF));
    const on = zFogFrame();
    expect(on).toBe(fog === 'on');
    let hidden = 0;
    for (const i of rows) {
      const next = on && zHiddenByFogFast(i);
      expect(next).toBe(zHiddenByFog(i));
      hidden += +next;
    }
    expect(hidden > 0).toBe(fog === 'on');
  }
});

/** Line-of-sight scene: a lone ranger on open ground and a 1 m wall of `kind` 5 m east of it, 12 m long.
 *  Returns the ranger's z and the vision column of its cell. */
function wallScene(kind: number, level: number, rangerLevel = 0): { k: number; z: number } {
  const k = loneRanger();
  const z = SOL.find((s) => s.alive)?.z ?? 0;
  const x = centre(k);
  for (let dz = -14; dz <= 14; dz++) {
    for (let dx = -8; dx <= 16; dx++) {
      const c = Math.floor(z + dz + HALF) * N + Math.floor(x + dx + HALF);
      gBlock[c] = dx === 5 && Math.abs(dz) <= 6 ? kind : CELL.free;
      gLevel[c] = dx === 5 && Math.abs(dz) <= 6 ? level : rangerLevel;
    }
  }
  visionUpdate();
  return { k, z };
}

test('open ground: the whole sight disc is seen', () => {
  const { k, z } = wallScene(CELL.free, 0);
  expect(inSight(centre(k + 3), z)).toBe(true);
});

test('a cliff above the source hides the cells behind it; the wall itself and the sides stay visible', () => {
  const { k, z } = wallScene(CELL.cliff, 1);
  expect(inSight(centre(k + 3), z)).toBe(false);
  expect(inSight(centre(k + 1), z)).toBe(true);
  expect(inSight(centre(k + 2), z + 3 * C)).toBe(true); // past the wall's end
});

test('a cliff at the source level does not block (high ground sees across its own rim)', () => {
  const { k, z } = wallScene(CELL.cliff, 1, 1);
  expect(inSight(centre(k + 3), z)).toBe(true);
});

test('trees and buildings block sight', () => {
  for (const kind of [CELL.tree, CELL.building]) {
    const { k, z } = wallScene(kind, 0);
    expect(inSight(centre(k + 3), z), `kind ${kind}`).toBe(false);
    expect(inSight(centre(k + 1), z), `kind ${kind}`).toBe(true);
  }
});

test('a building sees out of its own footprint', () => {
  freshGame(true);
  const b = placeBuilding('tower', ...freeNearFp('tower', 45, 0), true);
  visionUpdate();
  const far = Math.floor(b.def.sight / C) - 1;
  expect(inSight(b.x + far * C, b.z)).toBe(true);
  expect(inSight(b.x, b.z + far * C)).toBe(true);
});

test('save / load keeps line-of-sight results (grid saved as is)', () => {
  const { k, z } = wallScene(CELL.cliff, 1);
  const s = saveGame();
  loadGame(s);
  expect(inSight(centre(k + 3), z)).toBe(false);
  expect(inSight(centre(k + 1), z)).toBe(true);
});

test('at night a burning flare patch lights r + VISION.fireLight around it; a spent patch does not', () => {
  const k = loneRanger();
  for (const s of SOL) s.alive = false;
  const x = centre(k);
  const z = centre(Math.floor(HALF / C));
  const r = SKILL.flare.r[0];
  const lit = r + VISION.fireLight;
  G.night = true;
  visionUpdate();
  expect(inSight(x, z)).toBe(false);
  const zone: (typeof G.hero.zones)[number] = { x, z, r, dmg: 1, left: SKILL.flare.dur, next: 0 };
  G.hero.zones.push(zone);
  visionUpdate();
  expect(inSight(x, z)).toBe(true);
  expect(inSight(x + Math.floor(lit / C) * C, z)).toBe(true);
  expect(inSight(x + Math.ceil(lit / C + 1) * C, z)).toBe(false);
  zone.left = 0;
  visionUpdate();
  expect(inSight(x, z)).toBe(false);
});
