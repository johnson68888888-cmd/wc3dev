// Fetch each packed model once, when its wave or outpost first needs it.
import { markLate } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { NO_DRAW } from '../app/env.ts';
import { buildingDetail, buildingGeometry, decodeLevels } from '../buildings/building-lod.ts';
import { coarseTwins } from '../caldera/canyon-lod.ts';
import { DUTY } from '../data/duty.ts';
import { hasPortrait } from '../data/portraits.ts';
import { loadLod } from '../render/figure-lod.ts';
import { lodFile } from '../render/gltf.ts';
import { detail } from '../render/render.ts';
import { relicIds } from './birth.ts';
import effects from './effects.mjs';
import { legionFile } from './files.ts';
import forts from './forts.mjs';
import ritual from './ritual.mjs';
import works from './works.mjs';

const levels = import.meta.glob<string>('../assets/legion/*.lod', { eager: true, query: '?url', import: 'default' });

type Model = Awaited<ReturnType<typeof legionFile>>;
const ready = new Map<string, Model>();
const loading = new Set<string>();
/** The panel's live portrait, taken before the surface is changed. The studio needs a page: fetched only here. */
async function frame(id: string, data: Model): Promise<void> {
  if (hasPortrait(id)) (await import('../render/portrait-studio.ts')).registerTurned(id, data);
}
export function hostAsset(id: string): Model | undefined {
  if (NO_DRAW) return;
  if (!loading.has(id)) {
    loading.add(id);
    void legionFile(id)
      .then(async (data) => {
        await frame(id, data);
        markLate(data.scene);
        if (relicIds.has(id)) {
          const mesh = data.scene.getObjectByProperty('isMesh', true) as T.Mesh;
          const low = await loadLod(levels[`../assets/legion/${id}.lod`], mesh.geometry.attributes.position.count);
          ritual.prepare(data.scene, id, low);
          buildingDetail(detail);
          ready.set(id, data);
          return;
        }
        const lod =
          works.includes(id) || forts.includes(id)
            ? await decodeLevels(await lodFile(levels[`../assets/legion/${id}.lod`]))
            : undefined;
        if (lod && forts.includes(id)) {
          forts.prepare(data.scene, id, lod);
          buildingDetail(detail);
          ready.set(id, data);
          return;
        }
        data.scene.traverse((x) => {
          if (!(x instanceof T.Mesh)) return;
          x.castShadow = x.receiveShadow = true;
          if (lod) {
            works.prepare(x, id, lod.low);
            buildingGeometry(x.geometry, lod);
            buildingDetail(detail);
            return;
          }
          x.material = effects.surface(id, x.material);
        });
        if (id in DUTY) await coarseTwins(data.scene, id, levels[`../assets/legion/${id}.lod`]);
        ready.set(id, data);
      })
      .catch((error) => {
        console.error('Horde model', id, error);
      });
  }
  return ready.get(id);
}
