// The light of the sky forge: beams, exhaust jets, pressure rings and the ground the current runs over. One
// premultiplied look, blue at the rim and white only at the heart, so a stack of it keeps its colour.
import { fbm, snoise, sstep, voronoiEdge } from '@wc3dev/render';
import { attribute, Fn, float, If, length, max, mix, smoothstep, uv, vec2, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { blaze } from '../caldera/caldera-ink.ts';
import { GU } from '../render/uniforms.ts';

type F = T.Node<'float'>;
type V2 = T.Node<'vec2'>;

function glowing(color: T.Node<'vec4'>): T.MeshBasicNodeMaterial {
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: false });
  m.blending = T.CustomBlending;
  m.blendSrc = T.OneFactor;
  m.blendDst = T.OneMinusSrcAlphaFactor;
  m.forceSinglePass = true;
  m.colorNode = color;
  return m;
}
const seed = (): F => attribute<'vec2'>('aSeed', 'vec2').x;
const age = (): F => attribute<'vec2'>('aSeed', 'vec2').y;
const tint = (): T.Node<'vec3'> => attribute<'vec3'>('aTint', 'vec3');

/** A shaft of energy from the foot of its card to the top: white thread, tinted sheath, strands that wind round it. */
export function beamInk(time: F): T.MeshBasicNodeMaterial {
  return glowing(
    Fn(() => {
      const [x, y, u] = [uv().x.mul(2).sub(1), uv().y, age()];
      const run = y.mul(17).sub(time.mul(26));
      const n = snoise(vec3(run.mul(0.5), x.mul(1.6), seed()));
      const wave = snoise(vec3(run.mul(0.22), seed().add(7), time.mul(3))).mul(0.12);
      const at = x.add(wave.mul(u.add(0.3)));
      const thin = float(1).sub(u.mul(u)).max(0.02);
      const core = sstep(0.2, 0.04, at.abs().div(thin));
      const sheath = at.abs().div(thin).mul(-3.1).exp();
      const coil = sstep(0.16, 0.02, at.sub(run.mul(0.55).sin().mul(0.42).mul(thin)).abs()).add(
        sstep(0.13, 0.02, at.add(run.mul(0.43).add(1.7).sin().mul(0.5).mul(thin)).abs()),
      );
      const ends = smoothstep(0, 0.012, y).mul(sstep(1, 0.97, y));
      const life = float(1)
        .sub(u)
        .pow(1.3)
        .mul(ends)
        .mul(sstep(1, 0.8, x.abs()));
      const light = tint()
        .mul(sheath.mul(n.mul(0.5).add(0.9)).mul(1.5).add(coil.mul(0.7)))
        .add(vec3(1.5, 1.7, 1.9).mul(core));
      return vec4(light.mul(life), core.mul(life).mul(0.55));
    })(),
  );
}

/** A rent in the air, a claw wide: night inside it, white at the lips; it gapes and is gone with its age. */
export function rentInk(): T.MeshBasicNodeMaterial {
  return glowing(
    Fn(() => {
      const [x, y, u] = [uv().x.mul(2).sub(1), uv().y, age()];
      const jag = snoise(vec3(y.mul(7), seed(), 2)).mul(0.22);
      const half = y.mul(Math.PI).sin().max(0).pow(0.7).mul(0.42).mul(u.oneMinus()).max(0.001);
      const d = half.sub(x.add(jag.mul(half.add(0.15))).abs());
      const inside = smoothstep(0, 0.03, d);
      const lip = sstep(0.07, 0, d.abs());
      const haze = d.min(0).mul(9).exp().mul(inside.oneMinus());
      const mote = smoothstep(0.62, 0.8, snoise(vec3(x.mul(9), y.mul(26), seed())));
      const night = vec3(0.01, 0.015, 0.06).add(vec3(0.8, 0.95, 1.5).mul(mote));
      const on = sstep(1, 0.75, x.abs()).mul(smoothstep(0, 0.03, half));
      return vec4(
        night
          .mul(inside)
          .add(tint().mul(lip.mul(1.4).add(haze.mul(0.35))))
          .mul(on),
        inside.mul(on),
      );
    })(),
  );
}

