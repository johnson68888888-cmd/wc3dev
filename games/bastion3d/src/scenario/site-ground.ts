// The ground a landmark covers, turned as it stands: its solid cells, its door's side, and the open ground it wants.
import { frontierSite, SITE_PARTS } from '../data/frontier.ts';
import { type MapLayer, type Quarter, SITE_BODY } from '../data/map-layer.ts';

type Site = MapLayer['sites'][number];
/** The vector (x, z) after `turn` quarters from +z towards +x. */
export function quarterTurn(x: number, z: number, turn: Quarter = 0): readonly [x: number, z: number] {
  if (turn === 1) return [z, -x];
  if (turn === 2) return [-x, -z];
  return turn === 3 ? [-z, x] : [x, z];
}
/** Half the cells its house covers across x and z, or null: it bars nobody. */
export function siteHalf({
  appearance,
  kind,
  turn = 0,
}: Pick<Site, 'appearance' | 'kind' | 'turn'>): readonly [number, number] | null {
  const size: readonly [number, number] | null = SITE_BODY[appearance ?? kind];
  return size && turn % 2 ? ([size[1], size[0]] as const) : size;
}
/** The solid boxes round its middle, whole metres: the house and what stands about it. */
export function siteBoxes(site: Site): { x: number; z: number; w: number; h: number }[] {
  const half = siteHalf(site);
  const type = frontierSite(site);
  const out = half ? [{ x: 0, z: 0, w: half[0], h: half[1] }] : [];
  for (const [, dx, dz, a, b] of type ? SITE_PARTS[type] : []) {
    const [x, z] = quarterTurn(Math.round(dx), Math.round(dz), site.turn);
    out.push((site.turn ?? 0) % 2 ? { x, z, w: b, h: a } : { x, z, w: a, h: b });
  }
  return out;
}
/** How much open ground it wants round it, m. */
export function siteRadius(site: Pick<Site, 'appearance' | 'kind'>): number {
  const half = siteHalf(site);
  return half ? Math.max(7, Math.max(...half) + 4) : 7;
}
