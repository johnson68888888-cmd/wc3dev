// A scripted player for balance runs: builds by a fixed plan, trains, repairs, levels and casts with the hero.
import { TAU } from '@wc3dev/core';
import { OWN, senseHome } from '../ai/own-view.ts';
import { BLD, type Building, footprint } from '../buildings/buildings.ts';
import { techCost } from '../buildings/research.ts';
import { researchAt, researching, studyPick } from '../buildings/research-state.ts';
import { sawPreview } from '../buildings/sawmill.ts';
import { buildCheck } from '../buildings/tech.ts';
import { BOT, BOT_PLAN } from '../data/autoplay.ts';
import { BDEF, type BuildingKey } from '../data/buildings.ts';
import { HEROES, type HeroKind } from '../data/hero.ts';
import { TECH_DEF, TECH_KEYS } from '../data/research.ts';
import { SKILL, type SkillKey } from '../data/skills.ts';
import { UDEF } from '../data/units.ts';
import { UPG } from '../data/upgrades.ts';
import { ZTYPE } from '../data/zombies.ts';
import { heroUnit } from '../heroes/hero.ts';
import { skillPoints } from '../heroes/hero-skills.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, heroKindDef, wallet } from '../sim/game-state.ts';
import type { SoldierId } from '../sim/ids.ts';
import { popUsed, SOL, type Soldier } from '../units/units.ts';
import { findRecommendedBase } from '../world/found-base.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';

const has = (key: BuildingKey): Building[] => BLD.filter((b) => b.alive && b.def.key === key);
const soldiers = (): number => SOL.filter((s) => s.alive && !s.def.hero).length;
const fund = (gold: number, wood: number): boolean => wallet(HUMAN).gold >= gold && wallet(HUMAN).wood >= wood;

/** The best legal spot for `key` on rings rMin..rMax m around home (the command centre): sawmills by trees in reach,
 * towers spread by
 *  angle away from the other towers, the rest nearest first. */
function spot(key: BuildingKey, rMin: number, rMax: number): [number, number] | null {
  const def = BDEF[key];
  const towers = [...has('tower'), ...has('ballista')];
  let best: [number, number] | null = null;
  let bestV = Number.NEGATIVE_INFINITY;
  for (let r = rMin; r <= rMax; r += 1)
    for (let a = 0; a < TAU; a += 0.2) {
      const fp = footprint(def, OWN.homeX + Math.cos(a) * r, OWN.homeZ + Math.sin(a) * r);
      if (buildCheck(HUMAN, def, fp)) continue;
      const v = spotValue(key, fp.cx, fp.cz, r, towers);
      if (v > bestV) [best, bestV] = [[fp.cx, fp.cz], v];
    }
  return best;
}

function spotValue(key: BuildingKey, x: number, z: number, r: number, towers: Building[]): number {
  if (key === 'saw') return sawPreview(x, z) - r * 0.1;
  if (key !== 'tower' && key !== 'ballista') return -r;
  let near = Number.POSITIVE_INFINITY;
  for (const t of towers) near = Math.min(near, Math.hypot(t.x - x, t.z - z));
  return Math.min(near, BOT.towerSpacing) - r * 0.05;
}

/** Builds the first plan step not yet met; returns the gold that step still waits for (0: nothing waits). */
function buildStep(): number {
  for (const [key, count] of BOT_PLAN) {
    if (key === 'upgrade') {
      const wait = upgradeOne();
      if (wait >= 0) return wait;
      continue;
    }
    if (has(key).length >= count) continue;
    const def = BDEF[key];
    if (!fund(def.gold, def.wood)) return Math.max(1, def.gold);
    const [r0, r1] = BOT.ring[key] ?? BOT.ring.default;
    const at = spot(key, r0, r1);
    if (at && !command({ t: 'build', key, x: at[0], z: at[1] })) return 0;
    // no room: the plan goes on
  }
  return 0;
}

