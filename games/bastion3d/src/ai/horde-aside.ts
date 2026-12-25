// The dead that stand or sleep where the horde lays its wall step off the line before it goes up.
import { BLD_RULES } from '../data/building-rules.ts';
import { INDUSTRY as I } from '../data/horde-industry.ts';
import { shoveZombie } from '../zombies/zombie-damage.ts';
import { Z, zGather, zHits } from '../zombies/zombies.ts';
import type { Rampart } from './horde-industry-state.ts';
import { HORDE_F as H } from './horde-state.ts';

/** Moves the horde's own off the w × depth metres round (x, z), away from the court the line closes in, or from the
 *  line itself. Anybody else stays and keeps the wall from going up. */
export function stepAside(line: Rampart, x: number, z: number, w: number, depth: number): void {
  const hw = w / 2 + BLD_RULES.zombieClear;
  const hd = depth / 2 + BLD_RULES.zombieClear;
  const n = zGather(x, z, Math.hypot(hw, hd));
  const [ox, oz] = line.court ? [x - line.court.x, z - line.court.z] : [Number(line.vertical), Number(!line.vertical)];
  const across = Math.abs(ox) >= Math.abs(oz);
  const dx = across ? Math.sign(ox) * I.aside : 0;
  const dz = across ? 0 : Math.sign(oz) * I.aside;
  for (const i of zHits().slice(0, n))
    if (Z.f[i] === H && Math.abs(Z.x[i] - x) < hw && Math.abs(Z.z[i] - z) < hd) shoveZombie(i, dx, dz, I.aside);
}
