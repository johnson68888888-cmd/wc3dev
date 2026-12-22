// Fetch each packed model once, when its wave or outpost first needs it.
import * as T from 'three/webgpu';
import { NO_DRAW } from '../app/env.ts';
import effects from './effects.mjs';
import { legionFile } from './files.ts';

type Model = Awaited<ReturnType<typeof legionFile>>;
const ready = new Map<string, Model>();
const loading = new Set<string>();
export function hostAsset(id: string): Model | undefined {
  if (NO_DRAW) return;
  if (!loading.has(id)) {
    loading.add(id);
    void legionFile(id)
      .then((data) => {
        data.scene.traverse((x) => {
          if (!(x instanceof T.Mesh)) return;
          x.castShadow = x.receiveShadow = true;
          x.material = effects.surface(id, x.material);
        });
        ready.set(id, data);
      })
      .catch((error) => {
        console.error('Horde model', id, error);
      });
  }
  return ready.get(id);
}
