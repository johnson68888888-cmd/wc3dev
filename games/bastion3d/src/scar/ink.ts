// Dust, vapour, soul wisps and liquid for boss blows: one premultiplied shader, coloured per piece by `aTint`.
// Dust and liquid carry a lit body and dim at night; wisps and halos are light.
import { fbm, snoise, spellFamily, sstep } from '@wc3dev/render';
import { attribute, float, mix, smoothstep, uv, vec2, vec3, vec4 } from 'three/tsl';
import type * as T from 'three/webgpu';
import { SCAR_CAP } from '../data/scars.ts';
import { CardPool } from '../fx/cards.ts';
import { GU } from '../render/uniforms.ts';

type F = T.Node<'float'>;

const tint = () => attribute<'vec3'>('aTint', 'vec3');
const day = () => mix(float(1), float(0.34), GU.uNight);

// A column kicked up from the ground: wide, lumpy, lit from the upper left, thinning from the top.
function dust(time: F) {
  const { x: seed, y: u } = attribute<'vec2'>('aSeed');
  const p = vec2(uv().x.mul(2).sub(1), uv().y);
  const n = fbm(vec3(p.x.mul(1.4).add(seed), p.y.mul(1.2).sub(u.mul(1.6)), seed.add(time.mul(0.12))));
  const lump = fbm(vec3(p.x.mul(3.1).sub(seed), p.y.mul(2.6).sub(u.mul(2.2)), seed));
  const wide = p.y.mul(0.42).add(0.4);
  const side = float(1).sub(p.x.add(n.mul(0.42)).abs().div(wide));
  const body = smoothstep(0.02, 0.62, side.add(n.mul(0.7)).add(lump.mul(0.35)).sub(u.mul(0.35)));
  const a = body
    .mul(sstep(1, 0.8, p.x.abs()))
    .mul(sstep(0.98, 0.3, p.y.add(n.mul(0.22))))
    // a round, ragged foot: the cloud curls in where it meets the ground
    .mul(smoothstep(0, 0.2, p.y.sub(p.x.mul(p.x).mul(0.3)).add(n.mul(0.12))))
    .mul(sstep(1, 0.34, u))
    .mul(0.74);
  const light = lump.mul(0.85).add(p.x.mul(-0.22)).add(p.y.mul(0.28)).add(0.72).max(0.25);
  return vec4(tint().mul(light).mul(day()).mul(a), a);
}

// Vapour hanging over the wound: slow, soft, torn into holes as it ages.
function mist(time: F) {
  const { x: seed, y: u } = attribute<'vec2'>('aSeed');
  const p = uv().mul(2).sub(1);
  const n = fbm(vec3(p.mul(1.15).add(seed), u.mul(1.1).add(time.mul(0.16)).add(seed)));
  const lump = fbm(vec3(p.mul(2.6).sub(seed), u.add(n.mul(0.9))));
  const body = smoothstep(0.06, 0.9, p.length().oneMinus().add(n.mul(0.72)).add(lump.mul(0.3)).sub(u.mul(0.42)));
  const a = body
    .mul(smoothstep(0, 0.14, u))
    .mul(sstep(1, 0.4, u))
    .mul(sstep(1, 0.75, p.length()))
    .mul(0.46);
  const light = lump.add(p.y.mul(0.3)).add(0.72).max(0.22);
  return vec4(tint().mul(light).mul(day()).mul(a), a);
}

// A torn strand of soul: a few filaments wind round each other, bright where they cross.
function wisp(time: F) {
  const { x: seed, y: k } = attribute<'vec2'>('aSeed');
  const y = uv().y;
  const x = uv().x.mul(2).sub(1);
  const flow = y.mul(2.1).sub(time.mul(1.7));
  const bend = fbm(vec3(seed, flow.mul(0.9), seed.add(time.mul(0.25))));
  const fine = snoise(vec3(x.mul(2.4).add(seed), flow.mul(2.2), seed.sub(time.mul(0.5))));
  const show = smoothstep(0, 0.3, y)
    .mul(sstep(1, 0.62, y))
    .mul(sstep(1, 0.7, x.abs()))
    .mul(k);
  const off = x.add(bend.mul(0.75));
  const veil = smoothstep(0, 1.1, float(1).sub(off.abs().mul(1.5)).add(fine.mul(0.35)));
  const twist = bend.mul(1.6).add(flow.mul(1.4)).add(seed);
  const strand = off.sub(twist.sin().mul(0.24)).abs();
  const other = off.add(twist.cos().mul(0.3)).abs();
  const line = sstep(0.34, 0, strand.add(fine.mul(0.09))).add(sstep(0.26, 0, other.add(fine.mul(0.1))).mul(0.6));
  const pale = vec3(0.028, 0.026, 0.036).mul(line.mul(line));
  return vec4(
    tint()
      .mul(veil.mul(0.75).add(line.mul(line).mul(0.7)))
      .add(pale)
      .mul(show),
    veil.mul(0.5).mul(show),
  );
}

