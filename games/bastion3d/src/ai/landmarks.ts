// Only the diamond positions and ownership are public. A camp's trade is known after exploration.
import { frontierSite, RECRUITS } from '../data/frontier.ts';
import { MAP_SITE } from '../data/map-layer.ts';
import { RECON as R } from '../data/recon.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { G } from '../sim/game-state.ts';
import type { Soldier } from '../units/units.ts';
import { CAMP } from '../world/grid.ts';
import { explored } from '../world/vision.ts';
import { go } from './march.ts';

function lodge(i: number) {
  const p = LAYER.sites[i];
  if (!explored(p.x, p.z)) return false;
  const d = LAYER.doc?.sites[i];
  const type = d && frontierSite(d);
  return !!(type && RECRUITS[type]);
}

/** Probe a neutral diamond along the current bearing. Rotate through unexplored landmarks. */
export function routeMarker(x: number, z: number, turn: number): { x: number; z: number } | undefined {
  let best = Number.POSITIVE_INFINITY;
  let pick: { x: number; z: number } | undefined;
  for (let i = 0; i < LAYER.sites.length; i++) {
    const p = LAYER.sites[i];
    if (G.scn.own[i] || LAYER.doc?.sites[i].kind === 'seat') continue;
    const trade = lodge(i);
    if (!trade && (turn % 2 || explored(p.x, p.z))) continue;
    const length = Math.hypot(p.x - CAMP.x, p.z - CAMP.z);
    if (length > R.expedition * R.expeditionSpeed) continue;
    const d = trade ? length : Math.hypot(x - p.x, z - p.z) + R.expedition * R.expeditionSpeed;
    if (d < best) {
      best = d;
      pick = p;
    }
  }
  return pick;
}

/** Let one observer finish a nearby capture before moving on. Never infer hidden guards from the site. */
export function securePost(s: Soldier): boolean {
  for (let i = 0; i < LAYER.sites.length; i++) {
    const p = LAYER.sites[i];
    if (G.scn.own[i] || LAYER.doc?.sites[i].kind === 'seat') continue;
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (d > R.claimRange || (d >= MAP_SITE.r && !lodge(i))) continue;
    if (d < MAP_SITE.r) return go(s, s.x, s.z, false, true);
    return go(s, p.x, p.z, true);
  }
  return false;
}
