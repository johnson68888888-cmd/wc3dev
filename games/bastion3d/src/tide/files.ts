// The sunken court's models: fetched for the lab page, and for a map with its landmarks (match-view.ts).
import { modelLoader } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { menuTurn } from '../app/engine-bridge.ts';
import { coarseTwins } from '../caldera/canyon-lod.ts';
import { COURT_KEY, isCourt } from '../data/court-wild.ts';
import { registerTurned } from '../render/portrait-studio.ts';
import { renderer } from '../render/render.ts';

const files = import.meta.glob<string>('../assets/tide/*.glb', { eager: true, query: '?url', import: 'default' });
const lods = import.meta.glob<string>('../assets/tide/*.lod', { eager: true, query: '?url', import: 'default' });
type Model = Awaited<ReturnType<ReturnType<typeof modelLoader>['load']>>;
const ready = new Map<string, Model>();

export function tideModel(id: string): Model {
  const m = ready.get(id);
  if (!m) throw Error(`Model ${id} is not loaded`);
  return m;
}
/** Fetches and decodes everything once, before the page opens. */
export async function loadTide(): Promise<void> {
  if (ready.size) return;
  const loader = modelLoader(async () => renderer, menuTurn);
  const all = Object.entries(files).map(async ([file, url]) => {
    const id = file.slice(file.lastIndexOf('/') + 1, -4);
    const model = await loader.load(url);
    if (isCourt(id)) registerTurned(COURT_KEY[id], model);
    model.scene.traverse((o) => {
      if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = true;
    });
    await coarseTwins(model.scene, id, lods[`../assets/tide/${id}.lod`]);
    ready.set(id, model);
  });
  await Promise.all([...all, loader.done()]);
}
