// Building legality: placement cells / territory / zombies / cost (placeCheck), and tech requirements (a def may need
// finished buildings of given keys).

import { horde } from '../ai/horde-state.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF, type BuildingDef } from '../data/buildings.ts';
import { DOMAIN_GAP } from '../data/domains.ts';
import { FACTIONS } from '../data/factions.ts';
import { colonySite } from '../data/horde-sites.ts';
import type { UnitDef } from '../data/units.ts';
import type { LevelDef } from '../data/upgrades.ts';
import { gSite } from '../scenario/layer-gen.ts';
import { FOE_TERR, holds, isEnemy } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { canPay } from '../sim/wallet.ts';
import { nearDomain } from '../world/domain-ground.ts';
import { frontReserved, nestGround, waveMouth } from '../world/front-grid.ts';
import { CELL, fellTree, gBlock, inMap, N, terrData } from '../world/grid.ts';
import { flatCells } from '../world/heights.ts';
import { Z, ZSTATE, zEach } from '../zombies/zombies.ts';
import { BLD, type Footprint, footprint } from './buildings.ts';
import { contractNeed, mechNeed, spireNeed } from './contracts.ts';
import { canRaise } from './outposts.ts';

const onSpot = { blocked: false, x: 0, z: 0, half: 0, depth: 0 };
function zombieOnSpot(i: number): void {
  if (
    Z.state[i] !== ZSTATE.dying &&
    Math.abs(Z.x[i] - onSpot.x) < onSpot.half &&
    Math.abs(Z.z[i] - onSpot.z) < onSpot.depth
  )
    onSpot.blocked = true;
}

/** Why a footprint cell of this kind blocks a building. */
const BLOCKED_BY: Record<number, string> = {
  [CELL.tree]: why('tree'),
  [CELL.building]: why('occupied'),
  [CELL.water]: why('water'),
  [CELL.cliff]: why('cliff'),
  [CELL.site]: why('siteHere'),
};
export const SHORE_REACH = 3;

/** True when at least one map cell within SHORE_REACH cells of footprint `fp` is water (sea or lake). */
function nearWater(fp: Footprint, w: number): boolean {
  const x0 = Math.max(0, fp.ix0 - SHORE_REACH);
  const z0 = Math.max(0, fp.iz0 - SHORE_REACH);
  const x1 = Math.min(N - 1, fp.ix0 + w - 1 + SHORE_REACH);
  const z1 = Math.min(N - 1, fp.iz0 + w - 1 + SHORE_REACH);
  for (let iz = z0; iz <= z1; iz++) {
    for (let ix = x0; ix <= x1; ix++) {
      if (inMap(ix, iz) && gBlock[iz * N + ix] === CELL.water) return true;
    }
  }
  return false;
}

/** Why cell c can't hold part of faction f's `def`, or ''. Machines need wide ground and fell the trees on it. Factions
 * without territory build anywhere; `anyGround`
 *  skips the own-territory rule (a start nest, a spot a lane is yet to reach). */
function cellWhy(f: number, def: BuildingDef, c: number, anyGround: boolean): string {
  if (c < 0) return why('offMap');
  if (gBlock[c] !== CELL.free && !(wide(def) && gBlock[c] === CELL.tree))
    return BLOCKED_BY[gBlock[c]] ?? why('occupied');
  if (gSite[c] || waveMouth(c) || (def.key === 'nest' && !nestGround(c))) return why('siteHere');
  if (terrData[c] & FOE_TERR[f]) return why('foeTerr');
  if (!def.seed && !anyGround && FACTIONS[f].terr !== 'none' && !holds(terrData, c, f)) return why('outTerr');
  return '';
}

/** Machines, spires and the temples of the horde take more ground than a clearing has, and fell the trees on it. */
export const wide = (def: BuildingDef): boolean => !!(def.mech || def.spire || def.fells);

/** Fells the trees a wide building is about to stand on; round a temple also those that would close its rim. */
export function clearGround(def: BuildingDef, fp: Footprint): void {
  if (!wide(def)) return;
  const rim = Number(!!def.fells);
  const depth = (def.depth ?? def.w) + rim;
  for (let z = -rim; z < depth; z++)
    for (let x = -rim; x < def.w + rim; x++)
      if (inMap(fp.ix0 + x, fp.iz0 + z)) fellTree((fp.iz0 + z) * N + fp.ix0 + x, 0, false, false);
}

