// Scripted exercise distances are metres, timing is in game seconds, independent of render speed.
import { type AuraTarget, burnInAura } from './caldera.ts';

export const RING_TEST = [
  { key: 'hammer-guard', hp: 1000, boss: false, x: -6.6, z: 3.46, mobile: true },
  { key: 'ogre', hp: 2000, boss: false, x: -4.74, z: 0.4, mobile: false },
  { key: 'magma-colossus', hp: 6000, boss: true, x: 4.86, z: 0.13, mobile: false },
];
export const LAP = { seconds: 18, turn: 1.53, length: 13.2, hz: 20 };
export const LAP_SPEED = (2 * (LAP.length + Math.PI * LAP.turn)) / LAP.seconds;
export type PathPose = { x: number; z: number; yaw: number };

// Stadium, starting at the near left tangent and walking straight towards +Z.
export function circuit(p: PathPose, distance: number, turn: number, length: number): void {
  const half = length + Math.PI * turn;
  const travel = distance % (2 * half);
  const back = travel >= half;
  const along = travel % half;
  const angle = Math.max(along - length, 0) / turn;
  p.yaw = (back ? Math.PI : 0) + angle;
  p.x = turn * (1 - Math.cos(p.yaw));
  const progress = Math.min(length, along) + Math.sin(angle) * turn;
  p.z = back ? length - progress : progress;
}

export class AuraRun implements AuraTarget {
  readonly spec: (typeof RING_TEST)[number];
  readonly maxHealth: number;
  readonly boss: boolean;
  readonly enemy = true;
  health: number;
  exposure = 0;
  lastHit = Number.NEGATIVE_INFINITY;
  lastDamage = 0;
  readonly pose: PathPose = { x: 0, z: 0, yaw: 0 };
  private tick = 0;

  constructor(spec: (typeof RING_TEST)[number]) {
    this.spec = spec;
    this.maxHealth = this.health = spec.hp;
    this.boss = spec.boss;
    this.place(0);
  }

  private place(time: number) {
    const { x, z, mobile } = this.spec;
    const p = this.pose;
    if (!mobile) {
      p.x = x;
      p.z = z;
      p.yaw = Math.atan2(-x, -z);
      return;
    }
    circuit(p, time * LAP_SPEED, LAP.turn, LAP.length);
    const curve = p.x;
    p.x = x + p.z;
    p.z = z + curve;
    p.yaw = Math.PI / 2 - p.yaw;
  }

  // Reseeking reconstructs at most one lap. No separate UI health or wall-clock timer.
  at(time: number): void {
    const stop = Math.floor(time * LAP.hz + 1e-8);
    if (stop < this.tick || time === 0) {
      this.health = this.maxHealth;
      this.exposure = this.lastDamage = this.tick = 0;
      this.lastHit = Number.NEGATIVE_INFINITY;
    }
    while (this.tick < stop) {
      const now = ++this.tick / LAP.hz;
      this.place(now);
      const { x, z } = this.pose;
      const damage = burnInAura(this, x * x + z * z, 1 / LAP.hz);
      if (damage > 0) {
        this.lastDamage = damage;
        this.lastHit = now;
      }
    }
    this.place(time);
  }
}
