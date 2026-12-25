// The arcane court's models: figures, their weapons, halls and towers.
import { modelLoader } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { menuTurn } from '../app/engine-bridge.ts';
import { coarseTwins } from '../caldera/canyon-lod.ts';
import { isMage } from '../data/arcane.ts';
import { ARCANE_KEY, guardOfMage } from '../data/arcane-wild.ts';
import { registerTurned } from '../render/portrait-studio.ts';
import { renderer } from '../render/render.ts';
import { loadRelics } from '../sky/relics.ts';

const files = import.meta.glob<string>('../assets/arcane/*.glb', { eager: true, query: '?url', import: 'default' });
const lods = import.meta.glob<string>('../assets/arcane/*.lod', { eager: true, query: '?url', import: 'default' });
type Model = Awaited<ReturnType<ReturnType<typeof modelLoader>['load']>>;
const ready = new Map<string, Model>();
export function arcaneModel(id: string): Model {
  const m = ready.get(id);
  if (!m) throw Error(`Model ${id} is not loaded`);
  return m;
}
const nameOf = (file: string): string => file.slice(file.lastIndexOf('/') + 1, -4);
/** Fetches and decodes once whatever `wants` names, before the page or the map opens. */
export async function loadArcane(wants: (id: string) => boolean = () => true): Promise<void> {
  if (ready.size) return;
  const loader = modelLoader(async () => renderer, menuTurn);
  const own = Object.entries(files).filter(([file]) => wants(nameOf(file)));
  const all = own.map(async ([file, url]) => {
    const id = nameOf(file);
    const model = await loader.load(url);
    if (isMage(id)) registerTurned(ARCANE_KEY[guardOfMage(id)], model);
    model.scene.traverse((o) => {
      if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = true;
    });
    await coarseTwins(model.scene, id, lods[`../assets/arcane/${id}.lod`]);
    ready.set(id, model);
  });
  const relics = loadRelics(loader);
  await Promise.all([...all, relics, loader.done()]);
}
/** The one mesh of a piece that stands still, with its painted material. */
export function arcanePiece(id: string): { geo: T.BufferGeometry; mat: T.MeshStandardMaterial } {
  let found: T.Mesh | undefined;
  arcaneModel(id).scene.traverse((o) => {
    if (o instanceof T.Mesh && o.layers.isEnabled(0)) found ??= o;
  });
  if (!found) throw Error(`${id} has no mesh`);
  arcaneModel(id).scene.updateMatrixWorld(true);
  return { geo: found.geometry.clone().applyMatrix4(found.matrixWorld), mat: found.material as T.MeshStandardMaterial };
}