/** Upgrades the first weapon building below max level: the gold it waits for (0 once ordered), -1 when all are done. */
function upgradeOne(): number {
  for (const b of BLD) {
    if (!b.alive || !b.done) continue;
    const lv = UPG[b.def.key];
    if (!lv || b.lv > lv.length) continue;
    const next = lv[b.lv - 1];
    if (!fund(next.gold, next.wood)) return Math.max(1, next.gold);
    return command({ t: 'upgrade', id: b.id }) ? -1 : 0;
  }
  return -1;
}

/** Trains soldiers with gold beyond `keep`, and summons or revives the hero first. */
function trainStep(keep: number, hero: HeroKind): void {
  const altar = has('altar').find((b) => b.done);
  if (altar && !heroUnit() && !altar.queue.length) {
    command({ t: 'train', id: altar.id, unit: HEROES[hero].unit });
    return;
  }
  for (const b of has('barracks')) {
    if (!b.done || researchAt(b.id) || b.queue.length >= BOT.queue) continue;
    const sniper = SOL.filter((s) => s.alive && s.def.key === 'ranger').length >= BOT.snipersAfter;
    const unit = sniper && wallet(HUMAN).wood >= UDEF.sniper.wood + BOT.woodKeep ? 'sniper' : 'ranger';
    if (popUsed(HUMAN) + UDEF[unit].pop > G.popCap[HUMAN]) return;
    if (wallet(HUMAN).gold < UDEF[unit].gold + keep) return;
    command({ t: 'train', id: b.id, unit });
  }
}

function repairStep(): void {
  const hurt = BLD.filter((b) => b.alive && b.done && !b.rep && b.hp < b.mhp * BOT.repairBelow).map((b) => b.id);
  if (hurt.length) command({ t: 'repair', ids: hurt });
}

/** Active zombies within r m of (x, z): their count and the centre of the densest one's neighbourhood. */
function crowd(x: number, z: number, r: number): { n: number; x: number; z: number } {
  let n = 0;
  let sx = 0;
  let sz = 0;
  for (let i = 0; i < Z.n; i++) {
    if (Z.state[i] !== ZSTATE.active) continue;
    if (Math.hypot(Z.x[i] - x, Z.z[i] - z) > r) continue;
    n++;
    sx += Z.x[i];
    sz += Z.z[i];
  }
  return n ? { n, x: sx / n, z: sz / n } : { n, x, z };
}

function heroStep(hero: HeroKind): void {
  const s = heroUnit();
  if (!s) return;
  for (const k of BOT.learn[hero]) if (skillPoints() > 0) command({ t: 'learn', skill: k });
  heroKindDef().talents.forEach((_t, tier) => {
    if (G.hero.talents[tier] < 0) command({ t: 'talent', tier, pick: 0 });
  });
  if (hero === 'iron') ironCasts(s);
  else if (hero === 'blademaster') bladeCasts(s);
  else if (hero === 'lichking') lichCasts(s);
  else castAll(s);
  const near = crowd(OWN.homeX, OWN.homeZ, BOT.guardR);
  const [x, z] = near.n ? [near.x, near.z] : [OWN.homeX, OWN.homeZ + BOT.heroHome];
  orderIf(GOALS.hero, [s.id], x, z);
}

const GOALS = { hero: [1e9, 0, 0], army: [1e9, 0, 0] };
/** Attack-moves `ids` to (x, z) when that is a new goal (re-ordering every round would reset their targets). */
function orderIf(goal: number[], ids: SoldierId[], x: number, z: number): void {
  if (Math.hypot(goal[0] - x, goal[1] - z) < BOT.reorder && goal[2] === ids.length) return;
  goal[0] = x;
  goal[1] = z;
  goal[2] = ids.length;
  command({ t: 'order', ids, kind: 'attack', x, z });
}

function castAll(s: Soldier): void {
  const c = crowd(s.x, s.z, SKILL.flare.range);
  if (c.n >= BOT.castMin)
    for (const k of ['pierce', 'flare'] as SkillKey[]) command({ t: 'cast', skill: k, x: c.x, z: c.z });
  if (crowd(s.x, s.z, SKILL.dawn.r).n >= BOT.dawnMin || bossNear(s, SKILL.dawn.r))
    command({ t: 'cast', skill: 'dawn', x: s.x, z: s.z });
}

