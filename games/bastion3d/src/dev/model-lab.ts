// Runs only in the model-lab build. Keep previews in the normal match renderer.
import { PREFS } from '../app/prefs.ts';
import { startGame } from '../app/session.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { SESSION } from '../hud/state.ts';
import { sel } from '../input/selection.ts';
import { scale } from '../render/render.ts';
import { command } from '../sim/commands.ts';
import { engage, placeExhibits } from './model-lab-fixture.ts';
import { labControls } from './model-lab-view.ts';

async function reset() {
  await startGame(1, { ...DEFAULT_MAP, trees: 'sparse', fog: 'off' });
  command({ t: 'deputy', on: false });
  SESSION.speed = 0;
  sel.units.clear();
  sel.bs.clear();
  sel.z = null;
  placeExhibits();
}
export async function openLab(): Promise<void> {
  PREFS.hints = false;
  scale.pinStep({ ratio: 1, detail: 0 });
  await reset();
  // Let the live scene instantiate its capture rings before exposing the controls.
  requestAnimationFrame(() => requestAnimationFrame(() => labControls(reset, engage)));
}
