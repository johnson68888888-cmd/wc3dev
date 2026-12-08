// Building collapse: a destroyed building (not walls, not the command centre) hurts what stands beside its heap.
import type { Building } from './buildings.ts';
import { COLLAPSE } from './data/collapse.ts';
import { SOL, uDamage } from './units.ts';
import { zDamageArea } from './zombies.ts';

/** Crush damage and radius of b's collapse; 0 for walls and the command centre. */
export function collapseDamage(b: Building): number {
  if (b.def.wall || b.def.key === 'cc') return 0;
  return Math.max(COLLAPSE.min, Math.min(COLLAPSE.max, b.mhp * COLLAPSE.dmgPerHp));
}

export function collapseRadius(b: Building): number {
  return b.def.w / 2 + COLLAPSE.perCell;
}

/** Hits every zombie and soldier within the collapse radius of b by its crush damage. */
export function collapseAt(b: Building): void {
  const dmg = collapseDamage(b);
  if (dmg <= 0) return;
  const r = collapseRadius(b);
  zDamageArea(b.x, b.z, r, dmg, COLLAPSE.atk);
  const r2 = r * r;
  for (const s of SOL) {
    if (!s.alive) continue;
    const dx = s.x - b.x;
    const dz = s.z - b.z;
    if (dx * dx + dz * dz <= r2) uDamage(s, dmg, COLLAPSE.atk);
  }
}
