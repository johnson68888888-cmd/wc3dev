// Where the neutral domains go on a new map: far from the base, off the roads of the horde, dry, and apart. Runs before
// the terrain is made and knows nothing of it. The same map always gives the same plan.
import { rng } from '@wc3dev/core';
import { COMMON_DOMAINS, DOMAIN, DOMAIN_IDS, type DomainId, DOMAIN_GAP as GAP } from '../data/domains.ts';
import { battleFront, frontAlly, frontPoint, frontRoutes, type MapPoint } from '../data/fronts.ts';
import { MAP_SIZES } from '../data/map.ts';
import { findMapPreset } from '../data/map-presets.ts';
import { type DomainSpot, domainsReset } from './domain-ground.ts';
import { CAMP, cellIdx, HALF, MAP, N } from './grid.ts';
import { type Mesa, mesaDist, planMesas } from './relief-shapes.ts';
import { inlandCell } from './waters.ts';

type Draw = () => number;
function shuffled<T>(list: readonly T[], draw: Draw): T[] {
  const out = [...list];
  for (let k = out.length - 1; k > 0; k--) {
    const j = Math.floor(draw() * (k + 1));
    [out[k], out[j]] = [out[j], out[k]];
  }
  return out;
}
/** A map with no room for a whole domain. */
const compact = (): boolean => N < MAP_SIZES.large;
/** Which domains the map has, those that want most room first. */
function wanted(draw: Draw): DomainId[] {
  const layer = findMapPreset(MAP)?.layer;
  const own = shuffled(COMMON_DOMAINS, draw);
  const some = compact() ? own.filter((id) => DOMAIN[id].march).slice(0, 1) : (layer?.domains ?? own.slice(0, 2));
  const all = MAP.size === 'vast' ? DOMAIN_IDS : some;
  return shuffled(all, draw).sort((a, b) => (DOMAIN[b].r > 48 ? 1 : 0) - (DOMAIN[a].r > 48 ? 1 : 0));
}
function toRoad(x: number, z: number, [ax, az]: MapPoint, [bx, bz]: MapPoint): number {
  const [dx, dz] = [bx - ax, bz - az];
  const u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(ax + dx * u - x, az + dz * u - z);
}
/** Metres to spare between a domain of radius `r` at (x, z) and what it must keep from; below 0 it is too near. */
type Room = (x: number, z: number, r: number) => number;
function frontRoom(): Room {
  const f = battleFront(MAP);
  if (!f) return () => Number.POSITIVE_INFINITY;
  const ally = frontAlly(MAP, f);
  const hive = frontPoint(MAP, f.hive);
  const roads = frontRoutes(MAP, f);
  return (x, z, r) => {
    let room = Math.min(
      Math.hypot(ally[0] - x, ally[1] - z) - r - GAP.ally,
      Math.hypot(hive[0] - x, hive[1] - z) - r - GAP.hive,
    );
    for (const road of roads)
      for (let k = 1; k < road.length; k++) room = Math.min(room, toRoad(x, z, road[k - 1], road[k]) - r - GAP.road);
    if (f.pass) room = Math.min(room, Math.abs(f.pass === 'east' ? x : z) - r - GAP.pass);
    return room;
  };
}
/** The level of the disc: that of most of the hill under it, and never the top one. */
function shelf(mesas: readonly Mesa[], x: number, z: number, r: number): 0 | 1 {
  let high = 0;
  let all = 0;
  for (let dx = -r; dx <= r; dx += 4)
    for (let dz = -r; dz <= r; dz += 4) {
      if (dx * dx + dz * dz > r * r) continue;
      all++;
      if (mesas.some((m) => mesaDist(m, x + dx, z + dz) < 0)) high++;
    }
  return high > all / 2 ? 1 : 0;
}
/** Metres between two spots that are tried. */
const STEP = 6;
/** What makes one spot better than another besides its room: the highest ground is for the player's city, the map's own
 *  landmarks stay in the open, and every domain leans to its own side of the map. */
function charm(mesas: readonly Mesa[], lean: number, r: number): (x: number, z: number) => number {
  const peaks = mesas.filter((m) => m.lv === 2);
  const roomy = MAP.size === 'vast';
  const anchors = findMapPreset(MAP)?.layer.sites ?? [];
  return (x, z) => {
    const built = anchors.filter((s) => Math.hypot(s.at[0] * HALF - x, s.at[1] * HALF - z) < r + 4).length;
    const spoilt = peaks.reduce((n, m) => Math.min(n, (mesaDist(m, x, z) - r) * GAP.peak), 0);
    const short = roomy ? Math.min(0, Math.hypot(CAMP.x - x, CAMP.z - z) - r - GAP.open) : 0;
    return spoilt + short * GAP.near - built * 3 + GAP.side * Math.cos(Math.atan2(x, z) - lean);
  };
}
function bestSpot(r: number, room: Room, more: (x: number, z: number) => number): { x: number; z: number } {
  let best = { x: 0, z: 0 };
  let top = Number.NEGATIVE_INFINITY;
  for (let x = r - HALF; x <= HALF - r; x += STEP)
    for (let z = r - HALF; z <= HALF - r; z += STEP) {
      const free = room(x, z, r);
      const score = Math.min(free < 0 ? free * 4 : free, GAP.enough) + more(x, z);
      if (score <= top) continue;
      best = { x, z };
      top = score;
    }
  return best;
}
export function planDomains(): void {
  const draw = rng(MAP.seed * 53 + 7);
  const front = frontRoom();
  const mesas = MAP.relief === 'flat' ? [] : planMesas();
  const plan: DomainSpot[] = [];
  const room: Room = (x, z, r) => {
    let least = Math.min(
      HALF - Math.max(Math.abs(x), Math.abs(z)) - r - GAP.edge,
      Math.hypot(CAMP.x - x, CAMP.z - z) - r - GAP.base,
      inlandCell(cellIdx(x, z)) - r - GAP.sea,
      front(x, z, r),
    );
    for (const d of plan) least = Math.min(least, Math.hypot(d.x - x, d.z - z) - r - d.r - GAP.other);
    return least;
  };
  const march = compact();
  const ids = wanted(draw);
  // the seed turns the whole wheel, its spokes stand evenly apart
  const first = draw() * Math.PI * 2;
  for (const id of ids) {
    const { r } = (march && DOMAIN[id].march) || DOMAIN[id];
    const { x, z } = bestSpot(r, room, charm(mesas, first + (plan.length / ids.length) * Math.PI * 2, r));
    const away = Math.atan2(x - CAMP.x, z - CAMP.z);
    const own = { whole: room(x, z, r) >= 0, held: [], sites: [], camps: [] };
    plan.push({ id, x, z, r, lv: shelf(mesas, x, z, r), away, march, ...own });
  }
  domainsReset(plan);
}
