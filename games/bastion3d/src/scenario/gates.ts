// A move aimed at an owned gate is the only order that can transfer a party. Never teleport passers-by.
import { MAP_SITE } from '../data/map-layer.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { solMoved } from '../units/soldier-grid.ts';
import type { Soldier } from '../units/units.ts';
import { cellIdx, cellX, cellZ } from '../world/grid.ts';
import { gSite, LAYER } from './layer-gen.ts';
import { siteApproach } from './site-approach.ts';

export function gateAt(x: number, z: number): number {
  const k = gSite[cellIdx(x, z)] - 1;
  return G.scn.own[k] && LAYER.doc?.sites[k]?.appearance === 'gate' ? k : -1;
}

export function travelGate(s: Soldier): void {
  const k = s.order.target;
  const p = LAYER.sites[k];
  s.order.target = -1;
  if (s.f !== HUMAN || !p || !G.scn.own[k] || LAYER.doc?.sites[k]?.appearance !== 'gate') return;
  if ((s.x - p.x) ** 2 + (s.z - p.z) ** 2 > MAP_SITE.r ** 2) return;
  const m = LAYER.doc.sites.findIndex((d, i) => i !== k && d.appearance === 'gate' && G.scn.own[i] === 1);
  if (m < 0) return;
  const dest = LAYER.sites[m];
  const exit = siteApproach(cellIdx(dest.x, dest.z), s.x, s.z, s.f);
  if (exit < 0) return;
  s.x = s.px = s.order.x = cellX(exit);
  s.z = s.pz = s.order.z = cellZ(exit);
  s.vx = s.vz = 0;
  solMoved(s.slot);
}
