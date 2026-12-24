// Map generation step for a hand-made map's layer (data/map-layer.ts): finds its doc, snaps every landmark and fixed
// camp anchor to the nearest open flat ground, clears trees around them, and fills the zone and landmark cell masks.
// No three / DOM; no randomness (a map always resolves the same).

import { DOMAIN_GAP } from '../data/domains.ts';
import { frontierSite, SITE_PARTS } from '../data/frontier.ts';
import { battleFront } from '../data/fronts.ts';
import { isHallSite } from '../data/hall-posts.ts';
import { lordCamp } from '../data/lords.ts';
import type { Anchor, MapLayer } from '../data/map-layer.ts';
import { LAYER_RULE, MAP_SITE, SITE_BODY, ZONE } from '../data/map-layer.ts';
import { findMapPreset } from '../data/map-presets.ts';
import { t } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
import { frontReserved } from '../world/front-grid.ts';
import { CAMP, CELL, cellIdx, cellX, cellZ, dropTrees, gBlock, gLevel, HALF, MAP, N, NN } from '../world/grid.ts';
import { Clearing } from './clearing.ts';
import { domainTrails } from './domain-fill.ts';
import { openLayer, populate } from './frontier.ts';
import { seated } from './hall-sites.ts';
import { siteRadius } from './site-ground.ts';

export interface Spot {
  x: number;
  z: number;
}

/**
 * The current map's layer (null before generation) and its resolved positions, indexed like the doc's
 * lists.
 */
export const LAYER = {
  doc: null as MapLayer | null,
  fixed: 0,
  sites: [] as Spot[],
  camps: [] as Spot[],
  zones: [] as Spot[],
  /** Walking factor of zombies / soldiers inside zone k (1: no slow). */
  zSpd: [] as number[],
  sSpd: [] as number[],
};

/** Bit k set: zone k of the layer covers the cell (zones beyond 8 are not supported). */
export let gZone = new Uint8Array(0);
/** Landmark k + 1 stands on the cell (nothing may be built there); 0: none. */
export let gSite = new Uint8Array(0);

/** Landmark footprint radius, m: cells this close to its centre are reserved. */
const SITE_FOOT = 2.5;
/** Ground around a snapped spot that must be open, flat and on one level, cells each way. */
const PAD = 2;
/** Landmarks keep this far apart when snapping, m. */
const APART = 8;

const open = (c: number): boolean => gBlock[c] === CELL.free || gBlock[c] === CELL.tree;

/** Whether the square of PAD cells around (ix, iz) is open ground on one level. */
function flatOpen(ix: number, iz: number, pad: number): boolean {
  if (ix < pad || iz < pad || ix >= N - pad || iz >= N - pad) return false;
  const lv = gLevel[iz * N + ix];
  for (let dz = -pad; dz <= pad; dz++)
    for (let dx = -pad; dx <= pad; dx++) {
      if (pad > PAD && dx * dx + dz * dz > pad * pad) continue;
      const c = (iz + dz) * N + ix + dx;
      if ((Math.abs(dx) <= PAD && Math.abs(dz) <= PAD && frontReserved(c)) || !open(c) || gLevel[c] !== lv)
        return false;
    }
  return true;
}

function snapRange(): number {
  return MAP.start === undefined ? LAYER_RULE.snapR : Math.max(36, LAYER_RULE.snapR);
}
/** A spot with its own circle of ground (`r`, m), where that is wide. */
type Taken = Spot & { r?: number };
function claimed(taken: readonly Taken[], x: number, z: number, pad: number): boolean {
  return taken.some((t) => (t.x - x) ** 2 + (t.z - z) ** 2 < Math.max(APART, pad + (t.r ?? SITE_FOOT)) ** 2);
}
/** Wide landmarks and their guards leave the capital its ground. */
const nearBase = (x: number, z: number): boolean => (x - CAMP.x) ** 2 + (z - CAMP.z) ** 2 < LAYER_RULE.campNear ** 2;
function suits(pick: Clearing, taken: readonly Taken[], c: number, pad: number): boolean {
  const [x, z] = [cellX(c), cellZ(c)];
  if (pick.isolatedAnchor(c) || (pad > PAD && nearBase(x, z))) return false;
  return flatOpen(c % N, (c / N) | 0, pad) && !claimed(taken, x, z, pad);
}
/** The open flat cell nearest the anchor within LAYER_RULE.snapR, away from `taken` spots (the anchor's own cell
 *  when none qualifies, so a broken anchor still shows where it was meant to be). */
