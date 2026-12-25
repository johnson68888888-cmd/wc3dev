// Building placement: ghost preview, dragged lines and rows, range ring and commit; driven by controls.ts.

import { V3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { planCheck } from '../ai/blueprint.ts';
import { Snd } from '../audio/sound.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF, type BuildingDef, type BuildingKey } from '../data/buildings.ts';
import { oriented } from '../data/footprint.ts';
import { firstWaveSeconds } from '../data/rules.ts';
import { PLACE_VIEW } from '../data/view.ts';
import { refuse } from '../hud/deny.ts';
import { showPlaceTip } from '../hud/place-tip.tsx';
import { buildMenu, msg, refresh, SESSION } from '../hud/state.ts';
import { hideTip } from '../hud/tooltip.tsx';
import { t } from '../i18n/t.ts';
import { selectNone } from '../input/picking.ts';
import { mainBuilding, sel, selPrune } from '../input/selection.ts';
import { camFocus, groundAt, input } from '../render/camera.ts';
import { scene } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { playerFunds } from '../sim/wallet.ts';
import { SOL } from '../units/units.ts';
import { findRecommendedBase } from '../world/found-base.ts';
import { HALF, LAYOUT } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { BLD, type Footprint, footprint } from './buildings.ts';
import { gateAxis } from './gate.ts';
import { beginGhosts, endGhosts, ghostAt, ghostsChanged } from './place-ghost.ts';
import {
  commitOutcome,
  countBuildable,
  endsPlacement,
  GROUND_MISS,
  groundCentres,
  judgeFootprints,
  newPreviewKey,
  placeRange,
  previewKey,
  samePreview,
  selectedRange,
  territoryFadeStep,
} from './place-logic.ts';
import { RangeBand } from './range-band.ts';
import { sawPreview, sawPreviewWood } from './sawmill.ts';
import { buildCheck, reqMissing } from './tech.ts';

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
const freePlan = { gold: 0, wood: 0 };
const RANGE = PLACE_VIEW.range;
const band = new RangeBand(RANGE.width);
// one-instance InstancedMesh: shares the unit selection rings' shader (no pipeline of its own)
const rangeRing = new THREE.InstancedMesh(
  band.geo,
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
function showRange(x: number, z: number, r: number): void {
  band.lay(x, z, r);
  rangeRing.visible = true;
  rangeRing.position.set(x, groundY(x, z) + RANGE.y, z);
  rangeRing.scale.set(r, 1, r);
}
export const _gp = new V3();

export function startPlace(key: BuildingKey): void {
  if (!SESSION.started || G.over) return;
  if (!G.founded && key !== 'cc') {
    refuse('needBase');
    return;
  }
  const req = buildMenu.value !== 'blueprint' && reqMissing(HUMAN, BDEF[key]);
  if (req) {
    refuse(req);
    return;
  }
  if (buildMenu.value !== 'blueprint') buildMenu.value = false;
  if (place.key === key) {
    cancelPlace();
    return;
  }
  place.key = key;
  place.drag = null;
  lastKey.key = null;
  if (buildMenu.value !== 'blueprint') selectNone();
  refresh();
}
export function cancelPlace(): void {
  place.key = null;
  lastKey.key = null;
  place.drag = null;
  beginGhosts();
  endGhosts();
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
const checkFootprint = (fp: PlaceFootprint): string =>
  buildMenu.value === 'blueprint' ? planCheck(current.key, fp) : buildCheck(HUMAN, current, fp, true);
const ghostFootprint = (fp: PlaceFootprint, i: number): void =>
  ghostAt(current, fp, i, buildMenu.value === 'blueprint');
/**
 * place.fps = footprints under the ground point `_gp` (none off the ground), or along the drag
 * (walls: a line, others: a row); reuses pooled objects.
 */
function placeCells(def: BuildingDef, hit: boolean): void {
  place.fps.length = 0;
  current = def;
  if (hit && def.depth) {
    const vertical = buildMenu.value !== 'blueprint' && gateAxis(_gp.x, _gp.z, place.drag);
    current = oriented(def.key, vertical);
    addFootprint(current, _gp.x, _gp.z);
    return;
  }
  groundCentres(hit, def, _gp.x, _gp.z, def.key === 'cc' ? null : place.drag, HALF, emitFootprint);
}
/** Per frame: fades the ground's territory overlay in while placing a building, out otherwise. */
export function territoryFade(dt: number): void {
  const show = GU.uShowTerr;
  show.value = territoryFadeStep(show.value, !!place.key, dt);
}

let prunedStep = -1;
/** Per frame and after input: prunes the selection, then shows the placement preview or the selected range. */
export function placeUpdate(): void {
  const redraw = ghostsChanged();
  // selection goes stale only when the sim steps (a new / loaded game changes the step too)
  if (G.step !== prunedStep) {
    prunedStep = G.step;
    if (selPrune(SOL, BLD)) refresh(); // the sim killed or destroyed something selected
  }
  if (place.key && G.over) cancelPlace();
  if (!place.key) {
    if (redraw) {
      beginGhosts();
      endGhosts();
    }
    showSelectedRange();
    return;
  }
  const def: BuildingDef = BDEF[place.key];
  const hit = groundAt(input.pointer.x, input.pointer.y, _gp);
  const gx = hit ? _gp.x : GROUND_MISS;
  const gz = hit ? _gp.z : GROUND_MISS;
  previewKey(curKey, place.key, gx, gz, place.drag, LAYOUT, playerFunds());
  if (redraw || !samePreview(curKey, lastKey)) {
    const t = lastKey;
    lastKey = curKey;
    curKey = t;
    placeCells(def, !!hit);
    judge(current);
    previewInfo(def);
  }
  // every frame: the tip follows the pointer even while the verdict stands
  showPlaceTip(def, countBuildable(place.fps), tipTrees, tipWood, place.reason, input.pointer.x, input.pointer.y);
}

function previewInfo(def: BuildingDef): void {
  const fp = place.fps[0];
  const reach = placeRange(def);
  if (fp && reach) showRange(fp.cx, fp.cz, reach);
  else rangeRing.visible = false;
  tipTrees =
    buildMenu.value !== 'blueprint' && def.key === 'saw' && fp
      ? Math.min(sawPreview(fp.cx, fp.cz), BLD_RULES.sawTrees)
      : -1;
  tipWood = tipTrees >= 0 && fp ? sawPreviewWood(fp.cx, fp.cz) : 0;
}

/** Selected tower / ballista: ring at its current range. */
function showSelectedRange(): void {
  const b = mainBuilding();
  const r = selectedRange(b);
  if (b && r > 0) showRange(b.x, b.z, r);
  else rangeRing.visible = false;
}

/** Checks each footprint (cost adds up along a dragged line or row), sets place.ok / reason and draws the ghosts. */
function judge(def: BuildingDef): void {
  current = def;
  beginGhosts();
  place.reason = judgeFootprints(
    place.fps,
    buildMenu.value === 'blueprint' ? freePlan : def,
    wallet(HUMAN),
    checkFootprint,
    ghostFootprint,
  );
  place.ok = !place.reason;
  endGhosts();
}

/** Founds the starting command centre at (x, z), focuses camera, selects CC and begins the match. */
function commitFoundBase(x: number, z: number): boolean {
  const err = command({ t: 'foundBase', x, z });
  if (err) {
    refuse(err);
    return false;
  }
  Snd.build(true);
  cancelPlace();
  const cc = BLD.find((b) => b.alive && b.def.key === 'cc');
  if (cc) {
    sel.bs.clear();
    sel.bs.add(cc);
    camFocus(cc.x, cc.z);
  }
  refresh();
  const mins = +(firstWaveSeconds(G.rules) / 60).toFixed(1);
  msg(t`基地落成！建造民居和伐木场发展经济，第一波尸潮 ${mins} 分钟后到来`, 'good');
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
  const results = place.fps.map((fp) =>
    command(
      buildMenu.value === 'blueprint'
        ? { t: 'blueprint', op: 'add', key, x: fp.cx, z: fp.cz }
        : { t: 'build', key, x: fp.cx, z: fp.cz, vertical: !!current.depth && current.w < current.depth },
    ),
  );
  const { built, why } = commitOutcome(results);
  if (!built && why) refuse(why);
  else if (built) Snd.build(false);
  if (endsPlacement(built, !!def.wall && !def.depth, input.held('multi'))) cancelPlace();
}
