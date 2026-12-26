// Hero movement: a safe daytime camp from public minimap rings, visible drops, defence and retreat; in the last stand
// (ai/push.ts) the hero marches with the army on its nest or hive.
import { DIRS4 } from '@wc3dev/rts/sim';
import { BLD, type Building } from '../buildings/buildings.ts';
import { HORDE } from '../data/ai.ts';
import { ARMY, PHASE } from '../data/army.ts';
import { HERO_AI as A } from '../data/hero-ai.ts';
import { pickupSlot } from '../gear/pickup.ts';
import { heroUnit } from '../heroes/hero.ts';
import { G } from '../sim/game-state.ts';
import { heroPower } from '../units/power.ts';
import type { Soldier } from '../units/units.ts';
import { CAMP } from '../world/grid.ts';
import { inSight, zInSight } from '../world/vision.ts';
import { Z, ZSTATE, zGather, zHits } from '../zombies/zombies.ts';
import { freshArmy } from './army-state.ts';
import type { BrainAction } from './brain.ts';
import { campPower } from './camp-power.ts';
import { raided, raidPower } from './claim.ts';
import { survey, travel } from './commander.ts';
import { heroPilot, playerDeputy } from './control-state.ts';
import { supplyShop } from './hero-kit.ts';
import { issue } from './issue.ts';
import { go } from './march.ts';
import { unleashed } from './push.ts';
import { recalling } from './siege.ts';
import { escortCanReturn, escortPower } from './sortie.ts';
import { searchRemnants } from './sweep.ts';
import type { Candidates } from './utility.ts';
import { addCandidate, setInput } from './utility.ts';

const solo = freshArmy(false).sides;
function frontSide(s: Soldier): number {
  return playerDeputy().army?.front ?? survey(s.f, solo, 0);
}

function surrounded(s: Soldier): boolean {
  const n = zGather(s.x, s.z, A.surroundR);
  if (n < A.surroundCount) return false;
  const hits = zHits();
  let count = 0;
  for (let k = 0; k < n; k++) {
    const i = hits[k];
    if (Z.state[i] === ZSTATE.active && zInSight(i) && ++count >= A.surroundCount) return true;
  }
  return false;
}

function loot(s: Soldier): number {
  let best = A.lootR ** 2;
  let index = -1;
  for (let k = 0; k < G.loot.drops.length; k++) {
    const d = G.loot.drops[k];
    const dist = (d.x - s.x) ** 2 + (d.z - s.z) ** 2;
    if (dist >= best || d.lock || !inSight(d.x, d.z) || pickupSlot(d.gear) < 0) continue;
    best = dist;
    index = k;
  }
  return index;
}

/** The nearest of s's braziers, else the camp, into SPOT. */
const SPOT = { x: 0, z: 0 };
function brazier(s: Soldier): void {
  SPOT.x = CAMP.x;
  SPOT.z = CAMP.z;
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b.alive || !b.done || b.f !== s.f || b.def.key !== 'brazier') continue;
    if ((s.x - b.x) ** 2 + (s.z - b.z) ** 2 < (s.x - SPOT.x) ** 2 + (s.z - SPOT.z) ** 2) {
      SPOT.x = b.x;
      SPOT.z = b.z;
    }
  }
}

function home(s: Soldier, tired: boolean): boolean {
  const rest = tired;
  if (rest) {
    brazier(s);
    return go(s, SPOT.x, SPOT.z, false, true);
  }
  const shop = supplyShop(s);
  const x = shop?.x ?? CAMP.x;
  const z = shop?.z ?? CAMP.z;
  if ((s.x - x) ** 2 + (s.z - z) ** 2 <= A.post ** 2) heroPilot().camp = -1;
  return go(s, x, z, false, false);
}

/** The army's nest or hive in a last-stand push, else undefined. */
function lair(): Building | undefined {
  const a = playerDeputy().army;
  const b = a?.push && unleashed(a) ? BLD[a.nest] : undefined;
  return b?.alive ? b : undefined;
}
/** heroMove's candidate past the four sides: march with the army on its lair. */
const LAIR = DIRS4.length;

// At most one movement winner per think. A pending trip stays put in the ranking until cleared or recalled.
const { priority: P } = A;
const none = [] as const;
let directed = false;
export const heroMove: BrainAction = {
  base: () => P.move,
  cons: () => none,
  gather(c, act) {
    directed = false;
    const s = heroUnit();
    if (!s?.ai) return;
    const p = heroPilot();
    const army = playerDeputy().army;
    const threshold = army && army.nest >= 0 ? ARMY.siege.hero : A.retreat;
    p.retreat =
      !!(army && recalling(army) && army.breach < 0) ||
      s.hp < s.def.hp * (p.retreat ? A.resume : threshold) ||
      surrounded(s);
    if (p.retreat || !day(s)) {
      p.camp = -1;
      addCandidate(c, act, p.retreat ? -1 : lair() ? LAIR : frontSide(s));
    }
  },
  run(side) {
    const s = heroUnit();
    if (!s?.ai) return false;
    if (side < 0) return home(s, true);
    const b = side === LAIR ? lair() : undefined;
    if (b) return go(s, b.x, b.z, true);
    if (side === LAIR) return false;
    if (searchRemnants(s)) return true;
    const a = playerDeputy().army;
    if (a?.sides[side].pressure && s.tid !== -1 && (s.x - CAMP.x) ** 2 + (s.z - CAMP.z) ** 2 < A.threatR ** 2)
      return true;
    const d = DIRS4[side];
    return go(s, CAMP.x + d[0] * A.post, CAMP.z + d[1] * A.post);
  },
};

