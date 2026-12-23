// What the second form does to the ground itself: a chasm with the night at the bottom, and ground burnt to glass.
import { fbm, snoise, sstep, voronoiEdge } from '@wc3dev/render';
import {
  cameraPosition,
  cos,
  Discard,
  dot,
  Fn,
  float,
  length,
  mix,
  positionWorld,
  sin,
  smoothstep,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import type * as T from 'three/webgpu';
import { groundSheet } from '../fx/ground-sheet.ts';
import { type Dial, heaven } from './cosmos-ink.ts';

type F = T.Node<'float'>;
type Corner = Parameters<typeof groundSheet>[1];

/** Ground melted by a star: white gold, then gold, with a skin of night blue where it cools. */
export function starMelt(heat: F, flow: F, fine: F): T.Node<'vec3'> {
  const k = heat.mul(0.75).add(flow.mul(0.3)).add(fine.mul(0.14)).sub(0.04);
  const skin = mix(vec3(0.012, 0.025, 0.075), vec3(1.05, 0.38, 0.06), smoothstep(0.24, 0.5, k));
  return mix(skin, vec3(2.3, 1.75, 0.95), smoothstep(0.5, 0.92, k));
}
/** What bursts out of torn ground: white, then blue, with a skin of night. */
export function nightMelt(heat: F, flow: F, fine: F): T.Node<'vec3'> {
  const k = heat.mul(0.7).add(flow.mul(0.34)).add(fine.mul(0.14)).sub(0.13);
  const skin = mix(vec3(0.012, 0.02, 0.09), vec3(0.06, 0.3, 1.25), smoothstep(0.2, 0.48, k));
  return mix(skin, vec3(1.1, 1.6, 2.4), smoothstep(0.52, 0.95, k));
}
/** `at`: x, z, yaw, length; `life`: half its width in metres, heat of the lips, 1 when a second one crosses it. */
export function chasmFloor(at: Dial, life: Dial, corner: Corner, time: F): T.Mesh {
  return groundSheet(46, corner, (p) =>
    Fn(() => {
      const q = p.sub(at.xy);
      const [c, s] = [cos(at.z), sin(at.z)];
      const ahead = q.x.mul(s).add(q.y.mul(c));
      const aside = q.x.mul(c).sub(q.y.mul(s));
      const jag = snoise(vec3(p.mul(0.55), 3))
        .mul(0.5)
        .add(snoise(vec3(p.mul(1.9), 8)).mul(0.2));
      /** Depth into the gap: above 0 is open. */
      const gap = (long: F, side: F): F => {
        const u = long.div(at.w.mul(0.5)).abs();
        const taper = u.pow(3).oneMinus().max(0).pow(0.6);
        return life.x
          .mul(taper)
          .mul(jag.mul(0.45).add(1))
          .sub(side.add(jag.mul(0.5)).abs());
      };
      const d = gap(ahead, aside).max(gap(aside, ahead).sub(life.z.oneMinus().mul(99)));
      Discard(d.lessThan(-1.1).or(life.x.lessThan(0.02)));
      const eye = positionWorld.sub(cameraPosition).normalize();
      const slip = eye.xz.div(eye.y.abs().max(0.35));
      const inside = smoothstep(0, 0.06, d);
      const wall = sstep(1.1, 0, d);
      const rock = vec3(0.05, 0.055, 0.075).mul(
        fbm(vec3(p.mul(1.4), d.mul(2)))
          .mul(0.6)
          .add(0.7),
      );
      const deep = mix(heaven(p, slip, time).mul(1.5), rock, wall.mul(0.85));
      const lip = sstep(0.16, 0, d.abs()).mul(1.5).add(d.min(0).mul(4.5).exp().mul(inside.oneMinus()).mul(0.4));
      const light = vec3(0.95, 1.15, 1.7).mul(lip).mul(life.y);
      return vec4(deep.mul(inside).add(light), inside);
    })(),
  );
}
/** A pit torn out of the ground, seen into: rock down its sides in layers, the night at the bottom, blue light in it.
 *  `at`: x, z, radius, depth in metres; `life`: x light of its rim, y light from below. */
export function pitFloor(at: Dial, life: Dial, corner: Corner, time: F): T.Mesh {
  return groundSheet(46, corner, (p) =>
    Fn(() => {
      const q = p.sub(at.xy);
      const r = at.z.max(0.01);
      const jag = snoise(vec3(q.div(length(q).max(0.01)).mul(2.6), 4))
        .mul(0.5)
        .add(snoise(vec3(p.mul(0.9), 8)).mul(0.35));
      const d = r.add(jag).sub(length(q));
      Discard(d.lessThan(-1).or(at.w.lessThan(0.05)));
      const inside = smoothstep(0, 0.08, d);
      // the line of sight goes on down until it meets the side or the bottom
      const eye = positionWorld.sub(cameraPosition).normalize();
      const slip = eye.xz.div(eye.y.abs().max(0.3));
      const a = dot(slip, slip).max(0.001);
      const b = dot(q, slip);
      const c = dot(q, q).sub(r.add(jag).pow(2)).min(0);
      const reach = b
        .negate()
        .add(b.mul(b).sub(a.mul(c)).max(0).sqrt())
        .div(a);
      const down = reach.min(at.w);
      const hit = p.add(slip.mul(down));
      const deep = down.div(at.w);
      const layers = snoise(vec3(hit.mul(0.35), down.mul(2.4)))
        .mul(0.5)
        .add(0.5);
      const grit = fbm(vec3(hit.mul(1.3), down.mul(1.7)));
      const rock = mix(vec3(0.2, 0.16, 0.12), vec3(0.035, 0.045, 0.085), deep)
        .mul(layers.mul(0.9).add(0.4))
        .mul(grit.mul(0.7).add(0.85));
      const veins = sstep(0.07, 0, snoise(vec3(hit.mul(0.7), down)).abs()).mul(deep);
      const side = rock.add(
        vec3(0.08, 0.3, 1.1)
          .mul(veins.mul(1.2).add(deep.pow(2).mul(0.35)))
          .mul(life.y),
      );
      const bottom = heaven(p, slip.mul(at.w.mul(0.12)), time)
        .mul(0.9)
        .add(vec3(0.006, 0.03, 0.12).mul(life.y));
      const ink = mix(side, bottom, smoothstep(at.w.mul(0.97), at.w, reach));
      const lip = sstep(0.14, 0, d.abs()).add(d.min(0).mul(4).exp().mul(inside.oneMinus()).mul(0.35));
      return vec4(ink.mul(inside).add(vec3(0.3, 0.55, 1.2).mul(lip).mul(life.x)), inside);
    })(),
  );
}
/** `at`: x, z, radius, heat 1..0; `life`: x how much of it is still to be seen. */
export function glassFloor(at: Dial, life: Dial, corner: Corner, time: F): T.Mesh {
  return groundSheet(46, corner, (p) =>
    Fn(() => {
      const q = p.sub(at.xy);
      const d = length(q)
        .div(at.z.max(0.01))
        .add(snoise(vec3(p.mul(0.5), 5)).mul(0.09));
      Discard(d.greaterThan(1).or(life.x.lessThan(0.01)));
      const warp = vec2(snoise(vec3(p.mul(1.1), 1)), snoise(vec3(p.mul(1.1), 7))).mul(0.3);
      const edge = voronoiEdge(p.mul(0.42).add(warp));
      const crack = sstep(0.05, 0.004, edge);
      const eye = positionWorld.sub(cameraPosition).normalize();
      const sheen = snoise(vec3(p.mul(0.35).add(eye.xz.mul(3)), 2))
        .mul(0.5)
        .add(0.5)
        .pow(3);
      // it cools from the rim: white, gold, and then clear dark blue
      const heat = at.w.sub(d.mul(0.35)).clamp(0, 1);
      const glass = vec3(0.012, 0.03, 0.06).add(vec3(0.1, 0.2, 0.34).mul(sheen));
      const beat = snoise(vec3(p.mul(0.8), time.mul(0.5)))
        .mul(0.25)
        .add(0.85);
      const melt = mix(vec3(0.9, 0.34, 0.06), vec3(2.1, 1.75, 1.2), heat)
        .mul(heat.pow(1.3))
        .mul(beat);
      const seams = mix(vec3(0.12, 0.45, 1.1), vec3(2, 1.4, 0.7), heat)
        .mul(crack)
        .mul(heat.mul(0.9).add(0.35));
      const cover = sstep(1, 0.82, d).mul(life.x).mul(float(0.88));
      return vec4(glass.add(melt).add(seams).mul(cover), cover);
    })(),
  );
}
