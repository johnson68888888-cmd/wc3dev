// The escort adds power to the hero's camp ranking. It sets out only as a complete group with time to return.

import { BLD } from '../buildings/buildings.ts';
import { HORDE } from '../data/ai.ts';
import { ARMY as A, PHASE } from '../data/army.ts';
import { HERO_AI } from '../data/hero-ai.ts';
import { heroUnit } from '../heroes/hero.ts';
import { isEnemy } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { heroPower, soldierPower } from '../units/power.ts';
import { SOL, type Soldier } from '../units/units.ts';
import type { ArmyState } from './army-state.ts';
import { travel } from './commander.ts';
import { heroPilot } from './control-state.ts';
import { pushPlan } from './push.ts';
import { abroad, raidTarget } from './recon.ts';

function ready(a: ArmyState, s: Soldier): boolean {
  return (
    s.alive &&
    s.ai &&
    !abroad(a, s.id) &&
    !a.patrol.hunt.ids.includes(s.id) &&
    !a.patrol.ids.includes(s.id) &&
    a.ids[s.slot] === s.id &&
    a.squad[s.slot] === A.sortie &&
    s.hp >= s.def.hp * A.wound
  );
}

export function escortPower(a: ArmyState): number {
  let power = 0;
  let n = 0;
  for (let i = 0; i < SOL.length; i++) {
    const s = SOL[i];
    if (!ready(a, s)) continue;
    n++;
    power += soldierPower(s);
  }
  return n >= A.full ? power : 0;
}

export function escortCanReturn(a: ArmyState, h: Soldier, x: number, z: number): boolean {
  const time = G.nextWave - G.time - HERO_AI.fight;
  if (travel(h, x, z) > time) return false;
  for (let i = 0; i < SOL.length; i++) {
    const s = SOL[i];
    if (ready(a, s) && travel(s, x, z) > time) return false;
  }
  return true;
}

function nestTarget(a: ArmyState, h: Soldier, power: number): number {
  const raid = raidTarget(h);
  if (raid >= 0 && escortCanReturn(a, h, BLD[raid].x, BLD[raid].z)) return raid;
  if (G.diff < HORDE.fullFrom || power < A.nestPower) return -1;
  if (a.nest >= 0 && BLD[a.nest]?.alive && BLD[a.nest].def.key === 'nest') return a.nest;
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b.alive || !b.seen || !isEnemy(h.f, b.f) || b.def.key !== 'nest') continue;
    if (escortCanReturn(a, h, b.x, b.z)) return i;
  }
  return -1;
}

export function sortiePlan(a: ArmyState): void {
  const h = heroUnit();
  const p = heroPilot();
  let camp = -1;
  let nest = -1;
  const power = escortPower(a);
  if (a.phase === PHASE.grow && !G.night && h?.ai && !p.retreat && power) {
    nest = nestTarget(a, h, power + heroPower(h.def));
    const t = G.camps[p.camp];
    if (nest < 0 && t?.left && (a.camp === p.camp || escortCanReturn(a, h, t.x, t.z))) camp = p.camp;
  }
  a.camp = camp;
  a.nest = nest;
  pushPlan(a);
  // Raids keep the field army at home unless the visible objective is the hive itself.
  if (a.nest >= 0 && /^[FTR]/.test(BLD[a.nest].def.key)) a.push = false;
}