/** Seconds left before the wave once hero s has gone to (x, z) and home from there. */
function spare(s: Soldier, x: number, z: number): number {
  const way = Math.hypot(x - s.x, z - s.z) + Math.hypot(x - CAMP.x, z - CAMP.z);
  return G.nextWave - G.time + A.late - (way * A.detour) / s.def.spd;
}

function day(s: Soldier): boolean {
  const a = playerDeputy().army;
  if (a && (a.phase === PHASE.recall || a.phase === PHASE.defend)) return false;
  return !heroPilot().retreat && !G.night && spare(s, s.x, s.z) > 0;
}
export const heroLoot: BrainAction = {
  base: () => P.loot,
  cons: () => none,
  gather(c, act) {
    const s = heroUnit();
    if (!s?.ai || !day(s) || s.tid !== -1) return;
    const index = loot(s);
    if (index >= 0) addCandidate(c, act, index);
  },
  run(k) {
    const d = G.loot.drops[k];
    if (!d || !heroUnit()?.ai) return false;
    directed = G.hero.pickId === d.id || !issue({ t: 'pickup', drop: d.id });
    return directed;
  },
};

// A trip across unknown ground wakes the sleepers on the way, and they follow the hero home.
const campsFrom = (): number => (G.diff >= HORDE.autoFrom ? A.farmFrom.hard : A.farmFrom.normal);
export const heroFarm: BrainAction = {
  base: () => P.farm,
  cons: () => A.farmWeights,
  gather(c, act) {
    const s = heroUnit();
    if (!s?.ai || !day(s)) return;
    const target = heroPilot().camp;
    if (target >= 0 && !G.camps[target]?.left) return;
    const a = playerDeputy().army;
    if (a && (a.nest >= 0 || a.phase !== PHASE.grow || G.wave < campsFrom())) return;
    rankCamps(c, act, s, target);
  },
  run(i) {
    const s = heroUnit();
    if (directed || !s?.ai) return false;
    const camp = G.camps[i];
    directed = go(s, camp.x, camp.z, true);
    if (directed) heroPilot().camp = i;
    return directed;
  },
};

function support(s: Soldier, i: number, escort: number): number {
  const a = playerDeputy().army;
  if (a && raided(a) === i) return raidPower(a);
  if (!escort) return 0;
  const camp = G.camps[i];
  return a && (a.camp === i || escortCanReturn(a, s, camp.x, camp.z)) ? escort : 0;
}

function farmable(i: number, target: number) {
  const camp = G.camps[i];
  const a = playerDeputy().army;
  if (a && raided(a) >= 0) return raided(a) === i;
  if (!camp.left || (target >= 0 && target !== i)) return false;
  return !a || !camp.chief || a.patrol.hunt.target === camp.chief;
}
function rankCamps(c: Candidates, act: number, s: Soldier, target: number): void {
  const a = playerDeputy().army;
  const soloPower = heroPower(s.def);
  const escort = a ? escortPower(a) : 0;
  for (let i = 0; i < G.camps.length; i++) {
    const camp = G.camps[i];
    if (!farmable(i, target)) continue;
    if (a && target < 0 && travel(s, camp.x, camp.z) + A.fight > G.nextWave - G.time) continue;
    // An escort that cannot make the round trip must not inflate the hero's odds.
    const ratio = campPower(camp) / (soloPower + support(s, i, escort));
    if (ratio > A.maxRatio || (target < 0 && spare(s, camp.x, camp.z) < A.fight)) continue;
    const row = addCandidate(c, act, i);
    if (row < 0) break;
    setInput(c, row, 0, ratio / A.maxRatio);
    setInput(c, row, 1, Math.hypot(s.x - camp.x, s.z - camp.z) / A.distance);
  }
}

export const heroHome: BrainAction = {
  base: () => P.home,
  cons: () => none,
  gather(c, act) {
    const s = heroUnit();
    if (s?.ai && day(s)) addCandidate(c, act, -1);
  },
  run() {
    const s = heroUnit();
    if (directed || !s?.ai) return false;
    const nest = playerDeputy().army?.nest ?? -1;
    if (nest >= 0 && BLD[nest]?.alive) return go(s, BLD[nest].x, BLD[nest].z, true);
    return home(s, false);
  },
};
