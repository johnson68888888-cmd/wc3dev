// Which picture belongs to which record of the fight.
import { ARENA, type OmenKind } from './arena.ts';
import type { Brood } from './brood.ts';
import { cageShow, drawMarks, gripShow, knellShow, prickShow, rakeShow, tollShow, treadShow } from './emperor-show.ts';
import { MATRIARCH_SHOWS } from './matriarch-show.ts';
import type { OmenShow } from './show-kit.ts';
import { uprootShow } from './uproot-show.ts';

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
};
export function drawOmens(s: Brood, lag: number): void {
  for (const o of ARENA.omens) {
    const a = ARENA.time - lag - o.at;
    if (a > 0) SHOWS[o.kind](s, o, a);
  }
  drawMarks(s, ARENA.time - lag);
}
