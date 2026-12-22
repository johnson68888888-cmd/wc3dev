// Where the sunken court stands on a map: its buildings in the clearings found for them, its guards at their doors.
import { COURT_POSTS, type CourtSite, courtCamp, isCourtSite } from '../data/court-wild.ts';
import type { MapLayer } from '../data/map-layer.ts';
import { HALF } from '../world/grid.ts';

interface Spot {
  x: number;
  z: number;
}
type Site = MapLayer['sites'][number];
type Camp = MapLayer['camps'][number];
/** The vault pays once its guard is down. */
export const COURT_VAULT = { guard: courtCamp('court-vault'), gold: 300, loot: 'chief' } as const;
/** The palace stands at the back of its clearing: this far from the middle, m. */
const BACK = 6;

/** Moves a clearing's middle to where the building stands in it. */
export function seated(site: Pick<Site, 'appearance'>, p: Spot): Spot {
  return site.appearance === 'court-palace' ? { x: p.x, z: p.z - BACK } : p;
}
/** One camp per landmark of the court in `sites`, with its spot. */
export function courtCamps(sites: readonly Site[], spots: readonly Spot[]): { camp: Camp; spot: Spot }[] {
  const out: { camp: Camp; spot: Spot }[] = [];
  sites.forEach((s, k) => {
    if (!isCourtSite(s.appearance)) return;
    const court: CourtSite = s.appearance;
    const post = COURT_POSTS[court];
    const spot = { x: spots[k].x, z: spots[k].z + post.out };
    out.push({
      spot,
      camp: { id: courtCamp(court), court, tier: post.tier, at: [spot.x / HALF, spot.z / HALF] },
    });
  });
  return out;
}
