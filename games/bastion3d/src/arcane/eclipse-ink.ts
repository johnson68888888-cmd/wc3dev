// The ground in the shadow of the dead star: two lanes of plain sunlight are left through it.
import { fbm, snoise, sstep } from '@wc3dev/render';
import type { uniform } from 'three/tsl';
import { Fn, length, vec3, vec4 } from 'three/tsl';
import type * as T from 'three/webgpu';
import { DEAD_STAR } from '../data/arcane-lord.ts';
import { groundSheet } from '../fx/ground-sheet.ts';
import type { Dial } from '../sky/cosmos-ink.ts';

/** The shadow it throws. `at`: x, z, radius, darkness; `life`: x the way she looks, y how bright the lanes are, z 0..1
 *  from calm to the last moment, w seconds. */
export function duskFloor(at: Dial, life: Dial, corner: ReturnType<typeof uniform<'vec2', T.Vector2>>): T.Mesh {
  return groundSheet(
    40,
    corner,
    (p) =>
      Fn(() => {
        const q = p.sub(at.xy).toVar();
        const d = length(q).div(at.z.max(0.01));
        const [c, s] = [life.x.cos(), life.x.sin()];
        const across = q.x.mul(c).sub(q.y.mul(s));
        const n = snoise(vec3(p.mul(0.55), life.w.mul(0.5)));
        const smoke = fbm(vec3(p.mul(0.42), life.w.mul(0.35)))
          .mul(0.5)
          .add(0.5);
        const rim = d.add(n.mul(0.05));
        const inside = sstep(1.02, 0.8, rim.add(smoke.sub(0.5).mul(0.3)));
        // the lanes: whole where a blow spares you
        const off = across.abs().sub(DEAD_STAR.lane).abs().sub(DEAD_STAR.half);
        const lane = sstep(0.35, -0.5, off.add(n.mul(0.12)));
        const dark = inside.mul(lane.oneMinus()).mul(at.w).mul(smoke.mul(0.22).add(0.7));
        const ember = sstep(0.62, 0.9, smoke).mul(life.z).mul(0.5);
        // sunlight on the lanes, dappled by the clouds it comes through; embers in the shadow
        const dapple = smoke.mul(0.5).add(0.6);
        const light = vec3(1.1, 0.12, 0.05)
          .mul(ember.mul(inside).mul(lane.oneMinus()))
          .add(vec3(0.5, 0.42, 0.28).mul(lane).mul(inside).mul(dapple).mul(life.y).mul(0.04))
          .mul(at.w);
        return vec4(light, dark);
      })() as T.Node<'vec4'>,
  );
}
