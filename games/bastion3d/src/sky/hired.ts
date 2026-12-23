// The forge's machines in the player's pay: a soldier lives for each as a zombie row does for a wild one (host.ts). He
// walks, takes orders, picks his foe and counts the wounds; the machine makes the blows, and moves him while one runs.

import { isUnit, UNIT } from '../data/sky-units.ts';
import { SKY_KEY } from '../data/sky-wild.ts';
import { UDEF } from '../data/units.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { rollShot } from '../units/combat-stats.ts';
import { soldierOf } from '../units/foes.ts';
import { rankedDef, rankOf } from '../units/soldier-rank.ts';
import { pushApart } from '../units/soldier-spacing.ts';
import type { Soldier } from '../units/units.ts';
import { Z } from '../zombies/zombies.ts';
import { Emperor } from './emperor.ts';
import type { Fighter } from './fighter.ts';
import { fall, man } from './host.ts';
import { FIGHTERS } from './roster.ts';
import { isStill } from './striker.ts';

/** The crowd asks once a step of the simulation (s). */
const STEP = 0.05;
/** The machine that fights in soldier `s`. */
export const fighterOf = (s: Soldier): Fighter | undefined => FIGHTERS.find((f) => f.key === -s.id);

function enlist(s: Soldier): Fighter | undefined {
  const id = s.def.guest?.id;
  if (!id || !isUnit(id)) return;
  return man(id, s.x, s.z, s.yaw, s.f, -s.id);
}
function follow(m: Fighter, s: Soldier): void {
  [m.px, m.pz, m.pyaw] = [m.x, m.z, m.yaw];
  [m.x, m.z, m.yaw] = [s.x, s.z, s.yaw];
  m.hp = s.hp;
  m.whole = s.def.hp;
}
/** The soldier takes the shape of the form the emperor is in now, whole. */
function reshape(m: Fighter, s: Soldier): void {
  if (s.def.guest?.id === m.id) return;
  s.def = rankedDef(UDEF[SKY_KEY[m.id]], rankOf(s.kills));
  s.hp = s.def.hp;
}
const sealed = (m: Fighter): boolean => m instanceof Emperor && m.sealed;

/** Before the army's own step of `s`; true while a move of the machine is all he does. */
export function hiredStep(s: Soldier, dt: number): boolean {
  const m = fighterOf(s) ?? enlist(s);
  if (!m) return false;
  follow(m, s);
  const dazed = s.daze > 0 && !sealed(m);
  if (dazed && !isStill(m.clip)) m.begin('Idle');
  m.live(dt);
  reshape(m, s);
  if (dazed || (isStill(m.clip) && !m.tend())) return false;
  [s.x, s.z, s.yaw] = [m.x, m.z, m.yaw];
  s.vx = s.vz = 0;
  s.mode = ANIM.attack;
  // the next blow is asked for as soon as this move is over
  s.cd = Math.max(s.cd, STEP);
  pushApart(s, dt);
  return true;
}
/** Before zombie row `zi`: true once a blow runs or it only turns to face him. */
export function hiredBlow(s: Soldier, zi: number): boolean {
  const m = fighterOf(s);
  if (!m) return false;
  [m.x, m.z, m.yaw] = [s.x, s.z, s.yaw];
  if (!m.meet(Z.id[zi], STEP)) return false;
  s.yaw = m.yaw;
  s.vx = s.vz = 0;
  const waits = isStill(m.clip);
  s.mode = waits ? ANIM.idle : ANIM.attack;
  // rank, aura and luck count for the whole move
  if (!waits) m.might = rollShot(s).dmg / UNIT[m.id].dmg;
  else if (s.cd > STEP) s.cd = STEP;
  return true;
}
/** What a hit of `dmg`, of which `share` reaches his life, leaves of it; the machine feels it. */
export function hiredTake(s: Soldier, dmg: number, share: number): number {
  const m = fighterOf(s);
  if (!m || share <= 0) return dmg;
  m.hp = s.hp;
  const left = m.guard(dmg * share);
  m.feel(left);
  return left / share;
}
/** Once per step, after the army's: the machine of a fallen soldier falls. */
export function hiredEnd(m: Fighter, dt: number): void {
  if (m.down || !soldierOf(m.key)) fall(m, dt);
}
