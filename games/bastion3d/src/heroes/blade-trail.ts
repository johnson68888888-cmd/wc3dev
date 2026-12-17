// Follow the mounted blade through contact, reusing the additive pool.
import { emit } from '@wc3dev/render';
import { type Object3D, Vector3 } from 'three/webgpu';
import type { GlbHeroSpec } from '../data/hero-glb.ts';
import { FX } from '../fx/particles.ts';
import { frostSweep } from './frost-sweep.ts';
import type { HeroGlbAnim } from './hero-glb-anim.ts';
import { sunTrail } from './sun-sweep.ts';

const pivot = new Vector3();
const point = new Vector3();
const arc = new Vector3();
const center = new Vector3();

// Interpolate the grip and direction separately so a fast sweep retains its radius.
function sweep(last: Vector3, base: Vector3, size: number): void {
  const gap = last.distanceTo(point);
  if (gap > 2.5 || gap < 0.03) return;
  const radius = point.distanceTo(pivot);
  const count = Math.min(32, Math.ceil(gap / 0.069));
  for (let i = 1; i <= count; i++) {
    const t = i / count;
    center.lerpVectors(base, pivot, t);
    arc.lerpVectors(last, point, t).sub(center).setLength(radius).add(center);
    emit(FX.souls, arc.x, arc.y, arc.z, 0, 0.1, 0, 0.116, size);
  }
}

function flash(): void {
  for (let i = 0; i <= 24; i++) {
    arc.lerpVectors(pivot, point, 0.28 + i * 0.03);
    emit(FX.souls, arc.x, arc.y, arc.z, 0, 0.1, 0, 0.054, 0.29);
  }
}
export function bladeTrail(model: Object3D, spec: GlbHeroSpec): (anim: HeroGlbAnim, dt: number) => void {
  const socket = model.getObjectByName('sword-edge');
  if (spec.name === 'blademaster' && socket && model.parent) return sunTrail(model.parent, socket, spec.attack.hit);
  const tip = 1.317;
  const last = new Vector3();
  const base = new Vector3();
  const ring =
    spec.name === 'frost-knight' && socket && model.parent ? frostSweep(model.parent, socket, spec.attack.hit) : null;
  let tracing = false;
  let lit = false;
  return (anim: HeroGlbAnim, dt: number): void => {
    if (!socket || dt <= 0) return;
    ring?.(anim);
    const delta = anim.t[anim.cur] - spec.attack.hit;
    if (anim.cur !== anim.idx.Attack || delta < -0.125 || delta > 0.136) {
      tracing = false;
      lit = false;
      return;
    }
    socket.updateWorldMatrix(true, false);
    pivot.setFromMatrixPosition(socket.matrixWorld);
    point.set(0, tip, 0).applyMatrix4(socket.matrixWorld);
    if (tracing) sweep(last, base, 0.24);
    last.copy(point);
    base.copy(pivot);
    tracing = true;
    if (lit || delta < -0.001) return;
    lit = true;
    flash();
  };
}
