// The Thornwood lab's effect layers in one premultiplied program: earth, breath, rot, liquid, splinters, leaves,
// sparks, streaks and ribbons. `aSeed` is (seed, age 0..1), `aTint` the colour or, for sparks, the light.
import { fbm, snoise, spellFamily, sstep } from '@wc3dev/render';
import { attribute, float, max, mix, smoothstep, uv, vec2, vec3, vec4 } from 'three/tsl';
import type * as T from 'three/webgpu';
import { CardPool } from '../fx/cards.ts';
import type { BladeInk } from '../fx/crescents.ts';
import { liquidFacing } from '../fx/melt.ts';
import { GU } from '../render/uniforms.ts';

type F = T.Node<'float'>;
const seedOf = () => attribute<'vec2'>('aSeed').x;
const ageOf = () => attribute<'vec2'>('aSeed').y;
const tintOf = () => attribute<'vec3'>('aTint');
/** Matter (not light) goes dim at night; the moon keeps a little of it. */
const dusk = () => mix(float(1), float(0.32), GU.uNight);
/** Fades a puff out before the edge of its card, or its noise would show the square. */
const rim = (p: T.Node<'vec2'>) => sstep(1, 0.78, p.length());

/** Thrown soil and hoof dust: a lumpy puff lit from above, grain colour in aTint. */
function dust(time: F) {
  const p = uv().mul(2).sub(1);
  const u = ageOf();
  const n = fbm(vec3(p.mul(1.4).add(seedOf()), u.mul(1.8).add(time.mul(0.1))));
  const lump = snoise(vec3(p.mul(3.3).sub(seedOf()), u.mul(2)));
  const body = smoothstep(0.08, 0.7, p.length().oneMinus().add(n.mul(0.65)).add(lump.mul(0.15)).sub(u.mul(0.3)));
  const lit = p.y.mul(0.35).add(lump.mul(0.25)).add(0.8).max(0.3);
  const a = body
    .mul(rim(p))
    .mul(smoothstep(0, 0.06, u))
    .mul(sstep(1, 0.35, u))
    .mul(0.55);
  return vec4(tintOf().mul(lit).mul(dusk()).mul(a), a);
}

/** Breath and steam: torn wisps that thin out as they widen, never a solid ball. */
function vapour(time: F) {
  const p = uv().mul(2).sub(1);
  const u = ageOf();
  const n = fbm(vec3(p.mul(1.1).add(seedOf()), u.mul(1.3).sub(time.mul(0.2))));
  const curl = snoise(vec3(p.mul(2.1).add(n.mul(1.4)), seedOf().add(u)));
  const wisp = sstep(0.75, 0.05, curl.abs()).mul(0.75).add(0.25);
  const body = smoothstep(0.1, 0.95, p.length().oneMinus().add(n.mul(0.55))).mul(wisp);
  const a = body
    .mul(rim(p))
    .mul(smoothstep(0, 0.12, u))
    .mul(sstep(1, 0.1, u))
    .mul(0.26);
  const moon = mix(float(1), float(0.55), GU.uNight);
  return vec4(tintOf().mul(moon).mul(a), a);
}

/** Rot drifting off the crowned stag: dark, heavy, with a dull crimson pulse inside its thickest folds. */
function miasma(time: F) {
  const p = uv().mul(2).sub(1);
  const u = ageOf();
  const n = fbm(vec3(p.mul(0.9).add(seedOf()), u.mul(1.1).add(time.mul(0.07))));
  const fold = fbm(vec3(p.mul(2.2).sub(seedOf()), u.add(n.mul(0.6))));
  const body = smoothstep(0.1, 0.85, p.length().oneMinus().add(n.mul(0.75)).sub(u.mul(0.25)));
  const ember = smoothstep(0.25, 0.75, fold)
    .mul(sstep(0.7, 0.1, u))
    .mul(0.6);
  // dark by day; at night the moon catches it, or it would vanish into the ground
  const smoke = mix(vec3(0.055, 0.03, 0.032), vec3(0.05, 0.036, 0.046), GU.uNight);
  const a = body
    .mul(rim(p))
    .mul(smoothstep(0, 0.15, u))
    .mul(sstep(1, 0.3, u))
    .mul(0.5);
  return vec4(smoke.add(tintOf().mul(ember)).mul(a), a);
}

/** Sparks, motes and small halos: pure light from aTint, so they only add. */
function spark() {
  const d = uv().sub(0.5).length().mul(2);
  return vec4(
    tintOf().mul(
      d
        .oneMinus()
        .max(0)
        .pow(2.2)
        .add(sstep(0.4, 0, d)),
    ),
    0,
  );
}

/** A thin tapered stroke along its card: wind cut, trail, silk. Bright head at the top, age fades the tail. */
function streak() {
  const x = uv().x.mul(2).sub(1);
  const y = uv().y;
  const u = ageOf();
  const width = y.mul(0.85).add(0.15);
  const core = sstep(1, 0.15, x.abs().div(width));
  const tail = smoothstep(0, 0.55, y.sub(u.mul(0.5)));
  const body = core
    .mul(tail)
    .mul(sstep(1, 0.92, y))
    .mul(u.oneMinus());
  return vec4(tintOf().mul(body), body.mul(0.18));
}

