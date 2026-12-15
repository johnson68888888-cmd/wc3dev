// Building placement: ghost preview, dragged lines and rows, range ring and commit; driven by controls.ts.

import { V3 } from '@wc3dev/procgeo';
import { PlacementGhost } from '@wc3dev/rts';
import * as THREE from 'three/webgpu';
import { PREFS } from '../app/prefs.ts';
import { Snd } from '../audio/sound.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF, type BuildingDef, type BuildingKey } from '../data/buildings.ts';
import { BUILDING_FX, PLACE_VIEW } from '../data/view.ts';
import { refuse } from '../hud/deny.ts';
import { showPlaceTip } from '../hud/place-tip.tsx';
import { buildMenu, msg, refresh, SESSION } from '../hud/state.ts';
import { hideTip } from '../hud/tooltip.tsx';
import { selectNone } from '../input/picking.ts';
import { mainBuilding, sel, selPrune } from '../input/selection.ts';
import { camFocus, groundAt, input } from '../render/camera.ts';
import { hexRgb, pal } from '../render/palette.ts';
import { scene } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { command } from '../sim/commands.ts';
import { HUMAN, holds } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { playerFunds } from '../sim/wallet.ts';
import { SOL } from '../units/units.ts';
import { findRecommendedBase } from '../world/found-base.ts';
import { gBlock, HALF, LAYOUT, N, terrData } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { modelFor } from './building-models.ts';
import { BLD, type Footprint, footprint } from './buildings.ts';
import {
  cellFree,
  commitOutcome,
  countBuildable,
  endsPlacement,
  GROUND_MISS,
  groundCentres,
  judgeFootprints,
  newPreviewKey,
  placeRange,
  previewKey,
  rowKey,
  samePreview,
  selectedRange,
  territoryFadeStep,
} from './place-logic.ts';
import { sawPreview, sawPreviewWood } from './sawmill.ts';
import { buildCheck, reqMissing } from './tech.ts';
import { WALL_MAT, wallGeos } from './wall-models.ts';
/** A footprint of the preview with its verdict (walls: one per segment of the dragged line). */
export type PlaceFootprint = Footprint & { ok: boolean };
export const place = {
  key: null as BuildingKey | null,
  /** drag start cell (ix, iz): walls build the line to the cursor, other buildings a row */
  drag: null as [number, number] | null,
  /** every footprint can be built */
  ok: false,
  reason: '',
  fps: [] as PlaceFootprint[],
};
const RANGE = PLACE_VIEW.range;
const ghost = new PlacementGhost(scene, { time: GU.uTime, ground: groundY });
const ghostModel = (key: BuildingKey): THREE.Object3D => {
  const g = modelFor(key);
  if (key === 'ballista') {
    const t = modelFor('ballistaTop');
    t.position.y = BUILDING_FX.turret.y;
    g.add(t);
  }
  return g;
};
// Pre-attach one model ghost and one instanced wall ghost before warmUp() so first placement never stalls on shader
// compile.
ghost.begin();
ghost.model('cc', () => ghostModel('cc'), 0, 0, true);
ghost.inst('wall', wallGeos.wall, WALL_MAT.wall, 0, 0, true);
ghost.end();
ghost.hide();
// one-instance InstancedMesh: shares the unit selection rings' shader (no pipeline of its own)
const rangeRing = new THREE.InstancedMesh(
  new THREE.RingGeometry(RANGE.inner, 1, 128).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(...RANGE.color),
    transparent: true,
    opacity: RANGE.opacity,
    depthWrite: false,
  }),
  1,
);
rangeRing.visible = false;
rangeRing.renderOrder = 4;
scene.add(rangeRing);
export const _gp = new V3();

export function startPlace(key: BuildingKey): void {
  if (!SESSION.started || G.over) return;
  if (!G.founded && key !== 'cc') {
    refuse('needBase');
    return;
  }
  const req = reqMissing(HUMAN, BDEF[key]);
  if (req) {
    refuse(req);
    return;
  }
  buildMenu.value = false;
  if (place.key === key) {
    cancelPlace();
    return;
  }
  place.key = key;
  place.drag = null;
  lastKey.key = null;
  selectNone();
  refresh();
}
export function cancelPlace(): void {
  place.key = null;
  lastKey.key = null;
  place.drag = null;
  ghost.hide();
  rangeRing.visible = false;
  hideTip();
  refresh();
}

