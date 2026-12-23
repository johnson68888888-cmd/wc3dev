// Building placement decisions without three / DOM: footprint centres along a drag, affordability, ghost keys, ranges.

import { line4 } from '@wc3dev/rts/sim';
import { CITY } from '../data/ai.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import type { BuildingDef, BuildingKey } from '../data/buildings.ts';
import { isMech } from '../data/sky-grid.ts';
import { PLACE_VIEW } from '../data/view.ts';
import { t } from '../i18n/t.ts';
import { why } from '../sim/reason.ts';
import { CELL } from '../world/grid.ts';

/** Longest wall line, in cells. */
const WALL_LINE_MAX = 200;
const lineCells = new Int32Array(WALL_LINE_MAX * 2);

/** Centre of cell (ix, iz) in world coordinates, map of `half * 2` cells. */
export function cellCentre(i: number, half: number): number {
  return i - half + 0.5;
}

/** Non-wall drag: footprints side by side from the start cell along the longer axis toward the cursor cell. */
function rowCentres(w: number, a: readonly [number, number], bx: number, bz: number, half: number, emit: Emit): void {
  const alongX = Math.abs(bx - a[0]) >= Math.abs(bz - a[1]);
  const len = alongX ? bx - a[0] : bz - a[1];
  const n = Math.min(Math.floor(Math.abs(len) / w) + 1, PLACE_VIEW.rowMax);
  const step = Math.sign(len) * w;
  const x = cellCentre(a[0], half);
  const z = cellCentre(a[1], half);
  for (let k = 0; k < n; k++) emit(alongX ? x + k * step : x, alongX ? z : z + k * step);
}

type Emit = (x: number, z: number) => void;

/** Ground coordinate fed to the preview key while the pointer is off the ground (differs from every real position). */
export const GROUND_MISS = -1e9;

/** Like placeCentres, but emits nothing when the pointer missed the ground (the preview then hides). */
export function groundCentres(
  hit: boolean,
  def: Pick<BuildingDef, 'w' | 'wall'>,
  gx: number,
  gz: number,
  drag: readonly [number, number] | null,
  half: number,
  emit: Emit,
): void {
  if (hit) placeCentres(def, gx, gz, drag, half, emit);
}

/** Footprint centres under the ground point (gx, gz), or along the drag from `drag` (walls: a line, others: a row). */
export function placeCentres(
  def: Pick<BuildingDef, 'w' | 'wall'>,
  gx: number,
  gz: number,
  drag: readonly [number, number] | null,
  half: number,
  emit: Emit,
): void {
  const bx = Math.floor(gx + half);
  const bz = Math.floor(gz + half);
  if (!drag || (drag[0] === bx && drag[1] === bz)) emit(gx, gz);
  else if (def.wall) {
    const n = line4(drag[0], drag[1], bx, bz, lineCells);
    for (let k = 0; k < n; k++) emit(cellCentre(lineCells[2 * k], half), cellCentre(lineCells[2 * k + 1], half));
  } else rowCentres(def.w, drag, bx, bz, half, emit);
}

/** Buildable footprints of a dragged line or row, or -1 for a single footprint. */
export function countBuildable(fps: readonly { ok: boolean }[]): number {
  if (fps.length <= 1) return -1;
  let n = 0;
  for (const f of fps) n += f.ok ? 1 : 0;
  return n;
}

/** Judges each footprint in order (cost adds up along a dragged line or row): sets `fp.ok`, calls `each(fp, i)` and
 *  returns the first reason a footprint cannot be built ('' when all can). `check` gives a footprint's own verdict. */
export function judgeFootprints<F extends { ok: boolean }>(
  fps: readonly F[],
  cost: { gold: number; wood: number },
  funds: { gold: number; wood: number },
  check: (fp: F) => string,
  each: (fp: F, i: number) => void,
): string {
  let gold = funds.gold;
  let wood = funds.wood;
  let reason = '';
  for (let i = 0; i < fps.length; i++) {
    const fp = fps[i];
    let r = check(fp);
    if (!r && (gold < cost.gold || wood < cost.wood)) r = why('noRes');
    else if (!r) {
      gold -= cost.gold;
      wood -= cost.wood;
    }
    reason ||= r;
    fp.ok = !r;
    each(fp, i);
  }
  return reason;
}

/** Everything the placement verdict and ghost depend on; compared field by field so a still frame allocates nothing. */
export type PreviewKey = {
  key: BuildingKey | null;
  gx: number;
  gz: number;
  dx: number;
  dz: number;
  ver: number;
  terrVer: number;
  gold: number;
  wood: number;
  popCap: number;
  step: number;
};
export const newPreviewKey = (): PreviewKey => ({
  key: null,
  gx: 0,
  gz: 0,
  dx: 0,
  dz: 0,
  ver: 0,
  terrVer: 0,
  gold: 0,
  wood: 0,
  popCap: 0,
  step: 0,
});

