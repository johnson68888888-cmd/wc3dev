// A move aimed at an owned gate is the only order that can transfer a party. Never teleport passers-by.
import { BLD } from '../buildings/buildings.ts';
import { MAP_SITE } from '../data/map-layer.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { solMoved } from '../units/soldier-grid.ts';
import type { Soldier } from '../units/units.ts';
import { nearestFree } from '../world/flow.ts';
import { cellIdx, cellX, cellZ } from '../world/grid.ts';
import { gSite, LAYER } from './layer-gen.ts';
import { siteApproach } from './site-approach.ts';

const GATES: readonly (string | undefined)[] = ['gate', 'arcane-portal'];
export function gateAt(x: number, z: number): number {
  const k = gSite[cellIdx(x, z)] - 1;
  return G.scn.own[k] && GATES.includes(LAYER.doc?.sites[k]?.appearance) ? k : -1;
}

/** Before the player's other gate, or -1. */
function otherGate(k: number, s: Soldier): number {
  const m = LAYER.doc?.sites.findIndex((d, i) => i !== k && d.appearance === 'gate' && G.scn.own[i] === 1) ?? -1;
  if (m < 0) return -1;
  const dest = LAYER.sites[m];
  return siteApproach(cellIdx(dest.x, dest.z), s.x, s.z, s.f);
}
/** The court's arch leads home: before the command centre. */
function atHome(): number {
  const b = BLD.find((o) => o.alive && o.f === HUMAN && o.def.key === 'cc');
  return b ? nearestFree(cellIdx(b.x, b.z + b.def.w / 2 + 2)) : -1;
}
export function travelGate(s: Soldier): void {
  const k = s.order.target;
  const p = LAYER.sites[k];
  s.order.target = -1;
  const kind = LAYER.doc?.sites[k]?.appearance;
  if (s.f !== HUMAN || !p || !G.scn.own[k] || !GATES.includes(kind)) return;
  if ((s.x - p.x) ** 2 + (s.z - p.z) ** 2 > MAP_SITE.r ** 2) return;
  const exit = kind === 'gate' ? otherGate(k, s) : atHome();
  if (exit < 0) return;
  s.x = s.px = s.order.x = cellX(exit);
  s.z = s.pz = s.order.z = cellZ(exit);
  s.vx = s.vz = 0;
  solMoved(s.slot);
}
