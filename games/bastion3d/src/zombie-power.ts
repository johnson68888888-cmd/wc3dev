// Elites and camp guards made tougher than their type: more hp, bigger, tinted red, harder hits (at night too).
import { CAMPS } from './data/camps.ts';
import { ELITE, ELITE_TINT, NIGHT } from './data/night.ts';
import { G } from './game-state.ts';
import { Z } from './zombies.ts';

/** Makes zombie i tougher: hp × hpMul (full health), drawn × sc; elites are tinted toward red. */
export function zEmpower(i: number, hpMul: number, sc: number, red: boolean): void {
  Z.mhp[i] = Z.hp[i] = Z.mhp[i] * hpMul;
  Z.sc[i] *= sc;
  if (!red) return;
  Z.tint[i * 3] *= ELITE_TINT[0];
  Z.tint[i * 3 + 1] *= ELITE_TINT[1];
  Z.tint[i * 3 + 2] *= ELITE_TINT[2];
}

/** Hit multiplier of zombie i: its elite kind (rank) or camp tier, then night. */
export function zPow(i: number): number {
  const e = ELITE[Z.rank[i]];
  const c = Z.camp[i] > 0 ? G.camps[Z.camp[i] - 1] : undefined;
  const p = e ? e.pow : c ? CAMPS.tiers[c.tier].pow : 1;
  return G.night ? p * NIGHT.dmg : p;
}
