// The empress's liquids, heavy as lava, that roll over at the crest: fire nearly black red with gold only where it
// tears, as the rim of an eclipse, and frost, a dark glacier with foam for a lip. The fire parts where a lane of light
// runs.
import { fbm, snoise, sstep } from '@wc3dev/render';
import { Discard, Fn, float, mix, positionGeometry, positionWorld, smoothstep, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { BLACK_SUN } from '../data/arcane-lord.ts';
import { type LiquidBody, liquidFacing } from '../fx/melt.ts';
import type { Dial } from '../sky/cosmos-ink.ts';

type Rgb = readonly [number, number, number];
/** From the coldest of its body to the brightest of its rim, and how fast it runs. */
interface Tones {
  readonly body: readonly [Rgb, Rgb, Rgb];
  readonly rim: readonly [Rgb, Rgb];
  readonly runs: number;
}
const FIRE: Tones = {
  body: [
    [0.035, 0.004, 0.006],
    [0.85, 0.12, 0.012],
    [1.7, 0.55, 0.08],
  ],
  rim: [
    [1.5, 0.42, 0.05],
    [2.4, 1.7, 0.8],
  ],
  runs: 2.4,
};
const FROST: Tones = {
  body: [
    [0.05, 0.12, 0.22],
    [0.22, 0.42, 0.58],
    [0.75, 0.98, 1.12],
  ],
  rim: [
    [0.8, 1.05, 1.25],
    [1.25, 1.5, 1.75],
  ],
  runs: 0.7,
};
/** `at`: x, z of the shadow it burns in and, last, whether there is one; `mood`: x the way she looked. */
export const umbraFire = (at: Dial, mood: Dial): LiquidBody =>
  roller(FIRE, () => {
    const q = positionWorld.xz.sub(at.xy);
    const across = q.x.mul(mood.x.cos()).sub(q.y.mul(mood.x.sin()));
    const off = across.abs().sub(BLACK_SUN.lane).abs().sub(BLACK_SUN.half);
    return mix(float(9), off, at.w.greaterThan(0.001).select(float(1), float(0)));
  });
export const frostTide = (): LiquidBody => roller(FROST, () => float(9));

/** `clear`: metres from the edge of the nearest place it may not touch. */
function roller({ body: [low3, mid3, hot3], rim, runs }: Tones, clear: () => T.Node<'float'>): LiquidBody {
  return {
    calm: 0.68,
    curl: 0.62,
    wall(time, sheet) {
      const m = new T.MeshBasicNodeMaterial({ side: T.DoubleSide, fog: false });
      m.colorNode = Fn(() => {
        const [foot, v, body] = [sheet.at, sheet.at.z, sheet.body];
        // the liquid runs up the wall and over its crest
        const p = vec3(foot.x, v.mul(body.w).mul(0.6).sub(time.mul(runs)), foot.y).add(body.z);
        const flow = fbm(p.mul(vec3(1.25, 0.6, 1.25))).toVar();
        const fine = snoise(p.mul(vec3(3.8, 1.7, 3.8))).toVar();
        const hair = snoise(p.mul(vec3(8, 2.6, 8)).add(flow.mul(1.5))).toVar();
        // metres from the edge of the nearest lane; the wall sinks towards it and is gone inside
        const off = clear().toVar();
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
        const coal = mix(vec3(...low3), vec3(...mid3), smoothstep(-0.05, 0.42, heat));
        const dark = mix(coal, vec3(...hot3), smoothstep(0.42, 0.85, heat)).mul(young);
        const { edge } = liquidFacing();
        const lip = sstep(0.2, 0, left).add(
          edge
            .pow(4)
            .mul(smoothstep(-0.2, 0.5, heat))
            .mul(0.35),
        );
        const gold = mix(vec3(...rim[0]), vec3(...rim[1]), sstep(0.09, 0, left));
        return vec4(dark.add(gold.mul(lip).mul(young)), 1);
      })();
      return m;
    },
    gob(hot) {
      const m = new T.MeshBasicNodeMaterial({ fog: false });
      // hot at the heart of its flow, a skin already dark: never a bright rim, which would make a coin of it
      const n = fbm(positionGeometry.mul(4.5)).mul(0.9).add(0.45);
      const k = n.mul(hot.max(0));
      const skin = mix(vec3(...low3), vec3(...mid3).mul(1.4), smoothstep(0.12, 0.42, k));
      m.colorNode = mix(skin, vec3(...rim[1]).mul(0.85), smoothstep(0.5, 0.85, k));
      return m;
    },
  };
}
