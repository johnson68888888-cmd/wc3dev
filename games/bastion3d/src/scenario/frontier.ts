// Resolve the same exploration pool on every terrain. Never use the simulation's random streams.
import { rng } from '@wc3dev/core';
import { labelPatches } from '@wc3dev/rts/sim';
import { CALDERA } from '../data/caldera.ts';
import { COURT_POSTS, isCourtSite } from '../data/court-wild.ts';
import {
  type FrontierSite,
  OUTPOSTS,
  outpostName,
  vastOnly,
  WILDLIFE,
  type Wildlife,
  woodlandModel,
} from '../data/frontier.ts';
import { lordCamp, STAG } from '../data/lords.ts';
import { MAP_SIZES } from '../data/map.ts';
import { type Anchor, type MapLayer, RIM } from '../data/map-layer.ts';
import { t } from '../i18n/t.ts';
import { frontReserved } from '../world/front-grid.ts';
import { CAMP, CELL, cellIdx, cellX, cellZ, gBlock, gLevel, HALF, MAP, N, NN } from '../world/grid.ts';
import { COURT_VAULT, courtCamps, seated } from './court-sites.ts';
import type { Spot } from './layer-gen.ts';

type Site = MapLayer['sites'][number];
type Camp = MapLayer['camps'][number];
const keys = Object.keys(OUTPOSTS) as FrontierSite[];
const animals = Object.keys(WILDLIFE) as Wildlife[];
const at = (p: Spot): Anchor => [p.x / HALF, p.z / HALF];
export const openLayer: MapLayer = { sites: [], camps: [], zones: [], features: [], triggers: [] };

export function siteRadius(d: Site): number {
  if (isCourtSite(d.appearance)) return COURT_POSTS[d.appearance].clear;
  switch (d.appearance) {
    case 'iron-mine':
      return 15;
    case 'lost-fort':
      return 11;
    case 'warden-lodge':
    case 'resin-works':
    case 'forest-depot':
    case 'mercenary-hall':
      return 9;
    default:
      return 7;
  }
}
function fit(c: number, radius: number): boolean {
  if (Math.max(Math.abs(cellX(c)), Math.abs(cellZ(c))) + radius + 2 >= HALF) return false;
  for (let dz = -radius; dz <= radius; dz++)
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dz * dz > radius * radius) continue;
      const j = c + dz * N + dx;
      if (frontReserved(j) || gLevel[j] !== gLevel[c] || (gBlock[j] !== CELL.free && gBlock[j] !== CELL.tree))
        return false;
    }
  return true;
}

export class Clearing {
  readonly draw = rng(MAP.seed * 37 + 29);
  readonly region = labelPatches(N, (c) => (gBlock[c] === CELL.free ? 0 : -1)).id;
  readonly home = this.region[cellIdx(CAMP.x, CAMP.z)];
  readonly taken: (Spot & { pad: number })[] = [];
  reserve(doc: MapLayer, sites: Spot[], camps: Spot[]): void {
    for (const [k, p] of sites.entries())
      this.taken.push({ ...p, pad: isCourtSite(doc.sites[k].appearance) ? siteRadius(doc.sites[k]) : 8 });
    for (const p of camps) this.taken.push({ ...p, pad: 8 });
  }
  // Long distances on vast fronts can leave an authored site inside a separate basin.
  isolatedAnchor(c: number): boolean {
    return MAP.size === 'vast' && !this.connects(c);
  }
  connects(c: number): boolean {
    return this.home >= 0 && this.region[c] === this.home;
  }
  gap(x: number, z: number, pad: number, home: number): number {
    let gap = home - pad;
    for (const p of this.taken) gap = Math.min(gap, Math.hypot(p.x - x, p.z - z) - pad - p.pad);
    return gap;
  }
  find(pad: number, far = 32, other?: Spot): Spot | undefined {
    let best: Spot | undefined;
    let score = -1;
    for (let j = 0; j < 2200; j++) {
      const c = Math.floor(this.draw() * NN);
      if (!this.connects(c)) continue;
      const x = cellX(c);
      const z = cellZ(c);
      const home = Math.hypot(x - CAMP.x, z - CAMP.z);
      if (home < far) continue;
      if (other && Math.hypot(x - other.x, z - other.z) < HALF * 0.9) continue;
      const gap = this.gap(x, z, pad, home);
      if (gap < 2 || gap <= score || !fit(c, pad)) continue;
      best = { x, z };
      score = gap;
      if (gap > Math.max(12, N * 0.085)) break;
    }
    if (best) this.taken.push({ ...best, pad });
    return best;
  }
}

