// Independent view channels. A lower slot cannot turn on the signature of another piece.
import { UPGRADE } from '../data/forge.ts';
import { FROST_CUT, FORGE_LIGHT as L } from '../data/forge-art.ts';

function power(level: number, weapon: boolean): number {
  const [, low, mid, high] = UPGRADE.tiers;
  if (level >= high) return L.high;
  if (level >= mid) return L.mid;
  return weapon && level >= low ? L.low : 0;
}
function ramp(v: number, t: number, dt: number): number {
  if (dt <= 0) return t;
  return v + Math.sign(t - v) * Math.min(Math.abs(t - v), dt / L.rise);
}

export const signature = (v: number): number => Math.max(0, (v - L.mid) / (L.high - L.mid));

/** Clip-relative reveal. The spirit's own sword follows its armour slot. */
export function cutPhase(strength: number, delta: number): number {
  if (strength <= 0 || delta < -FROST_CUT.lead || delta >= FROST_CUT.life) return -1;
  return (delta + FROST_CUT.lead) / (FROST_CUT.life + FROST_CUT.lead);
}

/** `held`: the weapon keeps the light of the rank below until its awakening breaks out. */
export class ForgePower {
  weapon = 0;
  suit = 0;
  helm = 0;
  update(levels: readonly number[], enabled: boolean, dt: number, held = false): void {
    if (!enabled) {
      this.weapon = this.suit = this.helm = 0;
      return;
    }
    this.weapon = ramp(this.weapon, power(held ? Math.min(levels[0], UPGRADE.max - 1) : levels[0], true), dt);
    this.suit = ramp(this.suit, power(Math.max(levels[3], levels[4]), false), dt);
    this.helm = ramp(this.helm, power(levels[2], false), dt);
  }
}
