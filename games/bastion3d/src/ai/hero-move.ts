// Hero movement: a safe daytime camp from public minimap rings, visible drops, defence and retreat.
import { DIRS4 } from '@wc3dev/rts/sim';
import { BLD } from '../buildings/buildings.ts';
import { CAMPS } from '../data/camps.ts';
import { HERO_AI as A } from '../data/hero-ai.ts';
import { type ZombieType, ZT } from '../data/zombies.ts';
import { pickupSlot } from '../gear/pickup.ts';
import { heroUnit } from '../heroes/hero.ts';
import { G } from '../sim/game-state.ts';
import type { SoldierId } from '../sim/ids.ts';
import { defPower, heroPower } from '../units/power.ts';
import type { Soldier } from '../units/units.ts';
import { nearestFree } from '../world/flow.ts';
import { blockedAt, CAMP, cellIdx, cellX, cellZ } from '../world/grid.ts';
import { inSight, zInSight } from '../world/vision.ts';
import { Z, ZSTATE, zGather, zHits } from '../zombies/zombies.ts';
import type { BrainAction } from './brain.ts';
import { heroPilot } from './control-state.ts';
import { supplyShop } from './hero-kit.ts';
import { sideOf } from './horde-sense.ts';
import { issue } from './issue.ts';
import { addCandidate, setInput } from './utility.ts';

// Only tier and clearing are public over fog. Estimate a full garrison without inspecting unseen guards.
function guardPower(t: ZombieType, health: number, hit: number): number {
  return defPower({
    dmg: t.dmg * hit,
    rate: t.atk,
    hp: t.hp * health,
    spd: t.spd,
    range: 0,
    armor: t.armor,
    evade: t.evade,
  });
}
const power = CAMPS.tiers.map((t) => {
  let sum = guardPower(ZT[t.leader], t.leaderHp, t.pow);
  for (const k of t.guards) sum += guardPower(ZT[k], t.hpMul, t.pow);
  return sum;
});
const threats = new Float64Array(DIRS4.length);
const fire = new Float64Array(DIRS4.length);

function frontSide(s: Soldier): number {
  threats.fill(0);
  fire.fill(0);
  const n = zGather(CAMP.x, CAMP.z, A.threatR);
  const hits = zHits();
  for (let k = 0; k < n; k++) {
    const i = hits[k];
    if (Z.state[i] !== ZSTATE.active || !zInSight(i)) continue;
    threats[sideOf(Z.x[i], Z.z[i])] += ZT[Z.type[i]].dmg;
  }
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (b.f !== s.f || !b.alive || !b.done || !b.st.range || !b.st.dmg || !b.st.rate) continue;
    fire[sideOf(b.x, b.z)] += (b.st.dmg * (b.st.multi ?? 1)) / b.st.rate;
  }
  let side = 0;
  let best = -1;
  for (let i = 0; i < threats.length; i++) {
    const score = (1 + threats[i]) / (A.gunDps + fire[i]);
    if (score > best) {
      side = i;
      best = score;
    }
  }
  return side;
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

const ids: SoldierId[] = [];
const order = { t: 'order' as const, ids, kind: 'move' as 'attack' | 'move', x: 0, z: 0 };
const hold = { t: 'halt', ids, kind: 'hold' } as const;
const stop = { t: 'halt', ids, kind: 'stop' } as const;

function go(s: Soldier, x: number, z: number, attack = false, rest = false): boolean {
  if (!blockedAt(x, z)) return walk(s, x, z, attack, rest);
  const at = cellIdx(x, z);
  const c = at >= 0 ? nearestFree(at) : -1;
  return c >= 0 && walk(s, cellX(c), cellZ(c), attack, rest);
}

function walk(s: Soldier, x: number, z: number, attack: boolean, rest: boolean): boolean {
  ids[0] = s.id;
  const kind = attack ? 'attack' : 'move';
  if ((s.x - x) ** 2 + (s.z - z) ** 2 <= A.arrived ** 2) {
    if (rest) return s.order.kind === 'hold' || !issue(hold);
    if (!attack && s.order.kind !== 'stop') return !issue(stop);
    if (!attack || s.tid !== -1 || s.order.kind === 'stop') return true;
  }
  if (
    s.order.kind === kind &&
    (s.order.x - x) ** 2 + (s.order.z - z) ** 2 <= A.arrived ** 2 &&
    (s.path || s.tid !== -1)
  )
    return true;
  order.kind = kind;
  order.x = x;
  order.z = z;
  return !issue(order);
}

