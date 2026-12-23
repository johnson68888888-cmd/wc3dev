// Thick liquids that take the light: the matriarch's bile and the blood she spills. Dark in the body, wet on the folds.
import { fbm, snoise } from '@wc3dev/render';
import { cross, dFdx, dFdy, float, mix, normalize, positionGeometry, positionView, smoothstep, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import type { LiquidBody } from '../fx/melt.ts';
import { ownPosition } from './lens-ink.ts';

type F = T.Node<'float'>;
type V3 = T.Node<'vec3'>;
type Rgb = readonly [number, number, number];

function wet(flow: F, fine: F, heat: F, deep: Rgb, pale: Rgb): T.MeshStandardNodeMaterial {
  const m = new T.MeshStandardNodeMaterial({ side: T.DoubleSide });
  const k = smoothstep(0.1, 0.9, flow.mul(0.5).add(0.45).add(fine.mul(0.14)).mul(heat.mul(0.35).add(0.65)));
  m.colorNode = mix(vec3(...deep), vec3(...pale), k);
  m.roughnessNode = float(0.36).add(fine.abs().mul(0.3));
  m.metalness = 0;
  return m;
}
/** Folds of a torn sheet, from its own surface as it stands. */
const folded = (): V3 => {
  const n = normalize(cross(dFdx(positionView), dFdy(positionView)));
  return n.mul(n.z.sign());
};
function ichor(deep: Rgb, pale: Rgb): LiquidBody {
  return {
    calm: 0.15,
    wall(time, { at, body }) {
      const p = vec3(at.x, at.z.mul(body.w).mul(0.55).sub(time.mul(1.1)), at.y).add(body.z);
      const flow = fbm(p.mul(vec3(1.3, 0.7, 1.3)));
      const fine = snoise(p.mul(vec3(4.4, 1.5, 4.4)));
      const m = wet(flow, fine, float(1).sub(body.y), deep, pale);
      m.normalNode = folded();
      const thin = at.z.mul(at.z).mul(0.72).add(body.y.mul(0.75)).sub(0.38);
      m.maskNode = flow.mul(0.6).add(fine.mul(0.38)).add(0.3).greaterThan(thin).and(body.w.greaterThan(0.05));
      return m;
    },
    gob(hot) {
      const p = positionGeometry;
      // the lumps are in the mesh; ripples follow the world so that a thrown gob seems to turn over
      const ripple = snoise(ownPosition.mul(2.6));
      return wet(fbm(p.mul(1.9)), ripple, hot, deep, pale);
    },
  };
}
/** The widow's: fresh out of the vein. */
export const VEIN: LiquidBody = ichor([0.05, 0.001, 0.003], [0.44, 0.008, 0.018]);
export const BILE = ichor([0.035, 0.036, 0.004], [0.23, 0.2, 0.028]);
export const ICHOR = ichor([0.014, 0.001, 0.001], [0.1, 0.006, 0.006]);
