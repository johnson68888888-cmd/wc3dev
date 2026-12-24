// The black sun: a ball that swallows light, the corona torn off its rim, and the ground that lies in its shadow with
// two lanes of light left through it.
import { fbm, snoise, sstep } from '@wc3dev/render';
import type { uniform } from 'three/tsl';
import {
  cameraPosition,
  Fn,
  length,
  mix,
  normalWorld,
  positionGeometry,
  positionWorld,
  smoothstep,
  uv,
  vec3,
  vec4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { BLACK_SUN } from '../data/arcane-lord.ts';
import { groundSheet } from '../fx/ground-sheet.ts';
import type { Dial } from '../sky/cosmos-ink.ts';
import { glowing } from './inks.ts';

/** `life`: x seconds, y heat of the rim, z 0..1 of it gone. */
export function blackBall(life: Dial): T.MeshBasicNodeMaterial {
  const m = new T.MeshBasicNodeMaterial({ fog: false });
  m.colorNode = Fn(() => {
    const eye = cameraPosition.sub(positionWorld).normalize();
    const facing = normalWorld.dot(eye).clamp(0, 1);
    const own = positionGeometry.normalize();
    const flow = fbm(own.mul(vec3(3, 5.5, 3)).add(vec3(0, life.x.mul(0.5), life.x.mul(0.2))));
    const vein = sstep(0.07, 0, flow.abs());
    const limb = facing.oneMinus().pow(5);
    const near = facing.oneMinus().pow(2.2);
    const light = vec3(1.9, 1.2, 0.5)
      .mul(limb.mul(1.6))
      .add(vec3(1.5, 0.5, 0.1).mul(vein).mul(near.mul(0.8).add(0.05)));
    return light.mul(life.y).add(vec3(0.004, 0.003, 0.008));
  })();
  return m;
}
/** The corona on a card behind the ball, whose rim lies at `RIM` of the card's half width. */
export const SUN_RIM = 0.36;
export function coronaInk(life: Dial): T.MeshBasicNodeMaterial {
  return glowing(
    Fn(() => {
      const p = uv().mul(2).sub(1).toVar();
      const d = length(p).toVar();
      const way = p.div(d.max(0.01));
      const t = life.x;
      const tongue = fbm(vec3(way.mul(2.3), d.mul(2.2).sub(t.mul(0.9))))
        .mul(0.5)
        .add(0.5);
      const hair = snoise(vec3(way.mul(11), d.mul(1.4).sub(t.mul(0.6))))
        .mul(0.5)
        .add(0.5);
      const out = d.sub(SUN_RIM).max(0);
      const reach = tongue.mul(tongue).mul(0.75).add(0.1);
      const body = out.div(reach).mul(-3.2).exp().mul(hair.mul(0.7).add(0.45));
      const ring = sstep(0.022, 0, d.sub(SUN_RIM + 0.004).abs());
      const edge = sstep(1, 0.7, d).mul(smoothstep(SUN_RIM - 0.03, SUN_RIM, d));
      const hot = mix(vec3(1.3, 0.34, 0.04), vec3(2, 1.5, 0.85), out.mul(-9).exp());
      const light = hot
        .mul(body)
        .add(vec3(2.1, 1.7, 1.1).mul(ring))
        .mul(edge)
        .mul(life.y)
        .mul(life.z.oneMinus());
      return vec4(light, body.mul(edge).mul(0.25).mul(life.z.oneMinus()));
    })(),
  );
}
/** The shadow it throws. `at`: x, z, radius, darkness; `life`: x the way she looks, y how bright the lanes are, z 0..1
 *  from calm to the last moment, w seconds. */
export function duskFloor(at: Dial, life: Dial, corner: ReturnType<typeof uniform<'vec2', T.Vector2>>): T.Mesh {
  return groundSheet(
    84,
    corner,
    (p) =>
      Fn(() => {
        const q = p.sub(at.xy).toVar();
        const d = length(q).div(at.z.max(0.01));
        const [c, s] = [life.x.cos(), life.x.sin()];
        const across = q.x.mul(c).sub(q.y.mul(s));
        const n = snoise(vec3(p.mul(0.55), life.w.mul(0.5)));
        const rim = d.add(n.mul(0.018));
        const inside = sstep(1, 0.985, rim);
        // the lanes: whole where a blow spares you, light running along their edges
        const off = across.abs().sub(BLACK_SUN.lane).abs().sub(BLACK_SUN.half);
        const lane = sstep(0.06, -0.12, off);
        const curb = sstep(0.11, 0, off.abs()).mul(inside);
        const along = q.x.mul(s).add(q.y.mul(c));
        const run = along.mul(0.9).sub(life.w.mul(5)).sin().mul(0.5).add(0.5);
        const smoke = fbm(vec3(p.mul(0.42), life.w.mul(0.35)))
          .mul(0.5)
          .add(0.5);
        const dark = inside.mul(lane.oneMinus()).mul(at.w).mul(smoke.mul(0.22).add(0.7));
        // beyond the rim it only grows dim, less and less
        const dusk = inside
          .oneMinus()
          .mul(sstep(2.5, 1, d))
          .mul(at.w)
          .mul(life.z)
          .mul(0.62);
        const ember = sstep(0.62, 0.9, smoke).mul(life.z).mul(0.5);
        const brim = sstep(0.012, 0, rim.sub(0.99).abs()).add(sstep(0.06, 0, rim.sub(0.975).abs()).mul(0.16));
        const gold = vec3(1.7, 0.98, 0.34);
        const light = gold
          .mul(brim.mul(life.z.mul(0.8).add(0.5)))
          .add(vec3(1.3, 0.42, 0.06).mul(ember).mul(inside).mul(lane.oneMinus()))
          .add(
            vec3(1.25, 1.05, 0.66)
              .mul(curb.mul(run.mul(0.7).add(0.5)).add(lane.mul(inside).mul(0.13)))
              .mul(life.y),
          )
          .mul(smoothstep(0, 0.7, at.w));
        return vec4(light, dark.add(dusk));
      })() as T.Node<'vec4'>,
  );
}
