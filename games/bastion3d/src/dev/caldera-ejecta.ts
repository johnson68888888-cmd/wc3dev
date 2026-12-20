// Coarse basalt and airborne soot carry the weight of a strike after the bright flash has passed.
import { fbm, sstep } from '@wc3dev/render';
import { attribute, mix, smoothstep, uv, vec3, vec4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { prop } from '../render/prop.ts';
import { lavaInk } from './caldera-aura.ts';

function smoke() {
  const s = attribute<'vec2'>('ashLife');
  const p = uv().mul(2).sub(1);
  const n = fbm(vec3(p.mul(1.6), s.x.add(s.y.mul(1.6))));
  const body = sstep(0.91, 0.2, p.length().add(n.mul(0.37))).mul(sstep(1, 0.86, p.length()));
  const ember = sstep(0.34, 0, s.y).mul(smoothstep(-0.6, 0.5, n));
  const color = mix(vec3(0.035, 0.026, 0.024).mul(n.add(1.13)), vec3(0.44, 0.065, 0.01), ember);
  const mat = lavaInk(vec4(color, body.mul(s.y.oneMinus()).mul(0.76)));
  return new T.InstancedMesh(new T.PlaneGeometry(), mat, 96);
}
function basalt() {
  const { geo, mat } = prop('schist', 1);
  const rock = mat.clone();
  rock.color.multiplyScalar(0.24);
  rock.emissive.setHex(0x401008);
  return new T.InstancedMesh(geo, rock, 190);
}

export class CalderaEjecta {
  readonly group = new T.Group();
  private readonly ash = smoke();
  private readonly bits = basalt();
  private readonly life = new T.InstancedBufferAttribute(new Float32Array(this.ash.count * 2), 2);
  private readonly piece = new T.Object3D();
  private readonly facing = new T.Quaternion();

  constructor() {
    this.ash.geometry.setAttribute('ashLife', this.life);
    this.ash.renderOrder = 3;
    for (const pool of [this.ash, this.bits]) {
      pool.frustumCulled = false;
      pool.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this.group.add(pool);
    }
  }
  begin(face: T.Quaternion): void {
    this.facing.copy(face);
    this.ash.count = this.bits.count = 0;
  }
  end(): void {
    this.ash.instanceMatrix.needsUpdate = this.bits.instanceMatrix.needsUpdate = this.life.needsUpdate = true;
  }
  plume(x: number, y: number, z: number, width: number, u: number, seed: number): void {
    if (u < 0 || u >= 1 || this.ash.count >= this.life.count) return;
    this.piece.position.set(x, y, z);
    this.piece.scale.setScalar(width);
    this.piece.quaternion.copy(this.facing);
    this.piece.rotateZ(seed + u * 1.7);
    this.piece.updateMatrix();
    this.life.setXY(this.ash.count, seed, u);
    this.ash.setMatrixAt(this.ash.count++, this.piece.matrix);
  }
  shard(x: number, y: number, z: number, size: number, angle: number, tip: number, tall = 1): void {
    if (size <= 0 || this.bits.count >= this.bits.instanceMatrix.count) return;
    this.piece.position.set(x, y, z);
    this.piece.scale.set(size, size * tall, size * 0.89);
    this.piece.rotation.set(tip, angle, tip * 0.8);
    this.piece.updateMatrix();
    this.bits.setMatrixAt(this.bits.count++, this.piece.matrix);
  }
  impact(x: number, z: number, t: number, r: number): void {
    if (t < 0 || t >= 1.26) return;
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4 + z;
      const u = t * (1.19 + (i % 5) * 0.183);
      const e = r * (0.25 + u * (0.86 + 0.91 * Math.sin(i * 8) ** 2));
      const h = r * 4 * u * (1 - u) * (0.36 + 0.88 * Math.cos(i * 9) ** 2);
      if (i < 8)
        this.plume(
          x + e * 0.48 * Math.cos(a),
          r * (0.12 + t * 0.68),
          z + e * 0.48 * Math.sin(a),
          r * (0.66 + t * 1.28),
          t / 1.26,
          a,
        );
      if (u >= 1) continue;
      this.shard(
        x + e * Math.cos(a),
        h,
        z + e * Math.sin(a),
        r * (0.09 + 0.15 * Math.sin(i) ** 2) * (1 - u * u),
        a,
        u * 8 + i,
      );
    }
  }
  fault(x: number, z: number, t: number, width: number): void {
    if (t < 0 || t > 1) return;
    const lift = Math.min(1, t * 14) * (1 - t * t);
    for (let i = 0; i < 6; i++) {
      const dir = i % 2 ? -1 : 1;
      const d = width * (0.52 + Math.sin((i + z) * 7) ** 2 * 0.29);
      this.shard(
        x + dir * d,
        -0.016 + lift * 0.044,
        z - i * 0.031,
        width * 0.61 * lift,
        z + i,
        dir * (0.42 + 0.18 * Math.sin(i)),
        2.6 + Math.sin(i + z),
      );
    }
  }
}
