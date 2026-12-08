// Construction-site view numbers: which buildings rise as sites, the cut height, the edge slab (pure, no GPU).
import { BDEF, type BuildingDef, type BuildingKey } from './data/buildings.ts';
import { BUILDING_FX } from './data/view.ts';

const LOOK = BUILDING_FX.site;

/** Buildings shown as sites while built (walls rise as wall models instead). */
export const SITE_KEYS: readonly BuildingKey[] = (Object.values(BDEF) as BuildingDef[])
  .filter((d) => !d.wall)
  .map((d) => d.key);

/** World height of the cut of a `key` site on ground `y` at progress `prog` (0..1): ground up to top × height. */
export function siteCut(key: BuildingKey, y: number, prog: number): number {
  return y + BDEF[key].h * LOOK.top * prog;
}

/** Size (x, y, z in m) of the bright slab at the cut of a `key` site. */
export function edgeSize(key: BuildingKey): readonly [number, number, number] {
  const w = BDEF[key].w * LOOK.edgeW;
  return [w, LOOK.edgeH, w];
}
