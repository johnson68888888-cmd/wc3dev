// Gear on the ground: a gem per item and a light pillar in its quality's colour and height (data/quality.ts); the
// hovered item's gem is bigger and brighter.
import { setInstance, showInstances } from '@wc3dev/render';
import { float, sin, uv, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { QUALITY } from './data/quality.ts';
import { SET_DROP } from './data/sets.ts';
import { LOOT_VIEW as V } from './data/view.ts';
import { G } from './game-state.ts';
import { groundY } from './heights.ts';
import { lootBeamShown } from './prefs.ts';
import { scene } from './render.ts';
import { GU } from './uniforms.ts';

/** Additive pillar: bright at the foot, fading upward, gently pulsing; tinted per instance. */
function beamMat(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.blending = THREE.AdditiveBlending;
  const pulse = float(1).add(sin(GU.uTime.mul(V.pulse)).mul(V.pulseAmt));
  const up = uv().y.oneMinus();
  const k = up.mul(up).mul(pulse).mul(V.beamAlpha);
  m.colorNode = vec4(k, k, k, 1);
  return m;
}

function colored(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(geo, mat, V.max);
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(V.max * 3).fill(1), 3);
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  im.frustumCulled = false;
  showInstances(im, 0);
  scene.add(im);
  return im;
}

/** The drop id under the mouse (loot-hover.ts), -1 when none. */
export const LOOT_SHOW = { hover: -1 };

const beamGeo = new THREE.CylinderGeometry(V.beamR, V.beamR, 1, 10, 1, true).translate(0, 0.5, 0);
const beams = colored(beamGeo, beamMat());
const gems = colored(new THREE.OctahedronGeometry(V.gem / 2), new THREE.MeshBasicNodeMaterial());

/** Per frame: one gem per item on the ground, one pillar per item whose quality has one. */
export function lootView(): void {
  const t = GU.uTime.value;
  let nb = 0;
  let ng = 0;
  for (const d of G.loot.drops) {
    if (ng >= V.max) break;
    const q = QUALITY[d.gear.q];
    const c = d.gear.set ? SET_DROP.beam : q.beam;
    const y = groundY(d.x, d.z);
    const k = d.id === LOOT_SHOW.hover ? V.hoverScale : 1;
    setInstance(gems, ng, d.x, y + V.gemY + Math.sin(t * 2 + d.id) * V.bob, d.z, t * V.spin + d.id, k);
    gems.instanceColor?.setXYZ(ng++, c[0] * k, c[1] * k, c[2] * k);
    if (q.beamH <= 0 || !lootBeamShown(d.gear.q)) continue;
    setInstance(beams, nb, d.x, y, d.z, 0, 1, q.beamH, 1);
    beams.instanceColor?.setXYZ(nb++, c[0], c[1], c[2]);
  }
  showInstances(gems, ng);
  showInstances(beams, nb);
}
