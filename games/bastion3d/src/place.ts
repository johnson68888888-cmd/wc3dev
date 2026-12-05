// building placement (ghost preview, wall lines, commit) and click selection; driven by controls.ts.

import { V3 } from '@wc3dev/procgeo';
import { PlacementGhost } from '@wc3dev/rts';
import * as THREE from 'three';
import { modelFor } from './building-models.ts';
import { BLD, type Footprint, footprint, placeCheck, sawPreview, wallLine } from './buildings.ts';
import { groundAt, input, toScreen } from './camera.ts';
import { command } from './commands.ts';
import { BDEF, type BuildingDef, type BuildingKey } from './data/buildings.ts';
import { G } from './game-state.ts';
import { cellIdx, gBld, gBlock, HALF, N, terrData } from './grid.ts';
import { showPlaceTip } from './hud/place-tip.tsx';
import { hideTip, msg, refresh } from './hud/state.ts';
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
const ghost = new PlacementGhost(scene, { time: GU.uTime });
const ghostModel = (key: BuildingKey): THREE.Object3D => {
  const g = modelFor(key);
  if (key === 'ballista') {
    const t = modelFor('ballistaTop');
    t.position.y = 1.1;
    g.add(t);
  }
  return g;
};
const rangeRing = new THREE.Mesh(
  new THREE.RingGeometry(0.985, 1, 128).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.6, 0.9, 0.3),
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  }),
);
rangeRing.visible = false;
rangeRing.renderOrder = 4;
scene.add(rangeRing);
export const _gp = new V3();

export function startPlace(key: BuildingKey): void {
  if (!G.started || G.over) return;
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
    input.pointer.y = innerHeight * 0.45;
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

/** Footprints under the cursor (or along the drag line for walls). */
function placeCells(def: BuildingDef): PlaceFootprint[] {
  if (!groundAt(input.pointer.x, input.pointer.y, _gp)) return [];
  if (def.wall && place.drag) {
    const [ax, az] = place.drag;
    const bx = Math.floor(_gp.x + HALF);
    const bz = Math.floor(_gp.z + HALF);
    return wallLine(ax, az, bx, bz).map(([ix, iz]) => ({
      ...footprint(def, ix - HALF + 0.5, iz - HALF + 0.5),
      ok: false,
    }));
  }
  return [{ ...footprint(def, _gp.x, _gp.z), ok: false }];
}
export function placeUpdate(): void {
  if (selPrune(SOL, BLD)) refresh(); // the sim killed or destroyed something selected
  if (!place.key) {
    showSelectedRange();
    return;
  }
  const def: BuildingDef = BDEF[place.key];
  const fps = placeCells(def);
  judge(def, fps);
  place.fps = fps;
  const fp = fps[0];
  if (fp && (def.range || def.key === 'saw')) {
    rangeRing.visible = true;
    rangeRing.position.set(fp.cx, 0.07, fp.cz);
    rangeRing.scale.setScalar(def.range || 9);
  } else rangeRing.visible = false;
  // tooltip next to the cursor
  let buildable = fps.length > 1 ? 0 : -1;
  if (buildable === 0) for (const f of fps) buildable += f.ok ? 1 : 0;
  const trees = def.key === 'saw' && fp ? sawPreview(fp.cx, fp.cz) : -1;
  showPlaceTip(def, buildable, trees, place.reason, input.pointer.x, input.pointer.y);
}

/** Selected tower / ballista: ring at its current range. */
function showSelectedRange(): void {
  const b = sel.b;
  const r = b?.alive && b.done ? (b.st.range ?? 0) : 0;
  rangeRing.visible = r > 0;
  if (!b || r <= 0) return;
  rangeRing.position.set(b.x, 0.07, b.z);
  rangeRing.scale.setScalar(r);
}

/** Checks each footprint (cost adds up along a wall line), sets place.ok / reason and draws the ghosts. */
function judge(def: BuildingDef, fps: PlaceFootprint[]): void {
  const key = def.key as BuildingKey;
  let gold = G.gold;
  let wood = G.wood;
  place.ok = true;
  place.reason = '';
  ghost.begin();
  for (let n = 0; n < fps.length; n++) {
    const fp = fps[n];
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
    if (n < 220) ghostAt(def, key, fp);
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
    const cellOk = gBlock[c] === 0 && (key === 'cc' || !!terrData[c]);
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
  else if (built) Snd.thump(0.2);
  if (built && !def.wall && !input.held('multi')) cancelPlace();
}

/** Selects the soldier nearest to screen point (x, y), else the building there; add toggles into the selection. */
export function clickSelect(x: number, y: number, add: boolean): void {
  let best: Soldier | null = null;
  let bd = 26 * 26;
  for (const s of SOL) {
    if (!s.alive) continue;
    const [sx, sy, sz] = toScreen(s.x, 1, s.z);
    if (sz > 1) continue;
    const d = (sx - x) ** 2 + (sy - y) ** 2;
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  if (best) {
    if (!add) selectNone();
    if (add && sel.units.has(best)) sel.units.delete(best);
    else sel.units.add(best);
    sel.b = null;
    return;
  }
  if (!groundAt(x, y, _gp)) {
    selectNone();
    return;
  }
  const c = cellIdx(_gp.x, _gp.z);
  if (c >= 0 && gBlock[c] === 2) {
    selectNone();
    sel.b = BLD[gBld[c]];
    return;
  }
  if (!add) selectNone();
}
