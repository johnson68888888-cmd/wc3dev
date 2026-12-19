// Frost Wyrm (冰霜巨龙) effect materials: the blazing soul-core and the dual-layer Frost Breath (the body is the Tripo
// GLB, wyrm-glb.ts).
import { fbm, sstep, uRgb } from '@wc3dev/render';
import { abs, atan, mix, normalView, positionGeometry, pow, sin, smoothstep, uniform, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { GU } from '../render/uniforms.ts';

/** The soul-core's cyan glow (linear RGB). */
const FROST = [0.3, 0.92, 1.38] as const;

export const coreMat = new THREE.MeshBasicNodeMaterial({ fog: false });
const corePulse = sin(GU.uTime.mul(5.5)).mul(0.22).add(0.96);
coreMat.colorNode = vec4(uRgb(FROST).mul(2.15).mul(corePulse), 1);

function breathAdditive(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  m.forceSinglePass = true;
  return m;
}

/** Dual-layer Frost Breath meshes: wide fbm cryo-turbulence cone + tight blazing white-cyan core lance. */
export function buildBreath(): {
  breathOuter: THREE.Mesh;
  breathInner: THREE.Mesh;
  breathK: THREE.UniformNode<'float'>;
} {
  const breathK = uniform(0);
  const bLen = positionGeometry.z;
  const ang = atan(positionGeometry.y, positionGeometry.x);
  const swirl = fbm(vec3(ang.mul(2.4), bLen.mul(5.5).sub(GU.uTime.mul(10)), GU.uTime.mul(1.8)))
    .mul(0.5)
    .add(0.5);
  const soft = pow(abs(normalView.z), 1.45);
  const env = smoothstep(0, 0.1, bLen).mul(sstep(1, 0.18, bLen));
  const outerMat = breathAdditive();
  outerMat.colorNode = vec4(
    mix(uRgb([0.09, 0.52, 1.18]), uRgb([0.48, 1.05, 1.55]), swirl)
      .mul(swirl.mul(0.75).add(0.3))
      .mul(soft)
      .mul(env)
      .mul(0.82)
      .mul(breathK),
    1,
  );
  const innerMat = breathAdditive();
  const wave = sin(bLen.mul(18).sub(GU.uTime.mul(40)))
    .mul(0.18)
    .add(0.88);
  innerMat.colorNode = vec4(
    uRgb([0.52, 1.18, 1.72])
      .mul(wave)
      .mul(pow(abs(normalView.z), 1.85))
      .mul(env)
      .mul(0.76)
      .mul(breathK),
    1,
  );

  // Note: rotateX(+PI/2) maps +Y (radiusTop) to +Z (far ground end) and -Y (radiusBottom) to z=0 (Wyrm's open maw).
  const outerGeo = new THREE.CylinderGeometry(1.72, 0.13, 1, 20, 6, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const innerGeo = new THREE.CylinderGeometry(0.46, 0.055, 1, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const breathOuter = new THREE.Mesh(outerGeo, outerMat);
  const breathInner = new THREE.Mesh(innerGeo, innerMat);
  for (const b of [breathOuter, breathInner]) {
    b.visible = false;
    b.frustumCulled = false;
    b.renderOrder = 3;
  }
  return { breathOuter, breathInner, breathK };
}