// last judged preview inputs (a still frame skips placeCells / judge) and its saw-tree count for the tip
let lastKey = newPreviewKey();
let curKey = newPreviewKey();
let tipTrees = -1;
let tipWood = 0;
const fpPool: PlaceFootprint[] = [];
/** Appends the pooled footprint of `def` at (x, z) to place.fps. */
function addFootprint(def: BuildingDef, x: number, z: number): void {
  const n = place.fps.length;
  fpPool[n] ??= { ix0: 0, iz0: 0, cells: [], cx: 0, cz: 0, ok: false };
  const fp = fpPool[n];
  footprint(def, x, z, fp);
  fp.ok = false;
  place.fps.push(fp);
}
// the building being previewed, for the per-footprint callbacks below (module-level so the frame allocates no closures)
let current: BuildingDef = BDEF.house;
const emitFootprint = (x: number, z: number): void => addFootprint(current, x, z);
const checkFootprint = (fp: PlaceFootprint): string => buildCheck(HUMAN, current, fp, true);
const ghostFootprint = (fp: PlaceFootprint, i: number): void => ghostAt(current, current.key, fp, i);
const makeGhost = (): THREE.Object3D => ghostModel(current.key);
/**
 * place.fps = footprints under the ground point `_gp` (none off the ground), or along the drag
 * (walls: a line, others: a row); reuses pooled objects.
 */
function placeCells(def: BuildingDef, hit: boolean): void {
  place.fps.length = 0;
  current = def;
  groundCentres(hit, def, _gp.x, _gp.z, def.key === 'cc' ? null : place.drag, HALF, emitFootprint);
}
/** Per frame: fades the ground's territory overlay in while placing a building, out otherwise. */
export function territoryFade(dt: number): void {
  const show = GU.uShowTerr;
  show.value = territoryFadeStep(show.value, !!place.key, dt);
}

let prunedStep = -1;
let paletteSeen: typeof PREFS.palette | null = null;
/** The ghost's ok / bad glow follows the colour-vision palette; a change redraws the preview. */
function syncPalette(): void {
  if (paletteSeen === PREFS.palette) return;
  paletteSeen = PREFS.palette;
  const p = pal();
  const ok = hexRgb(p.placeOk);
  const bad = hexRgb(p.placeBad);
  ghost.setColors(
    [ok[0] * PLACE_VIEW.okGain, ok[1] * PLACE_VIEW.okGain, ok[2] * PLACE_VIEW.okGain],
    [bad[0] * PLACE_VIEW.badGain, bad[1] * PLACE_VIEW.badGain, bad[2] * PLACE_VIEW.badGain],
  );
  lastKey.key = null;
}
/** Per frame and after input: prunes the selection, then shows the placement preview or the selected range. */
export function placeUpdate(): void {
  syncPalette();
  // selection goes stale only when the sim steps (a new / loaded game changes the step too)
  if (G.step !== prunedStep) {
    prunedStep = G.step;
    if (selPrune(SOL, BLD)) refresh(); // the sim killed or destroyed something selected
  }
  if (!place.key) {
    showSelectedRange();
    return;
  }
  const def: BuildingDef = BDEF[place.key];
  const hit = groundAt(input.pointer.x, input.pointer.y, _gp);
  const gx = hit ? _gp.x : GROUND_MISS;
  const gz = hit ? _gp.z : GROUND_MISS;
  previewKey(curKey, place.key, gx, gz, place.drag, LAYOUT, playerFunds());
  if (!samePreview(curKey, lastKey)) {
    const t = lastKey;
    lastKey = curKey;
    curKey = t;
    placeCells(def, !!hit);
    judge(def);
    const fp = place.fps[0];
    const reach = placeRange(def);
    if (fp && reach) {
      rangeRing.visible = true;
      rangeRing.position.set(fp.cx, groundY(fp.cx, fp.cz) + RANGE.y, fp.cz);
      rangeRing.scale.setScalar(reach);
    } else rangeRing.visible = false;
    tipTrees = def.key === 'saw' && fp ? Math.min(sawPreview(fp.cx, fp.cz), BLD_RULES.sawTrees) : -1;
    tipWood = tipTrees >= 0 && fp ? sawPreviewWood(fp.cx, fp.cz) : 0;
  }
  // every frame: the tip follows the pointer even while the verdict stands
  showPlaceTip(def, countBuildable(place.fps), tipTrees, tipWood, place.reason, input.pointer.x, input.pointer.y);
}

