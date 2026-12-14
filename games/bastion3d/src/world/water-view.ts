// Water surface (view, TSL): one plane at WATER_LOOK.y over the map and out to the horizon, shown on maps with water;
// colour, opacity and the shore rim follow the depth over the bed (corner-tex.ts).
import {
  cameraPosition,
  cameraViewMatrix,
  cos,
  float,
  max,
  mix,
  normalize,
  positionWorld,
  sin,
  smoothstep,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { GROUND, WATER_LOOK as W } from '../data/terrain.ts';
import { scene } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { cornerHeight } from './corner-tex.ts';
import { HALF, MAP } from './grid.ts';

type F = THREE.Node<'float'>;

/** Slope of the ripples along x and z: three travelling sine waves in different directions, fading with distance;
 *  wind steepens and speeds them and fades in a short steep chop wave. */
function ripples(): [F, F] {
  const xz = positionWorld.xz;
  const wind = GU.uWindAmp;
  const gain = wind.mul(W.windGain).add(1);
  const eye = cameraPosition.distance(positionWorld);
  const dirs = [vec2(1, 0.3), vec2(-0.4, 1), vec2(0.7, -0.7), vec2(0.5, 0.85)];
  const ks = [...W.rippleK, W.chopK];
  const rates = [...W.rippleRate, W.rippleRate[2]];
  let dx: F = float(0);
  let dz: F = float(0);
  for (let i = 0; i < dirs.length; i++) {
    const d = dirs[i].normalize();
    const fade = smoothstep(W.rippleFar / ks[i], 0, eye);
    const slope = i < 3 ? gain.mul(W.ripple / (i + 1)) : wind.mul(W.chop);
    const s = cos(xz.dot(d).mul(ks[i]).add(GU.uWaterT.mul(rates[i]))).mul(fade.mul(slope));
    dx = dx.add(s.mul(d.x));
    dz = dz.add(s.mul(d.y));
  }
  return [dx.add(sin(GU.uTime.mul(0.3)).mul(0.004)), dz];
}

function waterMat(): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, metalness: 0 });
  const xz = positionWorld.xz;
  const bed = cornerHeight(xz);
  const depth = max(0, float(W.y).sub(bed));
  const col = mix(vec3(...W.shallow), vec3(...W.deep), smoothstep(0, W.deepAt, depth));
  m.colorNode = mix(col, vec3(...W.foam), smoothstep(W.foamAt, 0, depth));
  m.opacityNode = mix(W.alpha[0], W.alpha[1], smoothstep(0, W.clearAt, depth));
  m.roughnessNode = float(W.rough);
  const [dx, dz] = ripples();
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(normalize(vec3(dx.negate(), 1, dz.negate())), 0)).xyz);
  return m;
}

const water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), waterMat());
water.position.y = W.y;
water.visible = false;
scene.add(water);

/** Shows the water for the map on the grid (after genMap and cornerTexBuild). */
export function waterBuild(): void {
  water.visible = MAP.water !== 'none';
  if (!water.visible) return;
  const span = 2 * (HALF + GROUND.out);
  water.scale.set(span, 1, span);
}
