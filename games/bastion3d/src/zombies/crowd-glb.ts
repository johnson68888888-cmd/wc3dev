// Install a textured near variant before warmup. Keep the instanced buffers and original shadow proxy.
import { type Crowd, FIG_PIV } from '@wc3dev/figure';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type * as THREE from 'three/webgpu';
import fattyUrl from '../assets/models/fatty.glb?url';
import walkerUrl from '../assets/models/walker-a.glb?url';
import { ZOMBIE_VIEW } from '../data/view.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { type CrowdMatOpts, crowdMat } from './crowd-mat.ts';
import { FPIV } from './fatty-model.ts';

export async function loadCrowdModels(crowds: Crowd[][]): Promise<void> {
  await Promise.all([
    install(crowds[ZTYPE.walker][0], walkerUrl, {
      piv: FIG_PIV,
      atk: ZT[ZTYPE.walker].atk,
      ns: 7,
      rim: [0.06, 0.1, 0.045],
    }),
    install(crowds[ZTYPE.fat][0], fattyUrl, {
      piv: FPIV,
      atk: ZT[ZTYPE.fat].atk,
      ns: 4,
      rim: [0.06, 0.11, 0.04],
    }),
  ]);
}

async function install(crowd: Crowd, url: string, look: Pick<CrowdMatOpts, 'piv' | 'atk' | 'ns' | 'rim'>) {
  const { scene } = await new GLTFLoader().loadAsync(url);
  const mesh = scene.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  const source = mesh.geometry;
  const atlas = mesh.material.map;
  if (!atlas || !source.index || !source.hasAttribute('_part') || !source.hasAttribute('_blend'))
    throw Error('Missing zombie atlas or crowd rig');
  const geo = crowd.geo;
  geo.deleteAttribute('aSkin');
  geo.deleteAttribute('color');
  for (const key of ['position', 'normal', 'uv']) geo.setAttribute(key, source.getAttribute(key));
  geo.setAttribute('aPart', source.getAttribute('_part'));
  geo.setAttribute('aPart2', source.getAttribute('_blend'));
  geo.setIndex(source.index);
  geo.computeBoundingSphere();
  crowd.mesh.material = crowdMat({
    kind: 'zombie',
    ...look,
    atlas,
    bump: 0.003,
    vary: 0.22,
    flash: ZOMBIE_VIEW.flash,
  });
  mesh.material.dispose();
}
