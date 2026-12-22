// Whether the player has found a landmark: its middle, or for a wide one of the sunken court any of its sides, since
// nobody sees the middle of a palace from its door.
import { isCourtSite } from '../data/court-wild.ts';
import { SITE_BODY } from '../data/map-layer.ts';
import { explored } from '../world/vision.ts';
import { LAYER } from './layer-gen.ts';

export function siteKnown(k: number): boolean {
  const { x, z } = LAYER.sites[k];
  if (explored(x, z)) return true;
  const key = LAYER.doc?.sites[k].appearance;
  const size = isCourtSite(key) && SITE_BODY[key];
  if (!size) return false;
  const [w, d] = [size[0] + 1, size[1] + 1];
  return explored(x, z + d) || explored(x, z - d) || explored(x + w, z) || explored(x - w, z);
}