/** Exhaust or muzzle fire streaming up its card: hard and pale at the nozzle, torn and coloured at the tip. */
export function jetInk(time: F): T.MeshBasicNodeMaterial {
  return glowing(
    Fn(() => {
      const [x, y, k] = [uv().x.mul(2).sub(1), uv().y, seed()];
      const n = fbm(vec3(x.mul(1.5).add(k), y.mul(2.6).sub(time.mul(9)), k));
      const half = y
        .oneMinus()
        .max(0)
        .pow(0.75)
        .mul(smoothstep(-0.05, 0.16, y))
        .mul(0.62)
        .add(0.02);
      const body = float(1)
        .sub(x.add(n.mul(y).mul(0.5)).abs().div(half))
        .sub(n.mul(y).mul(0.6));
      const cover = smoothstep(0, 0.34, body)
        .mul(sstep(1, 0.86, y))
        .mul(age().oneMinus());
      const heart = smoothstep(0.35, 0.95, body).mul(sstep(0.75, 0.05, y));
      // pressure beads down the middle of the stream
      const beads = y.mul(34).sin().mul(0.5).add(0.5).mul(heart).mul(0.5);
      const light = mix(tint().mul(0.75), tint().mul(1.7), smoothstep(0.1, 0.7, body)).add(
        vec3(1.5, 1.35, 1.2).mul(heart.add(beads).mul(0.8)),
      );
      return vec4(light.mul(cover), cover.mul(0.35));
    })(),
  );
}

/** A pressure front lying on the ground, thin and torn; its card grows with it. */
export function ringInk(): T.MeshBasicNodeMaterial {
  return glowing(
    Fn(() => {
      const p = uv().mul(2).sub(1);
      const u = age();
      const r = length(p);
      const n = snoise(vec3(p.normalize().mul(2.6), seed().add(u)));
      const gap = r.sub(0.86).add(n.mul(0.07));
      const front = sstep(0.07, 0, gap.abs()).add(
        smoothstep(-0.5, 0, gap)
          .mul(sstep(0.02, 0, gap))
          .mul(0.28)
          .mul(n.mul(0.6).add(0.7)),
      );
      return vec4(tint().mul(front).mul(u.oneMinus().pow(1.6)), 0);
    })(),
  );
}

/** Heat, char and melt of the ground under a battle of machines: crawling current, soot and glowing seams. */
export function groundInk(p: V2, at: (q: V2) => T.Node<'vec4'>, time: F): T.Node<'vec4'> {
  return Fn(() => {
    const out = vec4(0).toVar();
    const fray = vec2(snoise(vec3(p.mul(1.3), 2)), snoise(vec3(p.mul(1.3), 6))).mul(0.55);
    const { x: volt, y: char, z: melt } = at(p.add(fray).add(snoise(vec3(p.mul(4), 3)).mul(0.14))).toVar();
    If(max(volt, max(char, melt)).greaterThan(0.012), () => {
      const rough = fbm(vec3(p.mul(0.7), 0));
      const grit = snoise(vec3(p.mul(3.4), 4));
      const jag = vec2(grit, snoise(vec3(p.mul(2.3), 9))).mul(0.16);
      const beat = time.mul(9).floor().mul(0.37);
      const vein = voronoiEdge(p.mul(0.62).add(jag).add(vec2(beat.sin(), beat.cos()).mul(0.09)));
      const flick = smoothstep(-0.2, 0.5, snoise(vec3(p.mul(0.5), beat)));
      const arc = sstep(0.055, 0.004, vein).mul(flick);
      const seam = sstep(0.09, 0.01, voronoiEdge(p.mul(0.85).add(jag)));
      const hot = blaze(seam.mul(0.7).add(rough.mul(0.3)).mul(melt).add(melt.mul(melt).mul(0.28))).mul(
        smoothstep(0.03, 0.4, melt),
      );
      const blue = vec3(0.12, 0.5, 1.5)
        .mul(
          arc
            .mul(1.5)
            .add(sstep(0.3, 0, vein).mul(0.22))
            .add(0.05),
        )
        .mul(volt);
      const cover = smoothstep(0.05, 0.6, char.add(rough.mul(0.35)).add(grit.mul(0.12))).mul(0.78);
      const soot = vec3(0.03, 0.029, 0.031)
        .mul(grit.mul(0.4).add(1))
        .mul(mix(float(1), float(0.35), GU.uNight));
      out.assign(vec4(soot.mul(cover).add(hot).add(blue), cover));
    });
    return out;
  })();
}
