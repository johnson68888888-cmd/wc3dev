// The widow's blood as the light sees it: set hard as red crystal, drawn out as a thread, spilt on the ground, dyed
// into her silk; and the bats she falls apart into.
import { fbm, snoise } from '@wc3dev/render';
import {
  attribute,
  cameraPosition,
  cos,
  Discard,
  Fn,
  float,
  mix,
  normalWorld,
  positionGeometry,
  positionWorld,
  reflect,
  sin,
  smoothstep,
  texture,
  type uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';
import { ownPosition } from './lens-ink.ts';
import { coverInk } from './sun-ink.ts';

type F = T.Node<'float'>;
type V = T.Node<'vec3'>;
export type BloodDial = ReturnType<typeof uniform<'float', number>>;
/** Light in and on red crystal: deep where it is thick, bright along its edges, and the sky on its faces. `p`: the
 *  place in the stone, `heat` 0..2.4. */
function crystalGlow(face: V, p: V, heat: F): V {
  const eye = positionWorld.sub(cameraPosition).normalize();
  const graze = face.dot(eye).abs().min(1).oneMinus();
  const up = reflect(eye, face).y;
  const sky = mix(vec3(0.05, 0.03, 0.03), vec3(0.55, 0.5, 0.56), smoothstep(0, 0.75, up));
  const day = GU.uNight.oneMinus().mul(0.8).add(0.2);
  const inner = snoise(p.mul(2.3)).mul(0.5).add(0.5);
  const deep = mix(vec3(0.035, 0.0005, 0.002), vec3(0.2, 0.004, 0.01), inner.mul(inner));
  return deep
    .add(vec3(0.34, 0.006, 0.012).mul(graze.mul(graze)))
    .add(sky.mul(graze.mul(0.35).add(0.05)).mul(day))
    .add(vec3(0.42, 0.003, 0.008).mul(heat).mul(inner.mul(0.5).add(0.18)));
}
export function bloodGlass(): T.Material {
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.16, metalness: 0, flatShading: true });
  const p = positionGeometry;
  const shell = vec3(snoise(p.mul(5)), snoise(p.mul(5).add(31)), snoise(p.mul(5).add(67)));
  m.colorNode = vec3(0.17, 0.003, 0.008);
  m.emissiveNode = crystalGlow(normalWorld.add(shell.mul(0.1)).normalize(), p, attribute<'vec2'>('aFire', 'vec2').x);
  return m;
}
/** The whole court of blood: `made` 0..1 it sets from its floor to its spires, `gone` 0..1 it falls apart from them;
 *  `span`: heights of its spires' points and of its floor. */
