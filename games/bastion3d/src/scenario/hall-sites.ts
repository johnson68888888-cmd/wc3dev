// Where the great neutral halls stand on a map: the buildings in the clearings found for them, the guards at their
// doors.
import { HALL_POSTS, type HallSite, hallCamp, isHallSite } from '../data/hall-posts.ts';
import type { MapLayer } from '../data/map-layer.ts';
import { HALF } from '../world/grid.ts';

interface Spot {
  x: number;
  z: number;
}
type Site = MapLayer['sites'][number];
type Camp = MapLayer['camps'][number];
/** What a vault pays. */
export function hoardOf(site: HallSite): Pick<Site, 'gold' | 'loot'> {
  return HALL_POSTS[site].hoard ?? {};
}
/** Moves a clearing's middle to where the building stands in it. */
export function seated(site: Pick<Site, 'appearance'>, p: Spot): Spot {
  const back = isHallSite(site.appearance) ? HALL_POSTS[site.appearance].back : 0;
  return back ? { x: p.x, z: p.z - back } : p;
}
/** One camp per hall in `sites`, with its spot. */
export function hallCamps(sites: readonly Site[], spots: readonly Spot[]): { camp: Camp; spot: Spot }[] {
  const out: { camp: Camp; spot: Spot }[] = [];
  sites.forEach((s, k) => {
    if (!isHallSite(s.appearance)) return;
    const hall: HallSite = s.appearance;
    const post = HALL_POSTS[hall];
    const spot = { x: spots[k].x, z: spots[k].z + post.out };
    out.push({
      spot,
      camp: { id: hallCamp(hall), hall, tier: post.tier, at: [spot.x / HALF, spot.z / HALF] },
    });
  });
  return out;
}
