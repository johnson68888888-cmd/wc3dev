// Split the Tripo meshes in their local axle frames, preserving detail indices and the shadow proxy.
import type { ModelPart } from '@wc3dev/render';
import type { BufferGeometry } from 'three/webgpu';
import { catapultMount, FIRE_SCALE } from '../data/shots.ts';
import { buildingGeometry, type DetailLevels } from './building-lod.ts';

export const siegeKeys = ['catapult', 'catapult2'].flatMap((k) => [`${k}Bed`, `${k}Frame`, `${k}Arm`, `${k}Load`]);
function part(x: number, y: number, z: number, fire: boolean) {
  if (y < (fire ? 0.72 : 1.09)) return 0;
  if (fire && z < -0.79 && y > 2.12) return 3;
  const arm = fire
    ? z < -0.12 && y > 1.05 && (y > 1.63 || Math.abs(y + z - 0.85) < 0.22)
    : y > 2.32 && (z < 0.3 || Math.abs(x) < 0.29);
  return arm ? 2 : 1;
}
export function splitEngine(
  models: Map<string, ModelPart[]>,
  key: string,
  source: BufferGeometry,
  lod: DetailLevels,
  mat: ModelPart['mat'],
): void {
  const fire = key === 'catapult2';
  const g = source.clone();
  if (fire) g.rotateY(Math.PI / 2);
  const pos = g.getAttribute('position');
  function groups(indices: ArrayLike<number>) {
    const sets: number[][] = [[], [], [], []];
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i];
      const b = indices[i + 1];
      const c = indices[i + 2];
      const axis = (k: number) => (pos.getComponent(a, k) + pos.getComponent(b, k) + pos.getComponent(c, k)) / 3;
      sets[part(axis(0), axis(1), axis(2), fire)].push(a, b, c);
    }
    return sets.map((set) => Uint32Array.from(set));
  }
  const hi = groups(g.getIndex()?.array ?? []);
  const low = groups(lod.low);
  const shadow = groups(lod.shadow);
  const mount = catapultMount(fire);
  for (const [i, name] of ['Bed', 'Frame', 'Arm', 'Load'].entries()) {
    if (!hi[i].length) continue;
    const geo = g.clone().setIndex(Array.from(hi[i]));
    if (fire) geo.scale(FIRE_SCALE, FIRE_SCALE, FIRE_SCALE);
    if (i >= 2) geo.translate(0, -mount.y, -mount.z);
    models.set(key + name, [{ ...buildingGeometry(geo, { low: low[i], shadow: shadow[i] }), mat }]);
  }
}
