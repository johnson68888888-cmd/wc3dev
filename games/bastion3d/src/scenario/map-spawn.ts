// Map-event zombies (a hand-made map's spawn action, data/map-layer.ts): awake members of the night's wave that appear
// at a landmark, a fixed camp, a zone, every held landmark (a raid) or the wave sides. No three / DOM.
import { TAU } from '@wc3dev/core';
import type { MapAct, Where } from '../data/map-layer.ts';
import { ZRANK } from '../data/zombies.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { blockedAt, cellX, cellZ } from '../world/grid.ts';
import { computeSideCells } from '../zombies/wave-sides.ts';
import { makeElite, waveHp, zEmpower } from '../zombies/zombie-power.ts';
import { type ZType, zSpawn } from '../zombies/zombies.ts';
import { LAYER, layerIdx, type Spot } from './layer-gen.ts';
import { raidSite } from './sites.ts';

type SpawnAct = Extract<MapAct, { spawn: unknown }>;

const TYPE = { walker: 0, runner: 1, fat: 2 } as const satisfies Record<SpawnAct['spawn'], ZType>;
const RANK = { elite: ZRANK.elite, champion: ZRANK.champion } as const;
/** Ring around the spawn spot, m. */
const RING = [3, 8] as const;

/** One zombie of the act near (x, z), on open ground (a few tries). */
function one(a: SpawnAct, x: number, z: number, wave: number): void {
  for (let t = 0; t < 4; t++) {
    const ang = SR.map() * TAU;
    const r = RING[0] + SR.map() * (RING[1] - RING[0]);
    const px = x + Math.cos(ang) * r;
    const pz = z + Math.sin(ang) * r;
    if (blockedAt(px, pz)) continue;
    const i = zSpawn(TYPE[a.spawn], px, pz, true, wave);
    if (i < 0) return;
    zEmpower(i, waveHp(wave), 1, false);
    if (a.rank) makeElite(i, RANK[a.rank]);
    return;
  }
}

/** A random cell of a random wave side (computed when no wave has fixed them yet). */
function sideSpot(): Spot | null {
  if (!G.sideCells.some((s) => s.length)) computeSideCells();
  const sides = G.sideCells.filter((s) => s.length);
  if (!sides.length) return null;
  const cells = sides[Math.floor(SR.map() * sides.length)];
  const c = cells[Math.floor(SR.map() * cells.length)];
  return { x: cellX(c), z: cellZ(c) };
}

/** The spots the act's zombies come from (all held landmarks of the kinds are raided first). */
function spots(at: Where): Spot[] {
  const doc = LAYER.doc;
  if (!doc) return [];
  if ('site' in at) return [LAYER.sites[layerIdx(doc.sites, at.site)]];
  if ('camp' in at) return [LAYER.camps[layerIdx(doc.camps, at.camp)]];
  if ('zone' in at) return [LAYER.zones[layerIdx(doc.zones, at.zone)]];
  if ('held' in at) {
    const out: Spot[] = [];
    doc.sites.forEach((s, k) => {
      if (!G.scn.own[k] || !at.held.includes(s.kind)) return;
      raidSite(k);
      out.push(LAYER.sites[k]);
    });
    return out;
  }
  return [];
}

/** Spawns the act's zombies as part of wave `wave`: n at each spot, or n over random wave sides. */
export function mapSpawn(a: SpawnAct, wave: number): void {
  if ('sides' in a.at) {
    for (let k = 0; k < a.n; k++) {
      const p = sideSpot();
      if (p) one(a, p.x, p.z, wave);
    }
    return;
  }
  for (const p of spots(a.at)) for (let k = 0; k < a.n; k++) one(a, p.x, p.z, wave);
}
