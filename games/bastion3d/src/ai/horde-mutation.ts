// The horde weighs one counter per known threat and assigns the best ones to free pools in building id order.
import { BLD } from '../buildings/buildings.ts';
import { HORDE_MUTATE as M, RAISE_IN } from '../data/ai.ts';
import { MUTATION_KEYS, MUTATIONS, type MutationKey } from '../data/mutations.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import type { BrainAction } from './brain.ts';
import type { Horde } from './faction-state.ts';
import { hordeReserve, mutationFull } from './horde-economy.ts';
import { hordeMay } from './horde-plan.ts';
import { idlePool, newMutation } from './horde-research.ts';
import { hordeKnows, hordeSees } from './horde-sense.ts';
import { HORDE_F, horde } from './horde-state.ts';
import { issue } from './issue.ts';
import { addCandidate, setInput } from './utility.ts';

const need: Record<MutationKey, number> = {
  hide: 0,
  siege: 0,
  fireproof: 0,
  infection: 0,
  coldbone: 0,
  rotblood: 0,
  giantnest: 0,
  hatch: 0,
};

const defenses = { ice: 0, guns: 0, walls: 0, pierce: 0, fire: 0 };

function knownDefenses(h: Horde): void {
  defenses.ice = defenses.guns = defenses.walls = defenses.pierce = defenses.fire = 0;
  for (const b of BLD) {
    if (!b.alive || !b.done || b.f !== HUMAN || !hordeKnows(h, b)) continue;
    if (b.def.key === 'frost') defenses.ice++;
    if (b.def.wall) defenses.walls++;
    if (b.st.range && b.st.dmg) {
      defenses.guns++;
      defenses.pierce += +(b.st.atkType === 'pierce');
    }
    if (b.def.key === 'brazier' || b.def.key === 'oil') defenses.fire++;
  }
}

/** Buildings use the commander's memory. Troops must be in sight now, even on nightmare. */
function senseCounters(h: Horde): void {
  knownDefenses(h);
  let army = 0;
  let magic = defenses.ice;
  let normal = 0;
  let pierce = defenses.pierce;
  let fire = defenses.fire;
  for (const s of SOL) {
    if (!s.alive || s.f !== HUMAN || !hordeSees(s.x, s.z)) continue;
    army++;
    if (s.def.atkType === 'magic' || s.def.key === 'lichking') magic++;
    normal += Number(s.def.atkType === 'normal' && s.def.key !== 'hero');
    if (s.def.atkType === 'pierce') pierce++;
    if (s.def.key === 'firebearer' || (s.def.hero && G.hero.skills.flare > 0)) fire++;
  }
  // A handful of archers behind a long wall shouldn't look like a massed archer army.
  // Guns favor siege too, but arrow towers alone should favor hide.
  need.coldbone = magic / (M.sample + 1);
  need.rotblood = normal / Math.max(M.sample, army * 2);
  nestCounters();
  need.hide = pierce / Math.max(M.sample, army + defenses.guns, defenses.walls);
  need.siege = (defenses.walls + defenses.guns) / (M.defenses + defenses.guns);
  need.fireproof = fire / M.fire;
  need.infection = Math.min(1, army / M.army) * M.armyWeight;
}

function nestCounters(): void {
  let grown = 0;
  let lost = 0;
  for (const b of BLD)
    if (b.f === HORDE_F && b.def.key === 'nest') {
      if (!b.alive) lost++;
      else if (b.done) grown++;
    }
  need.giantnest = grown ? G.wave / (G.wave + M.sample) / (lost + 1) : 0;
  const excess = wallet(HORDE_F).essence - hordeReserve() - MUTATIONS.hatch.essence - MUTATIONS.hatch.cost;
  need.hatch = G.wave > 0 && grown && excess > 0 ? excess / (excess + MUTATIONS.hatch.essence) : 0;
}

const affordable = (key: MutationKey): boolean => wallet(HORDE_F).essence - MUTATIONS[key].essence >= hordeReserve();

export const MUTATE: BrainAction = {
  base: () => M.base,
  cons: () => M.cons,
  gather(c, act) {
    const h = horde();
    if (!h?.full || !hordeMay('mutate') || mutationFull(h) || !BLD.some(idlePool)) return;
    senseCounters(h);
    for (let i = 0; i < MUTATION_KEYS.length; i++) {
      const key = MUTATION_KEYS[i];
      if (!need[key] || !newMutation(h, key) || !affordable(key)) continue;
      const row = addCandidate(c, act, i);
      if (row < 0) return;
      setInput(c, row, RAISE_IN.need, need[key]);
    }
  },
  run(i) {
    // Earlier actions this think may have opened a lane, spent essence or filled a pool.
    const key = MUTATION_KEYS[i];
    const pool = BLD.find(idlePool);
    return !!pool && affordable(key) && issue({ t: 'horde', op: 'mutate', pool: pool.id, key, f: HORDE_F }) === '';
  },
};
