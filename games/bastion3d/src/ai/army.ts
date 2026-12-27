// Five staggered squads. Every order goes through player validation, even reinforcements and garrisons.

import { DIRS4 } from '@wc3dev/rts/sim';
import { BLD, type Building } from '../buildings/buildings.ts';
import { CITY } from '../data/ai.ts';
import { ARMY as A, PHASE } from '../data/army.ts';
import { BDEF } from '../data/buildings.ts';
import { HEAL } from '../data/camp-heal.ts';
import { HERO_AI } from '../data/hero-ai.ts';
import { BASE_SIZE } from '../data/map.ts';
import { SOLDIER } from '../data/units.ts';
import { bBurning } from '../fire/building-fire.ts';
import { G } from '../sim/game-state.ts';
import type { BuildingId, SoldierId } from '../sim/ids.ts';
import { planSquad } from '../units/formation-paths.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { CAMP, cellIdx, gGate, N } from '../world/grid.ts';
import { inSight } from '../world/vision.ts';
import type { ArmyState } from './army-state.ts';
import { claimSite, planClaim } from './claim.ts';
import { sideOf } from './horde-sense.ts';
import { hunt, planHunt } from './hunt.ts';
import { issue } from './issue.ts';
import { go } from './march.ts';
import { unleashed } from './push.ts';
import { planPatrol, scoutReserve } from './recon.ts';
import { restAtKeep, rotateField } from './relief.ts';
import { recalling } from './siege.ts';
import { sortiePlan } from './sortie.ts';
import { extendedSweep, searchRemnants } from './sweep.ts';
import { addCandidate, createCandidates } from './utility.ts';

const sizes = new Int32Array(A.sortie + 1);
function emptiest(a: ArmyState): number {
  let best = a.front;
  for (let q = 0; q < A.sortie; q++) {
    if (sizes[q] < sizes[best] || (sizes[q] === sizes[best] && a.sides[q].threat > a.sides[best].threat)) best = q;
  }
  return sizes[A.sortie] < A.full && sizes[A.sortie] <= sizes[best] ? A.sortie : best;
}
function soldier(s: Soldier): boolean {
  return s.alive && s.ai && !s.def.hero && !s.def.summon;
}
function muster(a: ArmyState): void {
  sizes.fill(0);
  for (let i = 0; i < SOL.length; i++) {
    const s = SOL[i];
    if (soldier(s) && a.ids[i] === s.id) sizes[a.squad[i]]++;
  }
  for (let i = 0; i < SOL.length; i++) {
    const s = SOL[i];
    if (!soldier(s) || a.ids[i] === s.id) continue;
    while (a.ids.length <= i) {
      a.ids.push(-1);
      a.squad.push(-1);
    }
    a.ids[i] = s.id;
    a.squad[i] = s.def.key === 'mortar' ? A.sortie : emptiest(a);
    sizes[a.squad[i]]++;
  }
}

const enter = { t: 'garrison' as const, ids: [] as SoldierId[], id: -1 as BuildingId };
// Debug rows mirror the last garrison comparison. The display limit never limits eligible buildings.
export const perches = createCandidates(64, 0);
function vacant(a: ArmyState, side: number, b: Building): boolean {
  if (!b.ai || !b.alive || !b.done || !b.st.garrison || b.def.key === 'cc') return false;
  if (b.garN >= b.st.garrison || bBurning(b)) return false;
  return b.garN < A.guardLimit || !!a.sides[side].pressure || sizes[side] > A.garrison + 1;
}
function perch(a: ArmyState, side: number): Building | undefined {
  perches.n = 0;
  let best: Building | undefined;
  let score = -1;
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!vacant(a, side, b)) continue;
    const q = sideOf(b.x, b.z);
    if (q !== side && q !== a.front) continue;
    if (a.sides[a.front].pressure && q !== a.front && !a.sides[q].pressure) continue;
    const value = a.sides[q].threat / (1 + b.garN);
    const row = addCandidate(perches, side, b.id);
    if (row >= 0) perches.score[row] = value;
    if (value > score) {
      best = b;
      score = value;
    }
  }
  return best;
}