function snap(pick: Clearing, at: Anchor, taken: readonly Taken[], pad: number = PAD, r = snapRange()): Spot {
  const ax = at[0] * HALF;
  const az = at[1] * HALF;
  let best = -1;
  let bestD = r * r;
  for (let dz = -r; dz <= r; dz++)
    for (let dx = -r; dx <= r; dx++) {
      const c = cellIdx(ax + dx, az + dz);
      if (c < 0) continue;
      const x = cellX(c);
      const z = cellZ(c);
      const d = (x - ax) ** 2 + (z - az) ** 2;
      if (d >= bestD || !suits(pick, taken, c, pad)) continue;
      best = c;
      bestD = d;
    }
  if (best < 0 && pad > PAD) return snap(pick, at, taken, Math.max(PAD, pad - 3));
  if (best < 0 && MAP.size === 'vast' && r < N) return snap(pick, at, taken, pad, r * 2);
  if (best < 0) return { x: ax, z: az };
  return { x: cellX(best), z: cellZ(best) };
}

/** Calls fn for every cell whose centre lies within r m of (x, z). */
function disc(x: number, z: number, r: number, fn: (c: number) => void): void {
  const r2 = r * r;
  for (let dz = -Math.ceil(r); dz <= Math.ceil(r); dz++)
    for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
      const c = cellIdx(x + dx, z + dz);
      if (c >= 0 && (cellX(c) - x) ** 2 + (cellZ(c) - z) ** 2 <= r2) fn(c);
    }
}

function box(p: Spot, w: number, h: number, visit: (cell: number) => void): void {
  for (let dz = -h; dz <= h; dz++)
    for (let dx = -w; dx <= w; dx++) {
      const c = cellIdx(p.x + dx, p.z + dz);
      if (c >= 0) visit(c);
    }
}
function bodyCells(p: Spot, k: number, visit: (c: number) => void): void {
  const site = LAYER.doc?.sites[k];
  if (!site) return;
  const size = SITE_BODY[site.appearance ?? site.kind];
  if (size) box(p, size[0], size[1], visit);
  const type = frontierSite(site);
  if (!type) return;
  for (const [, x, z, w, h] of SITE_PARTS[type]) box({ x: p.x + Math.round(x), z: p.z + Math.round(z) }, w, h, visit);
}

export function reserveSite(p: Spot, k: number): void {
  const mark = (c: number): void => {
    gSite[c] = k + 1;
  };
  disc(p.x, p.z, SITE_FOOT, mark);
  bodyCells(p, k, mark);
}

/** Only replace open ground. A collected cache releases its own body, never water, trees or player buildings. */
export function siteBody(k: number, solid: boolean, block: Uint8Array = gBlock): void {
  const prev = solid ? CELL.free : CELL.site;
  const next = solid ? CELL.site : CELL.free;
  bodyCells(LAYER.sites[k], k, (c) => {
    if (gSite[c] === k + 1 && block[c] === prev) block[c] = next;
  });
}

