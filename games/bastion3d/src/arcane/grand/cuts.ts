// Edges that fly: a crescent of star ink, of night, or of the silver of a drawn sword; and shafts of light that stand.
import { fbm, snoise, sstep } from '@wc3dev/render';
import { attribute, Fn, float, max, mix, smoothstep, uv, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { glowing } from '../inks.ts';
import { Lot } from './lot.ts';

export const CUTWISE = { ink: 0, night: 1, silver: 2 } as const;
const REACH = 1.2;
/** One metre from middle to tip, bowed forwards (+z), flat; `v` runs from its edge back into its tail. */
function crescent(): T.BufferGeometry {
  const geo = new T.PlaneGeometry(1, 1, 44, 8);
  const p = geo.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const [u, v] = [p.getX(k) * 2, 0.5 - p.getY(k)];
    const turn = u * REACH;
    const deep = 0.62 * (1 - u * u) ** 0.7;
    const out = 1.07 - v * deep * 0.55;
    p.setXYZ(k, Math.sin(turn) * out, 0.1 * v * (1 - u * u), Math.cos(turn) * out - 0.75 - v * deep * 0.5);
    geo.attributes.uv.setXY(k, u, v);
  }
  return geo;
}
/** `aLot`: which edge, how much is there, seed, seconds. */
export function crescents(most: number): Lot {
  const lot = attribute<'vec4'>('aLot', 'vec4');
  const ink = glowing(
    Fn(() => {
      // at the very tips the picture runs off its card
      const [u, v] = [uv().x.clamp(-1, 1), uv().y.clamp(0, 1)];
      const thin = u.mul(u).oneMinus();
      const flow = fbm(vec3(u.mul(4).add(lot.z), v.mul(1.6).sub(lot.w.mul(2.5)), lot.z))
        .mul(0.5)
        .add(0.5);
      const torn = smoothstep(v.mul(1.25).sub(0.2), v.mul(1.25).add(0.12), flow.add(thin.mul(0.25)));
      const body = torn.mul(sstep(0, 0.08, thin)).mul(sstep(1, 0.75, v));
      const edge = v
        .mul(-26)
        .exp()
        .mul(sstep(0, 0.3, thin));
      const near = v.mul(-6).exp();
      const isInk = lot.x.lessThan(0.5);
      const isNight = lot.x.sub(1).abs().lessThan(0.5);
      const spark = smoothstep(0.62, 0.86, snoise(vec3(u.mul(26), v.mul(12), lot.z)));
      const blue = mix(vec3(0.02, 0.05, 0.2), vec3(0.12, 0.42, 1.25), near)
        .mul(body)
        .add(vec3(1.2, 1.7, 2.2).mul(edge))
        .add(vec3(1.2, 1.5, 2.1).mul(spark).mul(body));
      const dark = vec3(0.62, 0.025, 0.02)
        .mul(sstep(0.25, 0.8, v))
        .mul(body)
        .mul(flow)
        .add(
          vec3(1.9, 1.8, 2)
            .mul(v.mul(-60).exp())
            .mul(sstep(0, 0.2, thin)),
        );
      const bright = mix(vec3(0.2, 0.16, 0.55), vec3(0.85, 0.8, 1.5), near)
        .mul(body)
        .add(vec3(1.7, 1.7, 2.1).mul(edge));
      const light = isInk.select(blue, isNight.select(dark, bright));
      const alpha = body.mul(isInk.select(float(0.86), isNight.select(float(0.97), float(0.4))));
      return vec4(light, max(alpha, edge.mul(0.5))).mul(lot.y);
    })(),
  );
  return new Lot(crescent(), ink, most, 8);
}
/** A sheet of light on its foot, one metre by one. `aLot`: light, warmth 1 sun .. 0 star, seed, seconds. */
export function shafts(most: number): Lot {
  const lot = attribute<'vec4'>('aLot', 'vec4');
  const ink = glowing(
    Fn(() => {
      const [u, v] = [uv().x, uv().y];
      const sides = u
        .sub(0.5)
        .mul(4.4)
        .pow(2)
        .negate()
        .exp()
        .mul(sstep(0, 0.1, u))
        .mul(sstep(1, 0.9, u));
      const ray = snoise(vec3(u.mul(3.2).add(lot.z), 1, lot.w.mul(0.25)))
        .mul(0.25)
        .add(0.75);
      const mote = smoothstep(0.7, 0.9, snoise(vec3(u.mul(60), v.mul(34).add(lot.w.mul(0.6)), lot.z))).mul(0.7);
      const fall = mix(v.mul(-2.6).exp(), v.oneMinus().pow(0.6).mul(0.55), lot.y);
      const tint = mix(vec3(0.6, 0.36, 1.7), vec3(1.15, 1, 0.74), lot.y);
      return vec4(tint.mul(ray.add(mote)).mul(sides).mul(fall).mul(lot.x), 0);
    })(),
  );
  const geo = new T.PlaneGeometry(1, 1);
  geo.translate(0, 0.5, 0);
  return new Lot(geo, ink, most, 7);
}