/** Selected tower / ballista: ring at its current range. */
function showSelectedRange(): void {
  const b = mainBuilding();
  const r = selectedRange(b);
  rangeRing.visible = r > 0;
  if (!b || r <= 0) return;
  rangeRing.position.set(b.x, groundY(b.x, b.z) + RANGE.y, b.z);
  rangeRing.scale.setScalar(r);
}

/** Checks each footprint (cost adds up along a dragged line or row), sets place.ok / reason and draws the ghosts. */
function judge(def: BuildingDef): void {
  current = def;
  ghost.begin();
  place.reason = judgeFootprints(place.fps, def, wallet(HUMAN), checkFootprint, ghostFootprint);
  place.ok = !place.reason;
  ghost.end();
}

/** Ghost of footprint `i` of the preview. */
function ghostAt(def: BuildingDef, key: BuildingKey, fp: PlaceFootprint, i: number): void {
  if (def.wall) {
    const wall = key as keyof typeof wallGeos;
    ghost.inst(key, wallGeos[wall], WALL_MAT[wall], fp.cx, fp.cz, fp.ok);
  } else ghost.model(rowKey(key, i), makeGhost, fp.cx, fp.cz, fp.ok);
  // per-cell footprint: red where this cell itself is blocked, else the verdict of the whole placement
  for (const c of fp.cells) {
    if (c < 0) continue;
    const cellOk = cellFree(gBlock[c], holds(terrData, c, HUMAN), key);
    ghost.cell((c % N) - HALF + 0.5, Math.floor(c / N) - HALF + 0.5, 1, cellOk && fp.ok);
  }
}
/** Founds the starting command centre at (x, z), focuses camera, selects CC and begins the match. */
function commitFoundBase(x: number, z: number): boolean {
  const err = command({ t: 'foundBase', x, z });
  if (err) {
    refuse(err);
    return false;
  }
  Snd.thump(PLACE_VIEW.thump);
  cancelPlace();
  const cc = BLD.find((b) => b.alive && b.def.key === 'cc');
  if (cc) {
    sel.bs.clear();
    sel.bs.add(cc);
    camFocus(cc.x, cc.z);
  }
  refresh();
  const mins = +(G.rules.firstWave / 60).toFixed(1);
  msg(`基地落成！建造民居和伐木场发展经济，第一波尸潮 ${mins} 分钟后到来`, 'good');
  return true;
}

/** One-click quick base founding at a strong recommended spot (prefers highland plateau). */
export function quickFoundBase(): void {
  if (G.founded || G.over) return;
  const [x, z] = findRecommendedBase();
  commitFoundBase(x, z);
}

/** Builds the current preview (all valid wall segments) and ends the wall drag. */
export function commitPlace(): void {
  placeUpdate();
  placeCommit();
  place.drag = null;
}
function placeCommit(): void {
  if (!place.key) return;
  const key = place.key;
  if (key === 'cc' && !G.founded) {
    const fp = place.fps[0];
    if (fp) commitFoundBase(fp.cx, fp.cz);
    return;
  }
  const def: BuildingDef = BDEF[key];
  const results = place.fps.map((fp) => command({ t: 'build', key, x: fp.cx, z: fp.cz }));
  const { built, why } = commitOutcome(results);
  if (!built && why) refuse(why);
  else if (built) Snd.thump(PLACE_VIEW.thump);
  if (endsPlacement(built, !!def.wall, input.held('multi'))) cancelPlace();
}
