// Aim ready hero spells at visible crowds. A crowd pressing a friendly tower wins a tie.
import { BLD } from '../buildings/buildings.ts';
import { HERO_AI as A } from '../data/hero-ai.ts';
import { SKILL, SKILL_KEYS, type SkillDef, type SkillKey } from '../data/skills.ts';
import { heroUnit } from '../heroes/hero.ts';
import { autoReady } from '../heroes/hero-autocast.ts';
import { heroKindDef } from '../sim/game-state.ts';
import type { Soldier } from '../units/units.ts';
import { zInSight } from '../world/vision.ts';
import { Z, ZSTATE, zGather, zHits } from '../zombies/zombies.ts';
import { issue } from './issue.ts';

const radius = Math.max(...SKILL_KEYS.map((k) => (SKILL[k] as SkillDef).auto?.r ?? 0));
const half = Math.ceil((radius + 2 * A.towerFront) / A.aimCell);
const width = half * 2 + 1;
const density = new Int32Array(width * width);
const front = new Uint8Array(width * width);
const cast = { t: 'cast' as const, skill: 'pierce' as SkillKey, x: 0, z: 0 };

function cell(s: Soldier, x: number, z: number): number {
  const col = Math.round((x - s.x) / A.aimCell) + half;
  const row = Math.round((z - s.z) / A.aimCell) + half;
  return row * width + col;
}

function towers(s: Soldier): void {
  front.fill(0);
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b.alive || !b.done || !b.st.range || b.f !== s.f) continue;
    const x = b.x - s.x;
    const z = b.z - s.z;
    if (x * x + z * z > (radius + A.towerFront) ** 2) continue;
    const c = cell(s, b.x, b.z);
    const r = Math.floor(A.towerFront / A.aimCell);
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) front[c + dz * width + dx] = 1;
  }
}

/** Pick an actual enemy in the busiest cell, keeping ground targets inside cast range. */
function aim(s: Soldier, r: number): boolean {
  density.fill(0);
  towers(s);
  const n = zGather(s.x, s.z, r);
  const hits = zHits();
  let best = -1;
  let score = 0;
  for (let k = 0; k < n; k++) {
    const i = hits[k];
    if (Z.state[i] !== ZSTATE.active || !zInSight(i)) continue;
    const c = cell(s, Z.x[i], Z.z[i]);
    const value = ++density[c] * 2 + front[c];
    if (value > score) {
      best = i;
      score = value;
    }
  }
  if (best < 0) return false;
  cast.x = Z.x[best];
  cast.z = Z.z[best];
  return true;
}

export function castReady(): boolean {
  const s = heroUnit();
  if (!s?.ai) return false;
  let done = false;
  const skills = heroKindDef().skills;
  for (let i = 0; i < skills.length; i++) {
    const key = skills[i] as SkillKey;
    const def: SkillDef = SKILL[key];
    if (!def.auto || !autoReady(s, key, true)) continue;
    cast.skill = key;
    cast.x = s.x;
    cast.z = s.z;
    if (def.use === 'point' && !aim(s, def.auto.r)) continue;
    if (!issue(cast)) done = true;
  }
  return done;
}
