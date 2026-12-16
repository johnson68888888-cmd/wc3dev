// Player hero brain: independent of city construction. One order per kind, sharing one movement decision.

import { BLD } from '../buildings/buildings.ts';
import { trainCost } from '../buildings/train.ts';
import { CAMPAIGN_BOON } from '../data/army.ts';
import type { BoonKey } from '../data/boons.ts';
import { HERO_KINDS, HEROES } from '../data/hero.ts';
import { HERO_AI as A, BOON_SCORE, HERO_PLAN, SUMMON_STYLE } from '../data/hero-ai.ts';
import { SKILL_KEYS } from '../data/skills.ts';
import { UDEF } from '../data/units.ts';
import { heroUnit } from '../heroes/hero.ts';
import { learnCheck, skillPoints } from '../heroes/hero-skills.ts';
import { E, EV } from '../sim/events.ts';
import { G, heroKindDef } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import type { Soldier } from '../units/units.ts';
import type { Brain, BrainAction } from './brain.ts';
import { heroPilot, playerDeputy } from './control-state.ts';
import { changeKit, cleanse, cleanseOrder, kitChange, potionOrder, tendPotions } from './hero-kit.ts';
import { heroFarm, heroHome, heroLoot, heroMove } from './hero-move.ts';
import { castReady } from './hero-spells.ts';
import { issue } from './issue.ts';
import { addCandidate, createCandidates } from './utility.ts';

const P = A.priority;
const none = [] as const;
const summon: BrainAction = {
  base: () => P.summon,
  cons: () => none,
  gather(c, a) {
    if (heroUnit() || (!G.hero.summoned && !heroPilot().choose)) return;
    let altar = -1;
    for (let i = 0; i < BLD.length; i++) {
      const b = BLD[i];
      if (!b.alive || b.def.key !== 'altar') continue;
      if (b.queue.length) return;
      if (b.done && b.ai) altar = b.id;
    }
    if (altar >= 0) addCandidate(c, a, altar);
  },
  run(id) {
    const kind = G.hero.summoned ? G.hero.kind : SUMMON_STYLE[playerDeputy().style];
    const unit = HEROES[kind].unit;
    const budget = playerDeputy().army?.hero;
    const cost = trainCost(UDEF[unit]);
    if (budget && (cost.gold > budget.gold || cost.wood > budget.wood)) return false;
    if (issue({ t: 'train', id: BLD[id].id, unit }, budget)) return false;
    if (!G.hero.summoned) EV.emit(E.heroChoice, 0, 0, 0, 0, HERO_KINDS.indexOf(kind));
    return true;
  },
};

function heroAction(priority: number, pick: (s: Soldier) => number, run: BrainAction['run']): BrainAction {
  return {
    base: () => priority,
    cons: () => none,
    gather(c, a) {
      const s = heroUnit();
      if (!s?.ai) return;
      const target = pick(s);
      if (target) addCandidate(c, a, target);
    },
    run,
  };
}

const learn = heroAction(
  P.learn,
  () => {
    if (!skillPoints()) return 0;
    const skills = HERO_PLAN[G.hero.kind].skills;
    for (let i = 0; i < skills.length; i++) if (!learnCheck(skills[i])) return SKILL_KEYS.indexOf(skills[i]) + 1;
    return 0;
  },
  (i) => !issue({ t: 'learn', skill: SKILL_KEYS[i - 1] }),
);

const talent = heroAction(
  P.talent,
  () => {
    if (!heroPilot().choose) return 0;
    const tiers = heroKindDef().talents;
    for (let i = 0; i < tiers.length; i++) if (G.hero.talents[i] < 0 && G.hero.level >= tiers[i].at) return i + 1;
    return 0;
  },
  (i) => !issue({ t: 'talent', tier: i - 1, pick: HERO_PLAN[G.hero.kind].talents[i - 1] }),
);

const gear = heroAction(P.gear, kitChange, changeKit);
const purify = heroAction(P.purify, cleanseOrder, cleanse);
const potions = heroAction(P.potions, potionOrder, tendPotions);
const cast = heroAction(P.cast, () => 1, castReady);

function boonScore(k: BoonKey): number {
  const d = playerDeputy();
  return BOON_SCORE[k][d.style] + (d.army ? (CAMPAIGN_BOON[k] ?? 0) : 0);
}

/** Resolve a fresh offer in the offering step, before the view can pause the sim between thoughts. */
function chooseBoon(): void {
  if (!G.boonOffer.length || G.over || !heroPilot().on || !heroPilot().choose || heroUnit()?.ai === false) return;
  let index = 0;
  for (let i = 1; i < G.boonOffer.length; i++) {
    if (boonScore(G.boonOffer[i]) > boonScore(G.boonOffer[index])) index = i;
  }
  issue({ t: 'boon', index });
}

const actions = [summon, learn, talent, gear, purify, potions, cast, heroMove, heroLoot, heroFarm, heroHome];
export const HERO_BRAIN: Brain = {
  period: A.think,
  acts: actions.length,
  sense() {
    const p = heroPilot();
    if (!p.on || G.over || !G.founded) return false;
    const s = heroUnit();
    if (!s?.ai) {
      p.camp = -1;
      p.retreat = false;
    }
    return !s || s.ai;
  },
  yieldStep: chooseBoon,
  actions,
  memory: heroPilot,
  jitter: 0,
  draw: () => SR.ai(),
  cands: createCandidates(128, 2),
};
