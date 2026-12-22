// How each cast looks, from its own clock. The rules decide when and where (step.ts); nothing here strikes anybody.
import { backflow, slam, spill } from './cast-ground.ts';
import { eddy, walls } from './cast-queen.ts';
import { bolt, lance, mending, mine, pearl, wake } from './cast-shots.ts';
import type { Cast, CastKind } from './court.ts';
import type { Spray } from './spray.ts';
import { depths } from './whale-show.ts';

const SHOWS: Readonly<Record<CastKind, (s: Spray, c: Cast, t: number, lag: number) => void>> = {
  lance,
  pearl,
  spear: wake,
  pierce: wake,
  arc: bolt,
  mine,
  mend: mending,
  slam,
  eddy,
  walls,
  spill,
  backflow,
  depths,
};
export function drawTide(s: Spray, c: Cast, lag: number): void {
  SHOWS[c.kind](s, c, Math.max(0, c.t - lag), lag);
}
