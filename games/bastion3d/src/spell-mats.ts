// TSL of the frost knight's spells (spellFamily members: rgb adds light, alpha darkens what is behind it): rune circle,
// climbing rune wall, sky gate, frost on the ground, light beam and lightning. Runes are strokes drawn in the shader.
import { type FxIn, fbm, spellFamily, sstep, uRgb, voronoiEdge } from '@wc3dev/render';
import {
  abs,
  atan,
  clamp,
  cos,
  dot,
  exp,
  float,
  floor,
  fract,
  log,
  max,
  min,
  mix,
  normalView,
  positionGeometry,
  pow,
  sin,
  smoothstep,
  step,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { FROST_LIGHT } from './data/summon-fx.ts';
import { GU } from './uniforms.ts';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;
const TURN = Math.PI * 2;

const hash = (id: F, k: number): F => fract(sin(id.mul(12.9898).add(k * 7.31)).mul(43758.5453));
/** A glowing line where `d` is 0, `w` wide. */
const glowLine = (d: F, w: number): F => exp(abs(d).div(-w));
/** Angle of a point in the XZ plane, 0..1 of a turn. */
const turnOf = (p: V2): F => atan(p.y, p.x).div(TURN).add(0.5);
/** Cold light by heat 0..1..: deep, lit, white-hot. */
const cold = (k: F): V3 =>
  mix(
    mix(uRgb(FROST_LIGHT.deep), uRgb(FROST_LIGHT.lit), k.mul(2).saturate()),
    uRgb(FROST_LIGHT.hot),
    k.sub(0.5).saturate(),
  );

function segment(p: V2, a: V2, b: V2): F {
  const pa = p.sub(a);
  const ba = b.sub(a);
  return pa.sub(ba.mul(clamp(dot(pa, ba).div(dot(ba, ba)), 0, 1))).length();
}

/** Ink of rune `id` at q (y in -1..1): a stem and up to three strokes off it, some mirrored. */
function rune(q: V2, id: F): F {
  const p = vec2(q.x.mul(step(0.5, hash(id, 1)).mul(2).sub(1)), q.y);
  const hi = hash(id, 2).mul(0.6).add(0.2);
  const lo = hash(id, 3).mul(0.6).sub(0.7);
  const stem = segment(p, vec2(-0.25, -0.85), vec2(-0.25, 0.85));
  const a = segment(p, vec2(-0.25, hi), vec2(0.3, hi.sub(0.4)));
  const b = segment(p, vec2(-0.25, lo), vec2(0.3, lo.add(hash(id, 4).sub(0.35))));
  const c = segment(p, vec2(0.3, -0.85), vec2(0.3, 0.2)).add(step(hash(id, 5), 0.55).mul(9));
  const d = min(min(stem, a), min(b, c));
  return sstep(0.17, 0.07, d).add(exp(d.mul(-6)).mul(0.28));
}

/** A ring of `n` runes: `turn` round it, `y` -1..1 across it, each cell `w` half-heights wide. */
function runeRing(turn: F, y: F, n: number, w: number): F {
  const u = fract(turn).mul(n);
  return rune(vec2(fract(u).sub(0.5).mul(w), y), floor(u)).mul(sstep(1.2, 1, abs(y)));
}

/** Distance to the lines of the star polygon {n / k} of radius `R`, at radius r and `turn`. */
function star(r: F, turn: F, R: number, n: number, k: number): F {
  const a = fract(turn.mul(n))
    .sub(0.5)
    .mul(TURN / n);
  const off = R * Math.cos((Math.PI * k) / n);
  let d: F = float(9);
  for (let j = -2; j <= 2; j++) d = min(d, abs(r.mul(cos(a.add((j * TURN) / n))).sub(off)));
  return d;
}

/** Summoning circle: rune rings turning against each other round an eight-pointed star, drawn by a sweep of light. */
function circleSpell({ t, seed }: FxIn): V4 {
  const p = positionGeometry.xz;
  const r = p.length();
  const turn = turnOf(p);
  const spin = t.mul(0.3).add(t.mul(t).mul(0.25)).add(seed);
  const open = clamp(t.mul(8), 0, 1);
  const drawn = sstep(0.02, -0.04, fract(turn.add(seed)).sub(open.mul(1.1)));
  const frame = glowLine(r.sub(0.955), 0.008)
    .add(glowLine(r.sub(0.915), 0.005).mul(0.7))
    .add(glowLine(r.sub(0.735), 0.006).mul(0.85));
  const outer = runeRing(turn.add(spin), r.sub(0.825).div(0.07), 44, 1.65);
  const arms = star(r, turn.sub(spin.mul(0.7)), 0.73, 8, 3);
  const lines = glowLine(arms, 0.008)
    .mul(step(r, 0.735))
    .mul(smoothstep(0.36, 0.5, r));
  const inner = runeRing(turn.sub(spin.mul(1.6)), r.sub(0.36).div(0.058), 22, 1.7);
  const heart = glowLine(star(r, turn.add(spin), 0.27, 6, 2), 0.006).mul(step(r, 0.275));
  const hub = glowLine(r.sub(0.44), 0.006).add(glowLine(r.sub(0.28), 0.006));
  const flow = pow(
    sin(
      turn
        .mul(3)
        .add(log(r.add(0.05)).mul(0.7))
        .sub(GU.uTime.mul(0.8))
        .mul(TURN),
    )
      .mul(0.5)
      .add(0.5),
    3,
  ).mul(smoothstep(0.95, 0.3, r));
  const ink = frame
    .add(outer)
    .mul(drawn)
    .add(
      lines
        .add(inner)
        .add(heart)
        .add(hub)
        .mul(smoothstep(0.3, 1, open)),
    );
  const pulse = exp(pow(t.sub(0.17).mul(16), 2).negate())
    .mul(1.1)
    .add(0.85);
  const fade = sstep(1, 0.68, t);
  const glow = flow
    .mul(0.16)
    .add(exp(r.mul(-4.5)).mul(0.4))
    .mul(open);
  const light = cold(ink.mul(0.75)).mul(ink).add(uRgb(FROST_LIGHT.soulful).mul(glow)).mul(pulse).mul(fade);
  return vec4(light, sstep(1, 0.86, r).mul(open).mul(fade).mul(0.62));
}

/** Rune wall: a band of runes turning round an upright cylinder (y 0..1) over a curtain of light. */
function wallSpell({ t, seed }: FxIn): V4 {
  const p = positionGeometry;
  const turn = turnOf(p.xz);
  const way = step(0.5, seed).mul(2).sub(1);
  const spun = turn.add(way.mul(t).mul(0.6)).add(seed);
  const ink = runeRing(spun, p.y.sub(0.55).div(0.3), 24, 1.5);
  const rails = glowLine(p.y.sub(0.17), 0.025).add(glowLine(p.y.sub(0.93), 0.025));
  const curtain = pow(p.y.oneMinus(), 2).mul(
    sin(turn.mul(14 * TURN).add(GU.uTime.mul(5)))
      .mul(0.3)
      .add(0.7),
  );
  const env = smoothstep(0, 0.12, t).mul(sstep(1, 0.45, t));
  const k = ink.mul(0.85).add(rails.mul(0.3)).add(curtain.mul(0.14));
  return vec4(cold(k.mul(0.8)).mul(k).mul(env), ink.mul(env).mul(0.2));
}

/** Sky gate: a whirl of storm cloud round a burning eye, rune ring in its rim, lightning inside. */
function gateSpell({ t, seed }: FxIn): V4 {
  const p = positionGeometry.xz;
  const r = p.length();
  const turn = turnOf(p);
  const a = turn
    .mul(TURN)
    .add(log(r.add(0.06)).mul(2.6))
    .add(GU.uTime.mul(1.5));
  const n = fbm(vec3(cos(a).mul(r).mul(2.4), sin(a).mul(r).mul(2.4), GU.uTime.mul(0.35).add(seed.mul(9))));
  const rim = r.add(n.mul(0.3));
  const body = sstep(0.98, 0.7, rim);
  const arms = pow(
    sin(a.mul(3).add(n.mul(2.6)))
      .mul(0.5)
      .add(0.5),
    2.2,
  );
  const env = smoothstep(0, 0.08, t).mul(sstep(1, 0.8, t));
  const eye = exp(r.mul(-6))
    .mul(0.9)
    .add(exp(r.mul(-16)).mul(0.9));
  const storm = step(0.8, hash(floor(GU.uTime.mul(13)), 3))
    .mul(smoothstep(0.05, 0.4, n))
    .mul(1.6);
  const runes = runeRing(turn.sub(GU.uTime.mul(0.05)), r.sub(0.8).div(0.065), 40, 1.8).mul(sstep(0.99, 0.84, rim));
  const cloud = arms.mul(body).mul(r.oneMinus().mul(0.5).add(0.04)).mul(storm.add(0.6));
  const k = cloud
    .add(eye)
    .add(runes.mul(0.8))
    .add(glowLine(rim.sub(0.72), 0.05).mul(0.4));
  return vec4(cold(k).mul(k).mul(env), body.mul(env).mul(smoothstep(0, 0.35, r).mul(0.32).add(0.6)));
}

/** Frost left on the ground: a ragged patch veined with crystal, creeping out and melting away. */
function frostSpell({ t, seed }: FxIn): V4 {
  const p = positionGeometry.xz;
  const r = p.length();
  const at = p.mul(1.8).add(vec2(seed.mul(37), seed.mul(11)));
  const n = fbm(vec3(at, seed.mul(5)));
  const grow = sstep(1, 0, t).mul(0.2).oneMinus();
  const mask = smoothstep(grow.mul(0.2), grow, r.add(n.mul(0.55))).oneMinus();
  const veins = sstep(0.07, 0, voronoiEdge(at.mul(2.6)));
  const fine = sstep(0.1, 0, voronoiEdge(at.mul(6.5)));
  const env = smoothstep(0, 0.2, t).mul(sstep(1, 0.35, t));
  const k = mask.mul(veins.mul(0.2).add(fine.mul(0.1)).add(0.035)).mul(env);
  return vec4(vec3(0.55, 0.74, 0.92).mul(k), mask.mul(env).mul(0.16));
}

/** Pillar of light (upright cylinder, y 0..1), brightest where the surface faces the camera. */
function beamSpell({ t, seed }: FxIn): V4 {
  const p = positionGeometry;
  const face = pow(abs(normalView.z), 2.5);
  const a = turnOf(p.xz).mul(TURN);
  const n = fbm(vec3(cos(a).mul(1.3), p.y.mul(1.6).sub(GU.uTime.mul(1.8)), sin(a).mul(1.3).add(seed.mul(9))));
  const env = smoothstep(0, 0.08, t).mul(pow(t.oneMinus(), 1.5)).mul(pow(p.y.oneMinus(), 1.6));
  const k = face.mul(n.mul(0.5).add(0.6)).mul(env);
  return vec4(cold(k).mul(k), 0);
}

/** Lightning ribbon (u across it): a white core in a blue sheath, flickering out. */
function boltSpell({ t, seed }: FxIn): V4 {
  const d = abs(uv().x.sub(0.5));
  const flick = step(0.35, hash(floor(t.mul(9)).add(seed.mul(50)), 2))
    .mul(0.7)
    .add(0.3);
  const k = exp(d.mul(-9))
    .mul(0.5)
    .add(exp(d.mul(-34)).mul(1.4))
    .mul(sstep(0.5, 0.4, d));
  return vec4(cold(max(k, 0)).mul(k).mul(flick).mul(pow(t.oneMinus(), 1.2)).mul(1.5), 0);
}

/** Material factories for FxInstances, one per spell look (one program). */
export const SPELL = spellFamily({
  circle: circleSpell,
  wall: wallSpell,
  gate: gateSpell,
  frost: frostSpell,
  beam: beamSpell,
  bolt: boltSpell,
});
