// Material exchange, caps, live combat modifiers and replay of a salvaged heirloom.
import { expect, test } from 'vitest';
import { LEGION } from '../data/forge.ts';
import { Q } from '../data/quality.ts';
import { findSpot, freshGame, runSim, withHero } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { replayGame } from '../sim/sim.ts';
import { atkBreakdown, rateBreakdown } from '../units/stat-breakdown.ts';
import { shotDmg, soldierRate } from '../units/stat-mods.ts';
import { uSpawn } from '../units/units.ts';
import { bldAtkBreakdown, bldRateBreakdown } from './bld-breakdown.ts';
import { bldDmg, bldRate } from './bld-mods.ts';
import { BLD, placeBuilding } from './buildings.ts';

test('smelting needs a completed armoury, rejects invalid materials and never consumes items', () => {
  const { altar } = withHero();
  expect(command({ t: 'buy', item: 'potion' })).toBe('');
  const items = structuredClone(G.hero.items);
  const b = placeBuilding('barracks', ...findSpot('barracks'), false);
  const cmd = { t: 'smelt', mat: 'scrap', id: b.id } as const;
  expect(command(cmd)).toBe('needBld:兵营');
  expect(command({ ...cmd, id: altar.id })).toBe('needBld:兵营');
  runSim(b.def.bt + 1);
  expect(command({ ...cmd, mat: 'essence' as 'scrap' })).toBe('noChoice');
  expect(command(cmd)).toBe('noMats');
  G.mats.scrap = LEGION.batch.scrap;
  expect(command(cmd)).toBe('');
  expect(G.mats.scrap).toBe(0);
  expect(G.legion.points).toBe(1);
  expect(G.hero.items).toEqual(items);
  expect(command({ t: 'legion', id: b.id, track: 'points' as 'dmg' })).toBe('noChoice');
});

test('each track charges rising prices, stops at cap and shows on soldiers and towers, excluding heroes', () => {
  const { hero } = withHero();
  const { id } = placeBuilding('barracks', ...findSpot('barracks'), true);
  const tower = placeBuilding('tower', ...findSpot('tower'), true);
  const r = uSpawn('ranger', 0, 8);
  const dmg = bldDmg(tower);
  const rate = bldRate(tower);
  const h = soldierRate(hero);
  const smelt = { t: 'smelt', id, mat: 'scrap' } as const;
  G.mats.scrap = 1000;
  for (const track of ['dmg', 'speed'] as const) {
    const cmd = { t: 'legion', id, track } as const;
    let last = 0;
    for (const cost of LEGION.costs) {
      expect(cost).toBeGreaterThan(last);
      last = cost;
      const stock = G.mats.scrap;
      for (let i = 0; i < cost; i++) {
        expect(command(cmd)).toBe('noForgePoints');
        expect(command(smelt)).toBe('');
      }
      expect(G.mats.scrap).toBe(stock - cost * LEGION.batch.scrap);
      expect(command(cmd)).toBe('');
      expect(G.legion.points).toBe(0);
    }
    expect(command(cmd)).toBe('forgeFull');
  }
  expect(command(smelt)).toBe('forgeFull');
  const damage = 1 + LEGION.dmg * LEGION.costs.length;
  const speed = 1 + LEGION.speed * LEGION.costs.length;
  expect(shotDmg(r, 1)).toBeCloseTo(damage);
  expect(bldDmg(tower)).toBeCloseTo(dmg * damage);
  expect(soldierRate(r)).toBeCloseTo(r.def.rate / speed);
  expect(bldRate(tower)).toBeCloseTo(rate / speed);
  expect(soldierRate(hero)).toBe(h);
  expect(shotDmg(hero, 1)).toBe(1);
  for (const b of [atkBreakdown(r), rateBreakdown(r), bldAtkBreakdown(tower), bldRateBreakdown(tower)]) {
    expect(b.parts.map((p) => p.label)).toContain('军团锻造');
    expect(b.parts.reduce((v, p) => v + p.delta, b.base)).toBeCloseTo(b.final);
  }
});

test('points and both levels independently affect the hash, survive load and reset every match', () => {
  freshGame();
  const hash = stateHash();
  for (const key of ['points', 'speed', 'dmg'] as const) {
    G.legion[key]++;
    expect(stateHash()).not.toBe(hash);
    G.legion[key]--;
  }
  Object.assign(G.legion, { points: 1, speed: 2, dmg: 3 });
  const s = saveGame();
  const end = stateHash();
  freshGame();
  expect(G.legion).toEqual({ points: 0, dmg: 0, speed: 0 });
  loadGame(s);
  expect(stateHash()).toBe(end);
});

test('replay from a vault item through salvage, smelting and a legion level', () => {
  const seed = 5;
  newGame(1, seed);
  expect(command({ t: 'legacy', tree: {}, trial: 0, gear: { base: 'bow', q: Q.purple, lv: 1, aff: [] } })).toBe('');
  function build(key: 'altar' | 'barracks') {
    const [x, z] = findSpot(key);
    expect(command({ t: 'build', x, z, key })).toBe('');
    return BLD[BLD.length - 1];
  }
  const altar = build('altar');
  runSim(altar.def.bt + 1);
  expect(command({ t: 'train', id: altar.id, unit: 'iron' })).toBe('');
  runSim(35);
  const lab = build('barracks');
  runSim(lab.def.bt + 1);
  expect(command({ t: 'salvage', slot: 0 })).toBe('');
  expect(command({ t: 'smelt', id: lab.id, mat: 'scrap' })).toBe('');
  expect(command({ t: 'legion', id: lab.id, track: 'speed' })).toBe('');
  const end = stateHash();
  replayGame(1, seed, [...CMD.log], G.step);
  expect(stateHash()).toBe(end);
});
