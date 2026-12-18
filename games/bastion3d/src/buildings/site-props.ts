// Gate pennants deform once per frame for the entire instance batch, with their masts fixed.

import type { ModelInstances, ModelPart, ModelSlot } from '@wc3dev/render';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { HORDE_ART } from '../data/horde-art.ts';
import type { Flame } from '../fire/flames.ts';
import { prop } from '../render/prop.ts';
import type { SiteView } from './site-view.ts';

export function siteProp(name: string, size: number): ModelPart {
  const { geo, mat } = prop(name, size, true);

  return {
    geo,
    mat: new THREE.MeshStandardNodeMaterial({
      map: mat.map,
      roughness: 0.78,
      emissive: name === 'growthPod' ? 0x310507 : 0,
    }),
  };
}
let flutter: ((time: number) => void) | undefined;
export function gateFlags(): ModelPart[] {
  if (!BUILDING_ASSETS) return [];
  const { geo, mat } = siteProp('gateBanner', 1.12);
  const flags = mergeGeometries(
    [-1.13, 1.13].map((x) =>
      geo
        .clone()
        .rotateY(-Math.PI / 2)
        .translate(x, 2.09, 0),
    ),
  );
  const pos = flags.getAttribute('position') as THREE.BufferAttribute;
  pos.setUsage(THREE.DynamicDrawUsage);
  const rest = pos.clone();
  let last = -1;
  flutter = (time) => {
    if (time === last) return;
    last = time;
    for (let i = 0; i < pos.count; i++) {
      const x = rest.getX(i);
      const height = rest.getY(i) - 2.09;
      const wave = Math.sin(time * 4 + x * 7 + height * 2);
      pos.setZ(i, rest.getZ(i) + wave * Math.max(0, height - 0.58) * 0.088);
    }
    pos.needsUpdate = true;
  };
  return [{ geo: flags, mat }];
}
export function waveFlags(time: number): void {
  flutter?.(time);
}

export interface BuildingView {
  key: string;
  group: THREE.Group;
  batch: ModelInstances;
  growing: boolean;
  pod: ModelSlot | null;
  width: number;
  fall: number;
  slot: ModelSlot;
  top: THREE.Group | null;
  engine?: { load: ModelSlot | null; arm: ModelSlot; frame: ModelSlot; yaw: number };
  checkedBerth?: boolean;
  work?: { slot: ModelSlot; amount: number; berth?: import('./work-state.ts').Berth };
  flashedAt?: number;
  topSlot: ModelSlot | null;
  fire: Flame | null;
  site: SiteView | null;
  y: number;
  placed: boolean;
}

const _m = new THREE.Matrix4();
export function placePod(v: BuildingView, time: number): void {
  if (v.pod !== null) {
    const w = v.width * 0.91;
    const pulse = HORDE_ART.swell * Math.sin(time * HORDE_ART.pulse + v.group.position.x);
    _m.makeScale(w * (1 + pulse), w * (1 - pulse * 0.5), w * (1 + pulse)).premultiply(v.group.matrix);
    v.batch.set(v.pod, _m);
  }
}
