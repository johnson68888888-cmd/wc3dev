// building placement (ghost preview, wall lines, commit) and click selection; driven by controls.ts.

import { V3 } from '@wc3dev/procgeo';
import { PlacementGhost } from '@wc3dev/rts';
import { line4 } from '@wc3dev/rts/sim';
import * as THREE from 'three/webgpu';
import { modelFor } from './building-models.ts';
import { BLD, type Building, type Footprint, footprint, placeCheck, sawPreview } from './buildings.ts';
import { groundAt, input, toScreen } from './camera.ts';
import { command } from './commands.ts';
import { BDEF, BLD_RULES, type BuildingDef, type BuildingKey } from './data/buildings.ts';
import { BUILDING_FX, PLACE_VIEW } from './data/view.ts';
import { G } from './game-state.ts';
import { CELL, cellIdx, gBld, gBlock, HALF, N, terrData } from './grid.ts';
import { showPlaceTip } from './hud/place-tip.tsx';
import { hideTip, msg, refresh, SESSION } from './hud/state.ts';
import { scene } from './render.ts';
import { sel, selPrune } from './selection.ts';
import { Snd } from './sound.ts';
import { GU } from './uniforms.ts';
import { SOL, type Soldier } from './units.ts';
import { WALL_MAT, wallGeos } from './wall-models.ts';
/** A footprint of the preview with its verdict (walls: one per segment of the dragged line). */
export type PlaceFootprint = Footprint & { ok: boolean };
export const place = {
  key: null as BuildingKey | null,
  /** wall line start cell (ix, iz) while dragging */
  drag: null as [number, number] | null,
  /** every footprint can be built */
  ok: false,
  reason: '',
  fps: [] as PlaceFootprint[],
};
const RANGE = PLACE_VIEW.range;
const ghost = new PlacementGhost(scene, { time: GU.uTime });
const ghostModel = (key: BuildingKey): THREE.Object3D => {
  const g = modelFor(key);
  if (key === 'ballista') {
    const t = modelFor('ballistaTop');
    t.position.y = BUILDING_FX.turret.y;
    g.add(t);
  }
  return g;
};
const rangeRing = new THREE.Mesh(
  new THREE.RingGeometry(RANGE.inner, 1, 128).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(...RANGE.color),
    transparent: true,
    opacity: RANGE.opacity,
    depthWrite: false,
  }),
);
rangeRing.visible = false;
rangeRing.renderOrder = 4;
scene.add(rangeRing);
export const _gp = new V3();

export function startPlace(key: BuildingKey): void {
  if (!SESSION.started || G.over) return;
  if (place.key === key) {
    cancelPlace();
    return;
  }
  place.key = key;
  place.drag = null;
  selectNone();
  if (input.pointer.touch) {
    // touch: preview starts mid-screen
    input.pointer.x = innerWidth / 2;
    input.pointer.y = innerHeight * PLACE_VIEW.touchY;
  }
}
export function cancelPlace(): void {
  place.key = null;
  place.drag = null;
  ghost.hide();
  rangeRing.visible = false;
  hideTip();
}
export function selectNone(): void {
  sel.units.clear();
  sel.b = null;
  refresh();
}

const fpPool: PlaceFootprint[] = [];
/** Longest wall line, in cells. */
const WALL_LINE_MAX = 200;
const lineCells = new Int32Array(WALL_LINE_MAX * 2);
/** Appends the pooled footprint of `def` at (x, z) to place.fps. */
function addFootprint(def: BuildingDef, x: number, z: number): void {
  const n = place.fps.length;
  fpPool[n] ??= { ix0: 0, iz0: 0, cells: [], cx: 0, cz: 0, ok: false };
  const fp = fpPool[n];
  footprint(def, x, z, fp);
  fp.ok = false;
  place.fps.push(fp);
}
/** place.fps = footprints under the cursor (or along the drag line for walls); reuses pooled objects. */
function placeCells(def: BuildingDef): void {
  place.fps.length = 0;
  if (!groundAt(input.pointer.x, input.pointer.y, _gp)) return;
  if (!def.wall || !place.drag) {
    addFootprint(def, _gp.x, _gp.z);
    return;
  }
  const [ax, az] = place.drag;
  const n = line4(ax, az, Math.floor(_gp.x + HALF), Math.floor(_gp.z + HALF), lineCells);
  for (let k = 0; k < n; k++) addFootprint(def, lineCells[2 * k] - HALF + 0.5, lineCells[2 * k + 1] - HALF + 0.5);
}
/** Per frame: fades the ground's territory overlay in while placing a building, out otherwise. */
export function territoryFade(dt: number): void {
  const show = GU.uShowTerr;
  show.value += ((place.key ? 1 : 0) - show.value) * Math.min(1, dt * PLACE_VIEW.terrFade);
}
/** Buildable segments of a wall line, or -1 for a single footprint. */
export function buildableCount(): number {
  const fps = place.fps;
  if (fps.length <= 1) return -1;
  let n = 0;
  for (const f of fps) n += f.ok ? 1 : 0;
  return n;
}
/** Per frame and after input: prunes the selection, then shows the placement preview or the selected range. */
export function placeUpdate(): void {
  if (selPrune(SOL, BLD)) refresh(); // the sim killed or destroyed something selected
  if (!place.key) {
    showSelectedRange();
    return;
  }
  const def: BuildingDef = BDEF[place.key];
  placeCells(def);
  judge(def, place.fps);
  const fp = place.fps[0];
  if (fp && (def.range || def.key === 'saw')) {
    rangeRing.visible = true;
    rangeRing.position.set(fp.cx, RANGE.y, fp.cz);
    rangeRing.scale.setScalar(def.range || BLD_RULES.sawReach);
  } else rangeRing.visible = false;
  const trees = def.key === 'saw' && fp ? sawPreview(fp.cx, fp.cz) : -1;
  showPlaceTip(def, buildableCount(), trees, place.reason, input.pointer.x, input.pointer.y);
}

