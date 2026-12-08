// Gear on the ground: a gem per item and a light pillar in its quality's colour and height (data/quality.ts); the
// hovered item's gem is bigger and brighter. Bob and spin run in the gem's shader (per-instance phase), so the rows
// are rewritten and uploaded only when the drops, the hover or the beam filter change.
import { setInstance, showInstances, uploadFirst } from '@wc3dev/render';
import { cos, float, instancedBufferAttribute, positionLocal, sin, uv, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { QUALITY } from './data/quality.ts';
import { SET_DROP } from './data/sets.ts';
import { LOOT_VIEW as V } from './data/view.ts';
import { G } from './game-state.ts';
import { groundY } from './heights.ts';
import { gradeColour, SET_GRADE } from './palette.ts';
import { lootBeamShown, PREFS } from './prefs.ts';
import { scene } from './render.ts';
import { GU } from './uniforms.ts';

/** Additive pillar: bright at the foot, fading upward, gently pulsing; tinted per instance. */
function beamMat(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  m.blending = THREE.AdditiveBlending;
  // additive: face order does not matter, so one pass (one pipeline, one draw call)
  m.forceSinglePass = true;
  const pulse = float(1).add(sin(GU.uTime.mul(V.pulse)).mul(V.pulseAmt));
  const up = uv().y.oneMinus();
  const k = up.mul(up).mul(pulse).mul(V.beamAlpha);
  m.colorNode = vec4(k, k, k, 1);
  return m;
}

/** Gem: turns and bobs by GU.uTime, offset per item by its drop id (`aPhase`); the bob is in local space, so a
 *  hovered gem bobs `hoverScale` × higher. */
function gemMat(phase: THREE.InstancedBufferAttribute): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial();
  const ph = float(instancedBufferAttribute(phase, 'float') as unknown as number);
  const a = GU.uTime.mul(V.spin).add(ph);
  const c = cos(a);
  const s = sin(a);
  const p = positionLocal;
  const bob = sin(GU.uTime.mul(2).add(ph)).mul(V.bob);
  m.positionNode = vec3(p.x.mul(c).add(p.z.mul(s)), p.y.add(bob), p.z.mul(c).sub(p.x.mul(s)));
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
const phases = new THREE.InstancedBufferAttribute(new Float32Array(V.max), 1);
const gems = colored(new THREE.OctahedronGeometry(V.gem / 2), gemMat(phases));
/** What the rows were last written for: count, last id, hover, beam filter, palette, sums of x and z. */
const SIG = { len: -1, last: 0, hover: 0, min: 0, x: 0, z: 0, palette: '' };

/** Per frame: one gem per item on the ground, one pillar per item whose quality has one; rows rewritten only when the
 *  drop set (count, last id, positions: items fly to the hero), the hover or the beam filter changed. */
export function lootView(): void {
  const drops = G.loot.drops;
  const n = Math.min(drops.length, V.max);
  let sx = 0;
  let sz = 0;
  for (let i = 0; i < n; i++) {
    sx += (drops[i] as { x: number }).x;
    sz += (drops[i] as { z: number }).z;
  }
  const last = n > 0 ? (drops[n - 1] as { id: number }).id : 0;
  const hover = LOOT_SHOW.hover;
  const min = PREFS.lootMin;
  if (
    SIG.len === drops.length &&
    SIG.last === last &&
    SIG.hover === hover &&
    SIG.min === min &&
    SIG.palette === PREFS.palette &&
    SIG.x === sx &&
    SIG.z === sz
  )
    return;
  SIG.len = drops.length;
  SIG.last = last;
  SIG.hover = hover;
  SIG.min = min;
  SIG.palette = PREFS.palette;
  SIG.x = sx;
  SIG.z = sz;
  let nb = 0;
  let ng = 0;
  for (const d of drops) {
    if (ng >= V.max) break;
    const q = QUALITY[d.gear.q];
    const c = d.gear.set
      ? gradeColour(PREFS.palette, SET_GRADE, SET_DROP.beam)
      : gradeColour(PREFS.palette, d.gear.q, q.beam);
    const y = groundY(d.x, d.z);
    const k = d.id === LOOT_SHOW.hover ? V.hoverScale : 1;
    setInstance(gems, ng, d.x, y + V.gemY, d.z, 0, k);
    phases.setX(ng, d.id);
    gems.instanceColor?.setXYZ(ng++, c[0] * k, c[1] * k, c[2] * k);
    if (q.beamH <= 0 || !lootBeamShown(d.gear.q)) continue;
    setInstance(beams, nb, d.x, y, d.z, 0, 1, q.beamH, 1);
    beams.instanceColor?.setXYZ(nb++, c[0], c[1], c[2]);
  }
  showInstances(gems, ng);
  uploadFirst(phases, ng);
  showInstances(beams, nb);
}
