// The ten hand-made map layers resolve: unique ids, every reference names an entry, each landmark and fixed camp
// lands near its anchor on open ground the horde and our soldiers can walk to.
import { expect, test } from 'vitest';
import { courtCamp, isCourtSite } from '../data/court-wild.ts';
import type { MapAct, MapLayer, Trigger } from '../data/map-layer.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { newGame } from '../sim/game.ts';
import { computeFlow, fDist, nearestFree } from '../world/flow.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { CAMP, CELL, cellIdx, gBlock, HALF } from '../world/grid.ts';
import { LAYER } from './layer-gen.ts';

/** Camps that come with a landmark of the sunken court (court-sites.ts). */
const courtIds = (l: MapLayer): string[] =>
  l.sites.flatMap((s) => (isCourtSite(s.appearance) ? [courtCamp(s.appearance)] : []));
/** Every id a trigger or a cache names. */
function refs(l: MapLayer): { site: string[]; camp: string[]; zone: string[] } {
  const out = { site: [] as string[], camp: [] as string[], zone: [] as string[] };
  for (const s of l.sites) if ('guard' in s && s.guard) out.camp.push(s.guard);
  const visitAct = (a: MapAct): void => {
    if ('zone' in a) out.zone.push(a.zone);
    if (!('spawn' in a)) return;
    if ('site' in a.at) out.site.push(a.at.site);
    if ('camp' in a.at) out.camp.push(a.at.camp);
    if ('zone' in a.at) out.zone.push(a.at.zone);
  };
  const visit = (t: Trigger): void => {
    if ('site' in t.when) out.site.push(t.when.site);
    if ('camp' in t.when) out.camp.push(t.when.camp);
    t.do.forEach(visitAct);
  };
  l.triggers.forEach(visit);
  return out;
}

test('every layer: unique ids, references resolve, features listed, at most 8 zones', () => {
  for (const p of MAP_PRESETS) {
    const l = p.layer;
    const ids = (list: readonly { readonly id?: string }[]) => list.flatMap((e) => (e.id ? [e.id] : []));
    for (const list of [l.sites, l.camps, l.zones]) expect(new Set(ids(list)).size, p.id).toBe(ids(list).length);
    const r = refs(l);
    for (const id of r.site) expect(ids(l.sites), `${p.id} site ${id}`).toContain(id);
    for (const id of r.camp) expect([...ids(l.camps), ...courtIds(l)], `${p.id} camp ${id}`).toContain(id);
    for (const id of r.zone) expect(ids(l.zones), `${p.id} zone ${id}`).toContain(id);
    expect(l.features.length, p.id).toBeGreaterThan(1);
    expect(l.zones.length, p.id).toBeLessThanOrEqual(8);
    expect(l.sites.length + l.camps.length + l.triggers.length, p.id).toBeGreaterThan(2);
  }
});

test('every landmark and fixed camp has a walkable approach near its anchor', () => {
  for (const p of MAP_PRESETS) {
    newGame(1, 1, p.map);
    foundBaseAt(CAMP.x, CAMP.z, false);
    computeFlow();
    const check = (at: readonly [number, number], s: { x: number; z: number }, what: string, solid = false): void => {
      const c = cellIdx(s.x, s.z);
      const off = Math.hypot(s.x - at[0] * HALF, s.z - at[1] * HALF);
      expect.soft(off, `${p.id} ${what} moved ${off.toFixed(1)} m`).toBeLessThan(20);
      expect.soft(gBlock[c], `${p.id} ${what} footprint`).toBe(solid ? CELL.site : CELL.free);
      const approach = solid ? nearestFree(c, (i) => Number.isFinite(fDist[i])) : c;
      expect.soft(fDist[approach], `${p.id} ${what} unreachable`).toBeLessThan(Number.POSITIVE_INFINITY);
    };
    p.layer.sites.forEach((s, k) => {
      check(s.at, LAYER.sites[k], s.id, s.kind !== 'trap');
    });
    p.layer.camps.forEach((c, k) => {
      check(c.at, LAYER.camps[k], c.id ?? `camp ${k}`);
    });
  }
});
