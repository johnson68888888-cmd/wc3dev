// Which building or landmark is under a screen point: the nearest one the pointer's ray meets.
import { V3 } from '@wc3dev/procgeo';
import { BLD, type Building } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { groundAt, rayAt } from '../render/camera.ts';
import { LAYER, siteSolid } from '../scenario/layer-gen.ts';
import { siteBoxes } from '../scenario/site-ground.ts';
import { siteKnown } from '../scenario/site-known.ts';
import { siteTop } from '../scenario/site-view.ts';
import { HUMAN, isEnemy } from '../sim/faction.ts';
import { CELL, cellIdx, gBld, gBlock } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { boxHit, type Ray } from './ray-box.ts';

/** What stands round a landmark's house is low; above this the pointer looks past it. */
const PART_H = 3;
/** A house narrows upwards: this share of its height counts as wall. */
const WALL = 0.6;
const _p = new V3();

const hitOf = (b: Building, r: Ray): number =>
  boxHit(r, {
    x: b.x,
    y: groundY(b.x, b.z),
    z: b.z,
    hx: b.def.w / 2,
    hz: (b.def.depth ?? b.def.w) / 2,
    h: b.def.h,
  });

/** Landmark k's distance along the ray. */
function siteHit(k: number, r: Ray): number {
  const site = LAYER.doc?.sites[k];
  if (!site) return Number.POSITIVE_INFINITY;
  const p = LAYER.sites[k];
  const y = groundY(p.x, p.z);
  const house = Math.max(PART_H, (siteTop(k) - y) * WALL);
  let best = Number.POSITIVE_INFINITY;
  for (const [i, { x, z, w, h }] of siteBoxes(site).entries())
    best = Math.min(best, boxHit(r, { x: p.x + x, y, z: p.z + z, hx: w + 0.5, hz: h + 0.5, h: i ? PART_H : house }));
  return best;
}
/** The known landmark the ray meets first, and how far off. */
function nearSite(r: Ray): { k: number; t: number } {
  const near = { k: -1, t: Number.POSITIVE_INFINITY };
  for (let k = 0; k < LAYER.sites.length; k++) {
    const t = siteSolid(k) ? siteHit(k, r) : Number.POSITIVE_INFINITY;
    if (t < near.t && siteKnown(k)) Object.assign(near, { k, t });
  }
  return near;
}
/** The building whose ground is under the point, else the nearest enemy one whose walls or roof are. */
function nearBuilding(x: number, y: number, r: Ray): { b: Building | null; t: number } {
  const c = groundAt(x, y, _p) ? cellIdx(_p.x, _p.z) : -1;
  const under = c >= 0 && gBlock[c] === CELL.building ? BLD[gBld[c]] : undefined;
  const near: { b: Building | null; t: number } = { b: null, t: Number.POSITIVE_INFINITY };
  if (under?.alive && inspectable(under)) {
    near.b = under;
    // The ray may slip past a low wall's box and still end on its ground.
    near.t = Math.min(hitOf(under, r), Math.hypot(_p.x - r.x, _p.y - r.y, _p.z - r.z));
  }
  for (const foe of BLD) {
    if (!foe.alive || !isEnemy(HUMAN, foe.f)) continue;
    const t = hitOf(foe, r);
    if (t < near.t && inspectable(foe)) Object.assign(near, { b: foe, t });
  }
  return near;
}

/** The building or the landmark (its index, else -1) drawn nearest under screen point (x, y). */
export function placeUnder(x: number, y: number): { b: Building | null; site: number } {
  const r = rayAt(x, y);
  const { b, t } = nearBuilding(x, y, r);
  const site = nearSite(r);
  return site.t < t ? { b: null, site: site.k } : { b, site: -1 };
}
/** Building under screen point (x, y); none when a landmark stands before it. */
export const buildingAt = (x: number, y: number): Building | null => placeUnder(x, y).b;

/** True when screen point (x, y) rests anywhere on a finished 3D shop building (footprint, walls or roof). */
export function shopAt(x: number, y: number): boolean {
  const hit = buildingAt(x, y);
  if (hit?.def.shop && hit.done) return true;
  const r = rayAt(x, y);
  return BLD.some((b) => b.alive && b.done && b.def.shop && hitOf(b, r) < Number.POSITIVE_INFINITY);
}