/** Selected tower / ballista: ring at its current range. */
function showSelectedRange(): void {
  const b = sel.b;
  const r = b?.alive && b.done ? (b.st.range ?? 0) : 0;
  rangeRing.visible = r > 0;
  if (!b || r <= 0) return;
  rangeRing.position.set(b.x, RANGE.y, b.z);
  rangeRing.scale.setScalar(r);
}

/** Checks each footprint (cost adds up along a wall line), sets place.ok / reason and draws the ghosts. */
function judge(def: BuildingDef, fps: PlaceFootprint[]): void {
  const key = def.key;
  let gold = G.gold;
  let wood = G.wood;
  place.ok = true;
  place.reason = '';
  ghost.begin();
  for (const fp of fps) {
    let r = placeCheck(def, fp, true);
    if (!r && (gold < def.gold || wood < def.wood)) r = '资源不足';
    else if (!r) {
      gold -= def.gold;
      wood -= def.wood;
    }
    if (r) {
      place.ok = false;
      place.reason ||= r;
    }
    fp.ok = !r;
    ghostAt(def, key, fp);
  }
  ghost.end();
}

function ghostAt(def: BuildingDef, key: BuildingKey, fp: PlaceFootprint): void {
  if (def.wall) {
    const wall = key as keyof typeof wallGeos;
    ghost.inst(key, wallGeos[wall], WALL_MAT[wall], fp.cx, fp.cz, fp.ok);
  } else ghost.model(key, () => ghostModel(key), fp.cx, fp.cz, fp.ok);
  // per-cell footprint: red where this cell itself is blocked, else the verdict of the whole placement
  for (const c of fp.cells) {
    if (c < 0) continue;
    const cellOk = gBlock[c] === CELL.free && (key === 'cc' || !!terrData[c]);
    ghost.cell((c % N) - HALF + 0.5, Math.floor(c / N) - HALF + 0.5, 1, cellOk && fp.ok);
  }
}
/** Builds the current preview (all valid wall segments) and ends the wall drag. */
export function commitPlace(): void {
  placeUpdate();
  placeCommit();
  place.drag = null;
}
export function placeCommit(): void {
  if (!place.key) return;
  const key = place.key;
  const def: BuildingDef = BDEF[key];
  const fps = place.fps;
  let built = 0;
  let why = '';
  for (const fp of fps) {
    const r = command({ t: 'build', key, x: fp.cx, z: fp.cz });
    if (r) {
      why = why || r;
      continue;
    }
    built++;
  }
  if (!built && why) msg(why);
  else if (built) Snd.thump(PLACE_VIEW.thump);
  if (built && !def.wall && !input.held('multi')) cancelPlace();
}

/** Live soldier drawn nearest to screen point (x, y), within `PLACE_VIEW.pickPx`. */
function soldierAt(x: number, y: number): Soldier | null {
  let best: Soldier | null = null;
  let bd = PLACE_VIEW.pickPx ** 2;
  for (const s of SOL) {
    if (!s.alive) continue;
    const [sx, sy, sz] = toScreen(s.x, 1, s.z);
    const d = (sx - x) ** 2 + (sy - y) ** 2;
    if (sz <= 1 && d < bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

/** Building on the ground under screen point (x, y). */
function buildingAt(x: number, y: number): Building | null {
  const c = groundAt(x, y, _gp) ? cellIdx(_gp.x, _gp.z) : -1;
  return c >= 0 && gBlock[c] === CELL.building ? BLD[gBld[c]] : null;
}

/** Selects the soldier nearest to screen point (x, y), else the building there; add toggles into the selection. */
export function clickSelect(x: number, y: number, add: boolean): void {
  const s = soldierAt(x, y);
  const b = s ? null : buildingAt(x, y);
  if (!add || b) selectNone();
  if (b) sel.b = b;
  if (!s) return;
  if (add && sel.units.has(s)) sel.units.delete(s);
  else sel.units.add(s);
  sel.b = null;
}
