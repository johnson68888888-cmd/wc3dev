// The lab pages of models on their stands: the canyon, the thornwood, and what lies about the map.
import { hideInstance } from '@wc3dev/render';
import { Mesh } from 'three/webgpu';
import { compileShaders, drawOnly } from '../app/shader-stage.ts';
import { CANYON_VIEW } from '../data/canyon-lab.ts';
import { type Exhibit, LAB_ROWS, type ModelPage, shelvesOf } from '../data/model-lab.ts';
import { THORNWOOD_VIEW } from '../data/thornwood-lab.ts';
import { selectNone } from '../input/picking.ts';
import { prop } from '../render/prop.ts';
import { scene } from '../render/render.ts';
import { standing } from '../trees/tree-fall.ts';
import { groundY } from '../world/heights.ts';
import { canyonStage } from './canyon-stage.ts';
import { LAB_MAP } from './drill-fixture.ts';
import { freshGround } from './ground-fixture.ts';
import type { Visit } from './lab-visit.ts';
import { placeExhibits } from './model-lab-fixture.ts';
import { ModelView } from './model-lab-view.ts';

const STAGE_R = 44;
/** The neutral stands: open country cut out of the woods. */
const STAGE = { x0: -56, x1: 26, z0: 24, z1: 64 };
/** Whether the tree stands on exhibit `a` or in the camera's way to it. */
function hides(t: { x: number; z: number }, a: Exhibit): boolean {
  if (!('site' in a || 'building' in a)) return false;
  const [r, , yaw, pitch] = a.frame;
  const back = r * Math.cos(pitch) + 3;
  const [dx, dz] = [t.x - a.x, t.z - a.z];
  const along = Math.min(back, Math.max(0, dx * Math.sin(yaw) + dz * Math.cos(yaw)));
  return Math.hypot(dx - along * Math.sin(yaw), dz - along * Math.cos(yaw)) < 5;
}
function samples(): Mesh[] {
  return LAB_ROWS.flatMap((row) =>
    row.items.map((key, i) => {
      const x = row.x + (i - (row.items.length - 1) / 2) * row.spacing;
      const round = key === 'siegeStone' || key === 'acidGlob';
      const { geo, mat } = prop(key, round ? 0.78 : row.size, true);
      const mesh = new Mesh(geo, mat);
      mesh.rotation.y = -Math.PI / 2;
      mesh.position.set(x, groundY(x, row.z), row.z);
      return mesh;
    }),
  );
}
const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));

export async function openModels(page: ModelPage): Promise<Visit> {
  const wild = page === 'wild';
  const items = shelvesOf(page).flatMap((s) => s.items);
  const view = page === 'canyon' ? { id: 'canyon', ...CANYON_VIEW } : { id: 'grove', ...THORNWOOD_VIEW };
  const covers = (t: { x: number; z: number }) =>
    wild ? items.some((a) => hides(t, a)) : t.x > STAGE.x0 && t.x < STAGE.x1 && t.z > STAGE.z0 && t.z < STAGE.z1;
  const reset = async () => {
    await freshGround(LAB_MAP, wild ? undefined : ({ id: view.id, x: view.x, z: view.z, r: STAGE_R } as never));
    selectNone();
    placeExhibits(wild ? items : []);
    // the sites are put in after the map was made, so what hides them goes from the picture only
    for (const t of standing.values()) if (covers(t)) for (const cell of t.cells) hideInstance(cell, t.id);
  };
  await reset();
  const small = wild ? samples() : [];
  if (small.length) scene.add(...small);
  const stage = await canyonStage(items);
  // without this the first cast of each skill stalls
  await compileShaders(drawOnly(stage.group), frame);
  const lab = new ModelView(page, reset, stage);
  let fresh = true;
  return {
    async enter() {
      if (!fresh) await reset();
      fresh = false;
      for (const s of small) s.visible = true;
      lab.enter();
    },
    leave() {
      for (const s of small) s.visible = false;
      lab.leave();
    },
    turn: () => lab.open(),
    step: (dt) => lab.step(dt),
  };
}
