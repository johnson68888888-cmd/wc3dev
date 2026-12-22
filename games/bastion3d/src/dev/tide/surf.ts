// The lab's beach: small waves run up the sand and slip back, the sand they leave shines, pools stand above the line.
import { fbm, snoise, sstep } from '@wc3dev/render';
import {
  cameraPosition,
  Fn,
  float,
  mix,
  normalize,
  positionWorld,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { WATER_LOOK } from '../../data/terrain.ts';
import { groundSheet } from '../../fx/ground-sheet.ts';
import { GU } from '../../render/uniforms.ts';
import { cornerHeight } from '../../world/corner-tex.ts';
import { splatTex, splatWidth } from '../../world/splat.ts';

const SPAN = 100;
/** Two swells run out of step; each climbs quickly and drains slowly. */
const swell = (u: T.Node<'float'>) => smoothstep(0, 0.32, u).mul(sstep(1, 0.32, u));
/** Threads of foam on the thin water. */
const lacework = (p: T.Node<'vec2'>, bend: T.Node<'float'>, time: T.Node<'float'>) =>
  ridge(snoise(vec3(p.mul(1.1).add(vec2(bend, bend.negate())), time.mul(0.2))))
    .mul(0.6)
    .add(ridge(snoise(vec3(p.mul(3.4), time.mul(0.3)))).mul(0.4));
const ridge = (n: T.Node<'float'>) => n.abs().oneMinus();
export function surf(time: T.Node<'float'>, x: number, z: number): T.Mesh {
  const corner = uniform(new T.Vector2(x, z));
  return groundSheet(SPAN, corner, (p) =>
    Fn(() => {
      const bend = fbm(vec3(p.mul(0.16), 2));
      const grit = snoise(vec3(p.mul(2.1), 4));
      const high = cornerHeight(p)
        .sub(WATER_LOOK.y)
        .add(bend.mul(0.09))
        .add(sstep(-56, -47, p.y))
        .toVar();
      const swash = (rate: number, k: number) => swell(time.mul(rate).add(bend.mul(0.55)).add(k).fract());
      const [one, two] = [swash(0.17, 0), swash(0.125, 0.47)];
      const reach = one.max(two.mul(0.85)).mul(0.3).add(0.02);
      const line = sstep(0.045, 0, high.sub(reach).add(grit.mul(0.012)).abs());
      const under = sstep(0.02, -0.03, high.sub(reach)).mul(smoothstep(-0.7, -0.1, high));
      const damp = sstep(0.36, 0.2, high);
      const web = lacework(p, bend, time);
      const lace = smoothstep(0.84, 0.97, web)
        .mul(under)
        .mul(sstep(-0.35, 0.1, high));
      // the dark mud of the map holds a skin of water
      const mud = texture(splatTex, p.add(splatWidth.mul(0.5)).div(splatWidth)).level(float(0)).g;
      const pools = smoothstep(0.25, 0.7, mud.add(grit.mul(0.06)).add(bend.mul(0.2)));
      const wet = damp.max(pools);
      const eye = normalize(cameraPosition.sub(positionWorld));
      const sky = eye.y.oneMinus().pow(1.6).mul(0.16).add(0.035);
      const shine = vec3(0.62, 0.78, 0.88)
        .mul(sky)
        .mul(pools.mul(0.5).max(under).max(damp.mul(0.35)).max(0));
      const foam = line.mul(0.8).add(lace.mul(0.55)).min(0.85);
      const a = wet.mul(0.42).max(under.mul(0.4)).max(pools.mul(0.55));
      const c = vec3(0.014, 0.028, 0.03).mul(a).add(shine);
      const day = mix(float(1), float(0.3), GU.uNight);
      return vec4(
        c
          .mul(foam.oneMinus())
          .add(vec3(0.42, 0.47, 0.47).mul(foam))
          .mul(day),
        a.mul(foam.oneMinus()).add(foam),
      );
    })(),
  );
}
