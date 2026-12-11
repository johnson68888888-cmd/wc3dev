// TSL of the frost knight's blood aura (spellFamily members, spell-mats.ts): the sigil under the feet, the flames on
// its rim and the stains it leaves. The sigil moves with the knight but its noise and veins lie in the world, so the
// ground seems to bleed as the knight passes. For `aura` and `flame`, t is the aura's strength 0..1.
import { type FxIn, fbm, sstep, uRgb, voronoiEdge } from '@wc3dev/render';
import {
  abs,
  exp,
  fract,
  log,
  mix,
  normalView,
  positionGeometry,
  positionWorld,
  pow,
  sin,
  smoothstep,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import type * as THREE from 'three/webgpu';
import { BLOOD_LIGHT } from './data/summon-fx.ts';
import { glowLine, runeRing, turnOf } from './spell-ink.ts';
import { GU } from './uniforms.ts';

type F = THREE.Node<'float'>;
type V3 = THREE.Node<'vec3'>;
type V4 = THREE.Node<'vec4'>;
const TURN = Math.PI * 2;

/** Blood light by heat 0..1..: deep, lit, hot. */
const blood = (k: F): V3 =>
  mix(
    mix(uRgb(BLOOD_LIGHT.deep), uRgb(BLOOD_LIGHT.lit), k.mul(2).saturate()),
    uRgb(BLOOD_LIGHT.hot),
    k.sub(0.5).saturate(),
  );

/** The sigil: a pool of dark blood with a torn burning rim, blood whirling inward and heartbeats running outward.
 *  Runes turn in it and flare up while the knight stands (seed: 1 still, 0 walking). */
export function auraSpell({ t, seed }: FxIn): V4 {
  const w = positionWorld.xz;
  const p = positionGeometry.xz;
  const n = fbm(vec3(w.mul(1.3), GU.uTime.mul(0.45)));
  const turn = turnOf(p);
  const r = p.length().add(n.mul(0.2));
  const patchy = smoothstep(-0.3, 0.4, fbm(vec3(w.mul(0.9), GU.uTime.mul(0.3).add(7))));
  const d = r.sub(0.8);
  const rim = exp(abs(d).div(-0.028))
    .add(exp(abs(d).div(-0.11)).mul(0.5))
    .mul(patchy.mul(0.6).add(0.55));
  const whirl = pow(
    sin(
      turn
        .mul(3)
        .add(log(r.abs().add(0.1)))
        .add(GU.uTime.mul(0.3))
        .mul(TURN)
        .add(n.mul(3)),
    )
      .mul(0.5)
      .add(0.5),
    2.5,
  )
    .mul(sstep(0.84, 0.55, r))
    .mul(smoothstep(0.02, 0.35, r));
  const veins = sstep(0.08, 0, voronoiEdge(w.mul(1.9).add(n.mul(0.6)))).mul(sstep(0.86, 0.4, r));
  const beat = fract(GU.uTime.mul(0.62));
  const wave = glowLine(r.sub(beat.mul(0.82)), 0.05).mul(beat.oneMinus());
  const still = p.length();
  const runes = runeRing(turn.add(GU.uTime.mul(0.04)), still.sub(0.6).div(0.08), 26, 1.7)
    .add(glowLine(still.sub(0.5), 0.007))
    .mul(patchy.mul(0.6).add(0.4))
    .mul(seed.mul(0.75).add(0.25));
  const k = rim
    .mul(0.75)
    .add(whirl.mul(0.3))
    .add(veins.mul(0.3))
    .add(wave.mul(0.22))
    .add(runes.mul(0.7))
    .mul(sstep(1, 0.9, still))
    .mul(t);
  return vec4(
    blood(k.mul(0.85)).mul(k),
    sstep(0.95, 0.6, r)
      .mul(sstep(1, 0.9, still))
      .mul(t)
      .mul(0.72),
  );
}

/** Flames of blood (upright cylinders, v 0 at the foot), dimmer on the inner one: tongues rooted in the world. */
export function flameSpell({ t }: FxIn): V4 {
  const y = uv().y;
  const w = positionWorld;
  const up = w.y.mul(0.8).sub(GU.uTime.mul(1.2));
  const n = fbm(vec3(w.x.mul(2.2), up, w.z.mul(2.2)));
  const gaps = smoothstep(-0.25, 0.35, fbm(vec3(w.x.mul(0.8), GU.uTime.mul(0.5), w.z.mul(0.8))));
  const tall = gaps.mul(0.55).add(n.mul(0.9)).add(0.42);
  const k = smoothstep(0, 0.7, tall.sub(y))
    .mul(pow(y.oneMinus(), 0.8))
    .mul(smoothstep(0, 0.12, y))
    .mul(abs(normalView.z).mul(0.85).add(0.15))
    .mul(smoothstep(0.4, 0.75, positionGeometry.xz.length()).mul(0.55).add(0.45))
    .mul(t);
  return vec4(blood(k.mul(1.15)).mul(k), k.mul(0.6));
}

/** Blood left on the ground: a ragged dark stain with glowing veins that cool and dry up. */
export function stainSpell({ t, seed }: FxIn): V4 {
  const p = positionGeometry.xz;
  const at = p.mul(1.6).add(vec2(seed.mul(37), seed.mul(11)));
  const n = fbm(vec3(at, seed.mul(5)));
  const mask = sstep(0.95, 0.35, p.length().add(n.mul(0.6)));
  const veins = sstep(0.1, 0, voronoiEdge(positionWorld.xz.mul(1.9).add(n.mul(0.5))));
  const env = smoothstep(0, 0.1, t).mul(sstep(1, 0.3, t));
  const k = mask.mul(veins).mul(pow(t.oneMinus(), 2)).mul(env);
  return vec4(blood(k).mul(k.mul(0.7)), mask.mul(env).mul(0.42));
}
