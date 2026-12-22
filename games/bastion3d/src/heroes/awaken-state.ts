// How far the hero's weapon is into its awakening. The rite (rites-awaken.ts) moves the clock on; the worn light
// (forge-look.ts) burns up with it and tells where the weapon is, and the day fades around him.
import { Vector3 } from 'three/webgpu';
import { AWAKEN_RITE as A, RITE_BLOW } from '../data/hero-rites.ts';
import { soulAxis, soulVeil, sunAxis, sunVeil } from '../render/time-grade.ts';

const BLOW = RITE_BLOW.awakenSun.at;
/** `tip`: where the light gathers on the weapon; (x, z) the place, `cold` a dark that spares ice and not fire. */
export const AWAKE = { t: -1, tip: new Vector3(), x: 0, z: 0, cold: false };

/** The +10 light stays hidden until the weapon breaks free. */
export const awakening = (): boolean => AWAKE.t >= 0 && AWAKE.t < BLOW;
/** Extra light on the weapon: it glows up, flares at the blow and settles. */
export function awakeHeat(): number {
  const { t } = AWAKE;
  if (t < 0) return 0;
  return t < BLOW ? 1.2 * (t / BLOW) ** 2 : 2.2 * Math.exp((BLOW - t) * 4);
}
/** The day goes dark around him while he draws the light in, and comes back after the blow. Call it after the horde's
 *  frame: that clears the same dark and lays its bosses' own, and the deeper one stays. */
export function awakeDark(): void {
  const { t, x, z, cold } = AWAKE;
  if (t < 0) return;
  const k = A.dark * (t < BLOW ? Math.min(1, t / (BLOW * 0.7)) : Math.exp((BLOW - t) * 6));
  const veil = (cold ? soulVeil : sunVeil).value;
  if (k <= veil.x) return;
  veil.set(k, A.veil, 0.7, 0);
  (cold ? soulAxis : sunAxis).value.set(x, z, x, z + 0.1);
}
