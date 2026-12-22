// The mountain lord's fire, smoke and sparks: one premultiplied shader. Flames carry their own body, so a stack of
// them turns deep orange instead of burning out to white, and their tips break off into soot.
import { fbm, snoise, spellFamily, sstep } from '@wc3dev/render';
import { attribute, float, mix, smoothstep, uv, vec2, vec3, vec4 } from 'three/tsl';
import type * as T from 'three/webgpu';
import { CardPool } from '../fx/cards.ts';
import { liquidFacing } from '../fx/melt.ts';
import { GU } from '../render/uniforms.ts';

type F = T.Node<'float'>;

/** Glowing rock and flame by temperature 0..1: dull red, orange, and a small yellow heart only near 1. */
export function blaze(k: F): T.Node<'vec3'> {
  return mix(vec3(0.16, 0.008, 0.001), vec3(1.15, 0.13, 0.008), smoothstep(0.05, 0.46, k))
    .add(vec3(1.3, 0.5, 0.045).mul(smoothstep(0.42, 0.82, k)))
    .add(vec3(0.9, 1.05, 0.46).mul(smoothstep(0.8, 1.12, k)));
}

/** Dark crust over a glowing body, lit by the sun a little and by its own heat a lot. */
export function lava(heat: F, flow: F, fine: F): T.Node<'vec3'> {
  const { up, edge } = liquidFacing();
  // cooling skin in long strings: black over most of a cool sheet, torn to the glow where it is hot or folded
  const skin = flow.add(fine.mul(0.42)).sub(heat.mul(0.95)).add(0.5);
  const crust = smoothstep(-0.12, 0.2, skin);
  const k = heat.mul(0.5).add(flow.mul(0.42)).add(fine.mul(0.16)).add(0.08).sub(edge.mul(0.24)).sub(crust.mul(0.5));
  const light = up
    .mul(0.5)
    .add(0.5)
    .mul(mix(float(1), float(0.35), GU.uNight));
  const glow = blaze(k.clamp(0, 0.95)).mul(crust.mul(0.86).oneMinus());
  return glow.add(vec3(0.085, 0.062, 0.052).mul(crust).mul(light).mul(fine.mul(0.5).add(1)));
}

// A tongue leans and tears along its length. Two noise scales climb at different speeds so no outline repeats.
function flame(time: F) {
  const { x: seed, y: heat } = attribute<'vec2'>('aSeed');
  const y = uv().y;
  const x = uv().x.mul(2).sub(1);
  const rise = y.mul(2.3).sub(time.mul(2.5));
  const sway = fbm(vec3(x.mul(0.8).add(seed), rise.mul(0.75), seed.add(time.mul(0.3))));
  const side = x.add(sway.mul(y.mul(1.05).add(0.1)));
  const fine = snoise(vec3(side.mul(3.1).add(seed), rise.mul(2.1), seed.sub(time.mul(0.7))));
  const half = y
    .oneMinus()
    .max(0)
    .pow(0.72)
    .mul(0.6)
    .mul(smoothstep(-0.14, 0.2, y))
    .add(0.015);
  const tear = fine.mul(y.mul(0.62).add(0.16)).add(sway.mul(0.36)).add(y.mul(y).mul(0.34));
  const body = float(1).sub(side.abs().div(half)).sub(tear);
  const inside = x
    .abs()
    .oneMinus()
    .smoothstep(0, 0.16)
    .mul(sstep(1, 0.86, y));
  const cover = smoothstep(0, 0.3, body).mul(inside);
  const k = body.mul(0.6).add(heat.mul(0.42)).sub(y.mul(0.5)).add(fine.mul(0.1)).add(0.12);
  const foot = smoothstep(0, 0.2, y.sub(x.mul(x).mul(0.16)));
  return vec4(blaze(k).mul(cover).mul(foot).mul(1.25), cover.mul(foot).mul(0.58));
}

