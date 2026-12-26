// Soldier store: spawning, damage, path to the order point. No three / DOM.

import { hypot, TAU } from '@wc3dev/core';
import { newOrder, type UnitOrder } from '@wc3dev/rts/sim';
import { inControlScope } from '../ai/control-state.ts';
import { feedHorde } from '../ai/horde-economy.ts';
import { BLD } from '../buildings/buildings.ts';
import { casualty } from '../buildings/outposts.ts';
import { type AtkType, dmgMul } from '../data/damage.ts';
import type { FactionId } from '../data/factions.ts';
import { LEGEND } from '../data/legend.ts';
import { FEED } from '../data/mutations.ts';
import { MINISTRY } from '../data/priest.ts';
import { SETS } from '../data/sets.ts';
import { SKILL } from '../data/skills.ts';
import { armorShare, SOLDIER, UDEF, type UnitDef, type UnitKey } from '../data/units.ts';
import { weaponBonus } from '../gear/gems.ts';
import { setLive } from '../gear/sets.ts';
import { runTaken } from '../meta/run-stats.ts';
import { domainBoon } from '../scenario/domain-won.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { E, EV } from '../sim/events.ts';
import { fielderOf, HUMAN } from '../sim/faction.ts';
import { DEV, G } from '../sim/game-state.ts';
import type { BuildingId, SoldierId, ZombieId } from '../sim/ids.ts';
import { SR } from '../sim/sim-rng.ts';
import { astar, type Path } from '../world/flow.ts';
import { type Ailments, brokenArmor, noAilments } from './ailments.ts';
import { GUEST } from './guest.ts';
import { rankedDef } from './soldier-rank.ts';
import { troopWound } from './troop-defense.ts';
import { activeUntil, type Trooper } from './troop-state.ts';

export interface Soldier extends Ailments, Trooper {
  id: SoldierId;
  ai: boolean;
  /** index in SOL; zombies keep it as their target */
  slot: number;
  alive: boolean;
  /** dead, body on the ground until it rises as a zombie */
  dying: boolean;
  sanctified: boolean;
  autoHeal: boolean;
  healReady: number;
  path: Path | null;
  /** next waypoint in path */
  pi: number;
  /** shot cooldown s */
  cd: number;
  /** animation (ANIM) */
  mode: number;
  mt: number;
  ph: number;
  vr: number;
  shotT: number;
  hitT: number;
  vx: number;
  vz: number;
  /** target zombie id and its last known index */
  tid: ZombieId | -1;
  tzi: number;
  stuck: number;
  /** current order; its point is this soldier's own goal (a group order spreads them in formation) */
  order: UnitOrder;
  /** orders queued (Shift) after the current one, SOLDIER.queueCap rows; the first qn are live, oldest first */
  queue: UnitOrder[];
  qn: number;
  /** guard post: where a stop / hold soldier stands; it walks back here after a chase or a rest */
  postX: number;
  postZ: number;
  /** what a stop / hold soldier does about its post (TASK) */
  task: number;
  /** zombies this soldier killed */
  kills: number;
  /** building it walks to garrison (garrison.ts); -1: none */
  enter: BuildingId | -1;
  /** remaining / full lifetime s for temporary summoned units (0: permanent) */
  ttl: number;
  ttlMax: number;
  /** skill level that summoned this unit (0: non-summon) */
  summonLv: number;
  /** previous-step x / z / yaw / ph for render interpolation */
  px: number;
  pz: number;
  pyaw: number;
  pph: number;
}

/** Soldier.task: at its post, fighting off it, walking back to it, fleeing to a building, resting there. */
export const TASK = { post: 0, fight: 1, back: 2, flee: 3, rest: 4 } as const;

/** Unit kinds in UDEF order (event payloads carry the index). */
export const UNIT_KEYS = Object.keys(UDEF) as UnitKey[];
export const UNIT_INDEX = Object.fromEntries(UNIT_KEYS.map((k, i) => [k, i])) as Record<UnitKey, number>;
export const SOL: Soldier[] = []; // slots are reused; zombies keep slot indices as targets
export const SOL_IDS = { next: 1 }; // next soldier id

