// The light of the court: glints, the mouths of its rifts, frost and cracks on the ground, the ice and the pages.
// One premultiplied look: colour adds, alpha covers.
import { fbm, snoise, sstep, voronoiEdge } from '@wc3dev/render';
import {
  attribute,
  cameraPosition,
  Fn,
  float,
  length,
  max,
  mix,
  normalWorld,
  positionGeometry,
  positionWorld,
  reflect,
  smoothstep,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';
import { heaven } from '../sky/cosmos-ink.ts';

type F = T.Node<'float'>;
export function glowing(color: T.Node<'vec4'>): T.MeshBasicNodeMaterial {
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

/** A star as the eye draws it: a point with four fine rays and a breath of light. `age`: its power. */
export function glintInk(): T.MeshBasicNodeMaterial {
  return glowing(
    Fn(() => {
      const p = uv().mul(2).sub(1).toVar();
      const d = length(p).toVar();
      const ray = max(
        p.x.abs().mul(-5).exp().mul(p.y.abs().mul(-70).exp()),
        p.y.abs().mul(-5).exp().mul(p.x.abs().mul(-70).exp()),
      );
      const halo = d.mul(-7).exp().mul(0.55);
      const heart = d.mul(-26).exp().mul(2.4);
      const edge = sstep(1, 0.55, d);
      const light = tint()
        .mul(ray.mul(1.5).add(halo))
        .add(mix(tint(), vec3(1.6), 0.7).mul(heart))
        .mul(edge)
        .mul(age());
      return vec4(light, 0);
    })(),
  );
}
/** The mouth of a rift standing on its card: a torn rim and the night behind it, sliding with the view. `age`: how far
 *  it is open; the tint's r: 0 the black one, 1 the white one. */
export function gateInk(time: F): T.MeshBasicNodeMaterial {
  return glowing(
    Fn(() => {
      const p = uv().mul(2).sub(1).mul(vec2(1.25, 1.12)).toVar();
      const turn = p.y.atan(p.x);
      const n = snoise(vec3(p.normalize().mul(1.9), time.mul(0.9).add(seed())));
      const fine = snoise(vec3(p.normalize().mul(6.5), time.mul(1.7).add(seed())));
      const wide = age()
        .mul(age())
        .mul(float(3).sub(age().mul(2)));
      const q = p.div(vec2(wide.max(0.02), smoothstep(0, 0.45, age()).max(0.02)));
      const d = length(q).add(n.mul(0.09)).add(fine.mul(0.035)).toVar();
      const inside = sstep(0.93, 0.88, d);
      const eye = positionWorld.sub(cameraPosition).normalize();
      const deep = uv().mul(vec2(3, 5)).add(eye.xy.mul(3.2));
      const swirl = fbm(vec3(q.mul(d.mul(1.6).add(1)), turn.add(time.mul(0.6)).sin().mul(0.6)));
      const dark = heaven(deep, eye.xy.mul(0.4), time).mul(0.75);
      const pale = mix(vec3(0.2, 0.23, 0.34), vec3(0.74, 0.7, 0.62), smoothstep(-0.45, 0.6, swirl))
        .mul(GU.uNight.mul(-0.4).add(0.9))
        .add(vec3(0.34, 0.33, 0.3).mul(sstep(0.6, 0, d)));
      const heart = mix(dark, pale, tint().x);
      const rim = sstep(0.09, 0, d.sub(0.92).abs());
      const halo = d
        .sub(0.92)
        .max(0)
        .mul(-7)
        .exp()
        .mul(sstep(1.5, 1.05, d));
      const hot = mix(vec3(0.75, 0.5, 1.7), vec3(1.15, 1, 0.7), tint().x);
      const light = heart.mul(inside).add(hot.mul(rim.mul(1.5).add(halo.mul(inside.oneMinus()).mul(0.5))));
      return vec4(light, inside.mul(0.97).add(rim.mul(0.4)).min(1)).mul(smoothstep(0, 0.08, age()));
    })(),
  );
}
/** Frost on the ground: plates that shoot out from the middle and clear from the rim. `age` 0..1: how much has thawed;
 *  the tint's r: how far it has grown. */
export function rimeInk(): T.MeshBasicNodeMaterial {
  return glowing(
    Fn(() => {
      const p = uv().mul(2).sub(1).toVar();
      const w = positionWorld.xz;
      const d = length(p);
      const claw = snoise(vec3(p.normalize().mul(3.4), seed()))
        .mul(0.2)
        .add(snoise(vec3(w.mul(1.7), 3)).mul(0.1));
      const cover = sstep(0.02, -0.1, d.add(claw).sub(tint().x.mul(0.82))).toVar();
      const plates = voronoiEdge(w.mul(1.25)).x;
      const needles = voronoiEdge(w.mul(vec2(4.2, 1.6)).add(seed())).x;
      const seam = sstep(0.07, 0, plates).add(sstep(0.05, 0, needles).mul(0.4));
      const thaw = smoothstep(
        age().sub(0.12),
        age().add(0.12),
        snoise(vec3(w.mul(0.9), 9))
          .mul(0.3)
          .add(0.62)
          .sub(d.mul(0.35)),
      );
      const on = cover.mul(thaw);
      const lit = GU.uNight.mul(-0.6).add(1);
      const ice = mix(vec3(0.17, 0.32, 0.46), vec3(0.62, 0.8, 0.98), seam.min(1)).mul(lit);
      const edge = sstep(0.12, 0, d.add(claw).sub(tint().x.mul(0.82)).add(0.06).abs()).mul(sstep(1, 0.85, tint().x));
      return vec4(
        ice
          .mul(on)
          .mul(0.62)
          .add(vec3(0.5, 0.95, 1.6).mul(edge).mul(0.8)),
        on.mul(0.66),
      );
    })(),
  );
}
/** One length of a crack, along its card's height: a jagged black lip with light deep inside. `age`: its heat. */
export function crackInk(time: F): T.MeshBasicNodeMaterial {
  return glowing(
    Fn(() => {
      const [x, y] = [uv().x.mul(2).sub(1), uv().y];
      const hold = y.mul(y.oneMinus()).mul(4);
      const jag = snoise(vec3(y.mul(5), seed(), 1))
        .mul(0.16)
        .add(snoise(vec3(y.mul(15), seed(), 2)).mul(0.07))
        .mul(hold);
      const off = x.sub(jag).abs();
      const half = snoise(vec3(y.mul(7), seed(), 4))
        .mul(0.04)
        .mul(hold)
        .add(0.12);
      const lip = smoothstep(half.add(0.1), half, off);
      const deep = smoothstep(half, 0, off);
      const flow = fbm(vec3(x.mul(4), y.mul(5).sub(time.mul(0.6)), seed()))
        .mul(0.5)
        .add(0.6);
      const halo = off
        .sub(half)
        .max(0)
        .mul(-7)
        .exp()
        .mul(sstep(1, 0.6, x.abs()));
      const k = age();
      // only a strong light is white at heart
      const bright = max(tint().x, max(tint().y, tint().z));
      const heart = mix(tint().mul(0.7), vec3(1.5, 1.35, 1.1), smoothstep(1, 1.8, bright));
      const light = tint()
        .mul(deep.mul(flow).mul(1.7).add(halo.mul(0.4)))
        .add(heart.mul(deep.mul(deep).mul(deep)).mul(k))
        .mul(k);
      return vec4(light, lip.mul(0.8).mul(smoothstep(0, 0.12, k)));
    })(),
  );
}
/** Ice as a body: clear at the edges, blue and cloudy inside, bright along its breaks. `aFire`: x heat, y 1 for the
 *  amethyst of the great cannon. */
export function iceInk(): T.MeshStandardNodeMaterial {
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.16, metalness: 0, flatShading: true });
  const fire = attribute<'vec2'>('aFire', 'vec2');
  const p = positionGeometry;
  const cloud = snoise(p.mul(4)).mul(0.5).add(0.5);
  const gem = fire.y;
  m.colorNode = mix(
    mix(vec3(0.16, 0.38, 0.58), vec3(0.07, 0.012, 0.2), gem),
    mix(vec3(0.72, 0.86, 0.96), vec3(0.36, 0.12, 0.68), gem),
    cloud.mul(0.55).add(p.y.add(0.4).mul(0.35)).clamp(0, 1),
  );
  const eye = positionWorld.sub(cameraPosition).normalize();
  const graze = normalWorld.dot(eye).abs().min(1).oneMinus();
  const up = reflect(eye, normalWorld).y;
  const sky = mix(vec3(0.05, 0.08, 0.11), vec3(0.42, 0.56, 0.74), smoothstep(-0.2, 0.7, up));
  const day = GU.uNight.oneMinus().mul(0.78).add(0.22);
  const crack = sstep(0.05, 0, snoise(p.mul(vec3(3, 1.6, 3))).abs());
  m.emissiveNode = sky
    .mul(graze.pow(2.4).mul(0.9).add(0.1))
    .mul(day)
    .add(
      mix(vec3(0.14, 0.42, 0.85), vec3(0.62, 0.16, 1.5), gem)
        .mul(crack.mul(0.8).add(graze.mul(graze).mul(0.5)))
        .mul(fire.x.min(2.5)),
    );
  return m;
}
/** A leaf of the codex: cream paper with a burnished rim and lines of script that light up. `aFire`: x heat. */
export function pageInk(): T.MeshStandardNodeMaterial {
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.7, metalness: 0, side: T.DoubleSide });
  const heat = attribute<'vec2'>('aFire', 'vec2').x;
  const p = uv();
  const line = p.y.mul(13);
  const word = snoise(vec3(p.x.mul(16), line.floor().mul(7.3), 2));
  const margin = sstep(0.1, 0.14, p.x)
    .mul(sstep(0.9, 0.86, p.x))
    .mul(sstep(0.08, 0.11, p.y))
    .mul(sstep(0.92, 0.89, p.y));
  const script = sstep(0.3, 0.2, line.fract().sub(0.5).abs())
    .mul(sstep(-0.15, 0.1, word))
    .mul(margin);
  const rim = max(p.x.sub(0.5).abs(), p.y.sub(0.5).abs());
  const gilt = sstep(0.455, 0.475, rim);
  m.colorNode = mix(mix(vec3(0.78, 0.72, 0.6), vec3(0.16, 0.12, 0.2), script.mul(0.85)), vec3(0.62, 0.47, 0.2), gilt);
  m.emissiveNode = vec3(0.5, 0.42, 1.5)
    .mul(script)
    .add(vec3(0.75, 0.6, 1.3).mul(gilt).mul(0.7))
    .mul(heat);
  return m;
}
