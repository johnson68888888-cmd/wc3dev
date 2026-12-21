// The Thornwood lab's effect layers in one premultiplied program: earth, breath, rot, liquid, splinters, leaves,
// sparks, streaks and the hunter's net. `aSeed` is (seed, age 0..1), `aTint` the colour or, for sparks, the light.
import { fbm, snoise, spellFamily, sstep } from '@wc3dev/render';
import { attribute, float, max, mix, smoothstep, uv, vec2, vec3, vec4 } from 'three/tsl';
import type * as T from 'three/webgpu';
import { CardPool } from '../fx/cards.ts';
import { GU } from '../render/uniforms.ts';

type F = T.Node<'float'>;
const seedOf = () => attribute<'vec2'>('aSeed').x;
const ageOf = () => attribute<'vec2'>('aSeed').y;
const tintOf = () => attribute<'vec3'>('aTint');
/** Matter (not light) goes dim at night; the moon keeps a little of it. */
const dusk = () => mix(float(1), float(0.32), GU.uNight);

/** Thrown soil and hoof dust: a lumpy puff lit from above, grain colour in aTint. */
function dust(time: F) {
  const p = uv().mul(2).sub(1);
  const u = ageOf();
  const n = fbm(vec3(p.mul(1.4).add(seedOf()), u.mul(1.8).add(time.mul(0.1))));
  const lump = snoise(vec3(p.mul(3.3).sub(seedOf()), u.mul(2)));
  const body = smoothstep(0.08, 0.7, p.length().oneMinus().add(n.mul(0.65)).add(lump.mul(0.15)).sub(u.mul(0.3)));
  const lit = p.y.mul(0.35).add(lump.mul(0.25)).add(0.8).max(0.3);
  const a = body
    .mul(smoothstep(0, 0.06, u))
    .mul(sstep(1, 0.35, u))
    .mul(0.55);
  return vec4(tintOf().mul(lit).mul(dusk()).mul(a), a);
}

/** Breath and steam: thin rolling vapour, thinner as it widens. */
function vapour(time: F) {
  const p = uv().mul(2).sub(1);
  const u = ageOf();
  const n = fbm(vec3(p.mul(1.1).add(seedOf()), u.mul(1.3).sub(time.mul(0.2))));
  const curl = snoise(vec3(p.mul(2.6).add(n), seedOf().add(u)));
  const body = smoothstep(0.15, 0.8, p.length().oneMinus().add(n.mul(0.6)).add(curl.mul(0.2)));
  const a = body
    .mul(smoothstep(0, 0.12, u))
    .mul(sstep(1, 0.2, u))
    .mul(0.3);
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
  const smoke = vec3(0.055, 0.03, 0.032).mul(dusk());
  const a = body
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

/** A liquid drop: dark body, a wet highlight and a faint glow of its own (venom, resin, blood). */
function drop() {
  const p = uv().mul(2).sub(1);
  const d = p.length();
  const body = sstep(1, 0.75, d).mul(ageOf().oneMinus());
  const shine = sstep(0.35, 0, p.sub(vec2(-0.3, 0.35)).length()).mul(0.6);
  const glow = tintOf().mul(d.oneMinus().max(0).mul(0.9).add(0.3));
  return vec4(glow.add(vec3(shine)).mul(body), body.mul(0.85));
}

/** A hemp net: knotted diamond mesh with weighted corners, opening as age runs 0..1 and fading at the end. */
function net() {
  const p = uv().mul(2).sub(1);
  const u = ageOf();
  const q = vec2(p.x.add(p.y), p.x.sub(p.y)).mul(3.5);
  const cell = q.sub(q.round()).abs();
  const cord = sstep(0.11, 0.04, cell.x.min(cell.y));
  const knot = sstep(0.17, 0.08, cell.x.max(cell.y).oneMinus().abs());
  const edge = sstep(1, 0.88, max(p.x.abs(), p.y.abs()));
  const sag = snoise(vec3(p.mul(1.6), seedOf())).mul(0.08);
  const cover = max(cord, knot)
    .mul(edge)
    .mul(sstep(1, 0.85, u.add(sag)));
  return vec4(vec3(0.27, 0.22, 0.15).mul(dusk()).mul(cover), cover.mul(0.92));
}

export type WoodLayer = 'dust' | 'vapour' | 'miasma' | 'spark' | 'streak' | 'leaf' | 'drop' | 'net';
const STANDING: readonly WoodLayer[] = ['streak'];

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
      net: () => net(),
    });
  }

  pool(kind: WoodLayer, max: number, order: number): CardPool {
    const data = attribute<'vec2'>('aSeed', 'vec2');
    const mat = this.layers[kind]({ t: data.y, seed: data.x });
    mat.polygonOffset = false;
    return new CardPool(mat, max, order, STANDING.includes(kind));
  }
}
