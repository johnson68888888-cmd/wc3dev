// The empress's fire: a heavy liquid like lava, its body nearly black red, gold only along the crest and where it
// tears, as the rim of an eclipse. It parts by itself where a lane of light runs.
import { fbm, snoise, sstep } from '@wc3dev/render';
import { Discard, Fn, float, mix, positionGeometry, positionWorld, smoothstep, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { BLACK_SUN } from '../data/arcane-lord.ts';
import { type LiquidBody, liquidFacing } from '../fx/melt.ts';
import type { Dial } from '../sky/cosmos-ink.ts';

/** `at`: x, z of the shadow it burns in; `mood`: x the way she looked. */
export function umbraFire(at: Dial, mood: Dial): LiquidBody {
  return {
    calm: 0.92,
    curl: 0.62,
    wall(time, sheet) {
      const m = new T.MeshBasicNodeMaterial({ side: T.DoubleSide, fog: false });
      m.colorNode = Fn(() => {
        const [foot, v, body] = [sheet.at, sheet.at.z, sheet.body];
        // the liquid runs up the wall and over its crest
        const p = vec3(foot.x, v.mul(body.w).mul(0.6).sub(time.mul(2.4)), foot.y).add(body.z);
        const flow = fbm(p.mul(vec3(1.25, 0.6, 1.25))).toVar();
        const fine = snoise(p.mul(vec3(3.8, 1.7, 3.8))).toVar();
        const hair = snoise(p.mul(vec3(8, 2.6, 8)).add(flow.mul(1.5))).toVar();
        // metres from the edge of the nearest lane; the wall sinks towards it and is gone inside
        const q = positionWorld.xz.sub(at.xy);
        const across = q.x.mul(mood.x.cos()).sub(q.y.mul(mood.x.sin()));
        const off = across.abs().sub(BLACK_SUN.lane).abs().sub(BLACK_SUN.half).toVar();
        const low = sstep(2.4, 0.1, off);
        const thin = v
          .pow(3)
          .mul(0.62)
          .add(body.y.mul(0.95))
          .add(low.mul(v.mul(1.3).add(0.12)))
          .sub(0.4);
        const left = flow.mul(0.6).add(fine.mul(0.26)).add(hair.mul(0.08)).add(0.4).sub(thin).toVar();
        Discard(left.lessThan(0).or(off.lessThan(0)).or(body.w.lessThan(0.05)));
        const young = float(1.08).sub(body.x.max(0).mul(0.5)).sub(body.y.mul(0.4)).max(0.12);
        const heat = flow.mul(0.7).add(fine.mul(0.32)).add(hair.mul(0.2)).add(v.mul(0.22));
        const coal = mix(vec3(0.035, 0.004, 0.006), vec3(0.85, 0.12, 0.012), smoothstep(-0.05, 0.42, heat));
        const dark = mix(coal, vec3(1.7, 0.55, 0.08), smoothstep(0.42, 0.85, heat)).mul(young);
        const { edge } = liquidFacing();
        const lip = sstep(0.2, 0, left).add(
          edge
            .pow(4)
            .mul(smoothstep(-0.2, 0.5, heat))
            .mul(0.35),
        );
        const gold = mix(vec3(1.5, 0.42, 0.05), vec3(2.4, 1.7, 0.8), sstep(0.09, 0, left));
        return vec4(dark.add(gold.mul(lip).mul(young)), 1);
      })();
      return m;
    },
    gob(hot) {
      const m = new T.MeshBasicNodeMaterial({ fog: false });
      // hot at the heart of its flow, a skin already dark: never a bright rim, which would make a coin of it
      const n = fbm(positionGeometry.mul(4.5)).mul(0.9).add(0.45);
      const k = n.mul(hot.max(0));
      const skin = mix(vec3(0.05, 0.006, 0.006), vec3(1.15, 0.24, 0.03), smoothstep(0.12, 0.42, k));
      m.colorNode = mix(skin, vec3(2.1, 1.1, 0.35), smoothstep(0.5, 0.85, k));
      return m;
    },
  };
}
