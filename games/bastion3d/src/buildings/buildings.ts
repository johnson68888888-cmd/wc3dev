// Building sim: placement, construction, territory, damage, destruction (sawmill reach: sawmill.ts). No three / DOM.

import { inControlScope } from '../ai/control-state.ts';
import { cancelWork, feedHorde, hordeRefined, losePool } from '../ai/horde-economy.ts';
import { horde } from '../ai/horde-state.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF, type BuildingDef, type BuildingKey } from '../data/buildings.ts';
import { type AtkType, BUILDING_ARMOR, dmgMul } from '../data/damage.ts';
import type { FactionId } from '../data/factions.ts';
import { edgeDistance, oriented } from '../data/footprint.ts';
import { INDUSTRY } from '../data/horde-industry.ts';
import { materialMul } from '../data/material.ts';
import { FEED } from '../data/mutations.ts';
import { BUILD_NOISE } from '../data/noise-carry.ts';
import { DOCTRINE_FX, isProject } from '../data/studies.ts';
import { armorShare, type UnitKey } from '../data/units.ts';
import type { LevelDef } from '../data/upgrades.ts';
import { UPG } from '../data/upgrades.ts';
import { ZOMBIE } from '../data/zombies.ts';
import { assignSite, clearMouth } from '../legion/outposts.ts';
import { runBuilt, runLost } from '../meta/run-stats.ts';
import { bldHpMul } from '../meta/tech-bonuses.ts';
import { E, EV } from '../sim/events.ts';
import { builderOf, FLOW_F, HUMAN, isAlly } from '../sim/faction.ts';
import { DEV, G } from '../sim/game-state.ts';
import type { BuildingId, SoldierId } from '../sim/ids.ts';
import { GUEST } from '../units/guest.ts';
import { CELL, FLOW, gBld, gBlock, gClaim, gGate, HALF, inMap, LAYOUT, N, wallTouched } from '../world/grid.ts';
import { noiseAt } from '../zombies/noise.ts';
import { garrisonTake, wallSetTake } from './bld-mods.ts';
import { BLD } from './roster.ts';
import { sawClaim } from './sawmill.ts';
import { territoryUpdate } from './territory.ts';
/** Stats of a building at its current level: the def merged with its upgrade row. */
export type Stats = BuildingDef &
  Partial<Pick<LevelDef, 'model' | 'sawReach' | 'sawTrees' | 'treesPerWood' | 'sawWood' | 'ig' | 'iw' | 'pop'>>;

export interface Building {
  host?: number;
  id: BuildingId;
  /** its faction (data/factions.ts) */
  f: FactionId;
  ai: boolean;
  def: BuildingDef;
  x: number;
  z: number;
  cells: number[];
  hp: number;
  mhp: number;
  lv: number;
  st: Stats;
  rep: number;
  alive: boolean;
  done: boolean;
  prog: number;
  buildTime: number;
  winter: number;
  cd: number;
  hitT: number;
  trees: number[];
  woodRate: number;
  dry: boolean;
  queue: UnitKey[];
  qt: number;
  rally: [number, number] | null;
  rallyUnit: SoldierId | null;
  castAt?: number;
  aimYaw: number;
  shotT: number;
  hpAtDone: number;
  heat: number;
  garN: number;
  garU: number[];
  garHp: number[];
  garKills: number[];
  garCd: number[];
  garCrew?: { id: SoldierId; battle: import('../units/troop-state.ts').TroopState | null }[];
  /** radius (m) its spreading ground reaches now (buildings/rot.ts; grows while it stands, shrinks once it fell) */
  claim: number;
  /** the person at this computer's side has seen it (their own always): an enemy's shows from then on */
  seen: boolean;
}

export interface Footprint {
  ix0: number;
  iz0: number;
  /** cell indices, -1 outside the map */
  cells: number[];
  cx: number;
  cz: number;
}

export { BLD };

/** A finished building matching `match` whose footprint edge is within `reach` m of (x, z) (Chebyshev distance). */
export function nearBuilding(
  x: number,
  z: number,
  reach: number,
  match: (b: Building) => boolean,
): Building | undefined {
  return BLD.find((b) => b.alive && b.done && match(b) && edgeDistance(x, z, b) <= reach);
}

