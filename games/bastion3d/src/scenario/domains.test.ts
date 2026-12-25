// Each neutral power stands together in a domain of its own, on every map and from every start.
import { describe, expect, test } from 'vitest';
import { foundBaseCheck } from '../buildings/tech.ts';
import { DOMAIN, DOMAIN_GAP, DOMAIN_IDS } from '../data/domains.ts';
import { FRONTS } from '../data/fronts.ts';
import { DEFAULT_MAP, type MapSize, type MapSpec } from '../data/map.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { domainWatch } from '../fx/domain-watch.ts';
import { msgLogClear, msgLogSize } from '../hud/state.ts';
import { domainKnown, domainPixels } from '../minimap/minimap-domains.ts';
import { command } from '../sim/commands.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { DOMAINS, type DomainSpot, domainAt, gDomain } from '../world/domain-ground.ts';
import { findRecommendedBase } from '../world/found-base.ts';
import { frontReserved } from '../world/front-grid.ts';
import { CAMP, cellIdx, gLevel, HALF, NN } from '../world/grid.ts';
import { genMap } from '../world/map-gen.ts';
import { computeSideCells } from '../zombies/wave-sides.ts';
import { Z } from '../zombies/zombies.ts';
import { LAYER } from './layer-gen.ts';
import { quarterTurn } from './site-ground.ts';