function home(s: Soldier, rest: boolean): boolean {
  const shop = rest ? undefined : supplyShop(s);
  let x = shop?.x ?? CAMP.x;
  let z = shop?.z ?? CAMP.z;
  if (rest) {
    for (let i = 0; i < BLD.length; i++) {
      const b = BLD[i];
      if (!b.alive || !b.done || b.f !== s.f || b.def.key !== 'brazier') continue;
      if ((s.x - b.x) ** 2 + (s.z - b.z) ** 2 < (s.x - x) ** 2 + (s.z - z) ** 2) {
        x = b.x;
        z = b.z;
      }
    }
  }
  if (!rest && (s.x - x) ** 2 + (s.z - z) ** 2 <= A.post ** 2) heroPilot().camp = -1;
  return go(s, x, z, false, rest);
}

// At most one movement winner per think. A pending trip stays put in the ranking until cleared or recalled.
const { priority: P } = A;
const none = [] as const;
let directed = false;
export const heroMove: BrainAction = {
  base: () => P.move,
  cons: () => none,
  gather(c, a) {
    directed = false;
    const s = heroUnit();
    if (!s?.ai) return;
    const p = heroPilot();
    p.retreat = s.hp < s.def.hp * (p.retreat ? A.resume : A.retreat) || surrounded(s);
    if (p.retreat || G.night || spare(s, s.x, s.z) <= 0) {
      p.camp = -1;
      addCandidate(c, a, p.retreat ? -1 : frontSide(s));
    }
  },
  run(side) {
    const s = heroUnit();
    if (!s?.ai) return false;
    if (side < 0) return home(s, true);
    const d = DIRS4[side];
    return go(s, CAMP.x + d[0] * A.post, CAMP.z + d[1] * A.post);
  },
};

/** Seconds left before the wave once hero s has gone to (x, z) and home from there. */
function spare(s: Soldier, x: number, z: number): number {
  const way = Math.hypot(x - s.x, z - s.z) + Math.hypot(x - CAMP.x, z - CAMP.z);
  return G.nextWave - G.time - A.defendBefore - (way * A.detour) / s.def.spd;
}

function day(s: Soldier): boolean {
  return !heroPilot().retreat && !G.night && spare(s, s.x, s.z) > 0;
}
export const heroLoot: BrainAction = {
  base: () => P.loot,
  cons: () => none,
  gather(c, a) {
    const s = heroUnit();
    if (!s?.ai || !day(s) || s.tid !== -1) return;
    const index = loot(s);
    if (index >= 0) addCandidate(c, a, index);
  },
  run(k) {
    const d = G.loot.drops[k];
    if (!d || !heroUnit()?.ai) return false;
    directed = G.hero.pickId === d.id || !issue({ t: 'pickup', drop: d.id });
    return directed;
  },
};

export const heroFarm: BrainAction = {
  base: () => P.farm,
  cons: () => A.farmWeights,
  gather(c, a) {
    const s = heroUnit();
    if (!s?.ai || !day(s)) return;
    const target = heroPilot().camp;
    if (target >= 0 && !G.camps[target]?.left) return;
    const strength = heroPower(s.def);
    for (let i = 0; i < G.camps.length; i++) {
      const camp = G.camps[i];
      if (!camp.left || (target >= 0 && target !== i)) continue;
      const ratio = power[camp.tier] / strength;
      if (ratio > A.maxRatio || (target < 0 && spare(s, camp.x, camp.z) < A.fight)) continue;
      const row = addCandidate(c, a, i);
      if (row < 0) break;
      setInput(c, row, 0, ratio / A.maxRatio);
      setInput(c, row, 1, Math.hypot(s.x - camp.x, s.z - camp.z) / A.distance);
    }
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

export const heroHome: BrainAction = {
  base: () => P.home,
  cons: () => none,
  gather(c, a) {
    const s = heroUnit();
    if (s?.ai && day(s)) addCandidate(c, a, -1);
  },
  run() {
    const s = heroUnit();
    if (directed || !s?.ai) return false;
    return home(s, false);
  },
};
