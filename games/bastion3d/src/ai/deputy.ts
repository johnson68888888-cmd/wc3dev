// The build deputy L1 (design/faction-ai.md 6.1): with the player's switch on, it repairs buildings below
// DEPUTY.repairBelow, rebuilds fallen ones in place after DEPUTY.rebuildDelay s and adds a house when population is
// full, spending only above the chosen reserve. A Brain of the player's faction; its commands go through the table.

import { BLD, type Building, footprint } from '../buildings/buildings.ts';
import { investedCost, needsRepair, repairCost } from '../buildings/repair.ts';
import { buildCheck } from '../buildings/tech.ts';
import { DEPUTY, DEPUTY_IN, DEPUTY_STYLE } from '../data/ai.ts';
import { BDEF } from '../data/buildings.ts';
import { FACTION } from '../data/factions.ts';
import { G } from '../sim/game-state.ts';
import type { BuildingId } from '../sim/ids.ts';
import { reasonKey } from '../sim/reason.ts';
import { SR } from '../sim/sim-rng.ts';
import type { Brain, BrainAction } from './brain.ts';
import { playerDeputy } from './deputy-cmd.ts';
import { issue } from './issue.ts';
import { OWN, ownAffords, senseOwn } from './own-view.ts';
import { touchedCells, touchedId } from './touch.ts';
import { addCandidate, type Candidates, createCandidates, setInput } from './utility.ts';

const P = FACTION.player;
const { need: NEED, value: VALUE, cheap: CHEAP } = DEPUTY_IN;
const style = () => DEPUTY_STYLE[playerDeputy().style];

/** 1 when `gold + wood` is nothing next to the money above the reserve, 0 when it takes all of it. */
const cheapness = (gold: number, wood: number): number => {
  const have = OWN.gold + OWN.wood;
  return have > 0 ? 1 - (gold + wood) / have : 1;
};

const worth = (gold: number, wood: number): number => (gold + wood) / DEPUTY.valueFull;

const repair: BrainAction = {
  base: () => style().repair.base,
  cons: () => style().repair.cons,
  gather(c, act) {
    for (let i = 0; i < BLD.length; i++) {
      const b = BLD[i] as Building;
      if (!b.alive || b.hp >= b.mhp * DEPUTY.repairBelow || !needsRepair(b) || touchedId(P, b.id)) continue;
      const cost = repairCost(b);
      if (!cost || !ownAffords(cost.gold, cost.wood)) continue;
      const row = addCandidate(c, act, b.id);
      if (row < 0) return;
      const inv = investedCost(b);
      setInput(c, row, NEED, 1 - b.hp / b.mhp / DEPUTY.repairBelow);
      setInput(c, row, VALUE, worth(inv.gold, inv.wood));
      setInput(c, row, CHEAP, cheapness(cost.gold, cost.wood));
    }
  },
  run: (id) => issue({ t: 'repair', ids: [id as BuildingId], f: P }) === '',
};

/** Reasons a rebuild may still work later: the ruin is kept and tried again. */
const WAIT = new Set(['rubble', 'zombieNear', 'noRes', 'needBld', 'outTerr']);

function dropRuin(id: number): void {
  const ruins = playerDeputy().ruins;
  const k = ruins.findIndex((r) => r.id === id);
  if (k >= 0) ruins.splice(k, 1);
}

const rebuild: BrainAction = {
  base: () => style().rebuild.base,
  cons: () => style().rebuild.cons,
  gather(c, act) {
    for (const r of playerDeputy().ruins) {
      const def = BLD[r.id].def;
      if (G.time - r.t < DEPUTY.rebuildDelay || !ownAffords(def.gold, def.wood)) continue;
      const row = addCandidate(c, act, r.id);
      if (row < 0) return;
      setInput(c, row, VALUE, worth(def.gold, def.wood));
      setInput(c, row, CHEAP, cheapness(def.gold, def.wood));
    }
  },
  run(id) {
    const b = BLD[id] as Building;
    const why = issue({ t: 'build', key: b.def.key, x: b.x, z: b.z, f: P });
    if (!why || !WAIT.has(reasonKey(why))) dropRuin(id);
    return !why;
  },
};