const own = (size: MapSize, more: Partial<MapSpec> = {}): MapSpec => ({ ...DEFAULT_MAP, size, ...more });
const starts = MAP_PRESETS.flatMap((p) =>
  FRONTS[p.map.seed].bases.map((_, start) => ({ id: p.id, p, start, map: { ...p.map, start } })),
);
/** Everybody of the domain is there and near its middle. */
function whole(d: DomainSpot): void {
  const def = (d.march && DOMAIN[d.id].march) || DOMAIN[d.id];
  const names = d.sites.map((k) => LAYER.doc?.sites[k].appearance);
  expect(names.sort(), d.id).toEqual(def.sites.map(([key]) => key).sort());
  for (const p of [...d.sites.map((k) => LAYER.sites[k]), ...d.camps.map((k) => LAYER.camps[k])]) {
    expect(Math.hypot(p.x - d.x, p.z - d.z), d.id).toBeLessThan(d.r + 24);
    expect(domainAt(p.x, p.z), d.id).toBe(d);
  }
}
describe('where they are', () => {
  test.each(starts)('$id from start $start', ({ p, map }) => {
    genMap(map);
    const want = map.size === 'vast' ? DOMAIN_IDS : (p.layer.domains ?? []);
    expect(DOMAINS.map((d) => d.id).sort()).toEqual([...want].sort());
    DOMAINS.forEach(whole);
    for (let c = 0; c < NN; c++) if (gDomain[c]) expect(frontReserved(c)).toBe(false);
  });
  test('a vast map of one’s own holds them all, whole, on even ground and apart', () => {
    for (const seed of [1, 77, 4000]) {
      genMap(own('vast', { seed, relief: 'highland', water: 'lakes' }));
      expect(DOMAINS.map((d) => d.id).sort()).toEqual([...DOMAIN_IDS].sort());
      for (const d of DOMAINS) {
        whole(d);
        expect(d.whole, d.id).toBe(true);
        expect(Math.max(Math.abs(d.x), Math.abs(d.z)) + d.r).toBeLessThan(HALF);
        expect(gLevel[cellIdx(d.x, d.z)]).toBe(d.lv);
        for (const o of DOMAINS) if (o !== d) expect(Math.hypot(o.x - d.x, o.z - d.z)).toBeGreaterThan(o.r + d.r);
      }
    }
  });
  test('sides change with the seed, and one seed always gives the same plan', () => {
    const plan = (seed: number): string => {
      genMap(own('vast', { seed }));
      return DOMAINS.map((d) => `${d.id} ${d.x} ${d.z}`).join();
    };
    expect(plan(1)).toBe(plan(1));
    expect(new Set([1, 2, 3, 4].map(plan)).size).toBe(4);
  });
  test('on the vast map none crowds the player', () => {
    for (const seed of [1, 4, 11, 77]) {
      genMap(own('vast', { seed }));
      expect(DOMAINS).toHaveLength(5);
      for (const d of DOMAINS) expect(Math.hypot(d.x - CAMP.x, d.z - CAMP.z) - d.r, d.id).toBeGreaterThan(80);
    }
  });
  test('a small map has the march of one power and no lord', () => {
    newGame(1, 1, own('small'));
    expect(DOMAINS).toHaveLength(1);
    expect(DOMAINS[0].march).toBe(true);
    whole(DOMAINS[0]);
    expect(G.stag ?? G.furnace).toBeNull();
  });
});
describe('the camp', () => {
  test('the gate looks to the player, the great house to the gate, the others into the yard', () => {
    for (const seed of [1, 77]) {
      genMap(own('vast', { seed }));
      for (const d of DOMAINS) {
        const house = (k: number) => ({ ...LAYER.sites[k], turn: LAYER.doc?.sites[k].turn ?? 0 });
        const [great, ...rest] = d.sites.map(house);
        const [gx, gz] = quarterTurn(0, 1, great.turn);
        const far = Math.hypot(CAMP.x - d.x, CAMP.z - d.z);
        expect(((CAMP.x - d.x) * gx + (CAMP.z - d.z) * gz) / far, d.id).toBeGreaterThan(0.7);
        expect((great.x - d.x) * gx + (great.z - d.z) * gz, d.id).toBeLessThan(-10);
        for (const p of rest) {
          const [fx, fz] = quarterTurn(0, 1, p.turn);
          expect((d.x - p.x) * fx + (d.z - p.z) * fz, d.id).toBeGreaterThan(0);
          // and nobody blocks the way in
          expect(Math.abs((p.x - d.x) * gz - (p.z - d.z) * gx), d.id).toBeGreaterThan(12);
        }
      }
    }
  });
});
describe('who keeps out', () => {
  test('nobody founds a capital in one or at its border', () => {
    newGame(1, 1, own('large', { spawn: 'pick' }));
    const [d] = DOMAINS;
    expect(foundBaseCheck(d.x, d.z)).not.toBe('');
    const way = Math.atan2(-d.x, -d.z);
    const by = d.r + DOMAIN_GAP.found - 4;
    expect(foundBaseCheck(Math.round(d.x + Math.sin(way) * by), Math.round(d.z + Math.cos(way) * by))).not.toBe('');
    const [x, z] = findRecommendedBase();
    expect(command({ t: 'foundBase', x, z })).toBe('');
    // the whole roster is there, wherever the capital went
    expect(G.scn.camp.every((k) => k >= 0)).toBe(true);
  });
  test('sleepers, drawn camps and the horde’s gates', () => {
    newGame(1, 1, own('large'));
    const fixed = new Set(G.scn.camp);
    G.camps.forEach((c, k) => {
      if (!fixed.has(k)) expect(domainAt(c.x, c.z)).toBeUndefined();
    });
    for (let i = 0; i < Z.n; i++) if (!Z.camp[i]) expect(domainAt(Z.x[i], Z.z[i])).toBeUndefined();
    computeSideCells();
    for (const c of G.sideCells.flat()) expect(gDomain[c]).toBe(0);
  });
});
test('the minimap shows the ground at once and the name once seen; the player is told whose it is once', () => {
  newGame(1, 1, own('large'));
  const [d] = DOMAINS;
  const px = domainPixels();
  const c = cellIdx(d.x, d.z) * 4;
  expect([...px.subarray(c, c + 3)]).toEqual([...DOMAIN[d.id].colour]);
  expect(px[cellIdx(CAMP.x, CAMP.z) * 4 + 3]).toBe(0);
  expect(domainKnown(d)).toBe(false);
  msgLogClear();
  domainWatch();
  expect(msgLogSize()).toBe(0);
  [SOL[0].x, SOL[0].z] = [d.x, d.z];
  domainWatch();
  domainWatch();
  expect(msgLogSize()).toBe(1);
});
