// Plays the calamities: charges from the clock of a clip, blows from the omens, the pulls out of the nest.

import { cueAt } from '../audio/sound-at.ts';
import { calamityCharge } from '../audio/sovereigns.ts';
import type { CalamityId } from '../data/calamity.ts';
import { type CalamitySound, calamityCue } from '../data/calamity-cues.ts';
import { CALAMITY_BLOWS, calamitySoundDue, chargesFor } from '../data/calamity-sound.ts';
import { playContacts, type SoundRows } from '../data/cast-sound.ts';
import { ARENA } from './arena.ts';
import { FAN } from './blade-fan.ts';
import { STONE_BURSTS, THROUGH } from './crystal-show.ts';
import { through, worldX, worldZ } from './lens.ts';
import { inNest, LAIRS, NEST, nestAge, nestSpot } from './nest.ts';
import { HUNTERS } from './roll.ts';
import { SIGHT } from './sight.ts';
import { BREAKOUT } from './wall-break.ts';

const say = (x: number, z: number, k: CalamitySound | undefined, form?: CalamityId): void => {
  if (k && SIGHT.sees(worldX(x), worldZ(z), 30)) cueAt(worldX(x), worldZ(z), `calamity:${k}`, calamityCue(k, form));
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
/** What has been heard of each of them: the clip, and how far into it. */
const heard = new Map<number, { clip: string; to: number }>();
/** `lag`: how far the picture runs behind the clock. */
export function hearCalamities(lag: number): void {
  const now = ARENA.time - lag;
  const from = Math.min(felt, now);
  felt = now;
  for (const o of ARENA.omens) {
    if (o.cut !== undefined && o.cut < now) continue;
    // a blow that has not happened yet is no blow; one from before the last frame has been heard
    if (now < o.at) continue;
    const rows = CALAMITY_BLOWS[o.kind];
    if (rows)
      through(o.lens, () =>
        playContacts(rows, from - o.at, now - o.at, (k) =>
          say(o.x, o.z, k, HUNTERS.find((m) => m.who === o.maker)?.form),
        ),
      );
  }
  hearNests(from, now);
  hearCharges(lag);
}
function hearNests(from: number, now: number): void {
  for (const nest of LAIRS)
    if (nest.state === 'out')
      inNest(nest, () => {
        const a = nestAge(now);
        say(...nestSpot(NEST.mouth, 0), calamitySoundDue(OPENING[NEST.id], a - (now - from), a), NEST.id);
      });
}
function hearCharges(lag: number): void {
  for (const who of heard.keys()) if (!HUNTERS.some((m) => m.who === who)) heard.delete(who);
  for (const m of HUNTERS) {
    const t = m.t - lag * m.rate;
    const was = heard.get(m.who);
    const to = was?.clip === m.clip && t >= was.to ? was.to : 0;
    if (t > 0)
      through(m.hand.lens, () => {
        if (to <= 0) calamityCharge(m.form, m.clip, worldX(m.x), worldZ(m.z));
        say(m.x, m.z, calamitySoundDue(chargesFor(m.form, m.clip), to, t), m.form);
      });
    heard.set(m.who, { clip: m.clip, to: Math.max(0, t) });
  }
}
