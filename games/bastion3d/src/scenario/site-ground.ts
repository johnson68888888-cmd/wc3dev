// How much open ground a landmark wants round it, m.
import { HALL_POSTS, isHallSite } from '../data/hall-posts.ts';
import type { MapLayer } from '../data/map-layer.ts';

export function siteRadius({ appearance }: Pick<MapLayer['sites'][number], 'appearance'>): number {
  if (isHallSite(appearance)) return HALL_POSTS[appearance].clear;
  switch (appearance) {
    case 'iron-mine':
      return 15;
    case 'lost-fort':
      return 11;
    case 'warden-lodge':
    case 'resin-works':
    case 'forest-depot':
    case 'mercenary-hall':
      return 9;
    default:
      return 7;
  }
}
