// Edges: a crescent of star ink or of the silver of a drawn sword that flies, and a black cut that hangs in the air.
import { fbm, snoise, sstep } from '@wc3dev/render';
import { attribute, Fn, float, max, mix, smoothstep, uv, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { glowing } from '../inks.ts';
import { Lot } from './lot.ts';

export const CUTWISE = { ink: 0, silver: 1 } as const;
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
      const spark = smoothstep(0.62, 0.86, snoise(vec3(u.mul(26), v.mul(12), lot.z)));
      const blue = mix(vec3(0.02, 0.05, 0.2), vec3(0.12, 0.42, 1.25), near)
        .mul(body)
        .add(vec3(1.2, 1.7, 2.2).mul(edge))
        .add(vec3(1.2, 1.5, 2.1).mul(spark).mul(body));
      const bright = mix(vec3(0.2, 0.16, 0.55), vec3(0.85, 0.8, 1.5), near)
        .mul(body)
        .add(vec3(1.7, 1.7, 2.1).mul(edge));
      const light = isInk.select(blue, bright);
      const alpha = body.mul(isInk.select(float(0.86), float(0.4)));
      return vec4(light, max(alpha, edge.mul(0.5))).mul(lot.y);
    })(),
  );
  return new Lot(crescent(), ink, most, 8);
}
/** A cut that hangs in the air, two metres long and as high as it may open. `aLot`: how far it has opened, light, seed,
 *  seconds. */
export function slits(most: number): Lot {
  const lot = attribute<'vec4'>('aLot', 'vec4');
  const ink = glowing(
    Fn(() => {
      const [u, v] = [uv().x.mul(2).sub(1), uv().y.mul(2).sub(1)];
      const thin = u.mul(u).oneMinus().max(0);
      const jag = snoise(vec3(u.mul(9), lot.z, lot.w.mul(1.5)))
        .mul(0.12)
        .mul(lot.x);
      const lip = thin.mul(mix(float(0.075), float(0.6), lot.x).add(jag)).max(0.001);
      const deep = v.abs().div(lip);
      const inside = sstep(1, 0.9, deep);
      // the hard white line round it, and the fire that stands behind the dark once it is open
      const rim = v
        .abs()
        .sub(lip)
        .abs()
        .mul(-60)
        .exp()
        .mul(sstep(0, 0.12, thin));
      const fire = fbm(vec3(u.mul(5).add(lot.z), v.mul(3), lot.w.mul(2.4)))
        .mul(0.5)
        .add(0.5);
      const burn = smoothstep(0.66, 1.08, deep.add(fire.mul(0.6).sub(0.3)))
        .mul(inside)
        .mul(lot.x);
      const halo = v.abs().sub(lip).max(0).mul(-9).exp().mul(thin).mul(lot.x).mul(0.5);
      const light = vec3(1.25, 1.12, 0.95)
        .mul(rim)
        .add(vec3(1.5, 0.36, 0.05).mul(burn.add(halo.mul(inside.oneMinus()).mul(0.6))))
        .mul(lot.y);
      return vec4(
        light,
        inside
          .mul(sstep(0, 0.05, thin))
          .mul(0.97)
          .mul(lot.y),
      );
    })(),
  );
  return new Lot(new T.PlaneGeometry(2, 2), ink, most, 8);
}
