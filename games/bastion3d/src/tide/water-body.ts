// Lit bodies of water for thrown sheets and gobs: dark and clear where they are thick, broken by fine foam where they
// tear, with a hard glint. They answer the sun, the lamps and the night like everything else in the match.
import { fbm, snoise } from '@wc3dev/render';
import {
  cameraPosition,
  cameraViewMatrix,
  cross,
  Discard,
  dFdx,
  dFdy,
  Fn,
  float,
  mix,
  normalize,
  normalWorldGeometry,
  positionGeometry,
  positionWorld,
  smoothstep,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import type { LiquidBody, Sheet } from '../fx/melt.ts';
import { GU } from '../render/uniforms.ts';

type F = T.Node<'float'>;
type V3 = T.Node<'vec3'>;
const SEA_DEEP = [0.008, 0.034, 0.042] as const;
const SEA_CLEAR = [0.04, 0.16, 0.17] as const;
const SEA_FOAM = [0.62, 0.68, 0.68] as const;

const material = (): T.MeshStandardNodeMaterial =>
  new T.MeshStandardNodeMaterial({ transparent: true, side: T.DoubleSide, metalness: 0, fog: false });
/** The flat face of the triangle, roughened by `bump`, towards the camera; and how edge-on it stands. */
function face(bump: V3): { world: V3; view: V3; rim: F } {
  const flat = normalize(cross(dFdx(positionWorld), dFdy(positionWorld)));
  const eye = normalize(cameraPosition.sub(positionWorld));
  const out = flat.mul(flat.dot(eye).sign());
  const world = normalize(out.add(bump));
  return {
    world,
    view: normalize(cameraViewMatrix.mul(vec4(world, 0)).xyz),
    rim: world.dot(eye).clamp(0, 1).oneMinus(),
  };
}
/** Light that comes through and off the water: the sky on its edges, the green of the sea where it is thin. */
function gleam(rim: F, thin: F): V3 {
  const day = mix(float(1), float(0.22), GU.uNight);
  return vec3(0.16, 0.22, 0.25)
    .mul(rim.pow(3))
    .add(vec3(...SEA_CLEAR).mul(thin.mul(0.55)))
    .mul(day);
}

function wall(time: F, { at, body }: Sheet): T.Material {
  const m = material();
  const p = vec3(at.x, at.z.mul(body.w).mul(0.8).sub(time.mul(2.6)), at.y).add(body.z);
  const broad = fbm(p.mul(vec3(0.9, 0.45, 0.9))).toVar();
  const strand = snoise(p.mul(vec3(3.6, 0.7, 3.6)));
  const fine = snoise(p.mul(vec3(9.5, 3.2, 9.5)));
  const spray = snoise(p.mul(vec3(21, 9, 21)));
  // near the lip and as it falls the sheet is torn to threads, then to foam
  const worn = at.z.mul(at.z).mul(0.8).add(body.y.mul(0.8)).toVar();
  const web = broad.mul(0.55).add(strand.mul(0.34)).add(fine.mul(0.2)).add(spray.mul(0.1)).toVar();
  const cover = smoothstep(-0.12, 0.2, web.add(0.62).sub(worn));
  const lip = smoothstep(0.42, 1, at.z.add(web.mul(0.5)));
  const streak = smoothstep(0.22, 0.62, strand.mul(0.5).add(fine.mul(0.34)).add(broad.mul(0.4)).add(spray.mul(0.16)));
  const foam = smoothstep(0.2, 0.95, lip.mul(0.72).add(streak.mul(0.5)).add(body.y.mul(0.35)).add(spray.mul(0.14)));
  const { view, rim } = face(vec3(strand, fine.mul(0.7), broad).mul(0.42));
  m.colorNode = Fn(() => {
    Discard(cover.lessThan(0.03).or(body.w.lessThan(0.05)));
    return vec4(mix(mix(vec3(...SEA_DEEP), vec3(...SEA_CLEAR), broad.mul(0.5).add(0.4)), vec3(...SEA_FOAM), foam), 1);
  })();
  m.normalNode = view;
  m.roughnessNode = mix(float(0.14), float(0.8), foam);
  m.emissiveNode = gleam(rim, worn.clamp(0, 1).mul(foam.oneMinus()));
  // the foot melts into the wet ground instead of ending in a line
  const root = smoothstep(0, 0.1, at.z.add(web.mul(0.05)));
  m.opacityNode = cover.mul(mix(float(0.86), float(0.7), at.z)).mul(root);
  return m;
}
/** A gob is round: its own smooth normal, not the facets of a small ball. */
function round(bump: V3): { view: V3; rim: F } {
  const world = normalize(normalWorldGeometry.add(bump));
  const eye = normalize(cameraPosition.sub(positionWorld));
  return { view: normalize(cameraViewMatrix.mul(vec4(world, 0)).xyz), rim: world.dot(eye).clamp(0, 1).oneMinus() };
}
function gob(hot: F): T.Material {
  const m = material();
  const g = positionGeometry;
  const flow = snoise(g.mul(2.6).add(positionWorld.mul(0.7)));
  const fine = snoise(g.mul(7).add(hot.mul(7)));
  const { view, rim } = round(vec3(flow, fine, flow.negate()).mul(0.12));
  const foam = smoothstep(0.35, 0.95, flow.mul(0.25).add(fine.mul(0.2)).add(hot.oneMinus().mul(0.85)));
  m.colorNode = mix(vec3(...SEA_CLEAR), vec3(...SEA_FOAM), foam);
  m.normalNode = view;
  m.roughnessNode = mix(float(0.05), float(0.7), foam);
  m.emissiveNode = gleam(rim.mul(0.8), foam.oneMinus().mul(0.35));
  m.opacityNode = rim.pow(2).mul(0.3).add(0.36).add(foam.mul(0.3)).min(0.9);
  return m;
}
export const seaBody: LiquidBody = { calm: 0.8, wall, gob };
