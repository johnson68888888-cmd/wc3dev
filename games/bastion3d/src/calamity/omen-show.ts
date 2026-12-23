// Which picture belongs to which record of the fight.

import { HUNT } from '../data/calamity-crimson.ts';
import { SUNDER } from '../data/calamity-eclipse.ts';
import { CAGE, RAKE, UPROOT } from '../data/calamity-emperor.ts';
import { SEVEN } from '../data/calamity-sun.ts';
import { VIGIL } from '../data/calamity-widow.ts';
import { hitstopTrigger } from '../fx/hitstop.ts';
import { ARENA, type Omen, type OmenKind } from './arena.ts';
import { bladesShow } from './blades-show.ts';
import type { Brood } from './brood.ts';
import {
  clapShow,
  drinkShow,
  gustShow,
  reddenShow,
  snapShow,
  surgeShow,
  swoopShow,
  thrustShow,
  unfurlShow,
  woundsShow,
} from './crimson-show.ts';
import { cleftShow, craterShow, leapShow, quillsShow, riftShow, sliverShow } from './eclipse-show.ts';
import { cageShow, drawMarks, gripShow, knellShow, prickShow, rakeShow, tollShow, treadShow } from './emperor-show.ts';
import { sunderShow } from './firmament-show.ts';
import { MATRIARCH_SHOWS } from './matriarch-show.ts';
import { sevenShow, severShow } from './seven-show.ts';
import type { OmenShow } from './show-kit.ts';
import { flashShow, pyreShow, reapShow, sunburstShow } from './sun-show.ts';
import { uprootShow } from './uproot-show.ts';
import { vigilShow } from './vigil-show.ts';
import { ariseShow, shroudShow } from './waking-show.ts';
import {
  batsShow,
  bloomShow,
  boltShow,
  coffinShow,
  lungeShow,
  needlesShow,
  showerShow,
  splintersShow,
  wellingShow,
} from './widow-show.ts';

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
  needles: needlesShow,
  shower: showerShow,
  coffin: coffinShow,
  welling: wellingShow,
  splinters: splintersShow,
  lunge: lungeShow,
  bolt: boltShow,
  bats: batsShow,
  vigil: vigilShow,
  // drawn with the first court
  fangs: none,
  redden: reddenShow,
  unfurl: unfurlShow,
  thrust: thrustShow,
  wounds: woundsShow,
  clap: clapShow,
  gust: gustShow,
  swoop: swoopShow,
  surge: surgeShow,
  drink: drinkShow,
  snap: snapShow,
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
  fangs: [0, 0.09],
  clap: [0, 0.05],
  gust: [0, 0.08],
  wounds: [0, 0.05],
  surge: [HUNT.falls, 0.06],
  snap: [0, 0.08],
  unfurl: [0, 0.1],
};
let felt = 0;
function hold(o: Omen, now: number): void {
  const [at, held] = HOLDS[o.kind] ?? [];
  if (at === undefined || held === undefined || o.cut !== undefined) return;
  if (o.at + at > felt && o.at + at <= now) hitstopTrigger(held);
}
export function drawOmens(s: Brood, lag: number): void {
  const now = ARENA.time - lag;
  felt = Math.min(felt, now);
  for (const o of ARENA.omens) {
    const a = ARENA.time - lag - o.at;
    if (a > 0) SHOWS[o.kind](s, o, a);
    hold(o, now);
  }
  felt = now;
  drawMarks(s, ARENA.time - lag);
}
