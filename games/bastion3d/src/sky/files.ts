// The sky forge's models. Only its lab page asks for them so far.
import { modelLoader } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { menuTurn } from '../app/engine-bridge.ts';
import { coarseTwins } from '../caldera/canyon-lod.ts';
import type { SkyId } from '../data/sky-lab.ts';
import { renderer } from '../render/render.ts';
import { loadRelics } from './relics.ts';

const files = import.meta.glob<string>('../assets/sky/*.glb', { eager: true, query: '?url', import: 'default' });
const lods = import.meta.glob<string>('../assets/sky/*.lod', { eager: true, query: '?url', import: 'default' });
type Model = Awaited<ReturnType<ReturnType<typeof modelLoader>['load']>>;
const ready = new Map<string, Model>();

export function skyModel(id: SkyId): Model {
  const m = ready.get(id);
  if (!m) throw Error(`Model ${id} is not loaded`);
  return m;
}
/** Fetches and decodes everything once, before the page opens. */
export async function loadSky(): Promise<void> {
  if (ready.size) return;
  const loader = modelLoader(async () => renderer, menuTurn);
  const all = Object.entries(files).map(async ([file, url]) => {
    const id = file.slice(file.lastIndexOf('/') + 1, -4);
    const model = await loader.load(url);
    model.scene.traverse((o) => {
      if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = true;
    });
    await coarseTwins(model.scene, id, lods[`../assets/sky/${id}.lod`]);
    ready.set(id, model);
  });
  // the loader closes once everything has been asked of it
  const relics = loadRelics(loader);
  await Promise.all([...all, relics, loader.done()]);
}
