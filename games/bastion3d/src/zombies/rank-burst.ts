// Stamp the actual victim position before a lethal hit can remove it. The primary blow runs separately.
import type { Building } from '../buildings/buildings.ts';
import type { AtkType } from '../data/damage.ts';
import { RANK_BURST, ZRANK } from '../data/zombies.ts';
import { E, EV } from '../sim/events.ts';
import { canHit } from '../sim/faction.ts';
import { SOL, type Soldier, uDamage } from '../units/units.ts';
import { Z } from './zombies.ts';

export function ramContact(i: number, b: Building): void {
  if (Z.rank[i] !== ZRANK.ram) return;
  const half = b.def.w / 2;
  const x = Math.max(b.x - half, Math.min(Z.x[i], b.x + half));
  const z = Math.max(b.z - half, Math.min(Z.z[i], b.z + half));
  EV.emit(E.rankStrike, x, Z.yaw[i], z, Z.sc[i], ZRANK.ram);
}

export function rankBurst(i: number, target: Soldier, dmg: number, atk: AtkType): void {
  const rank = Z.rank[i];
  if (rank === ZRANK.bloat || rank === ZRANK.breaker) return;
  const { x, z } = target;
  EV.emit(E.rankStrike, x, Z.yaw[i], z, Z.sc[i], rank);
  const spec = rank === ZRANK.leader ? RANK_BURST.silk : rank === ZRANK.champion ? RANK_BURST.seal : null;
  if (!spec) return;
  for (const s of SOL) {
    if (!s.alive || s === target || !canHit(Z.f[i], s.f)) continue;
    if ((s.x - x) ** 2 + (s.z - z) ** 2 <= spec.radius ** 2) uDamage(s, dmg * spec.share, atk, Z.f[i]);
  }
}
