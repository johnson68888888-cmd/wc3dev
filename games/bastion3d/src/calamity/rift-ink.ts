// What a cut in space is drawn with: the picture behind it, slipped along the cut and bent towards it, and the mouth:
// black, one thin lip of white gold, and threads of fire that fall into it from outside.
import { fbm, snoise } from '@wc3dev/render';
import { Fn, float, screenUV, sign, smoothstep, type uniform, uv, vec3, vec4, viewportSharedTexture } from 'three/tsl';
import * as T from 'three/webgpu';
import { GU } from '../render/uniforms.ts';
import { coverInk, goldFire } from './sun-ink.ts';

type F = T.Node<'float'>;
type FloatDial = ReturnType<typeof uniform<'float', number>>;
type PairDial = ReturnType<typeof uniform<'vec2', T.Vector2>>;
/** Metres to each side of the line that the mouth and its fire can reach. */
export const LICKS = 11;

/** `slide` and `draw`: how far, on the screen, the picture is moved along the line and towards it. */
export function CalamityLensInk(slide: PairDial, draw: PairDial): T.Material {
  const m = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false });
  m.side = T.DoubleSide;
  m.colorNode = Fn(() => {
    const [u, v] = [uv().x.mul(2).sub(1), uv().y.mul(2).sub(1)];
    const fades = smoothstep(1, 0.55, u.abs()).mul(smoothstep(1, 0.1, v.abs()));
    const swim = snoise(vec3(u.mul(9), v.mul(5), GU.uTime.mul(2.4)))
      .mul(0.25)
      .add(1);
    const near = smoothstep(1, 0.15, v.abs());
    const by = slide.mul(fades).add(draw.mul(fades).mul(near).mul(swim)).mul(sign(v));
    // nothing is known beyond the edge of the screen
    const rim = screenUV.min(screenUV.oneMinus());
    const known = smoothstep(0, 0.16, rim.x.min(rim.y));
    return vec4(viewportSharedTexture(screenUV.add(by.mul(known))).rgb, 1);
  })() as T.Node<'vec4'>;
  return m;
}
/** Threads across the line that run into it; `x` along, `high` from the line, both in metres. */
function threads(x: F, high: F, side: F): F {
  const t = GU.uTime;
  // they lean a little, and no two are of a length
  const lean = x.add(high.mul(side).mul(0.25)).add(snoise(vec3(x.mul(0.2), high.mul(0.12), t.mul(0.5))).mul(1.2));
  const fine = fbm(vec3(lean.mul(1.5), high.mul(0.13).add(t.mul(2.6)), side.mul(6)));
  return fine.mul(0.5).add(0.5);
}
/** Smaller tears that run out of the great one: where along it -1..1, to which side, how far they lean along it, their
 *  length and their half width in metres. */
const TEARS = [
  [-0.62, 1, 0.9, 6, 0.42],
  [-0.34, -1, -1.1, 9, 0.7],
  [-0.1, 1, 1.3, 10, 0.8],
  [0.16, -1, 1.1, 8, 0.62],
  [0.33, 1, -0.9, 7.5, 0.55],
  [0.6, -1, 0.9, 6, 0.4],
] as const;
/** Metres from (x, v) to the nearest of them; `out` 0..1 how far they have run. */
function tears(x: F, v: F, half: F, out: F): F {
  let near: F = float(99);
  const kink = snoise(vec3(x.mul(0.5), v.mul(0.5), 3)).mul(0.5);
  for (const [at, side, lean, long, wide] of TEARS) {
    const [c, s] = [Math.sin(lean), Math.cos(lean) * side];
    const [px, pv] = [x.sub(half.mul(at)).add(kink), v.add(kink)];
    const reach = out.mul(long).max(0.01);
    const h = px.mul(c).add(pv.mul(s)).div(reach).clamp(0, 1);
    const [dx, dv] = [px.sub(h.mul(reach).mul(c)), pv.sub(h.mul(reach).mul(s))];
    const d = dx.mul(dx).add(dv.mul(dv)).sqrt().sub(h.oneMinus().pow(0.8).mul(wide).mul(out));
    near = near.min(d);
  }
  return near;
}
export interface MawDials {
  /** x how much of the line is drawn 0..1, y half its opening in metres, z heat of the lip, w seed. */
  look: ReturnType<typeof uniform<'vec4', T.Vector4>>;
  /** Half its length in metres, and the heat of the hair it begins as. */
  half: FloatDial;
  line: FloatDial;
}
export function mawInk({ look, half, line }: MawDials): T.Material {
  const m = coverInk();
  const { x: drawn, y: gape, z: heat, w: seed } = look;
  m.colorNode = Fn(() => {
    const u = uv().x.mul(2).sub(1);
    const x = u.mul(half);
    const open = smoothstep(0, 0.4, gape);
    // a hair to begin with; as it tears open it goes this way and that
    const bends = snoise(vec3(x.mul(0.17), seed, 1))
      .mul(1.5)
      .add(snoise(vec3(x.mul(0.5), seed, 2)).mul(0.45));
    const v = uv().y.mul(2).sub(1).mul(LICKS).add(bends.mul(open));
    const [side, high] = [sign(v), v.abs()];
    const taper = u.mul(u).oneMinus().max(0).pow(1.2);
    // a blade made it: long smooth lips that heave a little, not alike
    const heave = snoise(vec3(x.mul(0.1), side.mul(5).add(seed), GU.uTime.mul(0.9)));
    const nicks = snoise(vec3(x.mul(0.6), side.mul(9).add(seed), GU.uTime.mul(0.6)));
    const main = high.sub(gape.mul(taper).mul(heave.mul(0.24).add(nicks.mul(0.05)).add(1)));
    const d = main.min(tears(x, v, half, smoothstep(0.3, 2.4, gape)).add(open.oneMinus().mul(9)));
    const hole = smoothstep(0.04, -0.04, d).mul(open);
    const run = threads(x, high, side);
    const ends = smoothstep(0, 0.1, taper);
    const outside = d.max(0);
    const falls = smoothstep(0.5, 0.8, run.add(outside.mul(-0.5).exp().mul(0.22)))
      .mul(outside.mul(-0.34).exp())
      .mul(ends)
      .mul(open)
      .mul(heat.min(1.2));
    // past the lip they go out one after the other
    const deep = d.negate().max(0);
    const drowns = smoothstep(0.5, 0.78, run).mul(deep.mul(-1.1).exp()).mul(hole).mul(heat);
    const lip = d.abs().mul(-13).exp().mul(heat).mul(ends).mul(open);
    const shine = d.abs().mul(-1.7).exp().mul(heat).mul(ends).mul(open).mul(0.16);
    const hair = high
      .mul(-14)
      .exp()
      .mul(line)
      .mul(smoothstep(0, 0.03, taper));
    const reach = smoothstep(drawn.add(0.02), drawn.sub(0.02), uv().x);
    const light = goldFire(falls)
      .mul(falls)
      .mul(float(1).sub(hole))
      .add(goldFire(drowns.mul(0.7)).mul(drowns))
      .add(vec3(3.2, 2.2, 1).mul(lip))
      .add(vec3(1.3, 0.42, 0.05).mul(shine).mul(hole.mul(-0.85).add(1)))
      .add(vec3(3.4, 3, 2.5).mul(hair).mul(reach));
    const cover = hole.max(falls.mul(0.8)).max(hair.mul(reach)).max(lip).min(1);
    return vec4(light, cover);
  })() as T.Node<'vec4'>;
  return m;
}
