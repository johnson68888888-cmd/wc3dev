// Plays the calamities: charges from the clock of a clip, blows from the omens, the pulls out of the nest.
import { cueAt } from '../audio/sound-at.ts';
import type { CalamityId } from '../data/calamity.ts';
import { CALAMITY_CUES, type CalamitySound } from '../data/calamity-cues.ts';
import { CALAMITY_BLOWS, CALAMITY_CHARGES, calamitySoundDue } from '../data/calamity-sound.ts';
import type { SoundRows } from '../data/cast-sound.ts';
import { ARENA } from './arena.ts';
import { FAN } from './blade-fan.ts';
import type { Calamity } from './calamity.ts';
import { STONE_BURSTS, THROUGH } from './crystal-show.ts';
import { worldX, worldZ } from './lens.ts';
import { NEST, nestAge, nestSpot } from './nest.ts';
import { BREAKOUT } from './wall-break.ts';

const say = (x: number, z: number, k: CalamitySound | undefined): void => {
  if (k) cueAt(worldX(x), worldZ(z), `calamity:${k}`, CALAMITY_CUES[k]);
};
const CRYSTAL: SoundRows<CalamitySound> = [
  [THROUGH, 'shiver'],
  [STONE_BURSTS, 'unveil'],
  [FAN.set, 'shiver'],
  [FAN.looses + 0.3, 'thorns'],
  [FAN.sweeps, 'unveil'],
];
const STAIRS: SoundRows<CalamitySound> = [
  [0.02, 'breach'],
  [0.3, 'recall'],
  [1.15, 'splash'],
  [2.05, 'unveil'],
  [4.95, 'whisk'],
  [5.75, 'shatter'],
];
/** What the nests give off once they open. */
const OPENING: Readonly<Record<CalamityId, SoundRows<CalamitySound>>> = {
  M33: [
    [0.8, 'heave'],
    [1.45, 'heave'],
    [4.5, 'heave'],
  ],
  K24: [
    [0.4, 'portcullis'],
    [BREAKOUT, 'capsize'],
  ],
  N01: CRYSTAL,
  N02: CRYSTAL,
  V12: STAIRS,
  V13: STAIRS,
  R01: [
    [0.01, 'clutch'],
    [0.5, 'toll'],
    [1.12, 'portcullis'],
    [1.72, 'breach'],
    [2.05, 'vanish'],
    [2.7, 'rap'],
    [2.95, 'rap'],
    [3.2, 'rap'],
    [5.4, 'grasp'],
  ],
};
let felt = 0;
let clip = '';
let heard = 0;
/** `lag`: how far the picture runs behind the clock. */
export function hearCalamities(m: Calamity | undefined, lag: number): void {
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
    say(...nestSpot(NEST.mouth, 0), calamitySoundDue(OPENING[NEST.id], a - (now - from), a));
  }
  if (!m) return;
  const t = m.t - lag * m.rate;
  if (m.clip !== clip || t < heard) heard = 0;
  clip = m.clip;
  if (t > 0) say(m.x, m.z, calamitySoundDue(CALAMITY_CHARGES[clip], heard, t));
  heard = Math.max(0, t);
}