/** The iron guard stomps and walls up in a crowd, and goes unbowed in a big one, by the boss or when hurt. */
function ironCasts(s: Soldier): void {
  if (crowd(s.x, s.z, SKILL.stomp.r[0]).n >= BOT.castMin) command({ t: 'cast', skill: 'stomp', x: s.x, z: s.z });
  if (crowd(s.x, s.z, SKILL.bulwark.r).n >= BOT.castMin) command({ t: 'cast', skill: 'bulwark', x: s.x, z: s.z });
  const U = SKILL.unbowed;
  const hurt = s.hp < s.def.hp * BOT.unbowedHp;
  if (hurt || crowd(s.x, s.z, U.r).n >= BOT.dawnMin || bossNear(s, U.r))
    command({ t: 'cast', skill: 'unbowed', x: s.x, z: s.z });
}

function bladeCasts(s: Soldier): void {
  const c = crowd(s.x, s.z, SKILL.dash.range);
  if (c.n >= BOT.castMin) {
    command({ t: 'cast', skill: 'windwalk', x: s.x, z: s.z });
    command({ t: 'cast', skill: 'dash', x: c.x, z: c.z });
  }
  if (crowd(s.x, s.z, SKILL.bladestorm.r).n >= BOT.castMin || bossNear(s, SKILL.bladestorm.r))
    command({ t: 'cast', skill: 'bladestorm', x: s.x, z: s.z });
}

function lichCasts(s: Soldier): void {
  const c = crowd(s.x, s.z, SKILL.frostnova.range);
  if (c.n >= BOT.castMin) {
    command({ t: 'cast', skill: 'frostnova', x: c.x, z: c.z });
    command({ t: 'cast', skill: 'raiseghoul', x: s.x, z: s.z });
  }
  if (c.n >= BOT.dawnMin || bossNear(s, SKILL.frostwyrm.leash))
    command({ t: 'cast', skill: 'frostwyrm', x: s.x, z: s.z });
}

function bossNear(s: Soldier, r: number): boolean {
  for (let i = 0; i < Z.n; i++) if (Z.type[i] === ZTYPE.boss && Math.hypot(Z.x[i] - s.x, Z.z[i] - s.z) < r) return true;
  return false;
}

/** Idle soldiers attack-move to the fight nearest the camp, or gather at home. */
function armyStep(): void {
  const ids = SOL.filter((s) => s.alive && !s.def.hero).map((s) => s.id as SoldierId);
  if (!ids.length) return;
  const { homeX: hx, homeZ: hz } = OWN;
  const near = crowd(hx, hz, BOT.guardR);
  const lean = (h: number, n: number): number => h + (n - h) * BOT.armyLean;
  const [x, z] = near.n ? [lean(hx, near.x), lean(hz, near.z)] : [hx, hz + BOT.armyHome];
  orderIf(GOALS.army, ids, x, z);
}

function researchStep(hero: HeroKind): void {
  for (const key of TECH_KEYS) {
    if (!techCost(key) || researching(key)) continue;
    const b = has(TECH_DEF[key].building).find((b) => b.done && !b.queue.length && !researchAt(b.id));
    if (b) command({ t: 'research', id: b.id, key, pick: studyPick(key, BOT.style[hero]) });
  }
}

/** One decision round of the bot playing hero kind `hero`; call every BOT.think s of sim time. */
export function botThink(hero: HeroKind): void {
  if (G.step === 0) GOALS.hero[0] = GOALS.army[0] = 1e9;
  if (G.over) return;
  if (!G.founded) {
    const [x, z] = findRecommendedBase();
    command({ t: 'foundBase', x, z });
  }
  senseHome();
  if (G.boonOffer.length) command({ t: 'boon', index: 0 });
  repairStep();
  const wait = buildStep();
  if (!wait || has('barracks').some((b) => b.done)) researchStep(hero);
  trainStep(soldiers() < BOT.armyMin ? 0 : wait, hero);
  heroStep(hero);
  armyStep();
}
