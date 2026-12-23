// Plays the calamities: charges from the clock of a clip, blows from the omens, the pulls out of the nest.
import { cueAt } from '../audio/sound-at.ts';
import {
  CALAMITY_BLOWS,
  CALAMITY_CHARGES,
  CALAMITY_CUES,
  type CalamitySound,
  calamitySoundDue,
} from '../data/calamity-sound.ts';
import { ARENA } from './arena.ts';
import type { Matriarch } from './matriarch.ts';
import { HEAVE, LUNGES } from './matriarch-birth.ts';
import { NEST, nestAge, nestSpot } from './nest.ts';

const say = (x: number, z: number, k: CalamitySound | undefined): void => {
  if (k) cueAt(x, z, `calamity:${k}`, CALAMITY_CUES[k]);
};
const HEAVES = [0, 1, 2].map((k) => [LUNGES + k * HEAVE, 'heave'] as const);
let felt = 0;
let clip = '';
let heard = 0;
/** `lag`: how far the picture runs behind the clock. */
export function hearCalamities(m: Matriarch | undefined, lag: number): void {
  const now = ARENA.time - lag;
  const from = Math.min(felt, now);
  felt = now;
  for (const o of ARENA.omens) {
    if (o.cut !== undefined && o.cut < now) continue;
    // a blow that has not happened yet is no blow; one from before the last frame has been heard
    if (now < o.at) continue;
    say(o.x, o.z, calamitySoundDue(CALAMITY_BLOWS[o.kind], from - o.at, now - o.at));
  }
  if (NEST.state === 'out') {
    const a = nestAge(now);
    say(...nestSpot(NEST.mouth, 0), calamitySoundDue(HEAVES, a - (now - from), a));
  }
  if (!m) return;
  const t = m.t - lag * m.rate;
  if (m.clip !== clip || t < heard) heard = 0;
  clip = m.clip;
  if (t > 0) say(m.x, m.z, calamitySoundDue(CALAMITY_CHARGES[clip], heard, t));
  heard = Math.max(0, t);
}