// ---------------------------------------------------------------- placement
/** Footprint of `def` centred near (x, z), written into `out` (reused by the per-frame placement preview). */
export function footprint(def: BuildingDef, x: number, z: number, out: Footprint = emptyFootprint()): Footprint {
  const w = def.w;
  const depth = def.depth ?? w;
  const ix0 = Math.round(x + HALF - w / 2);
  const iz0 = Math.round(z + HALF - depth / 2);
  out.cells.length = w * depth;
  for (let dz = 0; dz < depth; dz++)
    for (let dx = 0; dx < w; dx++) out.cells[dz * w + dx] = inMap(ix0 + dx, iz0 + dz) ? (iz0 + dz) * N + ix0 + dx : -1;
  out.ix0 = ix0;
  out.iz0 = iz0;
  out.cx = ix0 - HALF + w / 2;
  out.cz = iz0 - HALF + depth / 2;
  return out;
}
const emptyFootprint = (): Footprint => ({ ix0: 0, iz0: 0, cells: [], cx: 0, cz: 0 });

export function levelStats(key: BuildingKey, lv: number, f = HUMAN, base: BuildingDef = BDEF[key]): Stats {
  const st = lv <= 1 ? base : { ...base, ...UPG[key]?.[lv - 2] };
  return f === HUMAN && G.doctrines.merlon && key === 'tower'
    ? { ...st, garrison: (st.garrison ?? 0) + DOCTRINE_FX.merlon.posts }
    : st;
}

/** Places a building of faction f (no checks; default: the faction that builds `key`); `instant` skips
 *  construction. */
export function placeBuilding(
  key: BuildingKey,
  x: number,
  z: number,
  instant = false,
  f: FactionId = builderOf(key),
  vertical = false,
): Building {
  const def = oriented(key, vertical);
  const fp = footprint(def, x, z);
  const lv = f === HUMAN && isProject(key) ? (G.projects[key] ?? 1) : 1;
  const st = levelStats(key, lv, f, def);
  const mhp = Math.round(st.hp * (isAlly(HUMAN, f) ? bldHpMul() : hordeRefined(f, 'fort')));
  const b: Building = {
    id: BLD.length as BuildingId,
    ai: inControlScope(f, def),
    f,
    def,
    x: fp.cx,
    z: fp.cz,
    cells: fp.cells,
    hp: instant ? mhp : Math.max(1, mhp * (def.siteHp ?? BLD_RULES.siteHp)),
    mhp,
    lv,
    st,
    rep: 0,
    alive: true,
    done: instant,
    prog: instant ? 1 : 0,
    buildTime: def.bt,
    winter: 0,
    cd: 0,
    hitT: -99,
    trees: [],
    woodRate: 0,
    dry: false,
    queue: [],
    qt: 0,
    rally: null,
    rallyUnit: null,
    aimYaw: 0,
    shotT: -99,
    hpAtDone: 1,
    heat: 0,
    garN: 0,
    garU: garCol(st),
    garHp: garCol(st),
    garKills: garCol(st),
    garCd: garCol(st),
    claim: 0,
    seen: isAlly(HUMAN, f),
  };
  occupy(b);
  if (!instant) {
    EV.emit(E.placed, b.x, 0, b.z, 0, b.id);
    if (b.f === HUMAN) runBuilt();
  } else onBuildingDone(b);
  FLOW.dirty = true;
  return b;
}

function occupy(b: Building): void {
  assignSite(b);
  BLD.push(b);
  for (const c of b.cells) {
    gBlock[c] = CELL.building;
    gBld[c] = b.id;
    if (b.def.key === 'gate' && isAlly(HUMAN, b.f)) gGate[c] = 1;
    if (b.def.key === 'D02') gGate[c] = 2;
  }
  if (b.f === FLOW_F && G.wave > 0) clearMouth(b);
  LAYOUT.ver++;
  if (b.def.wall) wallTouched(b.id);
}
const garCol = (def: BuildingDef): number[] => Array.from({ length: def.garrison ?? 0 }, () => 0);

function onBuildingDone(b: Building): void {
  b.done = true;
  if (b.def.key === 'warehouse' || b.def.key === 'R04') LAYOUT.ver++;
  b.prog = 1;
  b.hp = Math.max(b.hp, b.mhp * b.hpAtDone);
  if (b.def.wall) wallTouched(b.id);
  if (b.def.key === 'saw') sawClaim(b);
  if (b.def.terr) territoryUpdate(BLD);
  G.dirtyEco = true;
}