/** One joint of a trail: `aSeed` holds the ages at its foot and head, so neighbours meet without a gap or a step. */
function ribbon() {
  const x = uv().x.mul(2).sub(1).abs();
  const left = mix(seedOf(), ageOf(), uv().y).oneMinus().max(0);
  const body = sstep(1, 0.1, x.div(left.max(0.05))).mul(left.mul(left));
  return vec4(tintOf().mul(body), body.mul(0.18));
}

/** A leaf or splinter falling and settling: shape from the seed's parity, colour in aTint. */
function leaf() {
  const p = uv().mul(2).sub(1);
  const s = seedOf();
  const chip = s.fract().greaterThan(0.5);
  const blade = p.x.abs().add(p.y.mul(p.y).mul(0.62)).sub(0.42);
  const sliver = max(
    p.x
      .abs()
      .sub(0.16)
      .add(snoise(vec3(p.mul(5), s)).mul(0.07)),
    p.y.abs().sub(0.95),
  );
  const shape = chip.select(sliver, blade);
  const vein = sstep(0.05, 0, p.x.abs()).mul(0.25);
  const cover = sstep(0.02, -0.05, shape).mul(ageOf().oneMinus());
  const lit = p.y.mul(0.2).add(0.85).sub(vein);
  return vec4(tintOf().mul(lit).mul(dusk()).mul(cover), cover);
}

/** A bead of liquid in its own colour `aTint` (venom, resin, blood): a dark core, light let through at the rim and one
 *  small hard highlight. It is matter, so night dims it. */
function drop() {
  const p = uv().mul(2).sub(1);
  const d = p.length();
  const body = sstep(1, 0.86, d).mul(ageOf().oneMinus());
  const lit = p.y.mul(0.3).sub(p.x.mul(0.15)).add(0.45);
  const through = smoothstep(0.35, 0.95, d)
    .mul(sstep(0.7, -0.9, p.y))
    .mul(0.5);
  const shine = sstep(0.2, 0.05, p.sub(vec2(-0.32, 0.4)).length()).mul(0.3);
  const ink = tintOf().mul(lit.add(through)).add(vec3(shine));
  return vec4(ink.mul(mix(float(1), float(0.45), GU.uNight)).mul(body), body.mul(0.94));
}

/** Thick blood: near black where it is deep, a wet red where the sheet thins, with broken gloss. It gives no light. */
export function bloodSkin(heat: F, flow: F, fine: F): T.Node<'vec3'> {
  const { up, edge } = liquidFacing();
  const thin = smoothstep(-0.1, 0.75, flow.mul(0.7).add(edge.mul(0.45)).add(heat.mul(0.25)).sub(0.1));
  const body = mix(vec3(0.05, 0.0016, 0.003), vec3(0.3, 0.008, 0.012), thin);
  const gloss = smoothstep(0.36, 0.66, fine.mul(0.55).add(flow.mul(0.45)).add(up.mul(0.12))).mul(0.34);
  return body
    .mul(up.mul(0.5).add(0.75))
    .add(vec3(0.62, 0.3, 0.28).mul(gloss))
    .mul(mix(float(1), float(0.42), GU.uNight));
}

export type WoodLayer = 'dust' | 'vapour' | 'miasma' | 'spark' | 'streak' | 'ribbon' | 'leaf' | 'drop';
const STANDING: readonly WoodLayer[] = ['streak', 'ribbon'];

const data = attribute<'vec2'>('aSeed', 'vec2');
const PIECE = { t: data.y, seed: data.x };

export class WoodlandInk {
  private readonly layers;

  constructor(time: F) {
    this.layers = spellFamily({
      dust: () => dust(time),
      vapour: () => vapour(time),
      miasma: () => miasma(time),
      spark: () => spark(),
      streak: () => streak(),
      leaf: () => leaf(),
      drop: () => drop(),
      ribbon: () => ribbon(),
    });
  }

  pool(kind: WoodLayer, max: number, order: number): CardPool {
    const mat = this.layers[kind](PIECE);
    mat.polygonOffset = false;
    return new CardPool(mat, max, order, STANDING.includes(kind));
  }
}

/** A blade of blood: dark and streaming, wet highlights, a pale keen edge. */
export const bloodEdge: BladeInk = (flow, fine, back, keen) => {
  const deep = mix(
    vec3(0.34, 0.009, 0.014),
    vec3(0.075, 0.002, 0.005),
    smoothstep(-0.2, 0.55, flow.add(back.mul(0.5))),
  );
  const shine = smoothstep(0.42, 0.72, fine.mul(0.6).add(flow)).mul(0.4);
  return mix(deep.add(vec3(0.5, 0.2, 0.19).mul(shine)), vec3(1.05, 0.44, 0.38), keen).mul(
    mix(float(1), float(0.5), GU.uNight),
  );
};
