// The forge's machines in a match: who lives in which body (units/lodge.ts), and what their falls leave behind.
import { isForm } from '../data/sky-boss.ts';
import { isUnit, UNIT, unitClip } from '../data/sky-units.ts';
import { SKY_RANK } from '../data/sky-wild.ts';
import { type House, Wild } from '../units/lodge.ts';
import { Hired } from '../units/lodge-hired.ts';
import type { Soldier } from '../units/units.ts';
import { Emperor } from './emperor.ts';
import { Fighter } from './fighter.ts';
import { recordEmperor } from './legacy.ts';
import { FIGHTERS } from './roster.ts';

/** Seconds the fallen stay before they sink, and are forgotten. */
const REMAINS = 4;

const FORGE: House<Fighter> = {
  tenants: FIGHTERS,
  ranks: SKY_RANK,
  make(id, x, z, yaw, f) {
    if (!isUnit(id)) return;
    return isForm(id) ? new Emperor(id, x, z, yaw, f) : new Fighter(id, x, z, yaw, f);
  },
  whole: (m) => UNIT[m.id].hp,
  fallen(m) {
    // a hired one's end is nobody's legend
    if (m.id === 'J3' && m.key > 0) recordEmperor(m.x, m.z);
  },
};
export const WILD = new Wild(FORGE);
export const HIRED = new Hired(FORGE);
/** The machine whose body is row `i` of the horde's table, and the one that fights in soldier `s`. */
export const machineIn = (i: number): Fighter | undefined => WILD.in(i);
export const fighterOf = (s: Soldier): Fighter | undefined => HIRED.of(s);
/** The dead are forgotten once they have sunk. */
export const buried = (m: Fighter): boolean => !!m.key && m.down && m.t > unitClip(m.id, 'Death').seconds + REMAINS;