function availableSites(doc: MapLayer): Omit<Site, 'at'>[] {
  const all: Omit<Site, 'at'>[] = keys
    .filter((key) => N === MAP_SIZES.vast || !vastOnly(key))
    .map((appearance) => ({
      id: `field-${appearance}`,
      appearance,
      kind: OUTPOSTS[appearance],
      name: outpostName(appearance),
      ...(appearance === 'court-vault' ? COURT_VAULT : {}),
    }));
  for (const kind of RIM.kinds) all.push({ id: `field-${kind}`, kind, ...(kind === 'cache' ? RIM.cache : {}) });
  all.push(
    { id: 'field-fire', kind: 'shrine', appearance: 'campfire', name: t`营火` },
    { id: 'field-wreck', kind: 'cache', appearance: 'wreck', name: t`沉船`, ...RIM.cache },
  );
  return all.filter((s) => !doc.sites.some((d) => (d.appearance ?? d.kind) === (s.appearance ?? s.kind)));
}
/** Ground for landmark `s`; the palace makes do with less where the map has no room for its whole court. */
function roomFor(s: Omit<Site, 'at'>, pick: Clearing): Spot | undefined {
  const radius = siteRadius({ ...s, at: [0, 0] });
  const p = pick.find(radius, 24) ?? (radius > 12 ? pick.find(12, 24) : undefined);
  return p && seated(s, p);
}
function chooseSites(doc: MapLayer, pick: Clearing, spots: Spot[]): Site[] {
  const sites = [...doc.sites];
  const pool = availableSites(doc);
  const count = N === MAP_SIZES.vast ? pool.length : Math.min(pool.length, N >= 256 ? 7 : 2);
  const fixed = N >= 256 ? pool.filter((s) => s.appearance && s.appearance in OUTPOSTS).length : 1;
  for (let j = 0; j < count; j++) {
    const index = j < fixed ? 0 : Math.floor(pick.draw() * pool.length);
    const [s] = pool.splice(index, 1);
    const p = roomFor(s, pick);
    if (!p) continue;
    if (s.appearance === 'gate') {
      const exit = pick.find(siteRadius({ ...s, at: [0, 0] }), 24, p);
      if (!exit) continue;
      sites.push({ ...s, id: 'field-return', at: at(exit) });
      spots.push(exit);
    }
    spots.push(p);
    sites.push({ ...s, at: at(p) });
  }
  return sites;
}
function chooseCamps(doc: MapLayer, pick: Clearing, spots: Spot[]): Camp[] {
  const camps = [...doc.camps];
  const pool: (Wildlife | typeof CALDERA | typeof STAG)[] = animals.filter(
    (key) => N === MAP_SIZES.vast || !woodlandModel(key),
  );
  if (!camps.some((c) => c.id === CALDERA)) pool.unshift(CALDERA);
  if (N >= 256 && !camps.some((c) => c.id === STAG)) pool.push(STAG);
  const count = N >= 256 ? pool.length : 1;
  for (let j = 0; j < count; j++) {
    const [key] = pool.splice(N >= 256 ? 0 : Math.floor(pick.draw() * pool.length), 1);
    const arena = lordCamp(key)?.arena;
    const p = arena ? (pick.find(arena, HALF * 0.7) ?? pick.find(7)) : pick.find(6);
    if (!p) continue;
    spots.push(p);
    camps.push(
      key === CALDERA || key === STAG
        ? { id: key, at: at(p), tier: 2 }
        : { id: `wild-${key}`, at: at(p), tier: WILDLIFE[key].tier, wild: key },
    );
  }
  return camps;
}

export function populate(doc: MapLayer, sites: Spot[], camps: Spot[], pick: Clearing): MapLayer {
  // On a compact free-build terrain the one outer site is drawn after founding.
  if (doc === openLayer && N < MAP_SIZES.large) return doc;
  pick.reserve(doc, sites, camps);
  const all = { ...doc, sites: chooseSites(doc, pick, sites), camps: chooseCamps(doc, pick, camps) };
  const court = courtCamps(all.sites, sites);
  camps.push(...court.map((c) => c.spot));
  return { ...all, camps: [...all.camps, ...court.map((c) => c.camp)] };
}