function screened(s: Soldier, side: number, distance: number) {
  if (s.def.melee || distance < CITY.front ** 2) return false;
  const [dx, dz] = DIRS4[side];
  return gGate[cellIdx(CAMP.x + dx * CITY.front, CAMP.z + dz * CITY.front)] === 1;
}

// Face the actual approach from inside the curtain, including attacks on its corners.
function station(s: Soldier, x: number, z: number, offset: number) {
  const length = Math.hypot(x, z) || 1;
  const aim = Math.max(HEAL.r, length - s.def.range * A.lineDepth);
  const ratio = Math.min(aim / length, (CITY.front - A.behind) / Math.max(Math.abs(x), Math.abs(z), 1));
  const drift = Math.max(-A.behind, Math.min(A.behind, offset)) / length;
  go(s, CAMP.x + x * ratio - z * drift, CAMP.z + z * ratio + x * drift, false, true);
}
function defend(a: ArmyState, s: Soldier, side: number, hurt: boolean, offset: number): void {
  const sector = a.sides[side];
  const tower = BLD[sector.tower];
  const dir = DIRS4[side];
  const dx = tower?.alive ? tower.x - CAMP.x : dir[0] * HERO_AI.post;
  const dz = tower?.alive ? tower.z - CAMP.z : dir[1] * HERO_AI.post;
  const length = Math.hypot(dx, dz) || 1;
  // Meet what comes past the tower line, or what reaches a building further out (a boss chewing on a saw).
  const line = Math.max(length + HERO_AI.post, sector.edge + A.meet);
  if (!hurt && a.phase !== PHASE.recall && sector.pressure && sector.distance <= line ** 2) {
    if (s.tid !== -1) return;
    if (screened(s, side, sector.distance)) {
      station(s, sector.x - CAMP.x, sector.z - CAMP.z, offset);
      return;
    }
    const reach = Math.min(Math.max(length, sector.edge) + A.meet, Math.sqrt(sector.distance));
    const scale = reach / Math.sqrt(sector.distance || 1);
    go(s, CAMP.x + (sector.x - CAMP.x) * scale, CAMP.z + (sector.z - CAMP.z) * scale, true);
    return;
  }
  const dist = length - A.behind * (hurt ? 2 : 1);
  go(s, CAMP.x + (dx * dist - dz * offset) / length, CAMP.z + (dz * dist + dx * offset) / length, false, true);
}

/** The sortie squad follows the escort plan; in a push the rest past each squad's home guard (rank) goes too, by day,
 *  or at any hour in the last stand. */
function marchOut(a: ArmyState, s: Soldier, q: number, rank: number): boolean {
  if (extendedSweep()) return false;
  if (q !== A.sortie && !(a.push && (a.siege.release || rank >= A.garrison))) return false;
  if (!(a.push && unleashed(a)) && (a.phase !== PHASE.grow || G.night)) return false;
  const target = G.camps[a.camp] ?? BLD[a.nest];
  if (!target) return false;
  go(s, target.x, target.z, true);
  return true;
}

function engaged(a: ArmyState, s: Soldier, q: number): boolean {
  return sizes[q] > A.garrison && s.tid !== -1 && a.phase === PHASE.defend;
}

function withdrawing(a: ArmyState, s: Soldier): boolean {
  return s.hp < s.def.hp * A.wound || (recalling(a) && a.breach < 0 && s.enter < 0);
}

/** Unengaged reserves can leave a screened flank before taking a garrison slot. */
export function mobileSupport(a: ArmyState, side: number, rank: number): boolean {
  const lead = a.sides[a.front];
  const local = a.sides[side];
  return (
    a.phase === PHASE.defend &&
    a.breach < 0 &&
    side !== a.front &&
    rank >= 1 &&
    lead.pressure > 0 &&
    lead.threat > local.threat * A.reinforceRatio
  );
}

