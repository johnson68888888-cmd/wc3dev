// Which move the matriarch makes in a free fight: the best of what is ready, by whom it would catch.
import { BITE, HUNGER, JAWS, type MatriarchMove, SIPHON, SPIT, SWEEP } from '../data/calamity-matriarch.ts';
import type { Matriarch } from './matriarch.ts';
import { type Prey, preyNear } from './prey.ts';

const WORTH = { man: 1, hero: 3, giant: 3, wall: 0 } as const;
const worth = (list: Prey[]): number => list.reduce((n, p) => n + WORTH[p.kind], 0);

export function chooseMove(m: Matriarch, mark: Prey): MatriarchMove | undefined {
  const d = m.distance(mark);
  const off = Math.abs(m.bearing(mark));
  const can = (move: MatriarchMove) => m.waits(move) <= 0;
  if (m.hunger >= HUNGER.full && m.frenzy <= 0) return 'Frenzy';
  if (can('Sweep') && worth(preyNear(m.x, m.z, SWEEP.r).filter((p) => m.behind(p))) >= 2) return 'Sweep';
  if (off > 0.5) return undefined;
  if (can('Devour') && d > 9 && d < JAWS.far && worth(preyNear(mark.x, mark.z, JAWS.r)) >= 4) return 'Devour';
  if (can('Burrow') && d > 12) return 'Burrow';
  if (can('Spit') && d > SPIT.near && d < SPIT.far) return 'Spit';
  if (can('Siphon') && d < SIPHON.reach && worth(preyNear(mark.x, mark.z, 5)) >= 3) return 'Siphon';
  return d < BITE.reach && off < BITE.fan * 0.6 ? 'Bite' : undefined;
}
