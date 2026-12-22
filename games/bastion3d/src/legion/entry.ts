// The display travels from its chamber to the live unit. Simulation coordinates never change.
import { lerp, lerpAngle } from '@wc3dev/core';
import { groundY } from '../world/heights.ts';
import { type emergence, OPEN_TIME } from './birth.ts';
import type { HostPose } from './effects.d.mts';

const ease = (u: number) => {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
};
const paths: Record<string, readonly number[]> = {
  F02: [3.85, 0.12, 0.14, 0.45, OPEN_TIME, 0.1, 1.03],
  F04: [1.55, 0, 0, 0.09, OPEN_TIME, 0.1, 1.03],
  F06: [1.3, 0, 0, 0.09, OPEN_TIME, 0.1, 0.78],
  F08: [3.38, -0.25, 0.26, 0.18, 1.1, 0.66, 0.75],
};
export function enterField(p: HostPose, exit: NonNullable<ReturnType<typeof emergence>>, now: number): void {
  const t = Math.max(0, now - exit.at);
  const { site: b, yaw } = exit;
  const [size, forward, floor, wait, arrive, grow, duration] = paths[p.id];
  const step = ease((t - wait) / (arrive - wait));
  p.x = lerp(b.x + forward * Math.cos(yaw), p.x, step);
  p.z = lerp(b.z + forward * Math.sin(yaw), p.z, step);
  p.turn = lerpAngle(Math.PI / 2 - yaw, p.turn, ease((t - 0.87) / 0.55));
  p.height = lerp(size, p.height, ease((t - grow) / duration));
  p.drop = groundY(p.x, p.z) + floor * (1 - step);
  if (p.id === 'F06') p.drop += 1.4 * Math.sin(Math.PI * step);
  p.birth = t;
}
