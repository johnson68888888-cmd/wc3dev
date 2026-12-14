// Soldier material (TSL): posed by soldierPose, shaded with the shared surface look (surface-look.ts).
import { crowdPosition, FIG_PIV, SKIN } from '@wc3dev/figure';
import { bumpNormal, opaque, uRgb } from '@wc3dev/render';
import { abs, attribute, dot, mix, positionViewDirection, pow, uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { SOLDIER_LOOK } from '../data/view-units.ts';
import { WET_UNIT } from '../data/weather.ts';
import { surfaces, surfHeight, surfRough, surfShade } from '../render/surface-look.ts';
import { GU } from '../render/uniforms.ts';
import { soldierPose } from './soldier-pose.ts';

/** The shared soldier crowd material (ranger, sniper): one program, the weapon style comes per instance. */
export function soldierMat(): THREE.MeshStandardNodeMaterial {
  const L = SOLDIER_LOOK;
  const m = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  m.positionNode = crowdPosition(FIG_PIV, soldierPose);
  const S = surfaces(SKIN);
  const tint = attribute<'vec4'>('aTint', 'vec4').rgb;
  m.colorNode = opaque(tint.mul(surfShade(S)).mul(mix(1, WET_UNIT.dark, GU.uWet)));
  m.roughnessNode = surfRough(S, L.rough).mul(mix(1, WET_UNIT.rough, GU.uWet));
  m.metalnessNode = S.metal.mul(L.metal);
  const normal = bumpNormal(surfHeight(S), uniform(L.bump));
  m.normalNode = normal;
  const fres = pow(abs(dot(normal, positionViewDirection)).oneMinus(), 3);
  m.emissiveNode = uRgb(L.glow)
    .mul(S.glow)
    .add(uRgb(L.rim).mul(fres).mul(S.metal.mul(0.55).add(1)));
  return m;
}
