// Motion weights for the two Tripo buildings, measured after alignment in building-glb.
// Visible levels and the shadow proxy use the same vertices. No vertex updates during play.
import { attribute, cos, Fn, If, positionGeometry as p, positionLocal, sin, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { GU } from '../render/uniforms.ts';

const { smoothstep, clamp } = THREE.MathUtils;
export const TEMPLE = { amplitude: 0.21, period: 6.4, pool: 1.26, tip: 1.77 } as const;
export const templeLift = sin(GU.uTime.mul((2 * Math.PI) / TEMPLE.period)).mul(TEMPLE.amplitude);

// Inside edge of the curved fixed pylons, measured at each chain and at the tips.
const clearance = (y: number): number => (y < 2.3 ? 2.2 : y > 3.08 ? 2.26 : 2.31);

// Each chain has one end on a fixed tusk and the other on a different course of the inverted pyramid.
// The short central filament stretches between the pool and the lowest point of the stone.
function suspension(x: number, y: number, z: number): number {
  const d = Math.abs(x);
  if (d < 0.22 && Math.abs(z + 0.8) < 0.23) return clamp((y - TEMPLE.pool) / (TEMPLE.tip - TEMPLE.pool), 0, 1);
  if (y < 1.83 || d > clearance(y)) return 0;
  if (y < 2.08 && d < 1.8) return d < 0.5 && Math.abs(z + 0.8) < 0.52 ? 1 : 0;
  if (y > 3.66 || d < 1.35) return 1;
  if (d + 0.36 * y > 3.03) return clamp(y - 2.66, 0, 1);
  return clamp((y - 1.83) / 1.29, 0, 1);
}

// Each hanging flag has a leaning staff and a sloping crossbar. Measure the free cloth
// from their joint. Feather the two rear hems where they pass the sloping tent roof.
function hanging(x: number, drop: number, lean: number, slope: number): number {
  const across = x - drop * lean;
  return smoothstep(drop - across * slope, 0.1, 0.85) * smoothstep(across, 0.06, 0.27);
}

function cloth(x: number, y: number, z: number): number {
  if (y > 2.54 && x > 0 && x < 1.19 && z < -0.22 && z > -0.49 && y + 0.41 * x > 2.85) return smoothstep(x, 0.11, 1.11);
  if (y < 1 || z > -0.4) return 0;
  if (x < -1.8 && z > -1 && x + z < -2.54) return hanging(x + 2.25, 2.3 - y, 0.096, 0.75) * smoothstep(y, 1.18, 1.46);
  if (x < -1.24 && z < -1.18)
    return hanging(x + 1.78, 2.48 - y, 0.1, 0.65) * smoothstep(-z, 1.35, 1.5) * smoothstep(y, 1.39, 1.65);
  if (x > 2 && z > -0.8) return hanging(x - 2.13, 2.04 - y, -0.09, 0.78) * smoothstep(y, 1, 1.29);
  if (x > 1.24 && z < -1.37) return hanging(x - 1.35, 2.65 - y, -0.04, 0.87) * smoothstep(y, 1.24, 1.5);
  if (x > 1.68 && z < -1) return hanging(x - 1.82, 2.36 - y, -0.11, 0.86) * smoothstep(y, 1, 1.29);
  return 0;
}

/** Positive weights lift stone. Negative weights flutter cloth. Zero locks the foundation and poles. They travel in the
 *  green of the vertex colour, from -1..1 to 0..1: occlusion reads red alone, so every building keeps one vertex layout
 *  and one shader. */
export function bindRecruitment(
  model: 'lordAltar' | 'mercenaryCamp',
  geo: THREE.BufferGeometry,
  shadow: THREE.BufferGeometry,
): void {
  const pos = geo.getAttribute('position');
  const colour = geo.getAttribute('color');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    colour.setY(i, 0.5 + 0.5 * (model === 'lordAltar' ? suspension(x, y, z) : -cloth(x, y, z)));
  }
  shadow.setAttribute('color', colour);
}

// A travelling fold from the pole to the torn tips, with a smaller, faster ripple. The long
// standard flies horizontally, while the outer banners hang below their crossbars.
function flutter() {
  const top = p.x.abs().lessThan(1.2);
  const t = GU.uTime;
  const phase = top.select(p.x.mul(5.1).sub(p.y.mul(1.25)), p.y.mul(-4.6).add(p.x.mul(2.4)).add(p.z.mul(3.6)));
  const wave = sin(phase.sub(t.mul(4.25))).add(sin(phase.mul(1.91).sub(t.mul(7.43))).mul(0.27));
  const gust = GU.uWindAmp
    .mul(0.48)
    .add(0.77)
    .add(sin(t.mul(1.37)).mul(0.12));
  const fold = wave.mul(gust).mul(top.select(0.22, 0.145));
  const lift = cos(phase.sub(t.mul(3.76)))
    .mul(top.select(0.081, 0.027))
    .mul(gust);
  const drift = GU.uWindDir.mul(GU.uWindAmp).mul(0.11);
  return vec3(fold.mul(top.select(-0.1, 0.54)).add(drift.x), lift, fold.add(drift.y));
}

/** Position of a building whose weights are bound. */
export const recruitmentPosition = Fn(() => {
  // half a step of eight bits either way is still zero
  const read = attribute('color', 'vec3').g.mul(2).sub(1);
  const weight = read.abs().lessThan(0.006).select(0, read);
  const delta = vec3(0).toVar();
  If(weight.greaterThan(0), () => {
    delta.y.assign(templeLift.mul(weight));
  }).ElseIf(weight.lessThan(0), () => {
    delta.assign(flutter().mul(weight.negate()));
  });
  return positionLocal.add(delta);
})();
