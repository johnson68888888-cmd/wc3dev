// Construction-site view numbers: which buildings rise as sites, the cut height, the scaffold poles (pure, no GPU).
import { BDEF, type BuildingDef, type BuildingKey } from '../data/buildings.ts';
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
  .filter((d) => !d.wall)
  .map((d) => d.key);

/** World height of the cut of a site whose model is `h` m tall, on ground `y` at progress `prog` (0..1): ground up
 *  to the model's top. */
export function siteCut(h: number, y: number, prog: number): number {
  return y + h * prog;
}

/** Poles per site: 4 corner posts, then 4 beams ringing the cut (two along x, two along z). */
export const POLES = 8;
const SX = [-1, 1, -1, 1] as const;
const SZ = [-1, -1, 1, 1] as const;
const HALF_SPAN = new Map<BuildingKey, number>(
  (Object.values(BDEF) as BuildingDef[]).map((d) => [d.key, (d.w * LOOK.span) / 2]),
);

/**
 * Box of scaffold pole `i` (0..POLES-1) of a `key` site with the cut at `cut` over ground `y`: writes its centre
 * offset from the site (dx, world y, dz) and its size (sx, sy, sz) into `out`. Posts reach `above` m over the cut.
 */
export function poleBox(key: BuildingKey, i: number, y: number, cut: number, out: Float32Array): Float32Array {
  const h = HALF_SPAN.get(key) as number;
  const t = LOOK.pole;
  if (i < 4) {
    const sy = cut - y + LOOK.above;
    out[0] = SX[i] * h;
    out[1] = y + sy / 2;
    out[2] = SZ[i] * h;
    out[3] = t;
    out[4] = sy;
    out[5] = t;
    return out;
  }
  const j = i - 4;
  const alongX = j < 2;
  const s = j % 2 === 0 ? -1 : 1;
  out[0] = alongX ? 0 : s * h;
  out[1] = cut;
  out[2] = alongX ? s * h : 0;
  out[3] = alongX ? 2 * h + t : t;
  out[4] = t;
  out[5] = alongX ? t : 2 * h + t;
  return out;
}