// Only live ids are indexed. Group commands still iterate by slot, preserving order and deduplicating ids.
const slots = new Map<SoldierId, number>();
export function releaseSoldier(s: Soldier): void {
  slots.delete(s.id);
  s.alive = false;
}

export function indexSoldiers(): void {
  slots.clear();
  for (const s of SOL) if (s.alive) slots.set(s.id, s.slot);
}

/** The living soldier of that id. */
export function soldierById(id: number): Soldier | undefined {
  const slot = slots.get(id as SoldierId);
  const s = slot === undefined ? undefined : SOL[slot];
  return s?.alive && s.id === id ? s : undefined;
}

/** Removes every soldier and restarts ids (new game). */
export function uClear(): void {
  slots.clear();
  SOL.length = 0;
  SOL_IDS.next = 1;
}

const INITIAL_SOLDIER = { battle: null, dying: false, sanctified: false, autoHeal: true, healReady: 0 };
/** Adds a soldier of faction f (default: the faction that fields `key`) in the first free slot. */
export function uSpawn(key: UnitKey, x: number, z: number, f: FactionId = fielderOf(key)): Soldier {
  const k = SOL.findIndex((s) => !s.alive && !s.dying);
  const def = UDEF[key].hero ? UDEF[key] : rankedDef(UDEF[key], 0, f);
  const cd = SR.units() * SOLDIER.firstShot; // draw order matters for determinism: cd, ph, vr
  const ph = SR.units() * TAU;
  const s: Soldier = {
    id: SOL_IDS.next++ as SoldierId,
    ai: inControlScope(f, def),
    slot: k < 0 ? SOL.length : k,
    f,
    def,
    x,
    z,
    yaw: Math.PI,
    hp: def.hp,
    alive: true,
    ...INITIAL_SOLDIER,
    ...noAilments(),
    path: null,
    pi: 0,
    cd,
    mode: ANIM.idle,
    mt: 0,
    ph,
    vr: SR.units(),
    shotT: 9,
    hitT: -99,
    vx: 0,
    vz: 0,
    tid: -1,
    tzi: -1,
    stuck: 0,
    order: newOrder(x, z),
    queue: Array.from({ length: SOLDIER.queueCap }, () => newOrder(x, z)),
    qn: 0,
    postX: x,
    postZ: z,
    task: TASK.post,
    kills: 0,
    enter: -1,
    ttl: 0,
    ttlMax: 0,
    summonLv: 0,
    px: x,
    pz: z,
    pyaw: Math.PI,
    pph: ph,
  };
  if (k >= 0) slots.delete(SOL[k].id);
  SOL[s.slot] = s;
  slots.set(s.id, s.slot);
  return s;
}

/** Remembers this step's pose for render interpolation; call at the start of every step. */
export function uKeepPrev(): void {
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k] as Soldier;
    s.px = s.x;
    s.pz = s.z;
    s.pyaw = s.yaw;
    s.pph = s.ph;
  }
}

// Order validation and execution consume this list synchronously. Avoid an array and predicate per squad order.
const ordered: Soldier[] = [];
export function orderedSoldiers(ids: readonly SoldierId[], f: FactionId = HUMAN): Soldier[] {
  if (ids.length === 1) {
    const slot = slots.get(ids[0]);
    const s = slot === undefined ? undefined : SOL[slot];
    ordered.length = 0;
    if (s?.alive && s.id === ids[0] && s.f === f) ordered[0] = s;
    return ordered;
  }
  let n = 0;
  for (let i = 0; i < SOL.length; i++) {
    const s = SOL[i];
    if (s.alive && s.f === f && ids.includes(s.id)) ordered[n++] = s;
  }
  ordered.length = n;
  return ordered;
}

/** Population faction f uses: its living soldiers, soldiers in its garrisons and its training queues. */
export function popUsed(f: number): number {
  let n = 0;
  for (let k = 0; k < SOL.length; k++) if (SOL[k].alive && SOL[k].f === f) n += SOL[k].def.pop;
  for (let j = 0; j < BLD.length; j++) {
    const b = BLD[j];
    if (!b.alive || b.f !== f) continue;
    for (let q = 0; q < b.queue.length; q++) n += UDEF[b.queue[q]].pop;
    for (let i = 0; i < b.garN; i++) n += UDEF[UNIT_KEYS[b.garU[i] as number] as UnitKey].pop;
  }
  return n;
}

