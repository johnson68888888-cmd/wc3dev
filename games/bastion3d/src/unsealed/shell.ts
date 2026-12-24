// The walls of a nest give way only so fast, however many beat on them: a raid takes its time and has to choose.
import { ration } from '../calamity/duty.ts';
import { SEAL } from '../data/calamity-war.ts';
import { G } from '../sim/game-state.ts';
import { addHouse } from '../units/guest.ts';
import { siteOf } from './seal.ts';

addHouse({
  ward(_f, x, z, dmg) {
    for (const c of G.unsealed.cradles) {
      const b = siteOf(c);
      if (b && b.x === x && b.z === z) return ration(c.worn, dmg, b.mhp, G.time, SEAL.shell);
    }
    return dmg;
  },
});
