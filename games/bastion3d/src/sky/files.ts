// The sky forge's models: all of them for the lab page, and for a map with its halls those that it needs.
import { modelLoader } from '@wc3dev/render';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import * as T from 'three/webgpu';
import { menuTurn } from '../app/engine-bridge.ts';
import { coarseTwins } from '../caldera/canyon-lod.ts';
import type { SkyId } from '../data/sky-lab.ts';
import { isUnit, type UnitId } from '../data/sky-units.ts';
import { SKY_KEY } from '../data/sky-wild.ts';
import { registerPortrait } from '../render/portrait-studio.ts';
import { renderer } from '../render/render.ts';
import { loadRelics } from './relics.ts';

const files = import.meta.glob<string>('../assets/sky/*.glb', { eager: true, query: '?url', import: 'default' });
const lods = import.meta.glob<string>('../assets/sky/*.lod', { eager: true, query: '?url', import: 'default' });
type Model = Awaited<ReturnType<ReturnType<typeof modelLoader>['load']>>;
const ready = new Map<string, Model>();

/** The panels' live portrait, facing the studio's camera as every other rig does. */
function bust(id: UnitId, { scene, animations }: Model): void {
  const turned = new T.Group();
  const body = clone(scene);
  body.rotation.y = -Math.PI / 2;
  turned.add(body);
  registerPortrait(SKY_KEY[id], turned, animations);
}
export const hasSky = (id: SkyId): boolean => ready.has(id);
export function skyModel(id: SkyId): Model {
  const m = ready.get(id);
  if (!m) throw Error(`Model ${id} is not loaded`);
  return m;
}
const FILES = new Map(Object.entries(files).map(([file, url]) => [file.slice(file.lastIndexOf('/') + 1, -4), url]));
let relics: Promise<unknown> | undefined;
/** Fetches and decodes `ids` once, before the page or the match opens. */
export async function loadSky(ids: readonly string[] = [...FILES.keys()]): Promise<void> {
  const missing = ids.filter((id) => !ready.has(id));
  if (!missing.length) return;
  const loader = modelLoader(async () => renderer, menuTurn);
  const all = missing.map(async (id) => {
    const url = FILES.get(id);
    if (!url) throw Error(`No file for ${id}`);
    const model = await loader.load(url);
    if (isUnit(id)) bust(id, model);
    model.scene.traverse((o) => {
      if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = true;
    });
    await coarseTwins(model.scene, id, lods[`../assets/sky/${id}.lod`]);
    ready.set(id, model);
  });
  // the loader closes once everything has been asked of it
  relics ??= loadRelics(loader);
  await Promise.all([...all, relics, loader.done()]);
}
