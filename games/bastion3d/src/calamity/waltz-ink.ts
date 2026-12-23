// What the waltz is drawn with: a sword of set blood, the silk it draws after it, and the white lines it leaves on men.
import { snoise } from '@wc3dev/render';
import {
  attribute,
  Discard,
  Fn,
  mix,
  normalWorld,
  positionGeometry,
  smoothstep,
  texture,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { type BloodDial, crystalGlow } from './blood-ink.ts';
import { ownPosition } from './lens-ink.ts';
import { coverInk } from './sun-ink.ts';

/** `made`: how much of it has set, from the pommel to the point; `heat` of the blade. `span`: lowest and highest of the
 *  model's own heights. */
export interface SwordDials {
  made: BloodDial;
  heat: BloodDial;
}
export function bloodSword(src: T.MeshStandardMaterial, d: SwordDials, span: readonly [number, number]): T.Material {
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.32, metalness: 0.25 });
  m.normalMap = src.normalMap;
  const own = src.map ? texture(src.map).rgb : vec3(0.6);
  const lum = own.dot(vec3(0.3, 0.5, 0.2));
  const h = positionGeometry.y.sub(span[0]).div(span[1] - span[0]);
  const rough = snoise(positionGeometry.mul(9)).mul(0.035);
  const left = d.made.mul(1.12).sub(0.05).sub(h).add(rough);
  m.maskNode = left.greaterThan(0);
  // guard and grip stay silver; what cuts is blood
  const blade = smoothstep(0.42, 0.47, h);
  const wet = smoothstep(0.09, 0, left).mul(smoothstep(1.02, 0.98, d.made));
  m.colorNode = mix(
    mix(own.mul(0.6), vec3(0.34, 0.006, 0.014).mul(lum.mul(1.1).add(0.25)), blade),
    vec3(0.4, 0.004, 0.01),
    wet,
  );
  m.emissiveNode = crystalGlow(normalWorld, positionGeometry.mul(7), d.heat)
    .mul(blade)
    .mul(lum.mul(0.9).add(0.3))
    .add(vec3(0.9, 0.012, 0.025).mul(wet));
  return m;
}
/**
 * `aSilk`: along it in metres, across it 0..1. `gone` 0..1: it frays away; `light`: how it shines as it is drawn tight.
 */
export function silkRibbon(gone: BloodDial, light: BloodDial): T.Material {
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.92, metalness: 0, side: T.DoubleSide });
  const at = attribute<'vec2'>('aSilk', 'vec2');
  const weave = snoise(vec3(at.x.mul(0.35), at.y.mul(5), 3))
    .mul(0.5)
    .add(0.5);
  const hem = smoothstep(0.1, 0, at.y.min(at.y.oneMinus()));
  m.maskNode = snoise(ownPosition.mul(0.8)).mul(0.5).add(0.5).greaterThan(gone.mul(1.3).sub(0.15));
  m.colorNode = mix(vec3(0.12, 0.002, 0.006), vec3(0.34, 0.006, 0.014), weave);
  m.emissiveNode = vec3(0.075, 0.0008, 0.002)
    .mul(weave.add(0.4))
    .add(vec3(0.5, 0.006, 0.016).mul(hem.mul(0.22).add(light)));
  return m;
}
/** A cut as thin as a hair; `aSeed`: seed, light 0..2. */
export function slitInk(): T.Material {
  const m = coverInk();
  const seed = attribute<'vec2'>('aSeed', 'vec2');
  m.colorNode = Fn(() => {
    const [u, v] = [uv().x.sub(0.5).abs().mul(2), uv().y.sub(0.5).abs().mul(2)];
    const taper = v.mul(v).oneMinus().max(0);
    const core = smoothstep(taper.mul(0.24), taper.mul(0.1), u);
    const halo = taper.mul(u.mul(-5).exp()).mul(smoothstep(1, 0.6, u));
    const a = core.mul(seed.y.min(1)).add(halo.mul(0.3).mul(seed.y)).min(1);
    Discard(a.lessThan(0.01));
    const light = vec3(1.5, 1.5, 1.6)
      .mul(core)
      .add(vec3(1.1, 0.3, 0.36).mul(halo).mul(0.5));
    return vec4(light.mul(seed.y), a);
  })();
  return m;
}