// Low fire lying along the ground: one sheet torn into many uneven tongues that run into each other.
function hearth(time: F) {
  const { x: seed, y: heat } = attribute<'vec2'>('aSeed');
  const y = uv().y;
  const x = uv().x.mul(2).sub(1);
  const lick = fbm(vec3(x.mul(1.5).add(seed), y.mul(0.7).sub(time.mul(1.5)), seed.sub(time.mul(0.45))));
  const fine = snoise(vec3(x.mul(4.6).add(seed).add(lick), y.mul(2.6).sub(time.mul(3.6)), seed));
  const round = x.mul(x);
  const crown = round.oneMinus().max(0).mul(lick.mul(0.95).add(0.52));
  // the front of the bed is round and thin, so it sits on the ground instead of standing on a straight line
  const foot = smoothstep(0.02, 0.34, y.sub(round.mul(0.3)).add(fine.mul(0.07)));
  const body = crown.sub(y).add(fine.mul(y.mul(0.3).add(0.05)));
  const cover = smoothstep(0, 0.26, body)
    .mul(foot)
    .mul(sstep(1, 0.85, y));
  const k = body.mul(0.95).add(heat.mul(0.4)).add(fine.mul(0.12)).add(0.1);
  return vec4(blaze(k).mul(cover).mul(1.1), cover.mul(0.5));
}

// Billowing soot, lit from below while it is young.
function smoke(time: F) {
  const { x: seed, y: u } = attribute<'vec2'>('aSeed');
  const p = uv().mul(2).sub(1);
  const n = fbm(vec3(p.mul(1.25).add(seed), u.mul(1.5).add(time.mul(0.12)).add(seed)));
  const lump = fbm(vec3(p.mul(2.7).sub(seed), u.add(n.mul(0.8))));
  const body = smoothstep(0.05, 0.75, p.length().oneMinus().add(n.mul(0.7)).add(lump.mul(0.22)).sub(u.mul(0.34)));
  const light = p.y.mul(0.3).add(lump.mul(0.9)).add(0.62);
  const day = mix(float(1), float(0.34), GU.uNight);
  const ash = vec3(0.092, 0.078, 0.07).mul(light.max(0.2)).mul(day);
  const glow = blaze(lump.mul(0.5).add(0.36))
    .mul(sstep(0.36, 0, u))
    .mul(p.y.mul(-0.4).add(0.6))
    .mul(0.4);
  const a = body
    .mul(smoothstep(0, 0.07, u))
    .mul(sstep(1, 0.42, u))
    .mul(0.62);
  return vec4(ash.add(glow).mul(a), a);
}

// Sparks and soft halos: aTint carries the light, so it only ever adds.
function spark() {
  const d = uv().sub(0.5).length().mul(2);
  const core = sstep(0.42, 0, d);
  return vec4(attribute<'vec3'>('aTint').mul(d.oneMinus().max(0).pow(2.2).add(core)), 0);
}

/** A column of rising heat seen from the side, used where a whole sheet of fire stands up. */
function plume(time: F) {
  const { x: seed, y: u } = attribute<'vec2'>('aSeed');
  const p = vec2(uv().x.mul(2).sub(1), uv().y);
  const n = fbm(vec3(p.x.mul(1.5).add(seed), p.y.mul(1.1).sub(time.mul(1.5)), seed));
  const wide = p.y.mul(0.5).add(0.36);
  const body = smoothstep(
    0.02,
    0.5,
    float(1)
      .sub(p.x.add(n.mul(0.4)).abs().div(wide))
      .add(n.mul(0.75)),
  );
  const a = body
    .mul(sstep(1, 0.35, p.y.add(n.mul(0.2))))
    .mul(smoothstep(0, 0.12, p.y))
    .mul(sstep(1, 0.5, u))
    .mul(0.7);
  const shade = n
    .mul(0.6)
    .add(0.7)
    .mul(mix(float(1), float(0.34), GU.uNight));
  const ember = blaze(n.mul(0.5).add(0.5).sub(p.y.mul(0.8)))
    .mul(sstep(0.5, 0, u))
    .mul(0.5);
  return vec4(vec3(0.15, 0.112, 0.085).mul(shade).add(ember).mul(a), a);
}

export type Layer = 'flame' | 'hearth' | 'smoke' | 'spark' | 'plume';

/** The layers on one clock. `pool` makes a capped pool of one of them. */
export class FurnaceInk {
  private readonly layers;

  constructor(time: F) {
    this.layers = spellFamily({
      flame: () => flame(time),
      hearth: () => hearth(time),
      smoke: () => smoke(time),
      spark: () => spark(),
      plume: () => plume(time),
    });
  }

  pool(kind: Layer, max: number, order: number): CardPool {
    const data = attribute<'vec2'>('aSeed', 'vec2');
    const mat = this.layers[kind]({ t: data.y, seed: data.x });
    mat.polygonOffset = false;
    return new CardPool(mat, max, order, kind !== 'smoke' && kind !== 'spark');
  }
}