/** Why the ground at fp can never take `def` of faction f, or ''; whoever stands there now does not count. */
export function groundWhy(f: number, def: BuildingDef, fp: Footprint, anyGround = false): string {
  for (const c of fp.cells) {
    const w = cellWhy(f, def, c, anyGround);
    if (w) return w;
  }
  if (!flatCells(fp.cells)) return why('notFlat');
  return def.water && !nearWater(fp, def.w) ? why('needWater') : '';
}
/** Why faction f can't place `def` at fp, or ''. */
export function placeCheck(f: number, def: BuildingDef, fp: Footprint, ignoreCost = false, anyGround = false): string {
  const ground = groundWhy(f, def, fp, anyGround);
  if (ground) return ground;
  onSpot.blocked = false;
  onSpot.x = fp.cx;
  onSpot.z = fp.cz;
  onSpot.half = def.w / 2 + BLD_RULES.zombieClear;
  onSpot.depth = (def.depth ?? def.w) / 2 + BLD_RULES.zombieClear;
  zEach(fp.cx, fp.cz, Math.max(onSpot.half, onSpot.depth) * Math.SQRT2, zombieOnSpot);
  if (onSpot.blocked) return why('zombieNear');
  if (!ignoreCost && !canPay(f, def)) return why('noRes');
  return '';
}

/** Anything that can carry `requires`. */
export type Gated = BuildingDef | UnitDef | LevelDef;

const NAME = Object.fromEntries(Object.values(BDEF).map((d) => [d.key, d.name])) as Record<string, string>;

function hasBuilt(f: number, key: string): boolean {
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (b.alive && b.done && b.f === f && b.def.key === key) return true;
  }
  return false;
}

/** Why `def` is locked for faction f (needBld for the first missing building), or '' when every requirement of f
 *  stands. */
export function reqMissing(f: number, def: Gated): string {
  if ('key' in def && (def.key === 'mercenaryCamp' || def.key === 'lordAltar')) return contractNeed(f, def.key);
  if ('mech' in def && def.mech) return mechNeed(f, def);
  if ('spire' in def && def.spire) return spireNeed(f, def);
  const need = def.requires;
  if (!need) return '';
  for (const k of need) if (!hasBuilt(f, k)) return why('needBld', NAME[k]);
  return '';
}

const FOUND_EDGE = 8;

function foundCellCheck(c: number): string {
  if (c < 0) return why('offMap');
  const ix = c % N;
  const iz = (c / N) | 0;
  if (Math.min(ix, iz) < FOUND_EDGE || Math.max(ix, iz) >= N - FOUND_EDGE) return why('nearEdge');
  if (gBlock[c] !== CELL.free && gBlock[c] !== CELL.tree) return BLOCKED_BY[gBlock[c]] ?? why('occupied');
  return gSite[c] || waveMouth(c) ? why('siteHere') : '';
}
/** Why the command centre cannot be founded at (x, z) during open-map base selection, or ''.
 *  Allows flat lowland or highland plateau cells (trees are auto-cleared on founding). */
export function foundBaseCheck(x: number, z: number): string {
  if (G.founded) return why('alreadyFounded');
  const fp = footprint(BDEF.cc, x, z);
  for (const c of fp.cells) {
    const no = foundCellCheck(c);
    if (no) return no;
  }
  if (nearDomain(x, z, DOMAIN_GAP.found)) return why('domainHere');
  return flatCells(fp.cells) ? '' : why('notFlat');
}

/** placeCheck plus the faction's build list and tech requirement (handles pre-founding CC placement cleanly). */
export const buildCheck = (
  f: number,
  def: BuildingDef,
  fp: Footprint,
  ignoreCost = false,
  anyGround = false,
): string => {
  if ((def.key === 'pit' || def.key === 'totem') && !canRaise(f, def.key, fp.cx, fp.cz)) return why('needNest');
  const denied = industryCheck(f, def, fp);
  if (denied) return denied;
  if (!FACTIONS[f].builds.includes(def.key)) return why('notBuilder');
  if (!G.founded) return def.key === 'cc' ? foundBaseCheck(fp.cx, fp.cz) : why('needBase');
  return reqMissing(f, def) || foeNear(f, def, fp) || placeCheck(f, def, fp, ignoreCost, anyGround);
};

/** foeNear: an enemy building stands within def.foeGap m of footprint fp (edge to edge, Chebyshev), else ''. */
function foeNear(f: number, def: BuildingDef, fp: Footprint): string {
  const gap = def.foeGap;
  if (!gap) return '';
  const near = BLD.some(
    (b) =>
      b.alive &&
      isEnemy(f, b.f) &&
      Math.abs(b.x - fp.cx) < gap + (b.def.w + def.w) / 2 &&
      Math.abs(b.z - fp.cz) < gap + ((b.def.depth ?? b.def.w) + (def.depth ?? def.w)) / 2,
  );
  return near ? why('foeNear') : '';
}
function industryCheck(f: number, def: BuildingDef, fp: Footprint) {
  const site = colonySite(def.key);
  if (!site) return '';
  const tech = horde()?.industry.tech;
  if (fp.cells.some(frontReserved)) return why('siteHere');
  if ((site.tech && !tech?.some((k) => k === site.tech)) || (def.key === 'T03' && !tech?.length))
    return why('badMutation');
  if (def.key === 'T04' && !BLD.some((b) => b.alive && b.done && b.f === f && b.def.key.startsWith('S')))
    return why('badMutation');
  return '';
}
