// Wave growth (data/game.ts WAVE_DEF): one curve for every hostile unit, by the wave it belongs to.
import { ENDLESS, HELL, WAVE_DEF } from '../data/game.ts';
import { G } from '../sim/game-state.ts';

/** Hell's own rates (boss/hell.ts inHell, inlined: that module imports the zombie store, which imports this one). */
const hell = (): boolean => G.diff === HELL.v;

/** Endless growth past Hell's last wave: one more level every ENDLESS.period waves, without an end. */
function endlessTier(k: number): number {
  return G.rules.endless && k > HELL.waves ? Math.ceil((k - HELL.waves) / ENDLESS.period) : 0;
}
/** The share of it that adds bodies (elites, a longer stream) stops at ENDLESS.crowd, so the horde grows stronger
 *  rather than ever larger. */
export const endlessCrowd = (k: number): number => Math.min(ENDLESS.crowd, endlessTier(k));
const level = (k: number) => (G.rules.endless && k > HELL.waves ? HELL.waves + endlessTier(k) : k);
/** Hp factor of a unit of wave k (k ≤ 1: 1). */
export function waveHp(k: number): number {
  const gain = hell() ? WAVE_DEF.hellHpPerWave : WAVE_DEF.hpPerWave;
  return 1 + gain * Math.max(0, level(k) - 1);
}

/** Hit factor of a unit of wave k on soldiers and the hero, or on buildings (k ≤ 1: 1). */
export function waveDmg(k: number, bld = false): number {
  const W = WAVE_DEF;
  const gain = hell() ? (bld ? W.hellBldDmgPerWave : W.hellDmgPerWave) : bld ? W.bldDmgPerWave : W.dmgPerWave;
  return 1 + gain * Math.max(0, level(k) - 1);
}

/** Armor points a unit of wave k gains (k ≤ 1: 0). */
export const waveArmor = (k: number): number => WAVE_DEF.armorPerWave * Math.max(0, level(k) - 1);
