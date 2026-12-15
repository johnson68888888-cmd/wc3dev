// Near common fatty only. Reuse the instanced crowd and its original low-detail shadow proxy.
import type { Crowd } from '@wc3dev/figure';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type * as THREE from 'three/webgpu';
import url from '../assets/models/fatty.glb?url';
import { ZOMBIE_VIEW } from '../data/view.ts';
import { ZT, ZTYPE } from '../data/zombies.ts';
import { crowdMat } from './crowd-mat.ts';
import { FPIV } from './fatty-model.ts';

export async function installFatty(crowd: Crowd): Promise<void> {
  const { scene } = await new GLTFLoader().loadAsync(url);
  const mesh = scene.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  const source = mesh.geometry;
  const atlas = mesh.material.map;
  if (!atlas || !source.index || !source.hasAttribute('_part') || !source.hasAttribute('_blend'))
    throw Error('Missing fatty atlas or crowd rig');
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
    piv: FPIV,
    atk: ZT[ZTYPE.fat].atk,
    atlas,
    ns: 4,
    bump: 0.003,
    vary: 0.22,
    rim: [0.06, 0.11, 0.04],
    flash: ZOMBIE_VIEW.flash,
  });
  mesh.material.dispose();
}