const canEnter = (s: Soldier) => s.def.key === 'ranger' || (s.def.key === 'sniper' && !G.wave);
function shelter(a: ArmyState, s: Soldier, side: number): boolean {
  if (s.hp >= s.def.hp * A.wound || a.breach >= 0) return false;
  const [dx, dz] = DIRS4[side];
  go(s, CAMP.x + dx * (HEAL.r - 1), CAMP.z + dz * (HEAL.r - 1), false, true);
  return true;
}
function direct(a: ArmyState, s: Soldier, q: number, b: Building | undefined, offset: number, k: number): boolean {
  const side = q === A.sortie ? a.front : q;
  if (restAtKeep(a, s) || shelter(a, s, side)) return false;
  if (withdrawing(a, s)) {
    defend(a, s, side, true, offset);
    return false;
  }
  if (
    hunt(a, s) ||
    scoutReserve(a, s) ||
    claimSite(a, s) ||
    s.enter >= 0 ||
    marchOut(a, s, q, k) ||
    searchRemnants(s) ||
    watchCorner(a, s, q, k)
  )
    return false;
  if (s.tid === -1 && mobileSupport(a, side, k)) {
    defend(a, s, a.front, false, offset);
    return false;
  }
  if (!b && engaged(a, s, q)) return false;
  if (b && canEnter(s)) {
    enter.id = b.id;
    enter.ids[0] = s.id;
    if (!issue(enter)) return true;
  }
  deployReserve(a, s, side, offset, k);
  return false;
}
function deployReserve(a: ArmyState, s: Soldier, side: number, offset: number, k: number) {
  const spare = k >= A.anchor || sizes[side] <= 1;
  const reinforce = a.breach >= 0 || (spare && a.sides[a.front].pressure && !a.sides[side].pressure);
  defend(a, s, reinforce ? a.front : side, false, offset);
}

function countTrips(a: ArmyState): void {
  let far = 0;
  for (let i = 0; i < SOL.length; i++) {
    const s = SOL[i];
    if (!soldier(s) || a.squad[i] !== A.sortie) continue;
    far = Math.max(far, (s.x - CAMP.x) ** 2 + (s.z - CAMP.z) ** 2);
  }
  if (far <= HERO_AI.post ** 2 * 2) a.away = false;
  if (!a.away && (a.camp >= 0 || a.nest >= 0) && far > BDEF.cc.terr ** 2) {
    a.sorties++;
    a.away = true;
  }
}

function fieldOrders(a: ArmyState) {
  planPatrol(a);
  planHunt(a);
  planClaim(a);
}
export function squadThink(a: ArmyState, q: number): void {
  muster(a);
  if (q === A.sortie) {
    rotateField(a, fieldOrders);
    sortiePlan(a);
    countTrips(a);
  }
  if (sizes[q]) planSquad(sizes[q], () => deploy(a, q));
}

function deploy(a: ArmyState, q: number) {
  let rank = 0;
  let k = 0;
  let b =
    q !== A.sortie && a.phase === PHASE.defend && a.breach < 0 && sizes[q] >= A.garrison ? perch(a, q) : undefined;
  for (let i = 0; i < SOL.length; i++) {
    const s = SOL[i];
    if (!soldier(s) || a.squad[i] !== q) continue;
    const offset = sizes[q] > A.line ? (rank++ - (sizes[q] - 1) / 2) * SOLDIER.spacing : 0;
    if (direct(a, s, q, b, offset, k++)) b = undefined;
  }
}

// Give builders current vision on the blind side of a ridge without sending the garrison outside.
function watchCorner(a: ArmyState, s: Soldier, side: number, k: number) {
  if (k !== 1 || side === A.sortie) return false;
  if (s.tid !== -1 || a.phase !== PHASE.grow || G.night || a.breach >= 0 || G.wave < 1 || N <= BASE_SIZE) return false;
  const [dx, dz] = DIRS4[side];
  const reach = G.wave >= CITY.secondWave ? CITY.outer : CITY.front;
  const shoulder = a.thinks % CITY.watchCycle < CITY.watchCycle / 2 ? reach - CITY.gateSetback : reach;
  const x = CAMP.x + dx * reach - dz * shoulder;
  const z = CAMP.z + dz * reach + dx * shoulder;
  if (inSight(x, z) && inSight(x + dx * CITY.gateSetback, z + dz * CITY.gateSetback)) return false;
  go(s, x - dx * CITY.gateSetback, z - dz * CITY.gateSetback, false, true);
  return true;
}
