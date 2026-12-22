// Sample the authored edge in clip time. Fast attacks and skipped frames retain the same curved silhouette.
import { type AnimationMixer, MathUtils, Matrix3, type Matrix4, type Object3D, Vector3 } from 'three/webgpu';
import { FROST_CUT as C, FROST_WAKE, INK } from '../data/forge-art.ts';
import { ribbonPoint } from '../fx/strike-batch.ts';
import { cutPhase } from './forge-power.ts';

const path = Array.from({ length: C.steps + 1 }, () => ({ origin: new Vector3(), axis: new Vector3() }));
const basis = new Matrix3();
const point = new Vector3();
const width = new Vector3();
const inks = [INK.wake, INK.frostfire, INK.veil];
const thickness = [0.1, 0.022, 0.03];
const power = [0.88, 0.96, 0.57];
const span = C.lead + C.fall;
/** Share of the stroke still in the air behind the sword: the ice on the ground is the blow, not this. */
const TRAIL = 0.26;

export function bakeCut(mixer: AnimationMixer, grip: Object3D, hit: number): void {
  for (let i = 0; i <= C.steps; i++) {
    mixer.setTime(hit - C.lead + (span * i) / C.steps);
    grip.updateWorldMatrix(true, false);
    const f = path[i];
    f.origin.setFromMatrixPosition(grip.matrixWorld);
    f.axis.setFromMatrixColumn(grip.matrixWorld, 1).multiplyScalar(FROST_WAKE.tip);
  }
}

function edge(j: number, w: number, u: number, plume: number): number {
  if (j === 0) return 1.035 - w;
  if (j === 1) return 1.016;
  return 1.036 - 0.45 * plume + 0.027 * Math.sin(u * 18);
}
export function frostSweep(pose: Matrix4, delta: number, k: number): void {
  const phase = cutPhase(k, delta);
  if (phase < 0) return;
  basis.setFromMatrix4(pose);
  const progress = (delta + C.lead) / span;
  const front = Math.min(1, progress);
  const retreat = MathUtils.smoothstep(delta, C.fall, C.life);
  const start = Math.max(front - TRAIL, retreat * 0.92);
  const end = Math.ceil(front * C.steps);
  const fade = k * (1 - retreat) * Math.min(1, phase * 10);
  for (let j = 0; j < 3; j++) {
    const first = Math.floor(start * C.steps);
    for (let i = first; i <= end; i++) {
      const u = MathUtils.clamp(i / C.steps, start, front);
      const n = Math.min(C.steps - 1, Math.floor(u * C.steps));
      const f = path[n];
      const g = path[n + 1];
      const t = u * C.steps - n;
      const h = (u - start) / Math.max(0.001, front - start);
      const taper = Math.sin(Math.PI * h) ** 0.65;
      const plume = taper * (0.46 + 0.54 * h) * (1 - retreat);
      const w = thickness[j] * plume;
      const reach = edge(j, w, u, plume);
      width.lerpVectors(f.axis, g.axis, t);
      point.lerpVectors(f.origin, g.origin, t).addScaledVector(width, reach).applyMatrix4(pose);
      width.multiplyScalar(w).applyMatrix3(basis);
      const strength = fade * Math.min(1, taper * 4) * power[j];
      ribbonPoint(i === first, point.x, point.y, point.z, width.x, width.y, width.z, inks[j], strength);
    }
  }
}