/** Resolves the current map's layer onto the freshly generated grid (map-gen.ts, after the forests and paths). */
export function layerGen(): void {
  const original = findMapPreset(MAP)?.layer ?? openLayer;
  const f = battleFront(MAP);
  LAYER.sites = [];
  LAYER.camps = [];
  LAYER.zones = [];
  LAYER.zSpd = [];
  LAYER.sSpd = [];
  gZone = new Uint8Array(NN);
  gSite = new Uint8Array(NN);
  const felled = new Set<number>();
  const clear = (c: number): void => {
    if (gBlock[c] !== CELL.tree) return;
    gBlock[c] = CELL.free;
    felled.add(c);
  };
  const pick = new Clearing();
  const taken: Taken[] = [];
  for (const s of original.sites) {
    const wide = isHallSite(s.appearance) ? siteRadius(s) : undefined;
    const p = snap(pick, s.at, taken, wide ?? PAD);
    taken.push({ ...p, r: wide });
    LAYER.sites.push(seated(s, p));
  }
  for (const c of original.camps) LAYER.camps.push(snap(pick, c.at, taken, lordCamp(c.id)?.arena ?? PAD));
  const doc = populate(original, LAYER.sites, LAYER.camps, pick);
  LAYER.fixed = doc.sites.length;
  LAYER.doc = f ? { ...doc, waveSides: [...new Set(f.lanes.map((l) => l.side))] } : doc;
  LAYER.sites.forEach((p, k) => {
    disc(p.x, p.z, siteRadius(doc.sites[k]), clear);
    reserveSite(p, k);
  });
  for (const [i, p] of LAYER.camps.entries())
    disc(p.x, p.z, lordCamp(doc.camps[i].id)?.arena ?? LAYER_RULE.clearR, clear);
  doc.zones.forEach((zn, k) => {
    const p = { x: zn.at[0] * HALF, z: zn.at[1] * HALF };
    LAYER.zones.push(p);
    const def = ZONE[zn.kind];
    LAYER.zSpd.push('zSpd' in def ? def.zSpd : 1);
    LAYER.sSpd.push('sSpd' in def ? def.sSpd : 1);
    disc(p.x, p.z, zn.r, (c) => {
      gZone[c] |= 1 << k;
    });
    if (zn.kind !== 'flood') disc(p.x, p.z, zn.r * LAYER_RULE.zoneClear, clear);
  });
  domainTrails((x, z) => disc(x, z, DOMAIN_GAP.trail, clear));
  if (felled.size) dropTrees(felled);
}

/** Index of the doc entry with this id in a layer list, or -1. */
export const layerIdx = (list: readonly { readonly id?: string }[], id: string): number =>
  list.findIndex((e) => e.id === id);

/** Walking factor at (x, z) from the zones that are on there (G.scn.zones as `on`); slowest wins. */
export function zoneSpeed(x: number, z: number, on: number, zombie: boolean): number {
  const c = cellIdx(x, z);
  const m = c < 0 ? 0 : gZone[c] & on;
  if (!m) return 1;
  const spd = zombie ? LAYER.zSpd : LAYER.sSpd;
  let k = 1;
  for (let b = 0; b < spd.length; b++) if (m & (1 << b) && spd[b] < k) k = spd[b];
  return k;
}

/** Calls fn with each held landmark's sight circle (beacons and towers see farthest). */
export function eachSiteSight(fn: (x: number, z: number, r: number) => void): void {
  const doc = LAYER.doc;
  if (!doc) return;
  for (let k = 0; k < doc.sites.length; k++) {
    if (!G.scn.own[k]) continue;
    const kind = doc.sites[k].kind;
    const r = kind === 'beacon' ? MAP_SITE.beacon.vision : kind === 'tower' ? MAP_SITE.tower.vision : MAP_SITE.vision;
    fn(LAYER.sites[k].x, LAYER.sites[k].z, r);
  }
}

/** How near its middle a soldier takes or opens landmark k, m. */
export function siteReach(d: MapLayer['sites'][number]): number {
  if (d.kind === 'cache' && !isHallSite(d.appearance)) return MAP_SITE.cache.r;
  const body = SITE_BODY[d.appearance ?? d.kind];
  return body ? Math.max(MAP_SITE.r, Math.max(...body) + 2) : MAP_SITE.r;
}
/** Whether landmark k bars the way: an opened treasure is gone, but a hall's vault stays. */
export function siteSolid(k: number): boolean {
  const d = LAYER.doc?.sites[k];
  return d?.kind !== 'cache' || isHallSite(d.appearance) || !G.scn.own[k];
}
// Keep the model and its capture notifications on the same map-specific name.
export function siteName(k: number): string {
  const d = LAYER.doc?.sites[k];
  return d ? (d.name ?? MAP_SITE[d.kind].name) : t`地标`;
}
