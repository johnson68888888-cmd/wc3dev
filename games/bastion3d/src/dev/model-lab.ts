// Runs only in the model-lab build. Keep previews in the normal match renderer.
import { Mesh } from 'three/webgpu';
import { PREFS } from '../app/prefs.ts';
import { startGame } from '../app/session.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { LAB_ROWS } from '../data/model-lab.ts';
import { SESSION } from '../hud/state.ts';
import { sel } from '../input/selection.ts';
import { prop } from '../render/prop.ts';
import { scale, scene } from '../render/render.ts';
import { command } from '../sim/commands.ts';
import { groundY } from '../world/heights.ts';
import { engage, placeExhibits } from './model-lab-fixture.ts';
import { labControls } from './model-lab-view.ts';

async function reset(siege?: number) {
  await startGame(1, { ...DEFAULT_MAP, trees: 'sparse', fog: 'off' });
  command({ t: 'deputy', on: false });
  SESSION.speed = 0;
  sel.units.clear();
  sel.bs.clear();
  sel.z = null;
  placeExhibits(siege);
}
export async function openLab(): Promise<void> {
  PREFS.hints = false;
  PREFS.gearGlow = true;
  PREFS.lootMin = 0;
  scale.pinStep({ ratio: 1, detail: 0 });
  await reset();
  for (const row of LAB_ROWS)
    row.items.forEach((key, i) => {
      const x = row.x + (i - (row.items.length - 1) / 2) * row.spacing;
      const round = key === 'siegeStone' || key === 'acidGlob';
      const { geo, mat } = prop(key, round ? 0.78 : row.size, true);
      const mesh = new Mesh(geo, mat);
      mesh.rotation.y = -Math.PI / 2;
      mesh.position.set(x, groundY(x, row.z), row.z);
      scene.add(mesh);
    });
  // Let the live scene instantiate its capture rings before exposing the controls.
  requestAnimationFrame(() => requestAnimationFrame(() => labControls(reset, engage)));
}
