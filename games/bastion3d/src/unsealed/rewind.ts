// The father turns time back. Slain in the last wave of hell he does not fall: he kneels, time runs into his palm, the
// ground opens five times and gives back what was buried, and only then he is dust. Once in a match.
import { HORDE_F } from '../ai/horde-state.ts';
import { inHell } from '../boss/hell.ts';
import { REWIND } from '../data/calamity-war.ts';
import { ZRANK } from '../data/zombies.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { E, EV } from '../sim/events.ts';
import { NEUTRAL_F } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { addHouse } from '../units/guest.ts';
import { zKill } from '../zombies/zombie-damage.ts';
import { Z, zRowOf } from '../zombies/zombies.ts';
import { breakSeal, lose, raiseAgain, sink, siteOf } from './seal.ts';

/** Zombie i, struck down, is on his knees and cannot be hurt; false: he dies like anybody. */
function kneel(i: number): boolean {
  const u = G.unsealed;
  if (u.kneels) return u.kneels === Z.id[i];
  if (u.rewound || !inHell() || Z.rank[i] !== ZRANK.father || !Z.wave[i]) return false;
  u.kneels = Z.id[i];
  u.knelt = G.time;
  // nobody fights him any more
  Z.f[i] = NEUTRAL_F;
  EV.emit(E.fatherRewind, Z.x[i], 0, Z.z[i], 0);
  return true;
}
/** Seconds since he went down on his knees, or -1. */
export const kneeling = (i: number): number =>
  G.unsealed.kneels && G.unsealed.kneels === Z.id[i] ? G.time - G.unsealed.knelt : -1;

/** What was buried comes back: the whole five where the seal held, else a nest for each that was torn down. Those that
 *  have fallen stay so. */
function giveBack(): void {
  const u = G.unsealed;
  const broken = u.freed > 0;
  u.rewound = G.time;
  breakSeal('father');
  if (!broken) return;
  for (const c of u.cradles) {
    if (c.dead && !(c.who && !c.due)) {
      if (siteOf(c)) sink(c);
      else lose(c, -1);
    } else if (!siteOf(c)) raiseAgain(c);
    c.until = 0;
  }
}
/** Each step while he kneels. */
export function rewindStep(): void {
  const u = G.unsealed;
  if (!u.kneels) return;
  const age = G.time - u.knelt;
  const i = zRowOf(u.kneels, -1);
  if (i >= 0) {
    Z.vx[i] = Z.vz[i] = 0;
    Z.tgt[i] = -1;
    Z.mode[i] = ANIM.idle;
    Z.stun[i] = Z.slow[i] = Z.burn[i] = 0;
  }
  if (!u.rewound && age >= REWIND.opens) {
    if (i >= 0) EV.emit(E.fatherRewind, Z.x[i], 0, Z.z[i], 1);
    giveBack();
  }
  if (age < REWIND.dust) return;
  u.kneels = 0;
  if (i < 0) return;
  Z.f[i] = HORDE_F;
  EV.emit(E.fatherRewind, Z.x[i], 0, Z.z[i], 2);
  zKill(i);
}
// he does nothing by himself meanwhile
addHouse({ spared: kneel, holdsRanked: (i) => G.unsealed.kneels > 0 && G.unsealed.kneels === Z.id[i] });
