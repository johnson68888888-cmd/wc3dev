// Specialise horde nests, pits and pools without adding obstacles or changing the hive victory rule.
import type { Building } from '../buildings/buildings.ts';
import { hostType } from '../data/legion.ts';
import { tr } from '../i18n/t.ts';
export function assignSite(b: Building, seed: number, all: Building[]): void {
  const key = b.def.key;
  if (key !== 'nest' && key !== 'pool' && key !== 'pit') return;
  const major = key === 'nest';
  let index = Math.abs(seed);
  for (const other of all) if (other.host && other.host <= 4 === major) index++;
  b.host = major ? (index % 4) + 1 : (index % 12) + 5;
}
export function outpostName(b: Building): string {
  const unit = hostType(b.host ?? 0);
  return unit ? `${tr(unit.title)} · ${b.st.name}` : b.st.name;
}
export function outpostTroop(n: Building, buildings: Building[]): number | undefined {
  for (const b of buildings) {
    if (!b.alive || !b.done || !b.host || b.host <= 4 || b.f !== n.f) continue;
    if (Math.hypot(n.x - b.x, n.z - b.z) <= n.def.terr + 3) return b.host;
  }
  return undefined;
}