/** Fills `out` with the preview inputs: pointer ground position in half cells (footprints snap at cell or cell-centre
 *  borders), drag start, layout versions, whole gold / wood, pop cap, and the sim step (zombies near the spot and
 *  finished tech buildings change the verdict without touching the layout). */
export function previewKey(
  out: PreviewKey,
  key: BuildingKey | null,
  gx: number,
  gz: number,
  drag: readonly [number, number] | null,
  layout: { ver: number; terrVer: number },
  funds: { gold: number; wood: number; popCap: number; step: number },
): PreviewKey {
  out.key = key;
  out.gx = Math.floor(gx * 2);
  out.gz = Math.floor(gz * 2);
  out.dx = drag ? drag[0] : -1;
  out.dz = drag ? drag[1] : -1;
  out.ver = layout.ver;
  out.terrVer = layout.terrVer;
  out.gold = Math.floor(funds.gold);
  out.wood = Math.floor(funds.wood);
  out.popCap = funds.popCap;
  out.step = funds.step;
  return out;
}

export function samePreview(a: PreviewKey, b: PreviewKey): boolean {
  return (
    a.key === b.key &&
    a.gx === b.gx &&
    a.gz === b.gz &&
    a.dx === b.dx &&
    a.dz === b.dz &&
    a.ver === b.ver &&
    a.terrVer === b.terrVer &&
    a.gold === b.gold &&
    a.wood === b.wood &&
    a.popCap === b.popCap &&
    a.step === b.step
  );
}

/** Ghost model cache keys of a dragged row: one cached ghost per building and position in the row. */
const rowKeys = new Map<BuildingKey, string[]>();
export function rowKey(key: BuildingKey, i: number): string {
  let keys = rowKeys.get(key);
  if (!keys) {
    keys = Array.from({ length: PLACE_VIEW.rowMax + CITY.maxPlans }, (_, n) => `${key}#${n}`);
    rowKeys.set(key, keys);
  }
  return keys[i];
}

/** A footprint cell shows green: free ground inside the builder's territory (`held`), trees too for a machine; the
 *  camp centre may clear trees anywhere flat. */
export function cellFree(block: number, held: boolean, key: BuildingKey): boolean {
  const open = block === CELL.free || (block === CELL.tree && (key === 'cc' || isMech(key)));
  return open && (held || key === 'cc');
}

/** Placement tip line of a sawmill spot: claimable trees, the wood they hold (negative = infinite) and tick yield. */
export function sawTipText(trees: number, wood: number, rate: number, tick: number): string {
  const stock = wood < 0 ? t`储量无限` : t`共 ${wood} 木`;
  return t`可用树木 ${trees} 棵，${stock} → 每 ${tick} 秒 +${rate} 木`;
}

/** Radius, m, of the range ring shown while placing: weapon range, sawmill reach, CC territory, else 0. */
export function placeRange(def: Pick<BuildingDef, 'key' | 'range'> & { terr?: number }): number {
  return def.range || (def.key === 'saw' ? BLD_RULES.sawReach : def.key === 'cc' ? (def.terr ?? 0) : 0);
}

/** Radius of the ring around a selected building: weapon range or sawmill harvest reach once built, else 0. */
export function selectedRange(
  b:
    | { alive: boolean; done: boolean; def?: { key: string }; st: { range?: number; sawReach?: number } }
    | null
    | undefined,
): number {
  if (!b?.alive || !b.done) return 0;
  if (b.st.range) return b.st.range;
  return b.def?.key === 'saw' ? (b.st.sawReach ?? BLD_RULES.sawReach) : 0;
}

/** Next value of the territory overlay fade: eases toward 1 while placing, 0 otherwise. */
export function territoryFadeStep(show: number, placing: boolean, dt: number): number {
  return show + ((placing ? 1 : 0) - show) * Math.min(1, dt * PLACE_VIEW.terrFade);
}

/** Outcome of the build commands of a placement: how many went through and the first refusal. */
export function commitOutcome(results: readonly (string | null | undefined)[]): { built: number; why: string } {
  let built = 0;
  let first = '';
  for (const r of results) {
    if (r) first ||= r;
    else built++;
  }
  return { built, why: first };
}

/** After a commit the placement ends, except for walls and while the multi key is held. */
export function endsPlacement(built: number, wall: boolean, multiHeld: boolean): boolean {
  return built > 0 && !wall && !multiHeld;
}
