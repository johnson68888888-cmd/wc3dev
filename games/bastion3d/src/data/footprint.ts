// Axis-aligned building definitions. The shared rotated definition keeps previews, orders and loaded cells consistent.
import { BDEF, type BuildingDef, type BuildingKey } from './buildings.ts';

const rotated = new Map<BuildingKey, BuildingDef>();
for (const d of Object.values(BDEF) as BuildingDef[]) {
  if (d.depth) rotated.set(d.key, { ...d, w: d.depth, depth: d.w });
}
export function oriented(key: BuildingKey, vertical = false): BuildingDef {
  return vertical ? (rotated.get(key) ?? BDEF[key]) : BDEF[key];
}
export function edgeDistance(x: number, z: number, b: { x: number; z: number; def: BuildingDef }): number {
  return Math.max(Math.abs(x - b.x) - b.def.w / 2, Math.abs(z - b.z) - (b.def.depth ?? b.def.w) / 2);
}