/** Construction progress; hp grows with it (the player's side scaled by G.rules.buildSpeed, and noisy at night). */
export function constructStep(b: Building, dt: number): void {
  const mine = isAlly(HUMAN, b.f);
  const eff = dt * (mine ? G.rules.buildSpeed : horde()?.industry.builder === b.id ? 1 + INDUSTRY.working : 1);
  const before = Math.floor(b.prog * BUILD_NOISE.steps);
  b.prog = Math.min(1, b.prog + eff / b.buildTime);
  if (mine && G.night && Math.floor(b.prog * BUILD_NOISE.steps) !== before) noiseAt(b.x, b.z, BUILD_NOISE.loud);
  b.hp = Math.min(b.mhp, b.hp + (b.mhp * (1 - (b.def.siteHp ?? BLD_RULES.siteHp)) * eff) / b.buildTime);
  if (b.def.wall) wallTouched(b.id);
  if (b.prog < 1) return;
  b.hpAtDone = b.hp / b.mhp;
  onBuildingDone(b);
  EV.emit(E.built, b.x, 0, b.z, 0, b.id);
}

/** Damage multiplier of an atk hit on b: its armor type and value (data/units.ts ARMOR_K), and its material. */
const bTakeMul = (b: Building, atk: AtkType): number =>
  dmgMul(atk, b.def.armorType ?? BUILDING_ARMOR) * materialMul(b.def.key, atk, b.lv) * armorShare(b.def.armor ?? 0);

/** Damages building b by an atk hit of dmg, scaled by its armor and material. */
export function bDamage(b: Building, dmg: number, atk: AtkType, source = -1): void {
  if (!b.alive || (DEV.god && isAlly(HUMAN, b.f))) return;
  const loss = dmg * bTakeMul(b, atk) * garrisonTake(b) * (isAlly(HUMAN, b.f) ? wallSetTake() : 1);
  b.hp -= GUEST.rules.ward(b.f, b.x, b.z, loss);
  if (b.def.alarm && G.time - b.hitT >= 1) noiseAt(b.x, b.z, b.def.alarm / ZOMBIE.noiseR);
  b.hitT = G.time;
  if (b.def.wall) wallTouched(b.id);
  EV.emit(E.bldHit, b.x, 1, b.z, dmg, b.id);
  if (b.def.wall && b.mhp - b.hp > 0) FLOW.soft = true; // wall cost depends on hp
  if (b.hp <= 0) {
    if (b.def.key === 'house') feedHorde(source, b.f, FEED.house, b.x, b.z);
    bDestroy(b, false, true);
  }
}

/** Frees b's cells and its claimed trees; neighbouring sawmills take over the trees in their reach. */
function vacate(b: Building): void {
  for (const c of b.cells) {
    gBlock[c] = CELL.free;
    gBld[c] = -1;
    gGate[c] = 0;
  }
  LAYOUT.ver++;
  if (b.def.wall) wallTouched(b.id);
  if (!b.trees.length) return;
  for (const c of b.trees) if (gClaim[c] === b.id) gClaim[c] = -1;
  b.trees = [];
  for (const o of BLD) if (o.alive && o.done && o.def.key === 'saw') sawClaim(o);
}

/** Set by sim.ts, whose modules import this one: collapse.ts's `collapseAt` / `releaseHouse`, the build deputy's
 *  `deputyFell` (a building fell to damage) and outcome.ts's `buildingLost` (its faction may be out). */
export const BLD_HOOK: {
  collapse: (b: Building) => void;
  release: (b: Building, n: number, spread: number) => void;
  fell: (b: Building) => void;
  lost: (b: Building) => void;
} = { collapse: () => {}, release: () => {}, fell: () => {}, lost: () => {} };

/** Removes b from the map; `quiet` (new game, demolish) skips events and consequences (house zombies, defeat). */
export function bDestroy(b: Building, quiet = false, attacked = false): void {
  if (!b.alive) return;
  b.alive = false;
  if (b.def.key === 'pool') losePool(b.id);
  cancelWork(b.id, b.x, b.z);
  b.hp = 0;
  vacate(b);
  if (!quiet) BLD_HOOK.collapse(b);
  FLOW.dirty = true;
  if (b.done && b.def.terr) territoryUpdate(BLD);
  G.dirtyEco = true;
  if (quiet) return;
  EV.emit(E.bldDestroyed, b.x, +attacked, b.z, 0, b.id);
  BLD_HOOK.fell(b);
  if (b.f === HUMAN) runLost(!!b.def.wall);
  if (b.def.key === 'house') {
    const n = b.lv > 1 || (G.doctrines.militia && b.f === HUMAN) ? BLD_RULES.manorZombies : BLD_RULES.houseZombies;
    BLD_HOOK.release(b, n, BLD_RULES.houseSpread);
    G.infected += n;
  }
  BLD_HOOK.lost(b);
}
