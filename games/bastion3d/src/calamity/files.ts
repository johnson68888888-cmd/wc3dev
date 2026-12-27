// The calamities' models, fetched when their test page or a match (match-view.ts) asks for them.
import { modelLoader } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { menuTurn } from '../app/engine-bridge.ts';
import { coarseTwins } from '../caldera/canyon-lod.ts';
import { FIEND_KEY, isFiend } from '../data/calamity-wild.ts';
import { hasPortrait } from '../data/portraits.ts';
import type { Model } from '../legion/puppet.ts';
import { registerTurned } from '../render/portrait-studio.ts';
import { renderer } from '../render/render.ts';
import { loadRelics } from '../sky/relics.ts';
import { loadBloodSolids } from './blood-solids.ts';

const files = import.meta.glob<string>('../assets/calamity/*.glb', { eager: true, query: '?url', import: 'default' });
const lods = import.meta.glob<string>('../assets/calamity/*.lod', { eager: true, query: '?url', import: 'default' });
const ready = new Map<string, Model>();

export function calamityModel(id: string): Model {
  const m = ready.get(id);
  if (!m) throw Error(`Model ${id} is not loaded`);
  return m;
}
/** Fetches and decodes everything once. */
export async function loadCalamities(): Promise<void> {
  if (ready.size) return;
  const loader = modelLoader(async () => renderer, menuTurn);
  const all = Object.entries(files).map(async ([file, url]) => {
    const id = file.slice(file.lastIndexOf('/') + 1, -4);
    const model = await loader.load(url);
    const key = isFiend(id) ? FIEND_KEY[id] : '';
    if (hasPortrait(key)) registerTurned(key, model);
    model.scene.traverse((o) => {
      if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = true;
    });
    await coarseTwins(model.scene, id, lods[`../assets/calamity/${id}.lod`], isFiend(id) && id !== 'coffin');
    ready.set(id, model);
  });
  await Promise.all([...all, loadRelics(loader), loadBloodSolids(loader), loader.done()]);
}