export interface CourtDials {
  made: BloodDial;
  gone: BloodDial;
  heat: BloodDial;
  span: ReturnType<typeof uniform<'vec2', T.Vector2>>;
}
export function courtGlass(src: T.MeshStandardMaterial, d: CourtDials): T.Material {
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.18, metalness: 0, side: T.DoubleSide });
  m.normalMap = src.normalMap;
  const lum = src.map ? texture(src.map).rgb.dot(vec3(0.3, 0.5, 0.2)) : float(0.5);
  const rough = snoise(ownPosition.mul(0.35))
    .mul(0.6)
    .add(snoise(ownPosition.mul(1.3)).mul(0.25));
  const h = ownPosition.y.sub(d.span.x).div(d.span.y.sub(d.span.x));
  const sets = d.made.mul(1.5).sub(0.25).sub(h.oneMinus()).add(rough.mul(0.2));
  const lasts = h.sub(d.gone.mul(1.6).sub(0.3)).add(rough.mul(0.35));
  // no flat floor: it ends in torn crystal, higher in the middle
  const teeth = snoise(vec3(ownPosition.xz.mul(0.42), 2))
    .mul(0.16)
    .add(snoise(vec3(ownPosition.xz.mul(1.1), 5)).mul(0.07));
  const ends = float(0.8).add(teeth).sub(h);
  m.maskNode = sets.greaterThan(0).and(lasts.greaterThan(0)).and(ends.greaterThan(0));
  m.colorNode = vec3(0.3, 0.004, 0.012).mul(lum.mul(2.2).add(0.12));
  // where it is still setting it is wet and glows
  const rim = smoothstep(0.1, 0, sets.min(lasts));
  m.emissiveNode = crystalGlow(normalWorld, ownPosition.mul(0.3), d.heat)
    .mul(lum.mul(1.7).add(0.1))
    .add(vec3(0.75, 0.012, 0.02).mul(rim));
  return m;
}
/** A thread; `aSeed`: seed, light 0..2. Its beads run along it. */
export function strandInk(): T.Material {
  const m = coverInk();
  const seed = attribute<'vec2'>('aSeed', 'vec2');
  m.colorNode = Fn(() => {
    const [u, v] = [uv().x.sub(0.5).mul(2), uv().y];
    const run = v.mul(3).sub(GU.uTime.mul(2.6)).add(seed.x);
    const bend = snoise(vec3(run.mul(0.8), seed.x, 1)).mul(0.3);
    const bead = snoise(vec3(run.mul(1.7), seed.x, 9))
      .mul(0.5)
      .add(0.5);
    const wide = bead.mul(bead).mul(0.34).add(0.16);
    const off = u.sub(bend).abs().div(wide);
    const body = smoothstep(1, 0.72, off);
    Discard(body.lessThan(0.02));
    const round = off.mul(off).oneMinus().max(0).sqrt();
    const ink = mix(vec3(0.09, 0.002, 0.004), vec3(0.2, 0.003, 0.007), round);
    const wet = smoothstep(0.8, 0.97, round).mul(0.03);
    return vec4(
      ink
        .add(wet)
        .add(vec3(0.5, 0.004, 0.012).mul(round).mul(seed.y))
        .mul(body),
      body,
    );
  })();
  return m;
}
/** Spilt blood; `aSeed`: seed, age 0..1 of its life. */
export function spillInk(): T.Material {
  const m = coverInk();
  const seed = attribute<'vec2'>('aSeed', 'vec2');
  m.colorNode = Fn(() => {
    const p = uv().sub(0.5).mul(2);
    const edge = fbm(vec3(p.mul(2.1), seed.x))
      .mul(0.34)
      .add(snoise(vec3(p.mul(6), seed.x)).mul(0.07));
    const grown = smoothstep(0, 0.12, seed.y).mul(0.78);
    const left = grown
      .sub(p.length())
      .add(edge)
      .sub(smoothstep(0.6, 1, seed.y).mul(0.95));
    const body = smoothstep(0, 0.05, left);
    Discard(body.lessThan(0.02));
    const ripple = snoise(vec3(ownPosition.xz.mul(1.4), GU.uTime.mul(0.4)));
    const rim = smoothstep(0.16, 0.02, left);
    const ink = mix(vec3(0.075, 0.002, 0.004), vec3(0.24, 0.006, 0.01), rim.mul(0.7).add(ripple.mul(0.2)));
    const shine = smoothstep(0.55, 0.8, ripple).mul(GU.uNight.oneMinus().mul(0.16).add(0.03));
    return vec4(ink.add(shine).mul(body), body.mul(0.94));
  })();
  return m;
}
/** The shadow of what hangs in the sky; `aSeed`: seed, how dark 0..1. */
export function gloomInk(): T.Material {
  const m = coverInk();
  const seed = attribute<'vec2'>('aSeed', 'vec2');
  m.colorNode = Fn(() => {
    const p = uv().sub(0.5).mul(2);
    const r = p.length().add(snoise(vec3(p.mul(3), GU.uTime.mul(0.5))).mul(0.025));
    const inside = smoothstep(0.98, 0.9, r);
    const line = smoothstep(0.05, 0, r.sub(0.93).abs()).mul(0.7);
    const a = inside.mul(0.62).add(line.mul(0.3)).mul(seed.y);
    return vec4(
      vec3(0.03, 0.001, 0.003)
        .mul(a)
        .add(vec3(0.55, 0.02, 0.03).mul(line).mul(seed.y)),
      a,
    );
  })();
  return m;
}
/** One bat from in front, beating its wings; `aSeed`: seed, how much of it is left 0..1. */
export function batInk(): T.Material {
  const m = new T.MeshBasicNodeMaterial({ side: T.DoubleSide });
  const seed = attribute<'vec2'>('aSeed', 'vec2');
  m.colorNode = Fn(() => {
    const flat = uv().sub(0.5).mul(2);
    const roll = sin(seed.x.mul(5.3)).mul(0.55);
    const [c, s] = [cos(roll), sin(roll)];
    const p = vec2(flat.x.mul(c).sub(flat.y.mul(s)), flat.x.mul(s).add(flat.y.mul(c))).mul(1.18);
    const beat = sin(GU.uTime.mul(sin(seed.x.mul(7)).mul(5).add(27)).add(seed.x.mul(3.1)));
    const x = p.x.abs().div(beat.abs().mul(-0.35).add(1).mul(seed.y.max(0.05)));
    const y = p.y.sub(x.mul(beat).mul(0.45));
    const top = x
      .oneMinus()
      .mul(0.12)
      .add(sin(x.mul(3)).mul(0.2));
    const low = x
      .oneMinus()
      .mul(-0.34)
      .add(sin(x.mul(9.4)).abs().mul(0.17))
      .sub(0.04);
    const wing = x.lessThan(0.98).and(y.lessThan(top)).and(y.greaterThan(low));
    const trunk = vec2(p.x.div(0.12), p.y.div(0.3)).length().lessThan(1);
    const ears = p.x.abs().sub(0.07).abs().mul(3).lessThan(float(0.44).sub(p.y)).and(p.y.greaterThan(0.2));
    Discard(
      wing
        .or(trunk)
        .or(ears.and(p.y.lessThan(0.42)))
        .not(),
    );
    const vein = smoothstep(0.05, 0, sin(x.mul(9.4)).abs().sub(0.03)).mul(0.5);
    const day = GU.uNight.oneMinus().mul(0.6).add(0.4);
    return vec4(mix(vec3(0.03, 0.002, 0.005), vec3(0.2, 0.008, 0.014), vein.add(x.mul(0.35))).mul(day), 1);
  })();
  return m;
}
/** What her sword leaves in the air: one red line at the point, and a thin wash of blood behind it. */
export function bloodSheet(a: T.Node<'vec3'>): T.Node<'vec4'> {
  const torn = fbm(vec3(a.x.mul(9), GU.uTime.mul(6), 4))
    .mul(0.5)
    .add(0.5);
  const there = smoothstep(0.35, 1, a.x.add(torn.mul(0.4)).sub(a.y.oneMinus().mul(0.6)))
    .mul(a.y)
    .mul(a.z);
  const line = smoothstep(0.9, 0.97, a.x)
    .mul(smoothstep(1, 0.985, a.x))
    .mul(a.y)
    .mul(a.z);
  return vec4(
    vec3(0.3, 0.004, 0.012)
      .mul(there)
      .add(vec3(0.7, 0.008, 0.02).mul(line)),
    there.mul(0.75),
  );
}