/** Share of damage that `armor` lets through (data/units.ts armorShare). */
export const armorCut = (armor: number): number => armorShare(armor);

/** Share of damage that a def's armor lets through. */
export const armorTake = (d: Pick<UnitDef, 'armor'>): number => armorCut(d.armor ?? 0);

/** Soldier s stands within the wall guards' reach of the hero while their third piece holds (G.hero.guard). */
export function guarded(s: Soldier): boolean {
  const h = G.hero;
  return h.guard && hypot(s.x - h.x, s.z - h.z) <= SETS.wall.armorR;
}

/** Soldier s's armor now: its own, plus the wall guards' while it stands guarded. */
export const soldierArmor = (s: Soldier): number =>
  (s.def.armor ?? 0) + (guarded(s) ? SETS.wall.armor : 0) - brokenArmor(s);

/** The hero's taken-damage factor from the dawnplate's ward; 1 for anyone else. */
const wardTake = (s: Soldier): number => (s.def.hero && G.hero.st.ward > 0 ? LEGEND.dawnplate.take : 1);

/** The hero's taken-damage factor from shield wall; 1 for anyone else. */
function bulwarkTake(s: Soldier): number {
  const h = G.hero;
  return s.def.hero && h.st.bulwark > 0
    ? Math.max(0, 1 - (1 - SKILL.bulwark.take[h.skills.bulwark - 1]) * (1 + weaponBonus('bulwark')))
    : 1;
}

function summonTake(s: Soldier): number {
  return s.def.summon && setLive('winter') >= 2 ? SETS.winter.take : 1;
}
/** Damages soldier s by an atk hit of dmg, scaled by its armor type and cut by its armor. */
export function uDamage(s: Soldier, dmg: number, atk: AtkType, source = -1, exact = false, attacker = -1): void {
  if (!s.alive || DEV.god || (s.battle && activeUntil(s.battle.immuneEnd))) return;
  const h = G.hero;
  if (s.def.hero && (h.st.unbowed > 0 || h.st.bladestorm > 0)) return;
  const wound = (s.def.hero ? 1 : summonTake(s)) * (1 - domainBoon('court'));
  const held = dmgMul(atk, s.def.armorType) * armorCut(soldierArmor(s)) * wardTake(s) * bulwarkTake(s);
  const share = exact ? 1 : wound * held;
  const hit = s.def.guest ? GUEST.rules.take(s, dmg, share) : dmg;
  const was = s.hp;
  const loss = GUEST.rules.ward(s.f, s.x, s.z, hit * share);
  troopWound(s, loss, attacker, exact);
  s.hitT = G.time;
  if (s.def.hero) runTaken(was - Math.max(0, s.hp));
  EV.emit(E.soldierHit, s.x, 0, s.z, Number(s.hp <= 0), UNIT_INDEX[s.def.key]);
  if (s.hp > 0) return;
  if (!s.def.summon) casualty(s.x, s.z, false);
  releaseSoldier(s);
  s.sanctified = !s.def.hero && !s.def.summon && consecrated(s);
  s.dying = true;
  s.mt = 0;
  s.mode = ANIM.die;
  if (!s.def.summon) G.deaths++;
  if (!s.def.hero) feedHorde(source, s.f, s.def.pop * FEED.perPop, s.x, s.z);
}

/** Snapshot the aura on death. A priest walking away cannot undo it later. */
function consecrated(s: Soldier): boolean {
  for (const p of SOL)
    if (p.alive && p.f === s.f && p.def.key === 'priest' && (p.x - s.x) ** 2 + (p.z - s.z) ** 2 <= MINISTRY.radius ** 2)
      return true;
  return false;
}
/** Sends a soldier on a new path to its order point (also its goal when re-pathing after getting stuck). */
export const uGo = (s: Soldier): void => uPath(s, s.order.x, s.order.z);

/** Sends a soldier on a new path to (x, z). */
export function uPath(s: Soldier, x: number, z: number): void {
  s.path = astar(s.x, s.z, x, z, undefined, s.f);
  s.pi = 0;
  s.stuck = 0;
}