const FP = footprint(BDEF.house, 0, 0);
/** Directions tried around an anchor: sides first, then corners. */
const DIRS = [1, 0, 0, 1, -1, 0, 0, -1, 1, 1, -1, 1, -1, -1, 1, -1] as const;

let tries = 0;

/** Rings of spots around (ax, az): true with the first legal one in FP; stops once DEPUTY.houseTries are used. */
function ringSpot(ax: number, az: number): boolean {
  for (let d = DEPUTY.houseStep; d <= DEPUTY.houseReach; d += DEPUTY.houseStep)
    for (let k = 0; k < DIRS.length; k += 2) {
      if (tries++ >= DEPUTY.houseTries) return false;
      footprint(BDEF.house, ax + d * DIRS[k], az + d * DIRS[k + 1], FP);
      if (!buildCheck(P, BDEF.house, FP)) return true;
    }
  return false;
}

/** A legal house spot (into FP) next to the newest houses, else around home, within DEPUTY.houseTries checks. */
function houseSpot(): boolean {
  tries = 0;
  for (let i = BLD.length - 1; i >= 0 && tries < DEPUTY.houseTries; i--) {
    const b = BLD[i] as Building;
    if (b.alive && b.def.key === 'house' && ringSpot(b.x, b.z)) return true;
  }
  return tries < DEPUTY.houseTries && ringSpot(OWN.homeX, OWN.homeZ);
}

const house: BrainAction = {
  base: () => style().house.base,
  cons: () => style().house.cons,
  gather(c, act) {
    const def = BDEF.house;
    if (OWN.popFree >= DEPUTY.popSlack || !OWN.trains || OWN.houseSites > 0 || !ownAffords(def.gold, def.wood)) return;
    const row = addCandidate(c, act, 0);
    if (row < 0) return;
    setInput(c, row, NEED, 1 - Math.max(0, OWN.popFree) / DEPUTY.popSlack);
    setInput(c, row, CHEAP, cheapness(def.gold, def.wood));
  },
  run() {
    return houseSpot() && issue({ t: 'build', key: 'house', x: FP.cx, z: FP.cz, f: P }) === '';
  },
};

/** Forgets ruins it can no longer rebuild: too old or under a permanent heap. */
function pruneRuins(): void {
  const ruins = playerDeputy().ruins;
  for (let k = ruins.length - 1; k >= 0; k--) {
    const r = ruins[k];
    if (G.time - r.t > DEPUTY.ruinTtl || BLD[r.id].rubble === Number.POSITIVE_INFINITY) ruins.splice(k, 1);
  }
}

/** The player built or demolished on a ruin's spot: the deputy drops that ruin (player priority). */
function yieldRuins(): void {
  const ruins = playerDeputy().ruins;
  for (let k = ruins.length - 1; k >= 0; k--) if (touchedCells(P, BLD[ruins[k].id].cells)) ruins.splice(k, 1);
}

const CANDS: Candidates = createCandidates(64, 3);

export const DEPUTY_BRAIN: Brain = {
  period: DEPUTY.think,
  acts: DEPUTY.acts,
  sense() {
    const d = playerDeputy();
    if (!d.on || !G.founded || G.over) return false;
    pruneRuins();
    const keep = DEPUTY.keeps[d.keep];
    senseOwn(keep.gold, keep.wood);
    return true;
  },
  yieldStep: yieldRuins,
  actions: [repair, rebuild, house],
  memory: () => G.factions[P].mem,
  jitter: 0,
  draw: () => SR.ai(),
  cands: CANDS,
};

/** A building fell (not demolished): with the deputy on, it is remembered to rebuild in place. */
export function deputyFell(b: Building): void {
  const d = playerDeputy();
  if (d.on && b.def.key !== 'cc') d.ruins.push({ id: b.id, t: G.time });
}
