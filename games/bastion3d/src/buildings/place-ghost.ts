// Pending plans and the live preview share the same prewarmed models, wall batches and footprint overlay.
import { PlacementGhost } from '@wc3dev/rts';
import type * as THREE from 'three/webgpu';
import { playerDeputy } from '../ai/control-state.ts';
import type { Deputy } from '../ai/faction-state.ts';
import { PREFS } from '../app/prefs.ts';
import { spireFront } from '../arcane/spire-roll.ts';
import { spireModel } from '../arcane/spire-view.ts';
import { CITY } from '../data/ai.ts';
import { BDEF, type BuildingDef, type BuildingKey } from '../data/buildings.ts';
import { BUILDING_FX, PLACE_VIEW } from '../data/view.ts';
import { hexRgb, pal } from '../render/palette.ts';
import { scene } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { HUMAN, holds } from '../sim/faction.ts';
import { mechModel } from '../sky/mech-view.ts';
import { gBlock, HALF, N, terrData } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { modelFor } from './building-models.ts';
import type { Footprint } from './buildings.ts';
import { cellFree, rowKey } from './place-logic.ts';
import { WALL_MAT, wallGeos } from './wall-models.ts';

const ghost = new PlacementGhost(scene, { time: GU.uTime, ground: groundY, maxCells: CITY.maxPlans + 400 });
const ghostModel = (key: BuildingKey): THREE.Object3D => {
  const { mech, spire }: BuildingDef = BDEF[key];
  const g = (mech && mechModel(mech.id)) || (spire && spireModel(spire.id)) || modelFor(key);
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

let paletteSeen: typeof PREFS.palette | null = null;
/** The ghost's ok / bad glow follows the colour-vision palette; a change redraws the preview. */
function paletteChanged(): boolean {
  if (paletteSeen === PREFS.palette) return false;
  paletteSeen = PREFS.palette;
  const p = pal();
  const ok = hexRgb(p.placeOk);
  const bad = hexRgb(p.placeBad);
  ghost.setColors(
    [ok[0] * PLACE_VIEW.okGain, ok[1] * PLACE_VIEW.okGain, ok[2] * PLACE_VIEW.okGain],
    [bad[0] * PLACE_VIEW.badGain, bad[1] * PLACE_VIEW.badGain, bad[2] * PLACE_VIEW.badGain],
  );
  return true;
}

const shown: Deputy['plans'] = [];
const totals: Partial<Record<BuildingKey, number>> = {};
let key: BuildingKey = 'wall';
const makeGhost = (): THREE.Object3D => ghostModel(key);

export function ghostsChanged(): boolean {
  const plans = playerDeputy().plans;
  if (paletteChanged() || plans.length !== shown.length) return true;
  for (let i = 0; i < plans.length; i++) if (plans[i] !== shown[i]) return true;
  return false;
}

export function beginGhosts(): void {
  ghost.begin();
  const plans = playerDeputy().plans;
  for (let i = 0; i < shown.length; i++) totals[shown[i].key] = 0;
  shown.length = plans.length;
  for (let i = 0; i < plans.length; i++) {
    const p = plans[i];
    shown[i] = p;
    key = p.key;
    const def: BuildingDef = BDEF[key];
    if (key === 'gate') {
      const n = totals[key] ?? 0;
      ghost.model(rowKey(key, n), makeGhost, p.x, p.z, true);
      totals[key] = n + 1;
      for (let j = -1; j <= 1; j++) ghost.cell(p.x + j, p.z, 1, true);
      continue;
    }
    if (def.wall) {
      const wall = key as keyof typeof wallGeos;
      ghost.inst(key, wallGeos[wall], WALL_MAT[wall], p.x, p.z, true);
    } else {
      const n = totals[key] ?? 0;
      ghost.model(rowKey(key, n), makeGhost, p.x, p.z, true);
      totals[key] = n + 1;
    }
    ghost.cell(p.x, p.z, def.w, true);
  }
}
export function endGhosts(): void {
  ghost.end();
}
/** Ghost of footprint `i` of the preview. */
export function ghostAt(def: BuildingDef, fp: Footprint & { ok: boolean }, i: number, plan: boolean): void {
  key = def.key;
  if (key === 'gate') {
    ghost.model(rowKey(key, (totals[key] ?? 0) + i), makeGhost, fp.cx, fp.cz, fp.ok, def.w === 1 ? Math.PI / 2 : 0);
  } else if (def.wall) {
    const wall = key as keyof typeof wallGeos;
    ghost.inst(key, wallGeos[wall], WALL_MAT[wall], fp.cx, fp.cz, fp.ok);
  } else {
    const yaw = def.spire ? spireFront(fp.cx, fp.cz) : 0;
    ghost.model(rowKey(key, (totals[key] ?? 0) + i), makeGhost, fp.cx, fp.cz, fp.ok, yaw);
  }
  // per-cell footprint: red where this cell itself is blocked, else the verdict of the whole placement
  for (const c of fp.cells) {
    if (c < 0) continue;
    const cellOk = plan || cellFree(gBlock[c], holds(terrData, c, HUMAN), key);
    ghost.cell((c % N) - HALF + 0.5, Math.floor(c / N) - HALF + 0.5, 1, cellOk && fp.ok);
  }
}
