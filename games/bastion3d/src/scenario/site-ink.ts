// Only completed takeovers change the ink. A cache's ownership bit means it was opened.
import { MAP_LOOK } from '../data/map-layer.ts';

export function siteInk(known: boolean, cache: boolean, held: boolean): number {
  if (!known || (cache && held)) return 0;
  return held ? MAP_LOOK.label.gold : MAP_LOOK.label.silver;
}
