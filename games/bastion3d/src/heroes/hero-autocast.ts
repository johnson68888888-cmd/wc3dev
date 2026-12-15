// Hero skill autocast (WC3): a per-skill toggle; with it on, the hero casts the skill by itself when its rule fires.

import { heroPilot } from '../ai/control-state.ts';
import { type AutoRule, SKILL, type SkillDef, type SkillKey } from '../data/skills.ts';
import { G, heroKindDef } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { zInSight } from '../world/vision.ts';
import { Z, ZSTATE, zGather, zHitD2, zHits } from '../zombies/zombies.ts';
import { heroUnit } from './hero.ts';
import { manaCost } from './hero-attrs.ts';
import { castApply, ownSkill } from './hero-skills.ts';

const { active: ACTIVE } = ZSTATE;

/** Why the autocast of `key` can't be toggled now, or ''. */
export function autocastCheck(key: string): string {
  if (!ownSkill(key)) return why('noSkill');
  if (SKILL[key].use === 'passive') return why('passive');
  return G.hero.skills[key] ? '' : why('notLearned');
}

export function autocastApply(key: SkillKey): void {
  G.hero.auto[key] = !G.hero.auto[key];
}

// the nearest awake zombie found by ruleFires (row, or -1)
let near = -1;

/** True when rule `a` fires around hero s; sets `near`. */
function ruleFires(s: Soldier, a: AutoRule, visible: boolean): boolean {
  const n = zGather(s.x, s.z, a.r);
  const hits = zHits();
  const d2 = zHitD2();
  let awake = 0;
  let best = Number.POSITIVE_INFINITY;
  near = -1;
  for (let k = 0; k < n; k++) {
    const i = hits[k] as number;
    if (Z.state[i] !== ACTIVE || (visible && !zInSight(i))) continue;
    awake++;
    if ((d2[k] as number) < best) {
      best = d2[k] as number;
      near = i;
    }
  }
  if (awake >= a.n) return true;
  return a.hurt !== undefined && hurtNear(s, a.r, a.hurt);
}

/** The hero or a living soldier within r m of it is below `frac` of its full hp. */
function hurtNear(s: Soldier, r: number, frac: number): boolean {
  const rr = r * r;
  for (let k = 0; k < SOL.length; k++) {
    const o = SOL[k] as Soldier;
    if (!o.alive || o.hp >= o.def.hp * frac) continue;
    const dx = o.x - s.x;
    const dz = o.z - s.z;
    if (dx * dx + dz * dz <= rr) return true;
  }
  return false;
}

/** Shared gate. The brain aims separately and submits the cast through the command table. */
export function autoReady(s: Soldier, key: SkillKey, visible: boolean): boolean {
  const h = G.hero;
  const d: SkillDef = SKILL[key];
  return !!d.auto && !!h.skills[key] && h.cd[key] <= 0 && h.mp >= manaCost(key) && ruleFires(s, d.auto, visible);
}

/** Per step: each toggled, learnt, ready skill of the living hero whose rule fires is cast. */
export function autocastStep(): void {
  const s = heroUnit();
  if (!s || (s.ai && heroPilot().on)) return;
  const h = G.hero;
  const skills = heroKindDef().skills;
  for (let k = 0; k < skills.length; k++) {
    const key = skills[k] as SkillKey;
    const d: SkillDef = SKILL[key];
    if (!h.auto[key] || !autoReady(s, key, false)) continue;
    if (d.use !== 'point') castApply(key, s.x, s.z);
    else if (near >= 0) castApply(key, Z.x[near] as number, Z.z[near] as number);
  }
}
