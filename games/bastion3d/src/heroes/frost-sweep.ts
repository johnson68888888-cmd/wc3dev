// The frost knight's +10 weapon sends a single split crescent around the blade contact. No simulation events.
import { TAU } from '@wc3dev/core';
import { type Object3D, Vector3 } from 'three/webgpu';
import { PREFS } from '../app/prefs.ts';
import { FROST_CUT as C, FROST_WAKE, INK } from '../data/forge-art.ts';
import { ribbonPoint } from '../fx/strike-batch.ts';
import { G } from '../sim/game-state.ts';
import { cutPhase } from './forge-power.ts';
import type { HeroGlbAnim } from './hero-glb-anim.ts';

const inks = [INK.wake, INK.frostfire, INK.veil];
const thickness = [0.48, 0.044, 0.123];
const gain = [0.87, 0.94, 0.54];
function crescent(o: Vector3, yaw: number, t: number, layer: number): void {
  const swing = 1 - (1 - t) ** 3;
  const angle = yaw + TAU * swing + layer * 0.086;
  const reach = C.radius * (0.79 + 0.21 * swing);
  const span = TAU * Math.min(0.98, 0.07 + swing) * (0.99 - 0.42 * t ** 3);
  const fade = Math.min(1, (1 - t) * 1.85);
  const ink = inks[layer];
  for (let i = 0; i <= C.steps; i++) {
    const f = i / C.steps;
    const a = angle - span * (1 - f);
    const sn = Math.sin(a);
    const cs = Math.cos(a);
    const width = Math.sin(Math.PI * f) ** 0.64 * (0.32 + 0.68 * f) * fade;
    const d = reach * (0.92 + 0.08 * f);
    const drift = 0.069 * Math.sin(2 * a + t * 4) + 0.042 * Math.cos(a * 7);
    const w = width * thickness[layer];
    const r = d + (layer === 0 ? -0.33 * width : layer === 1 ? 0.065 : drift - 0.61 * width);
    const y = 0.72 + 0.29 * Math.cos(a - yaw + 1.43) + 0.27 * (1 - f) + layer * 0.048;
    const power = fade * Math.min(1, width * 5) * gain[layer];
    ribbonPoint(!i, o.x + r * sn, o.y + y, o.z + r * cs, sn * w, 0.36 * w, cs * w, ink, power);
  }
}

export function frostSweep(root: Object3D, socket: Object3D, hit: number): (anim: HeroGlbAnim) => void {
  const center = new Vector3();
  const tip = new Vector3();
  let yaw = 0;
  let phase = -1;
  return (anim) => {
    const prev = phase;
    phase = cutPhase(
      G.hero.upgrades.lichking[0],
      PREFS.gearGlow && anim.cur === anim.idx.Attack,
      anim.t[anim.cur] - hit,
    );
    if (phase < 0) return;
    if (prev < 0 || phase < prev || center.distanceToSquared(root.position) > C.radius ** 2) {
      socket.updateWorldMatrix(true, false);
      tip.set(0, FROST_WAKE.tip, 0).applyMatrix4(socket.matrixWorld);
      center.copy(root.position);
      yaw = Math.atan2(tip.x - center.x, tip.z - center.z);
    }
    for (let j = 0; j < 3; j++) crescent(center, yaw, phase, j);
  };
}
