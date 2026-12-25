// The guards at the doors of the great neutral halls, and what their vaults pay.
import { HALL_POSTS, type HallSite, hallCamp, isHallSite } from '../data/hall-posts.ts';
import type { MapLayer } from '../data/map-layer.ts';
import { HALF } from '../world/grid.ts';
import { quarterTurn } from './site-ground.ts';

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
/** One camp per hall in `sites`, with its spot before the door. */
export function hallCamps(sites: readonly Site[], spots: readonly Spot[]): { camp: Camp; spot: Spot }[] {
  const out: { camp: Camp; spot: Spot }[] = [];
  sites.forEach(({ appearance, turn }, k) => {
    if (!isHallSite(appearance)) return;
    const post = HALL_POSTS[appearance];
    const [dx, dz] = quarterTurn(0, post.out, turn);
    const spot = { x: spots[k].x + dx, z: spots[k].z + dz };
    out.push({
      spot,
      camp: { id: hallCamp(appearance), hall: appearance, turn, tier: post.tier, at: [spot.x / HALF, spot.z / HALF] },
    });
  });
  return out;
}
