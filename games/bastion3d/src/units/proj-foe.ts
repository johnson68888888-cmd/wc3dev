// Projectiles aimed at something other than a zombie: an enemy building or an enemy soldier. Sim only.

import { BLD, type Building, bDamage } from '../buildings/buildings.ts';
import { ATTACK_TYPES, type AtkType } from '../data/damage.ts';
import { DOCTRINE_FX } from '../data/studies.ts';
import { E, EV } from '../sim/events.ts';
import { canHit, HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { controlSeconds } from './ailments.ts';
import { launch, P, PERCH_SOURCE, type ProjOpts, TK } from './proj-store.ts';
import { SOL, uDamage } from './units.ts';

/** Fires at building b's middle (see fireProj for the arguments). */
export function fireAtBld(
  sx: number,
  sy: number,
  sz: number,
  b: Building,
  dmg: number,
  atk: AtkType,
  o: ProjOpts,
  own: number,
  f: number,
): void {
  const i = P.add();
  if (i < 0) return;
  P.zi[i] = -1;
  P.tk[i] = TK.bld;
  P.ti[i] = b.id;
  launch(i, sx, sy, sz, b.x, b.z, dmg, atk, o, own, false, f);
}

/** Fires at the soldier in slot k. */
export function fireAtSol(
  sx: number,
  sy: number,
  sz: number,
  k: number,
  dmg: number,
  atk: AtkType,
  o: ProjOpts,
  f: number,
  own = -1,
): void {
  const s = SOL[k];
  const i = s ? P.add() : -1;
  if (!s || i < 0) return;
  P.zi[i] = -1;
  P.tk[i] = TK.sol;
  P.ti[i] = k;
  P.tid[i] = s.id;
  launch(i, sx, sy, sz, s.x, s.z, dmg, atk, o, own, false, f);
}

/** Projectile i follows its soldier; a fallen building or a dead soldier leaves it flying to where it aimed. */
export function foeTrack(i: number): void {
  if (P.tk[i] === TK.bld && !BLD[P.ti[i]]?.alive) P.tk[i] = TK.gone;
  if (P.tk[i] !== TK.sol) return;
  const s = SOL[P.ti[i]];
  if (!s || s.id !== P.tid[i] || !s.alive) {
    P.tk[i] = TK.gone;
    return;
  }
  P.tx[i] = s.x;
  P.tz[i] = s.z;
}

/** Projectile i reached its building or soldier. */
export function foeLand(i: number): void {
  if (P.own[i] === PERCH_SOURCE.acid) EV.emit(E.acidLand, P.tx[i], 0, P.tz[i]);
  const atk = ATTACK_TYPES[P.atk[i]] as AtkType;
  if (P.tk[i] === TK.bld) {
    const b = BLD[P.ti[i]];
    if (b) bDamage(b, P.dmg[i], atk, P.f[i]);
    return;
  }
  const s = P.tk[i] === TK.sol ? SOL[P.ti[i]] : undefined;
  if (s && s.id === P.tid[i]) {
    if (P.own[i] === PERCH_SOURCE.D04) s.bind = Math.max(s.bind, controlSeconds(s, 2));
    if (P.own[i] === PERCH_SOURCE.D03 || P.own[i] === PERCH_SOURCE.D05) blast(i, atk);
    const shield = s.f === HUMAN && s.def.key === 'guardsman' && G.doctrines.shield;
    uDamage(s, P.dmg[i] * (shield ? DOCTRINE_FX.shield.shot : 1), atk, P.f[i]);
  }
}

function blast(i: number, atk: AtkType) {
  for (const s of SOL) {
    if (!s.alive || s.id === P.tid[i] || !canHit(P.f[i], s.f)) continue;
    if ((s.x - P.tx[i]) ** 2 + (s.z - P.tz[i]) ** 2 <= P.splash[i] ** 2) uDamage(s, P.dmg[i] * 0.5, atk, P.f[i]);
  }
}
