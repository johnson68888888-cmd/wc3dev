// Frost Wyrm (冰霜巨龙) effect materials: the blazing soul-core and the dual-layer Frost Breath (the body is the Tripo
// GLB, wyrm-glb.ts).
import { fbm, sstep, uRgb } from '@wc3dev/render';
import {
  abs,
  atan,
  Fn,
  If,
  mix,
  normalView,
  positionGeometry,
  pow,
  sin,
  smoothstep,
  uniform,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { GU } from '../render/uniforms.ts';

/** The soul-core's cyan glow (linear RGB). */
const FROST = [0.3, 0.92, 1.38] as const;

export const coreMat = new THREE.MeshBasicNodeMaterial({ fog: false });
const corePulse = sin(GU.uTime.mul(5.5)).mul(0.22).add(0.96);
coreMat.colorNode = vec4(uRgb(FROST).mul(2.15).mul(corePulse), 1);

type F = THREE.Node<'float'>;
/** The wide cone: fbm cryo-turbulence. */
function coneGlow(len: F): THREE.Node<'vec3'> {
  const ang = atan(positionGeometry.y, positionGeometry.x);
  const swirl = fbm(vec3(ang.mul(2.4), len.mul(5.5).sub(GU.uTime.mul(10)), GU.uTime.mul(1.8)))
    .mul(0.5)
    .add(0.5);
  return mix(uRgb([0.09, 0.52, 1.18]), uRgb([0.48, 1.05, 1.55]), swirl)
    .mul(swirl.mul(0.75).add(0.3))
    .mul(0.82);
}
/** The tight lance inside it: white-cyan pulses racing out. */
function lanceGlow(len: F): THREE.Node<'vec3'> {
  const wave = sin(len.mul(18).sub(GU.uTime.mul(40)))
    .mul(0.18)
    .add(0.88);
  return uRgb([0.52, 1.18, 1.72]).mul(wave).mul(0.76);
}

/** One layer of the breath; both compile to one pipeline (a uniform picks the branch). `edge`: how fast it thins where
 *  seen edge-on. */
function breathMat(lance: boolean, edge: number, breathK: F): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  m.forceSinglePass = true;
  const len = positionGeometry.z;
  const kind = uniform(lance ? 1 : 0);
  const glow = Fn(() => {
    const out = vec3(0).toVar();
    If(kind.equal(1), () => {
      out.assign(lanceGlow(len));
    }).Else(() => {
      out.assign(coneGlow(len));
    });
    return out;
  })();
  const env = smoothstep(0, 0.1, len).mul(sstep(1, 0.18, len));
  m.colorNode = vec4(
    glow
      .mul(pow(abs(normalView.z), uniform(edge)))
      .mul(env)
      .mul(breathK),
    1,
  );
  return m;
}

/** Dual-layer Frost Breath meshes: wide fbm cryo-turbulence cone + tight blazing white-cyan core lance. */
export function buildBreath(): {
  breathOuter: THREE.Mesh;
  breathInner: THREE.Mesh;
  breathK: THREE.UniformNode<'float'>;
} {
  const breathK = uniform(0);
  // Note: rotateX(+PI/2) maps +Y (radiusTop) to +Z (far ground end) and -Y (radiusBottom) to z=0 (Wyrm's open maw).
  const outerGeo = new THREE.CylinderGeometry(1.72, 0.13, 1, 20, 6, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const innerGeo = new THREE.CylinderGeometry(0.46, 0.055, 1, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const breathOuter = new THREE.Mesh(outerGeo, breathMat(false, 1.45, breathK));
  const breathInner = new THREE.Mesh(innerGeo, breathMat(true, 1.85, breathK));
  for (const b of [breathOuter, breathInner]) {
    b.visible = false;
    b.frustumCulled = false;
    b.renderOrder = 3;
  }
  return { breathOuter, breathInner, breathK };
}
