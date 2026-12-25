// Whether the player has found a landmark: its middle, or for a great hall any of its sides, since
// nobody sees the middle of a palace from its door.
import { isHallSite } from '../data/hall-posts.ts';
import { explored } from '../world/vision.ts';
import { LAYER } from './layer-gen.ts';
import { siteHalf } from './site-ground.ts';

export function siteKnown(k: number): boolean {
  const { x, z } = LAYER.sites[k];
  if (explored(x, z)) return true;
  const site = LAYER.doc?.sites[k];
  const size = isHallSite(site?.appearance) && site && siteHalf(site);
  if (!size) return false;
  const [w, d] = [size[0] + 1, size[1] + 1];
  return explored(x, z + d) || explored(x, z - d) || explored(x + w, z) || explored(x - w, z);
}
