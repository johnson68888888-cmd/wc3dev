// Animated spell surfaces. Alpha consumes background light, HDR ink adds it back at the hot edges.
import { TAU } from '@wc3dev/core';
import { type FxIn, fbm, snoise, spellFamily, sstep } from '@wc3dev/render';
import {
  abs,
  cos,
  exp,
  float,
  fract,
  max,
  mix,
  positionGeometry,
  pow,
  sin,
  smoothstep,
  step,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import type * as T from 'three/webgpu';
import { glowLine, turnOf } from '../heroes/spell-ink.ts';
import { GU } from '../render/uniforms.ts';
import { echoStart } from './strike-timing.ts';

type F = T.Node<'float'>;
type V3 = T.Node<'vec3'>;
type V4 = T.Node<'vec4'>;
export const TONE = {
  magma: 0,
  rift: 1,
  sun: 2,
  venom: 3,
  wind: 4,
  steel: 5,
  iron: 6,
  ichor: 7,
  soul: 8,
  gilt: 9,
  silver: 10,
} as const;
const clock = GU.uTime;

function dye(seed: F): V3 {
  const fire = mix(vec3(2.65, 0.24, 0.014), vec3(0.52, 0.082, 2.49), step(0.5, seed));
  const light = mix(vec3(2.24, 0.407, 0.089), vec3(0.04, 2.08, 1.05), step(2.5, seed));
  const air = mix(vec3(2.9, 1.58, 0.4), vec3(0.33, 1.43, 2.45), step(4.5, seed));
  const spectral = mix(vec3(3.97, 0.018, 0.062), vec3(0.76, 0.29, 3.94), step(7.5, seed));
  return mix(mix(mix(fire, light, step(1.5, seed)), air, step(3.5, seed)), spectral, step(6.5, seed));
}
function plasma(seed: F, k: F): V3 {
  const f = max(k, 0);
  return dye(seed)
    .mul(f)
    .add(vec3(1.9, 1.38, 0.96).mul(f.mul(f).mul(0.6)));
}

/** The king’s eclipse pulls a torn corona towards its pupil. */
function eclipse({ t, seed }: FxIn): V4 {
  const p = positionGeometry.xz;
  const r = length2(p.x.mul(0.79), abs(p.y).mul(1.13).add(abs(p.x).mul(0.29)));
  const turn = turnOf(p);
  const a = turn.mul(TAU);
  const radial = vec3(cos(a), sin(a), r.sub(clock.mul(0.76)));
  const n = fbm(radial.mul(vec3(3.9, 3.9, 2.6)));
  const corona = fbm(vec3(p.mul(4.4), clock.mul(0.58)).add(n.mul(0.54)));
  const rim = r.sub(0.466).add(corona.mul(0.048));
  const veins = pow(abs(sin(a.mul(44).add(n.mul(12)))), 4);
  const haze = glowLine(rim.sub(corona.mul(0.066)), 0.132)
    .mul(n.add(0.57))
    .mul(veins.mul(0.85).add(0.52));
  const lip = glowLine(rim.add(n.mul(0.009)), 0.014)
    .mul(1.86)
    .add(glowLine(rim, 0.046).mul(0.72));
  const flares = smoothstep(0.08, 0.54, corona.add(n.mul(0.57)))
    .mul(veins.mul(0.96).add(0.43))
    .mul(sstep(0.97, 0.56, r));
  const mask = sstep(0.018, -0.015, rim);
  const pupil = length2(p.x.mul(4.1), p.y.mul(1.13)).add(n.mul(0.05));
  const iris = glowLine(pupil.sub(0.31), 0.044)
    .mul(1.34)
    .add(glowLine(pupil.sub(0.4), 0.17).mul(veins).mul(0.49));
  const k = haze
    .mul(1.3)
    .add(lip.mul(0.53))
    .add(flares.mul(1.55))
    .mul(sstep(1, 0.65, r))
    .mul(smoothstep(0.386, 0.486, r));
  const glow = dye(seed)
    .mul(k.mul(0.52))
    .add(vec3(0.83, 0.315, 0.225).mul(k.pow(2)).mul(0.12))
    .add(vec3(1.84, 0.31, 0.074).mul(iris).mul(mask));
  const core = vec3(0.008, 0.002, 0.014).add(
    dye(seed)
      .mul(corona.add(0.55).mul(0.059))
      .mul(smoothstep(0.05, 0.44, r)),
  );
  return vec4(glow.add(core.mul(mask)).mul(t), mask.mul(t));
}
function length2(x: F, y: F): F {
  return x.mul(x).add(y.mul(y)).sqrt();
}

/** The surface fractures first, then a layer of cinders slides across the stationary cracks. */
function fissure({ t, seed }: FxIn): V4 {
  const p = positionGeometry.xz;
  const r = p.length();
  const a = turnOf(p).mul(TAU);
  const n = fbm(vec3(p.mul(5.4), seed));
  const soot = snoise(vec3(p.mul(12), clock.mul(0.87)));
  const seam = sin(a.mul(9).add(n.mul(3.9)).add(r.mul(8)));
  const fault = glowLine(seam, 0.095).mul(sstep(0.98, 0.27, r));
  const fine = glowLine(n.add(soot.mul(0.052)), 0.041).mul(0.68);
  const heat = sin(r.mul(29).sub(clock.mul(6)).add(n.mul(4)))
    .mul(0.34)
    .add(0.74);
  const bed = sstep(0.99, 0.6, r.add(n.mul(0.16)));
  const k = fault.mul(1.45).add(fine).mul(heat).add(glowLine(r, 0.28).mul(0.58));
  const char = vec3(0.042, 0.018, 0.028).mul(soot.add(0.74));
  return vec4(plasma(seed, k.mul(t)).add(char).mul(bed.mul(t)), bed.mul(0.87).mul(t));
}

/** Jagged veins. A shock travelling outside the first blow leaves the centre untouched. */
function faultLines({ t, seed }: FxIn): V4 {
  const p = positionGeometry.xz;
  const r = p.length();
  const a = turnOf(p).mul(TAU);
  const eclipse = step(0.5, seed);
  const n = fbm(vec3(p.mul(5.3), seed));
  const grain = snoise(vec3(p.mul(27), seed));
  const erosion = n.mul(2.13).add(grain.mul(0.34));
  const heave = sin(a.mul(3).add(r.mul(5))).mul(1.7);
  const split = sin(a.mul(9).add(erosion).add(heave));
  const width = abs(split).mul(r.mul(0.8).add(0.3));
  const veins = glowLine(width, 0.086).add(glowLine(width, 0.41).mul(0.15));
  const branches = glowLine(n.add(grain.mul(0.08)).sub(0.16), 0.038).mul(0.46);
  const lip = sstep(1, 0.87, r).mul(smoothstep(0.64, 0.96, r));
  const edge = r.add(n.mul(0.19)).add(grain.mul(0.053));
  const visible = mix(smoothstep(echoStart, echoStart + 0.064, r), float(1), eclipse)
    .mul(sstep(1.01, 0.79, edge))
    .mul(sstep(1, 0.954, r));
  const swell = sin(r.mul(17).sub(clock.mul(7)).add(n.mul(5)))
    .mul(0.24)
    .add(0.76);
  const flow = veins.add(branches).mul(swell).mul(lip.mul(0.93).add(0.58));
  const crust = n.mul(0.47).add(grain.mul(0.16)).add(0.58).saturate();
  const char = mix(vec3(0.11, 0.024, 0.004), vec3(0.039, 0.002, 0.071), eclipse);
  const light = plasma(seed, flow.mul(t)).add(char.mul(crust));
  return vec4(light, crust.mul(0.71).add(0.11)).mul(visible.mul(t));
}

/** A concave, irregular cobweb over translucent venom with islands of pigment. */
function venom({ t, seed }: FxIn): V4 {
  const p = positionGeometry.xz;
  const r = p.length();
  const a = turnOf(p).mul(TAU);
  const n = fbm(vec3(p.mul(4.5), clock.mul(0.28)));
  const warp = sin(a.mul(3).add(0.8))
    .mul(0.54)
    .add(sin(a.mul(5)).mul(0.38));
  const lobes = abs(sin(a.mul(5).add(warp).add(n.mul(0.16))));
  const radial = r.mul(lobes.mul(0.21).add(0.94)).add(n.mul(0.049)).add(warp.mul(0.035));
  const strands = abs(fract(radial.mul(3.86)).sub(0.5));
  const ink = glowLine(strands, 0.031).add(glowLine(lobes, 0.05)).mul(0.86);
  const mask = sstep(1, 0.89, radial).mul(sstep(1, 0.95, r));
  const caustic = glowLine(n.sub(0.16), 0.12).mul(0.48).add(ink);
  const wet = vec3(0.008, 0.062, 0.049).add(vec3(0.17, 0.58, 0.012).mul(n.add(0.16).saturate()));
  return vec4(plasma(seed, caustic.mul(t)).add(wet).mul(mask.mul(t)), mask.mul(0.78).mul(t));
}

/** Torn uprushing vapour on an open cylinder. */
function torrent({ t, seed }: FxIn): V4 {
  const p = positionGeometry;
  const a = turnOf(p.xz).mul(TAU).add(p.y.mul(3.8)).sub(clock.mul(3.2));
  const cloud = fbm(vec3(cos(a).mul(2), sin(a).mul(2), p.y.mul(3.6).sub(clock.mul(3.1))));
  const thread = sin(a.mul(4).add(cloud.mul(3)).sub(p.y.mul(18)));
  const env = smoothstep(0, 0.09, p.y).mul(sstep(1, 0.16, p.y.add(cloud.mul(0.26))));
  const k = glowLine(thread, 0.145).mul(0.86).add(cloud.add(0.26).saturate().mul(0.62));
  return vec4(plasma(seed, k).mul(t.mul(env)), env.mul(t).mul(0.37));
}

/** Wispy streak centred on a ray, brightest along its axis. */
function ray({ t, seed }: FxIn): V4 {
  const p = positionGeometry;
  const r = length2(p.x, p.y);
  const n = snoise(vec3(p.xy.mul(4), p.z.mul(6).sub(clock.mul(12))));
  const f = glowLine(r, 0.094)
    .add(glowLine(r, 0.235).mul(0.39))
    .mul(sstep(0.5, 0.32, r));
  const k = f
    .mul(n.mul(0.35).add(0.83))
    .mul(smoothstep(0, 0.09, p.z))
    .mul(sstep(1, 0.85, p.z));
  return vec4(plasma(seed, k).mul(t), 0);
}
function mote({ t, seed }: FxIn): V4 {
  const p = positionGeometry.xz;
  const r = p.length();
  const core = exp(r.mul(-5.4)).mul(1.78);
  const flare = exp(abs(p.y).mul(-48))
    .mul(0.92)
    .add(exp(abs(p.x).mul(-32)).mul(0.55));
  const env = sstep(1, 0.19, r);
  return vec4(plasma(seed, core.add(flare.mul(0.68)).mul(env)).mul(t), 0);
}

/** Tapered flight feather. Shafts, herringbone barbs and gaps follow the curved silhouette. */
function feather({ t }: FxIn): V4 {
  const p = positionGeometry;
  const r = abs(p.x);
  const u = p.y;
  const wing = sin(u.mul(Math.PI)).saturate().pow(0.68).mul(u.mul(-0.25).add(0.61));
  const fit = r.div(wing.add(0.001));
  const barbs = sin(u.sub(r.mul(0.21)).mul(142))
    .mul(0.5)
    .add(0.5);
  const quill = glowLine(r, 0.044);
  const edge = glowLine(fit.sub(0.88), 0.072).mul(0.53);
  const mask = sstep(1.04, 0.85, fit).mul(smoothstep(0.025, 0.12, u));
  const k = quill
    .add(edge)
    .add(barbs.mul(0.14))
    .add(smoothstep(0.23, 1, u).mul(0.36));
  const light = vec3(1.76, 0.91, 0.21)
    .mul(k)
    .add(vec3(0.46, 0.53, 0.5).mul(quill))
    .add(vec3(0.21, 0.091, 0.032));
  return vec4(light.mul(mask).mul(t), mask.mul(t).mul(0.89));
}
/** A torn vertical slit. Fractured dark plates and a thin hot seam absorb the landscape behind it. */
function veil({ t, seed }: FxIn): V4 {
  const p = positionGeometry.xz;
  const y = abs(p.y);
  const n = fbm(vec3(p.mul(vec2(5.1, 2.2)), clock.mul(-0.7)));
  const grain = snoise(vec3(p.mul(vec2(19, 7)), clock.mul(1.6)));
  const x = abs(p.x.add(n.mul(0.062)).add(grain.mul(0.009)));
  const taper = sstep(0.96, 0.04, y);
  const width = taper.mul(t.mul(0.19).add(0.042));
  const edge = x.sub(width).add(n.mul(0.098)).add(grain.mul(0.014));
  const voidMask = sstep(0.047, -0.007, edge);
  const filaments = glowLine(edge, 0.008).mul(1.66).add(glowLine(edge, 0.061).mul(0.47));
  const folds = abs(sin(n.mul(6).add(x.mul(25)).sub(clock.mul(4)))).pow(6);
  const rays = folds
    .mul(n.add(0.65))
    .mul(exp(x.mul(-4.3)))
    .mul(1.39);
  const core = glowLine(x, 0.011).mul(t.mul(1.9));
  const energy = filaments.add(rays).add(core);
  const a = sstep(0.985, 0.7, y)
    .mul(t)
    .mul(sstep(0.87, 0.46, x));
  const ink = plasma(seed, energy).add(vec3(0.018, 0.002, 0.023));
  return vec4(ink.mul(a), voidMask.mul(a));
}
export const RITUAL = spellFamily({ veil, eclipse, fissure, faultLines, venom, torrent, ray, mote, feather });
