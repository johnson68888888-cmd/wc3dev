// Surface waves, falling water and a draining vortex in building space. The rim and floor inlay stay fixed.
import { perMaterial } from '@wc3dev/render';
import {
  abs,
  cameraViewMatrix,
  clamp,
  cos,
  Fn,
  float,
  If,
  length,
  max,
  mix,
  normalMap,
  positionGeometry as p,
  sin,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { BASINS, type BasinKey, FOUNTAIN, SHRINE_FALL } from '../data/building-flow.ts';
import { GU } from '../render/uniforms.ts';

type Scalar = THREE.Node<'float'>;
type RGB = THREE.Node<'vec3'>;
const t = GU.uTime;

function basinMask(key: BasinKey, base: RGB, radius: Scalar) {
  const spec = BASINS[key];
  const acid = key === 'pool';
  const height = smoothstep(acid ? 0.055 : 0.023, acid ? 0.115 : 0.051, abs(p.y.sub(spec.height))).oneMinus();
  const inside = smoothstep(spec.radius * 0.94, spec.radius, radius).oneMinus();
  if (key === 'pit') return height.mul(inside).mul(smoothstep(0.002, 0.022, base.r.sub(base.g)));
  const liquid = acid ? base.g.sub(base.b) : base.g.sub(base.r);
  return height.mul(inside).mul(smoothstep(0.018, 0.105, liquid));
}

// Use a radial phase for the fountain, two counter-propagating waves for the altar and a spiral for the acid.
function waves(key: BasinKey, q: THREE.Node<'vec2'>, r: Scalar) {
  const spec = BASINS[key];
  const unit = q.div(max(0.001, r));
  const drive = t.mul(2 * Math.PI * spec.rate);
  const radial = r.mul((2 * Math.PI) / spec.wavelength);
  const a = q.x.mul(32).add(q.y.mul(17)).add(t.mul(2.4));
  const b = q.y.mul(41).sub(q.x.mul(13)).sub(t.mul(3.2));
  const ripple = sin(a).add(sin(b)).mul(0.26);
  const phase = radial.sub(drive).add(ripple);
  const crest = sin(phase);
  const gradient = vec2(cos(a), cos(b)).mul(0.37);
  if (key === 'pool' || key === 'pit') {
    const orbit = vec2(unit.x.mul(unit.x).sub(unit.y.mul(unit.y)), unit.x.mul(unit.y).mul(2));
    const angle = radial
      .add(drive)
      .add(ripple.mul(0.39))
      .add(sin(q.y.mul(6).add(t)).mul(0.67));
    const twist = sin(angle).mul(orbit.x).add(cos(angle).mul(orbit.y));
    return { wave: twist, slope: unit.mul(twist).add(gradient), detail: ripple };
  }
  const weight = key === 'altar' ? float(0.75) : r.mul(1.95).add(1).reciprocal();
  const cross = key === 'altar' ? sin(radial.mul(0.66).add(drive.mul(0.54))).mul(0.37) : float(0);
  return { wave: crest.add(cross).mul(weight), slope: unit.mul(cos(phase)).mul(weight).add(gradient), detail: ripple };
}

function litRipples(key: BasinKey, radius: Scalar, wave: Scalar, detail: Scalar) {
  const fizz = smoothstep(0.53, 1.05, wave.add(detail.mul(0.64))).pow(2);
  if (key === 'pit') return vec3(0.36, 0.008, 0.016).mul(fizz.mul(0.45).add(wave.mul(0.055).add(0.064)));
  if (key === 'pool') {
    const eddy = smoothstep(0.01, 0.21, radius).oneMinus();
    return vec3(0.64, 1, 0.048).mul(fizz.mul(0.285).add(eddy.mul(0.27)));
  }
  const shine = vec3(0.52, 0.96, 1).mul(fizz.mul(key === 'altar' ? 0.38 : 0.26));
  if (key === 'altar') return shine;
  const foam = smoothstep(0.035, 0.16, radius.add(detail.mul(0.036))).oneMinus();
  return shine.add(vec3(0.68, 1, 1).mul(foam.mul(wave.mul(0.31).add(0.45))));
}

function caustics(q: THREE.Node<'vec2'>) {
  const x = q.x.mul(37).add(sin(q.y.mul(27).sub(t.mul(2.8))).mul(1.75));
  const y = q.y.mul(42).add(sin(q.x.mul(18).add(t.mul(2.3))).mul(1.47));
  const cross = sin(x.mul(0.5).sub(y.mul(0.76)).add(t.mul(1.42)));
  const fringe = abs(
    sin(x.add(t.mul(2.2)))
      .add(sin(y.sub(t.mul(1.6))))
      .add(cross.mul(0.75)),
  );
  return smoothstep(0.01, 0.45, fringe).oneMinus().mul(0.073);
}

// A stream accelerates over the fall. Its landing point also defines the origin of the spray and ripples.
function jet(key: 'well' | 'shrine') {
  const well = BASINS[key];
  const J = key === 'well' ? FOUNTAIN : SHRINE_FALL;
  const d = clamp(float(J.lip).sub(p.y), 0, J.lip - well.height);
  const flight = d
    .mul(2 / FOUNTAIN.gravity)
    .add(0.0036)
    .sqrt();
  const z = float(well.centre[1]).sub(
    float(1)
      .sub(d.div(J.lip - well.height))
      .pow(1.86)
      .mul(J.depth),
  );
  const x = p.x.sub(well.centre[0]);
  const width = smoothstep(J.halfWidth * 0.78, J.halfWidth * 1.12, abs(x)).oneMinus();
  const side = key === 'well' ? 0.074 : 0.149;
  const mask = width
    .mul(smoothstep(side * 0.43, side, abs(p.z.sub(z))).oneMinus())
    .mul(smoothstep(well.height + 0.002, well.height + 0.03, p.y))
    .mul(smoothstep(J.lip - 0.018, J.lip + 0.015, p.y).oneMinus());
  const streak = sin(flight.sub(t).mul(43).add(x.mul(81))).add(sin(x.mul(227).sub(t.mul(5))).mul(0.62));
  const light = smoothstep(-0.75, 1.53, streak).pow(2);
  return { mask, light };
}

function liquidAt(key: BasinKey, pigment: RGB, base: RGB, light: RGB) {
  const q = p.xz.sub(vec2(...BASINS[key].centre));
  const r = length(q);
  const mask = basinMask(key, base, r);
  const { wave, slope, detail } = waves(key, q, r);
  const grad = slope.mul(BASINS[key].slope);
  const n = vec3(grad.x, 1, grad.y).transformDirection(cameraViewMatrix);
  const rough = float(key === 'pool' ? 0.16 : 0.095);
  const tint =
    key === 'pit' ? vec3(0.074, 0.001, 0.004) : key === 'pool' ? vec3(0.065, 0.16, 0.002) : vec3(0.009, 0.102, 0.14);
  const liquid = pigment
    .mul(key === 'altar' ? 0.8 : 0.59)
    .add(tint)
    .mul(wave.mul(0.43).add(0.8));
  const surface = mix(pigment, liquid, mask);
  const shine = light
    .mul(mask.mul(key === 'pool' ? -0.53 : -0.26).add(1))
    .add(litRipples(key, r, wave, detail).mul(mask));
  if (key === 'well' || key === 'shrine') {
    const flow = jet(key);
    const rays = vec3(0.27, 0.78, 0.91)
      .mul(caustics(q.add(grad.mul(0.21))))
      .mul(key === 'shrine' ? 0.42 : 1)
      .mul(mask);
    const color = mix(surface, vec3(0.11, 0.37, 0.47).mul(flow.light.add(0.41)), flow.mask);
    const glow = shine.add(rays).add(vec3(0.49, 0.89, 1).mul(flow.mask).mul(flow.light.mul(0.78).add(0.07)));
    return { color, glow, n, mask, rough };
  }
  return { color: surface, glow: shine, n, mask, rough };
}

/** The basins by the number a material carries. */
export const basins = Object.keys(BASINS) as BasinKey[];

/** Lays the basins' water over the finished surface of `mat`; buildings without one keep that surface. The basin is
 *  selected once per draw. Keep texture derivatives outside branches. */
export function buildingWater(
  mat: THREE.MeshStandardNodeMaterial,
  first: THREE.MeshStandardNodeMaterial,
  id: Scalar,
  pigment: RGB,
  base: RGB,
): void {
  type Mat = typeof mat;
  const relief = perMaterial(texture(first.normalMap as THREE.Texture), (m: Mat) => m.normalMap as THREE.Texture);
  const original = normalMap(
    relief,
    perMaterial(uniform(new THREE.Vector2()), (m: Mat) => m.normalScale),
  );
  const [dry, light] = [mat.colorNode as RGB, mat.emissiveNode as RGB];
  const rough = mat.roughnessNode as Scalar;
  // `value` starts as the dry surface, which is also the light the water adds to: worked out once, for the glow alone
  const select = (own: RGB, pick: (sample: ReturnType<typeof liquidAt>) => RGB) =>
    Fn(() => {
      const value = own.toVar();
      const [dye, raw] = [pigment.toVar(), base.toVar()];
      for (const k of basins)
        If(id.equal(basins.indexOf(k)), () => {
          value.assign(pick(liquidAt(k, dye, raw, value)));
        });
      return value;
    })();
  mat.normalNode = select(original, (v) => mix(original, v.n, v.mask).normalize());
  mat.roughnessNode = select(vec3(rough), (v) => vec3(mix(rough, v.rough, v.mask))).x;
  mat.colorNode = select(dry, (v) => v.color);
  mat.emissiveNode = select(light, (v) => v.glow);
}
