// The commander's tactical decision at the King's action boundary. No extra RNG draws or strategic think delay.
import { TAU } from '@wc3dev/core';
import { BOSS } from '../boss/boss-state.ts';
import { BLD } from '../buildings/buildings.ts';
import { HORDE, KING as K } from '../data/ai.ts';
import { BOSS_DEF as D, BOSS_PHASE as P } from '../data/zombies.ts';
import { canHit } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { Z, ZSTATE, zGather, zHits } from '../zombies/zombies.ts';
import type { Horde } from './faction-state.ts';
import { hordeKnows } from './horde-sense.ts';

type Choice = 'walk' | 'attack' | 'charge' | 'roar' | 'summon' | 'nova';
const best = { skill: 'walk' as Choice, score: 0, x: 0, z: 0 };
const headings = new Float64Array(K.headings);
const aimX = new Float64Array(K.headings);
const aimZ = new Float64Array(K.headings);
const weight = new Float64Array(K.headings);
let nova = 0;
let pressure = 0;

function offer(skill: Choice, score: number, x = 0, z = 0): void {
  if (score <= best.score) return;
  best.skill = skill;
  best.score = score;
  best.x = x;
  best.z = z;
}

/** One pass over targets. A row of walls or a formation increases a charge's score in its sector. */
function consider(i: number, x: number, z: number, d: number, reach: number, value: number): void {
  pressure++;
  if (d <= P.novaR) nova += value;
  if (d < reach && BOSS.atkCd <= 0) offer('attack', K.slam + value, x, z);
  if (BOSS.phase < 2 || BOSS.chargeCd > 0 || d < P.chargeMin || d > P.chargeMax) return;
  const a = Math.atan2(x - Z.x[i], z - Z.z[i]);
  const k = (Math.round((a * K.headings) / TAU) + K.headings) % K.headings;
  headings[k] += value;
  if (value <= weight[k]) return;
  weight[k] = value;
  aimX[k] = x;
  aimZ[k] = z;
}

function defenses(i: number, h: Horde): void {
  for (const b of BLD) {
    if (!b.alive || !canHit(Z.f[i], b.f)) continue;
    const dx = Math.abs(b.x - Z.x[i]);
    const dz = Math.abs(b.z - Z.z[i]);
    const half = b.def.w / 2;
    const d = Math.hypot(Math.max(dx - half, 0), Math.max(dz - half, 0));
    if (d > P.chargeMax) continue;
    // The King's own live sight counts between updates of the building memory.
    if (dx * dx + dz * dz > HORDE.see ** 2 && !hordeKnows(h, b)) continue;
    consider(i, b.x, b.z, d, D.bldReach, K.building + (b.def.wall ? b.hp / K.wallHp : 0));
  }
}

function sleepers(i: number): number {
  const n = zGather(Z.x[i], Z.z[i], D.wakeR);
  const hits = zHits();
  let count = 0;
  for (let k = 0; k < n; k++) {
    const j = hits[k];
    if (Z.f[j] === Z.f[i] && Z.state[j] === ZSTATE.dormant && Z.wakeT[j] <= 0) count++;
  }
  return count;
}

/** Called only when free to start an act. Soldiers must be visible to the King, even with all buildings known. */
export function kingChoice(i: number, h: Horde): typeof best {
  best.skill = 'walk';
  best.score = pressure = nova = 0;
  headings.fill(0);
  weight.fill(0);
  for (const s of SOL) {
    if (!s.alive || s.dying || !canHit(Z.f[i], s.f) || (s.def.hero && G.hero.st.windwalk > 0)) continue;
    const d = Math.hypot(s.x - Z.x[i], s.z - Z.z[i]);
    if (d <= HORDE.see) consider(i, s.x, s.z, d, D.solReach, K.soldier);
  }
  defenses(i, h);
  for (let k = 0; k < K.headings; k++) if (headings[k]) offer('charge', K.charge + headings[k], aimX[k], aimZ[k]);
  if (BOSS.roarT > D.roarEvery) offer('roar', K.wake * sleepers(i));
  if (h.summon && pressure) offer('summon', K.summon + pressure);
  if (BOSS.phase >= 3 && BOSS.novaCd <= 0 && nova) offer('nova', K.nova + nova);
  return best;
}
