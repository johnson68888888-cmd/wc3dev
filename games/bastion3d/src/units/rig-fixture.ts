// Load the shipped animation rig in Node without decoding its textures.
import { readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { type AnimationClip, type Group, MeshBasicMaterial } from 'three/webgpu';
export async function loadTestRig(name: string): Promise<{ scene: Group; animations: AnimationClip[] }> {
  const file = readFileSync(new URL(`../assets/models/${name}.glb`, import.meta.url));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(() => ({ name: 'geometry-only', loadMaterial: async () => new MeshBasicMaterial() }));
  const { scene, animations } = await loader.parseAsync(Uint8Array.from(file).buffer, '');
  scene.updateMatrixWorld(true);
  return { scene, animations };
}
