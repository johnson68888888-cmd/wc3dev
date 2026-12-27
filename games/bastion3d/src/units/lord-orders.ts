// Active lord casts hold their caster in place except during a charge.
import { openCast } from '../caldera/combat.ts';
import { CALDERA } from '../data/caldera.ts';
import { STAG } from '../data/lords.ts';
import { STAG_CAST } from '../data/thornwood-skills.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { advanceRush, stagCast } from '../thornwood/stag.ts';
import { Z } from '../zombies/zombies.ts';
import { endContacts } from './army-contacts.ts';
import { GUEST } from './guest.ts';
import type { Soldier } from './units.ts';

export function lordCasting(s: Soldier): boolean {
  if (s.def.key === CALDERA && G.furnace?.spell) return true;
  if (s.def.key === STAG && G.stag && G.stag.cast >= 0) {
    if (G.stag.cast === STAG_CAST.rush) {
      endContacts();
      advanceRush(G.stag);
      s.x = G.stag.x;
      s.z = G.stag.z;
    }
    return true;
  }
  return false;
}

export function attemptCast(s: Soldier, zi: number): boolean {
  if (zi < 0) return false;
  if (s.def.guest) return GUEST.rules.cast(s, zi);
  if (s.def.key === STAG && G.stag?.ally === s.id && stagCast(Z.x[zi], Z.z[zi])) s.yaw = G.stag.marks[G.stag.cast].yaw;
  else if (s.def.key === CALDERA && openCast(s.x, s.z, Z.x[zi], Z.z[zi])) s.yaw = G.furnace?.yaw ?? s.yaw;
  else return false;
  s.vx = s.vz = 0;
  s.mode = ANIM.idle;
  return true;
}