// A drop stretched along its flight: round head, drawn-out tail, dark body with a wet highlight.
function drop() {
  const { x: seed, y: k } = attribute<'vec2'>('aSeed');
  const p = vec2(uv().x.mul(2).sub(1), uv().y);
  const half = smoothstep(0, 0.74, p.y)
    .mul(sstep(1, 0.8, p.y).sqrt())
    .mul(0.78);
  const beads = seed
    .add(p.y.mul(9))
    .sin()
    .mul(0.16)
    .mul(sstep(0.7, 0.2, p.y));
  const body = half.add(beads.mul(half)).sub(p.x.abs());
  const a = smoothstep(0, 0.2, body).mul(k);
  const thick = smoothstep(0, 0.6, body);
  const spot = vec2(p.x.add(0.22), p.y.sub(0.78).mul(2.4)).length();
  const c = tint()
    .mul(mix(float(1.1), float(0.66), thick))
    .add(vec3(0.1, 0.1, 0.09).mul(sstep(0.2, 0.05, spot)))
    .mul(day());
  return vec4(c.mul(a), a);
}

// Liquid thrown up by an impact: a heavy gout that swells, then tears into rounded clots as it falls back.
function splash() {
  const { x: seed, y: u } = attribute<'vec2'>('aSeed');
  const p = vec2(uv().x.mul(2).sub(1), uv().y);
  const open = u.sqrt();
  const n = snoise(vec3(p.x.mul(1.9).add(seed), p.y.mul(2.3).sub(u.mul(1.5)), seed));
  const fine = snoise(vec3(p.x.mul(4.7).sub(seed), p.y.mul(4.4).sub(u.mul(2.4)), seed.add(u)));
  const from = vec2(p.x.div(open.mul(0.5).add(0.3)), p.y.sub(open.mul(0.42).add(0.06)).div(open.mul(0.34).add(0.16)));
  const body = from.length().oneMinus().add(n.mul(0.5)).add(fine.mul(0.34)).sub(u.mul(u).mul(1.15)).sub(0.08);
  const a = smoothstep(0, 0.1, body)
    .mul(sstep(1, 0.8, p.x.abs()))
    .mul(sstep(1, 0.86, p.y))
    .mul(smoothstep(0, 0.06, p.y))
    .mul(sstep(1, 0.72, u))
    .mul(0.94);
  const thick = smoothstep(0.02, 0.6, body);
  const shine = smoothstep(0.45, 0.8, fine.sub(n.mul(0.25)).add(p.y.mul(0.2)))
    .mul(thick)
    .mul(0.07);
  const c = tint()
    .mul(mix(float(1.5), float(0.5), thick).mul(fine.mul(0.55).add(p.y.mul(0.7)).add(0.6).max(0.2)))
    .add(shine)
    .mul(day());
  return vec4(c.mul(a), a);
}

/** Soft light with no edge: only ever adds. */
function halo() {
  const d = uv().sub(0.5).length().mul(2);
  return vec4(tint().mul(d.oneMinus().max(0).pow(2.4)), 0);
}

/** The pools, drawn back to front: dust and vapour first, light last. */
export function scarPools(time: F): Record<Exclude<keyof typeof SCAR_CAP, 'rock' | 'bone'>, CardPool> {
  const layers = spellFamily({
    dust: () => dust(time),
    mist: () => mist(time),
    wisp: () => wisp(time),
    drop: () => drop(),
    splash: () => splash(),
    halo: () => halo(),
  });
  const pool = (kind: keyof typeof layers, order: number, standing: boolean): CardPool => {
    const data = attribute<'vec2'>('aSeed', 'vec2');
    const mat = layers[kind]({ t: data.y, seed: data.x });
    mat.polygonOffset = false;
    return new CardPool(mat, SCAR_CAP[kind], order, standing);
  };
  return {
    dust: pool('dust', 3, true),
    mist: pool('mist', 4, false),
    splash: pool('splash', 5, true),
    drop: pool('drop', 5, false),
    wisp: pool('wisp', 6, false),
    halo: pool('halo', 6, false),
  };
}

/** Light in a crack by strength 0..1: nearly black, then `hue`, then a pale heart. */
export function seep(hue: T.Node<'vec3'>, k: F): T.Node<'vec3'> {
  const body = smoothstep(0.04, 0.5, k)
    .mul(0.85)
    .add(0.06)
    .add(smoothstep(0.45, 0.85, k).mul(1.4));
  return hue.mul(body).add(
    hue
      .add(0.16)
      .mul(0.9)
      .mul(smoothstep(0.85, 1.15, k)),
  );
}
