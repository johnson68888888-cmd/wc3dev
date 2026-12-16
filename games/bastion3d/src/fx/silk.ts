// A shared, bounded strand batch. The threads meet at the attack key and spread into a short-lived web.
import { TAU } from '@wc3dev/core';
import { aimMatrix, showInstances } from '@wc3dev/render';
import * as T from 'three/webgpu';
import { RANK_BURST, ZOMBIE, ZT, ZTYPE } from '../data/zombies.ts';

const capacity = 32 * 27;
/** Fraction of an attack. Even point-blank casts have a visible travelling tip. */
export function silkFlight(distance: number, period: number): number {
  return Math.min(0.48, Math.max(0.14, distance / RANK_BURST.silk.speed) / period);
}
const linger = 0.16;
export class Silk {
  readonly tip = { x: 0, y: 0, z: 0, t: 0 };
  readonly mesh = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.5, 0),
    new T.MeshStandardNodeMaterial({
      color: new T.Color(0.63, 0.74, 0.56),
      emissive: new T.Color(0.46, 0.32, 0.1),
      roughness: 0.34,
    }),
    capacity,
  );
  private count = 0;
  constructor() {
    this.mesh.frustumCulled = false;
    this.end();
  }
  end(): void {
    showInstances(this.mesh, this.count);
    this.count = 0;
  }
  private thread(x: number, y: number, z: number, dx: number, dy: number, dz: number, width: number): void {
    const span = Math.hypot(dx, dy, dz);
    if (span < 0.001 || width < 0.0001 || this.count === capacity) return;
    const a = this.mesh.instanceMatrix.array as Float32Array;
    const k = 16 * this.count++;
    aimMatrix(a, k, x + dx * 0.5, y + dy * 0.5, z + dz * 0.5, dx, dy, dz, width);
    for (let j = k + 8; j < k + 11; j++) a[j] *= (1.2 * span) / width;
  }
  cast(
    phase: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    scale: number,
    tx: number,
    ty: number,
    tz: number,
    period: number = ZT[ZTYPE.fat].atk,
  ): void {
    this.tip.t = 0;
    const t = phase - ZOMBIE.hitAt;
    if (t >= linger || this.count >= capacity) return;
    const co = Math.cos(yaw);
    const si = Math.sin(yaw);
    const size = 1 - Math.max(0, t) / linger;
    const head = y + 1.75 * scale;
    const ox = x + si * 0.34 * scale;
    const oz = z + co * 0.34 * scale;
    const dx = tx - ox;
    const dz = tz - oz;
    const dy = ty - head;
    const flight = silkFlight(Math.hypot(dx, dz), period);
    if (t < -flight) return;
    const u = Math.min(1, 1 + t / flight);
    const h = head + dy * u + 1.24 * u * (1 - u);
    this.tip.x = ox + dx * u;
    this.tip.y = h;
    this.tip.z = oz + dz * u;
    this.tip.t = u;
    for (let s = -1; s <= 1; s++) {
      const lateral = s * 0.085 * scale * u;
      const w = lateral * co;
      const v = -lateral * si;
      this.thread(ox + w, head, oz + v, dx * u - w, h - head, dz * u - v, size * scale * (s === 0 ? 0.031 : 0.013));
    }
    if (t < 0) return;
    this.spread(tx, ty, tz, co, si, size, scale);
  }
  private spread(tx: number, ty: number, tz: number, co: number, si: number, size: number, scale: number): void {
    const r = (0.28 + 0.29 * (1 - size)) * scale;
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8;
      const reach = r * Math.cos(a);
      const height = Math.sin(a) * r;
      this.thread(tx, ty, tz, co * reach, height, -si * reach, size * 0.021);
      const dx = r * Math.cos(a + TAU / 8) - reach;
      const dy = r * Math.sin(a + TAU / 8) - height;
      for (let k = 1; k <= 2; k++) {
        const f = k * 0.412;
        this.thread(
          tx + co * reach * f,
          ty + height * f,
          tz - si * reach * f,
          co * dx * f,
          dy * f,
          -si * dx * f,
          size * 0.015,
        );
      }
    }
  }
}
