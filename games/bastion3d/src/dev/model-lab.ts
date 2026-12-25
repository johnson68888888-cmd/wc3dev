// Runs only in the model-lab build. Keep previews in the normal match renderer.
import { hideInstance } from '@wc3dev/render';
import { Mesh } from 'three/webgpu';
import { PREFS } from '../app/prefs.ts';
import { startGame } from '../app/session.ts';
import { compileShaders, drawOnly } from '../app/shader-stage.ts';
import { LAB_PAGE } from '../data/lab-pages.ts';
import { EXHIBITS, type Exhibit, LAB_ROWS } from '../data/model-lab.ts';
import { SESSION } from '../hud/state.ts';
import { sel } from '../input/selection.ts';
import { prop } from '../render/prop.ts';
import { scene, setGfx } from '../render/render.ts';
import { command } from '../sim/commands.ts';
import { standing } from '../trees/tree-fall.ts';
import { groundY } from '../world/heights.ts';
import { openArcane } from './arcane/arcane-lab.ts';
import { openCalamity } from './calamity/calamity-lab.ts';
import { canyonStage } from './canyon-stage.ts';
import { LAB_MAP } from './drill-fixture.ts';
import { openDrill } from './drill-lab.ts';
import { engage, layGround, placeExhibits } from './model-lab-fixture.ts';
import { inCanyon, initialExhibit, labControls } from './model-lab-view.ts';
import { openSky } from './sky/sky-lab.ts';
import { openTide } from './tide/tide-lab.ts';

const samples: Mesh[] = [];
/** Whether the tree stands on exhibit `a` or in the camera's way to it. */
function hides(t: { x: number; z: number }, a: Exhibit): boolean {
  if (!('site' in a || 'building' in a)) return false;
  const [r, , yaw, pitch] = a.frame;
  const back = r * Math.cos(pitch) + 3;
  const [dx, dz] = [t.x - a.x, t.z - a.z];
  const along = Math.min(back, Math.max(0, dx * Math.sin(yaw) + dz * Math.cos(yaw)));
  return Math.hypot(dx - along * Math.sin(yaw), dz - along * Math.cos(yaw)) < 5;
}
const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
async function reset(siege?: number, canyon = false) {
  const ready = startGame(1, LAB_MAP);
  layGround();
  await ready;
  command({ t: 'deputy', on: false });
  SESSION.speed = 0;
  sel.units.clear();
  sel.bs.clear();
  sel.z = null;
  placeExhibits(siege, canyon);
  for (const sample of samples) sample.visible = siege === undefined && !canyon;
  // The lab inserts sites after map generation, so clear their sightlines in the preview only.
  for (const t of standing.values())
    if (
      (canyon && t.x > -56 && t.x < 26 && t.z > 24 && t.z < 64) ||
      (Math.abs(t.x) < 26 && t.z > 10 && t.z < 36) ||
      (siege !== undefined && Math.abs(t.z - EXHIBITS[siege].z) < 6 && Math.abs(t.x - EXHIBITS[siege].x) < 16) ||
      EXHIBITS.some((a) => hides(t, a))
    )
      for (const cell of t.cells) hideInstance(cell, t.id);
}
export async function openLab(): Promise<(dt: number) => void> {
  PREFS.hints = false;
  PREFS.gearGlow = true;
  PREFS.lootMin = 0;
  setGfx('ultra');
  if (LAB_PAGE === 'heroes' || LAB_PAGE === 'legion') return openDrill(LAB_PAGE);
  if (LAB_PAGE === 'tide') return openTide();
  if (LAB_PAGE === 'sky') return openSky();
  if (LAB_PAGE === 'arcane') return openArcane();
  if (LAB_PAGE === 'calamity') return openCalamity();
  const canyon = inCanyon(initialExhibit);
  await reset(undefined, canyon);
  for (const row of LAB_ROWS)
    row.items.forEach((key, i) => {
      const x = row.x + (i - (row.items.length - 1) / 2) * row.spacing;
      const round = key === 'siegeStone' || key === 'acidGlob';
      const { geo, mat } = prop(key, round ? 0.78 : row.size, true);
      const mesh = new Mesh(geo, mat);
      mesh.rotation.y = -Math.PI / 2;
      mesh.position.set(x, groundY(x, row.z), row.z);
      mesh.visible = !canyon;
      samples.push(mesh);
      scene.add(mesh);
    });
  // Let the live scene instantiate the landmarks before exposing the controls.
  const stage = await canyonStage();
  await frame();
  await frame();
  // The match compiled its shaders before the stands existed: without this the first cast of each skill stalls.
  await compileShaders(drawOnly(stage.group), frame);
  return labControls(reset, engage, stage);
}
