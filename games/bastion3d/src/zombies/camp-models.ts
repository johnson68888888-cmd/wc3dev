// Tripo camp markers leave room for the guards. Cleared and occupied slots share one mesh per tier.
import { MeshStandardNodeMaterial } from 'three/webgpu';
import { CAMP_LOOK } from '../data/view.ts';
import { prop } from '../render/prop.ts';

export const CAMP_MODELS = [
  { name: 'campfire', size: 1.75, z: CAMP_LOOK.flame.z },
  { name: 'campTotem', size: 3, z: -0.95 },
  { name: 'campAltar', size: 3.6, z: -1.65 },
].map(({ name, size, z }) => {
  const { geo, mat } = prop(name, size, true);
  geo.rotateY(-Math.PI / 2).translate(0, 0, z);
  function variant(lit: boolean) {
    const surface = new MeshStandardNodeMaterial({
      map: mat.map,
      roughness: 0.85,
      color: lit ? 0xffffff : 0x85838c,
      emissive: lit ? 0x361609 : 0,
    });
    return { key: name + (lit ? '-lit' : '-dark'), parts: [{ geo, mat: surface }] };
  }
  return { lit: variant(true), dark: variant(false) };
});
