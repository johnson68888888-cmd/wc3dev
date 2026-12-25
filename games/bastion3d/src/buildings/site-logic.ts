// Construction progress, cut heights and scaffold dimensions.

import { BDEF, type BuildingDef, type BuildingKey } from '../data/buildings.ts';
import { ownShow } from '../data/def-shape.ts';
import { HORDE_ART, type HordeKey } from '../data/horde-art.ts';
import { HORDE_TABLE } from '../data/horde-buildings.ts';
import { BUILDING_FX } from '../data/view.ts';

const LOOK = BUILDING_FX.site;

export function isHordeModel(key: string): key is HordeKey {
  return Object.hasOwn(HORDE_TABLE, key);
}
export function cocoonScale(prog: number): number {
  return HORDE_ART.bud + (1 - HORDE_ART.bud) * prog;
}

/** Buildings shown as sites while built (walls rise as wall models instead). */
export const SITE_KEYS: readonly BuildingKey[] = (Object.values(BDEF) as BuildingDef[])
  .filter((d) => !d.wall && !ownShow(d))
  .map((d) => d.key);

/** World height of the cut of a site whose model is `h` m tall, on ground `y` at progress `prog` (0..1): ground up
 *  to the model's top. */
export function siteCut(h: number, y: number, prog: number): number {
  return y + h * prog;
}

/** Width and rising deck height of a single hollow trestle. */
export function trestleWidth(key: BuildingKey): number {
  return BDEF[key].w * LOOK.span;
}
export function trestleHeight(y: number, cut: number): number {
  return cut - y + LOOK.above;
}
