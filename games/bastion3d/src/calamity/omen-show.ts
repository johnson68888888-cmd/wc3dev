// Which picture belongs to which record of the fight.

import { LANCE, RIP } from '../data/calamity-crimson.ts';
import { SUNDER } from '../data/calamity-eclipse.ts';
import { CAGE, RAKE, UPROOT } from '../data/calamity-emperor.ts';
import { BLOOD_STAR, HARVEST } from '../data/calamity-retinue.ts';
import { SEVEN } from '../data/calamity-sun.ts';
import { VIGIL } from '../data/calamity-widow.ts';
import { hitstopTrigger } from '../fx/hitstop.ts';
import { ARENA, type Omen } from './arena.ts';
import { echoShow, laneShow, slugShow, throbShow } from './beats-show.ts';
import { bladesShow } from './blades-show.ts';
import type { Brood } from './brood.ts';
import { alightShow, crossShow, crushShow, lanceShow, riverShow, stringsShow } from './crimson-show.ts';
import { cleftShow, craterShow, leapShow, quillsShow, riftShow, sliverShow } from './eclipse-show.ts';
import { cageShow, gripShow, knellShow, prickShow, rakeShow, tollShow, treadShow } from './emperor-show.ts';
import { dashShow, digShow, dragShow, hammerShow, jabShow, stampShow, upheaveShow } from './engine-show.ts';
import { sunderShow } from './firmament-show.ts';
import { through, worldX, worldZ } from './lens.ts';
import { MATRIARCH_SHOWS } from './matriarch-show.ts';
import type { OmenKind } from './omen-kinds.ts';
import { blowoffShow, homingShow, rearmedShow, uproarShow } from './plates-show.ts';
import { budShow, unfurlShow } from './rose-show.ts';
import { boltShow, harvestShow, lungeShow, moonShow, mowShow, starfallShow } from './servant-show.ts';
import { sevenShow, severShow } from './seven-show.ts';
import type { OmenShow } from './show-kit.ts';
import { SIGHT } from './sight.ts';
import { nooseShow, spikesShow } from './spikes-show.ts';
import { flashShow, pyreShow, reapShow, sunburstShow } from './sun-show.ts';
import { uprootShow } from './uproot-show.ts';
import { vigilShow } from './vigil-show.ts';
import { ariseShow, shroudShow } from './waking-show.ts';
import { encoreShow, waltzShow } from './waltz-show.ts';
import { batsShow, bloomShow, clawShow, clenchShow, coffinShow, showerShow, splintersShow } from './widow-show.ts';

const none: OmenShow = () => {};
const SHOWS: Record<OmenKind, OmenShow> = {
  ...MATRIARCH_SHOWS,
  hit: none,
  thud: none,
  prick: prickShow,
  toll: tollShow,
  rake: rakeShow,
  cage: cageShow,
  knell: knellShow,
  uproot: uprootShow,
  grip: gripShow,
  tread: treadShow,
  cleft: cleftShow,
  sliver: sliverShow,
  rift: riftShow,
  quills: quillsShow,
  leap: leapShow,
  crater: craterShow,
  sunder: sunderShow,
  shroud: shroudShow,
  arise: ariseShow,
  reap: reapShow,
  flash: flashShow,
  burst: sunburstShow,
  pyre: pyreShow,
  blades: bladesShow,
  seven: sevenShow,
  sever: severShow,
  bloom: bloomShow,
  claw: clawShow,
  clench: clenchShow,
  shower: showerShow,
  coffin: coffinShow,
  splinters: splintersShow,
  lunge: lungeShow,
  bolt: boltShow,
  mow: mowShow,
  moon: moonShow,
  starfall: starfallShow,
  harvest: harvestShow,
  bats: batsShow,
  vigil: vigilShow,
  bud: budShow,
  unfurl: unfurlShow,
  cross: crossShow,
  lance: lanceShow,
  river: riverShow,
  alight: alightShow,
  strings: stringsShow,
  crush: crushShow,
  waltz: waltzShow,
  encore: encoreShow,
  stamp: stampShow,
  drag: dragShow,
  jab: jabShow,
  upheave: upheaveShow,
  hammer: hammerShow,
  spikes: spikesShow,
  noose: nooseShow,
  dash: dashShow,
  dig: digShow,
  blowoff: blowoffShow,
  homing: homingShow,
  throb: throbShow,
  lane: laneShow,
  slug: slugShow,
  echo: echoShow,
  rearmed: rearmedShow,
  uproar: uproarShow,
};
/** Heavy landings hold the picture for a moment: seconds into the record, seconds held. */
const HOLDS: Partial<Record<OmenKind, readonly [at: number, held: number]>> = {
  toll: [0, 0.05],
  rake: [RAKE.burst, 0.06],
  cage: [CAGE.lasts, 0.08],
  knell: [0, 0.08],
  uproot: [UPROOT.slam, 0.12],
  cleft: [0, 0.05],
  crater: [0, 0.1],
  sunder: [SUNDER.slam, 0.12],
  arise: [0, 0.09],
  reap: [0, 0.035],
  burst: [0, 0.1],
  seven: [SEVEN.strikes[0], 0.035],
  sever: [SEVEN.shuts, 0.1],
  vigil: [VIGIL.lands, 0.1],
  claw: [0, 0.03],
  clench: [0, 0.05],
  cross: [RIP.wait, 0.07],
  lance: [LANCE.flight, 0.07],
  alight: [0, 0.07],
  crush: [0.24, 0.09],
  encore: [0.02, 0.13],
  starfall: [BLOOD_STAR.bursts, 0.03],
  harvest: [HARVEST.bursts, 0.05],
  unfurl: [0, 0.1],
  jab: [0, 0.05],
  upheave: [0, 0.04],
  hammer: [0, 0.08],
  noose: [0, 0.09],
  blowoff: [0, 0.05],
  homing: [0, 0.08],
  throb: [0, 0.05],
  lane: [0, 0.05],
  slug: [0, 0.12],
  rearmed: [0, 0.07],
  uproar: [0, 0.07],
};
const heardAt = (o: Omen): boolean => through(o.lens, () => SIGHT.sees(worldX(o.x), worldZ(o.z), 0));
let felt = 0;
/** Once a frame, for everything that has landed since the last. */
export function holdPicture(now: number): void {
  felt = Math.min(felt, now);
  for (const o of ARENA.omens) {
    const [at, held] = HOLDS[o.kind] ?? [];
    if (at === undefined || held === undefined || o.cut !== undefined || !heardAt(o)) continue;
    if (o.at + at > felt && o.at + at <= now) hitstopTrigger(held);
  }
  felt = now;
}
export function drawOmens(s: Brood, omens: readonly Omen[], now: number): void {
  for (const o of omens) if (now > o.at) SHOWS[o.kind](s, o, now - o.at);
}
