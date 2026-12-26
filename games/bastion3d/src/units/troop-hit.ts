// A primary melee contact or an arrow landing. Skill damage, abandoned shots and secondary hits never call here.
import { BLD, type Building } from '../buildings/buildings.ts';
import { UDEF } from '../data/units.ts';
import { canHit, HUMAN } from '../sim/faction.ts';
import { Z } from '../zombies/zombies.ts';
import { mend } from './ailments.ts';
import { P } from './proj-store.ts';
import { rankedDef, rankOf } from './soldier-rank.ts';
import { engageTroop } from './troop-defense.ts';
import type { Trooper } from './troop-state.ts';
import { troopEvent } from './troop-trigger.ts';
import { type Soldier, UNIT_KEYS } from './units.ts';

function landed(s: Trooper, i: number, before: number, attack: number, x: number, z: number): void {
  const dealt = before - Math.max(0, Z.hp[i]);
  const b = s.def.boost;
  if (!b || dealt <= 0) return;
  if (b.leech) mend(s, dealt * b.leech);
  if (!b.rules) return;
  troopEvent(s, 'hit', i, attack, x, z);
  if (Z.hp[i] <= 0) troopEvent(s, 'kill', i, attack, x, z);
}

export function fieldHit(s: Soldier, i: number, before: number, attack: number, x: number, z: number): void {
  if (!s.alive || !s.def.boost || before <= Z.hp[i] || !canHit(s.f, Z.f[i])) return;
  engageTroop(s);
  landed(s, i, before, attack, x, z);
}

// A perch has no living SOL row. Resolve the occupant by identity, even if unloading shifted its position.
const perch: Trooper = { def: UDEF.ranger, battle: null, f: HUMAN, hp: 0, x: 0, z: 0, yaw: 0 };
export function perchHit(p: number, i: number, before: number): void {
  const b = BLD[P.oid[p]];
  if (!b?.alive || !b.garCrew || b.f !== P.f[p] || !canHit(b.f, Z.f[i])) return;
  for (let k = 0; k < b.garN; k++) {
    if (b.garCrew[k]?.id !== P.perch[p]) continue;
    const person = b.garCrew[k];
    perch.def = rankedDef(UDEF[UNIT_KEYS[b.garU[k]]], rankOf(b.garKills[k]), b.f);
    perch.x = b.x;
    perch.z = b.z;
    perch.f = b.f;
    perch.hp = b.garHp[k];
    perch.battle = person.battle;
    landed(perch, i, before, P.dmg[p], P.sx[p], P.sz[p]);
    b.garHp[k] = perch.hp;
    person.battle = perch.battle;
    perch.battle = null;
    return;
  }
}

export function assignPerch(p: number, b: Building, k: number): void {
  const crew = b.garCrew?.[k];
  if (p < 0 || !crew) return;
  P.perch[p] = crew.id;
  P.oid[p] = b.id;
}
