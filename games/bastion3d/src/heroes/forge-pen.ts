// Transform a stroke into the moving socket's frame. All sections use the battle ribbon buffer.
import { emit } from '@wc3dev/render';
import { Matrix4, type Object3D, Vector3 } from 'three/webgpu';
import { INK } from '../data/forge-art.ts';
import type { FX } from '../fx/particles.ts';
import { ribbonPoint, type StrokeInk } from '../fx/strike-batch.ts';

import { placeRelic, type Relic } from './forge-relics.ts';

const p = new Vector3();
export class ForgePen {
  private readonly anchor = new Matrix4();
  private readonly posed = new Matrix4();
  private matrix = this.anchor;
  time = 0;
  hit = 0;
  tick = false;

  // Shoulder accents follow the joint but remain upright even when a hand swings over the head.
  place(socket: Object3D, basis = socket): void {
    socket.updateWorldMatrix(true, false);
    this.matrix = this.anchor.copy(basis.matrixWorld).copyPosition(socket.matrixWorld);
  }
  // Each local pose is relative to the socket, never to the preceding stroke.
  pose(turn: Matrix4): void {
    this.matrix = this.posed.multiplyMatrices(this.anchor, turn);
  }
  relic(key: Relic, x: number, y: number, z: number, length: number, twist: number, lean = 0): void {
    placeRelic(key, this.matrix, x, y, z, length, twist, lean);
  }
  row(
    start: boolean,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    c: StrokeInk,
    alpha: number,
  ): void {
    const e = this.matrix.elements;
    p.set(x, y, z).applyMatrix4(this.matrix);
    ribbonPoint(
      start,
      p.x,
      p.y,
      p.z,
      dx * e[0] + dy * e[4] + dz * e[8],
      dx * e[1] + dy * e[5] + dz * e[9],
      dx * e[2] + dy * e[6] + dz * e[10],
      c,
      alpha,
    );
  }
  glint(x: number, y: number, z: number, r: number, c: StrokeInk, alpha: number): void {
    const w = r * 0.17;
    this.row(true, x, y - r, z, 0, 0, 0, c, 0);
    this.row(false, x, y, z, w, 0, w * 0.35, c, alpha);
    this.row(false, x, y + r, z, 0, 0, 0, c, 0);
    this.row(true, x - r * 0.76, y, z, 0, 0, 0, c, 0);
    this.row(false, x, y, z, 0, w, 0, c, alpha);
    this.row(false, x + r * 0.76, y, z, 0, 0, 0, c, 0);
  }
  mote(pool: typeof FX.souls, x: number, y: number, z: number, vy: number, life: number, size: number): void {
    if (!this.tick) return;
    p.set(x, y, z).applyMatrix4(this.matrix);
    emit(pool, p.x, p.y, p.z, 0, vy, 0, life, size);
  }
  // A split facet. The second plane keeps a cold edge visible from the side.
  ice(x: number, y: number, z: number, dx: number, dy: number, dz: number, w: number, k: number): void {
    const tx = x + dx;
    const ty = y + dy;
    const tz = z + dz;
    this.row(true, x, y, z, w * 0.32, 0, 0, INK.crystal, k * 0.24);
    this.row(false, x + dx * 0.43, y + dy * 0.43, z + dz * 0.43, w, -dx * 0.13, w * 0.35, INK.crystal, k);
    this.row(false, x + dx * 0.68, y + dy * 0.68, z + dz * 0.68, w * 0.77, -dx * 0.1, w * 0.23, INK.crystal, k);
    this.row(false, tx, ty, tz, 0, 0, 0, INK.crystal, k);
    this.row(true, x, y, z, 0, 0, w * 0.23, INK.crystal, k * 0.3);
    this.row(false, x + dx * 0.49, y + dy * 0.49, z + dz * 0.49, -w * 0.34, 0, w * 0.73, INK.crystal, k * 0.8);
    this.row(false, tx, ty, tz, 0, 0, 0, INK.crystal, k);
  }
  flame(x: number, y: number, z: number, h: number, w: number, phase: number, k: number): void {
    const t = this.time * 8 + phase;
    const flicker = 0.83 + 0.21 * Math.cos(t * 0.87);
    const depth = Math.sin(phase);
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const curl = Math.sin(6 * u - t) * 0.48 + Math.sin(u * 11 - t * 1.32) * 0.29;

      const r = w * (1 - u * u) * (0.71 + 0.29 * Math.cos(t - 11 * u));
      this.row(
        !i,
        x + w * curl * u * 1.6,
        y + h * u * flicker,
        z - u * u * h * 0.23,
        r,
        0,
        r * depth,
        INK.furnace,
        (1 - u * u) * k,
      );
    }
  }
}
