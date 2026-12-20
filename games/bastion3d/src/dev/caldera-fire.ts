// One additive batch for pinned embers, travelling flame fronts, meteor wakes and radial sparks.
import { Flames } from '@wc3dev/render';
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { FLAME_AURA } from '../data/caldera.ts';
import { camera } from '../render/render.ts';
import { lavaJet } from './caldera-aura.ts';
import { CalderaEjecta } from './caldera-ejecta.ts';

function falloff() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const c = canvas.getContext('2d');
  if (!c) throw Error('Fire sprites need Canvas 2D');
  const fade = c.createRadialGradient(48, 48, 0, 48, 48, 48);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(0.19, '#ffffffa0');
  fade.addColorStop(0.53, '#ffffff38');
  fade.addColorStop(1, '#ffffff00');
  c.fillStyle = fade;
  c.fillRect(0, 0, 96, 96);
  return new T.CanvasTexture(canvas);
}

const tau = Math.PI * 2;
const budget = 950;
const gold = 0xffbf4c;
const red = 0xff490a;

export class CalderaFire {
  readonly mesh = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      transparent: true,
      map: falloff(),
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    budget,
  );
  private readonly time = uniform(0);
  readonly jets = new Flames(this.time, 156, 0.91, 1);
  readonly ejecta = new CalderaEjecta();
  private readonly eye = new T.Vector3();
  private readonly pin = new T.Object3D();
  private readonly tint = new T.Color();
  private readonly facing = new T.Quaternion();
  private readonly flat = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0));
  private count = 0;

  constructor() {
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.renderOrder = 6;
    this.jets.mesh.material = lavaJet(this.time);
    this.jets.mesh.renderOrder = 5;
  }

  begin(root: T.Object3D, t: number): void {
    this.time.value = t;
    root.worldToLocal(this.eye.copy(camera.position));
    this.count = 0;
    root.getWorldQuaternion(this.facing).invert().multiply(camera.quaternion);
    this.ejecta.begin(this.facing);
  }

  end(): void {
    this.jets.end();
    this.ejecta.end();
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  glow(x: number, y: number, z: number, size: number, intensity: number, color = red, stretch = 1): void {
    if (intensity <= 0 || this.count >= budget) return;
    // A halo near the floor is a pool of light. Upright embers stay above the floor even at a low camera angle.
    const pool = y < size * 0.36 && size > 0.28 && stretch === 1;
    const height = pool ? size : Math.min(size * stretch, 2 * y + 0.06);
    this.pin.position.set(x, pool ? 0.014 : Math.max(y, height * 0.46), z);
    this.pin.quaternion.copy(pool ? this.flat : this.facing);
    this.pin.scale.set(size, height, 1);
    this.pin.updateMatrix();
    this.mesh.setMatrixAt(this.count, this.pin.matrix);
    this.mesh.setColorAt(this.count++, this.tint.setHex(color).multiplyScalar(intensity));
  }

  jet(x: number, y: number, z: number, size: number, seed: number, heat = 0.6): void {
    if (size < 0.005) return;
    this.jets.push(x, y, z, size, seed, this.eye, heat);
  }

  burn(x: number, z: number, size: number, t: number, age: number): void {
    const spike = Math.max(0, 1 - age * 3.6);
    this.glow(x, size * 0.37, z, size * 1.46, 0.39 + spike * 0.77);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4 + t;
      const dx = x + Math.cos(a) * (0.23 + 0.05 * Math.cos(i * 7)) * size;
      const dz = z + Math.sin(a) * 0.25 * size;
      const u = (t * 1.66 + i * 0.43) % 1;
      if (i < 8)
        this.jet(
          dx,
          0.005 + size * (i % 3) * 0.17,
          dz,
          size * (0.63 + 0.22 * Math.sin(a) + spike * 0.37),
          i * 4.27,
          0.3,
        );
      this.glow(dx, u * 1.13 * size, dz, 0.011, (1 - u) * 3, gold, 2.6);
    }
  }

  sparks(scale: number, t: number, brightness: number): void {
    const radius = FLAME_AURA.radius / scale;
    const count = this.eye.lengthSq() > 29 ? 36 : 92;
    for (let i = 0; i < count; i++) {
      const u = (i * 0.173 + t * (0.72 + (i % 7) * 0.13)) % 1;
      const a = i * 2.4 + u * (0.41 + (i % 3) * 0.17) + t * 0.16;
      const d = radius * (0.99 - 0.051 * Math.sin(i * 3.1) ** 2 - 0.14 * u * u);
      this.glow(
        d * Math.cos(a),
        0.015 + u * (0.065 + 0.27 * Math.sin(i) ** 4),
        d * Math.sin(a),
        i % 4 ? 0.008 : 0.014,
        brightness * (1 - u) * 2.33,
        i % 3 ? gold : red,
        1.9,
      );
    }
  }

  vent(p: T.Vector3, t: number, power: number, phase: number): void {
    const { x, y, z } = p;
    this.glow(x, y + 0.052, z, 0.328, 0.63 + power);
    for (let i = 0; i < 31; i++) {
      const a = i * 2.4 + phase;
      const u = (t * 1.58 + i * 0.281) % 1;
      const r = 0.024 + u * 0.085;
      if (i < 5) {
        const s = (0.222 + 0.048 * Math.sin(a * 3 + t * 9) + power * 0.087) * (i === 0 ? 1.48 : 0.96);
        this.jet(x + 0.041 * Math.cos(a), y - 0.026, z + 0.034 * Math.sin(a), s, a, 0.31);
        const f = (0.94 * t + i * 0.2) % 1;
        this.ejecta.plume(
          x + 0.064 * Math.sin(a) * f,
          y + 0.117 + 0.296 * f,
          z - 0.17 * f,
          0.102 + 0.21 * f,
          f * 0.55 + 0.45,
          a,
        );
      }
      this.glow(
        x + r * Math.sin(a),
        y + u * (0.16 + 0.21 * Math.cos(a) ** 2 + power * 0.08),
        z + r * Math.cos(a) - u * 0.078,
        i % 3 ? 0.009 : 0.015,
        2.73 * (1 - u),
        i % 3 ? gold : red,
        2.56,
      );
    }
  }

  hand(p: T.Vector3, t: number, power: number, heavy: boolean): void {
    const { x, y, z } = p;
    const r = heavy ? 0.084 : 0.06;
    this.glow(x, y, z, r * 3.86, 0.4 + 1.43 * power);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      const u = (t * 2.2 + i * 0.319) % 1;
      const dx = x + r * Math.cos(a);
      const dz = z + r * Math.sin(a);
      if (i < 4)
        this.jet(
          x + 0.62 * r * Math.cos(a),
          y - 0.039,
          z + 0.58 * r * Math.sin(a),
          r * (1.76 + 0.55 * Math.sin(t * 7 + i) + power * 1.98),
          a,
          0.27,
        );
      this.glow(dx, y + u * r * (1.35 + power), dz, r * 0.087, (1 - u) * 2.2, gold, 2);
    }
  }

  burst(x: number, z: number, age: number, size: number): void {
    this.ejecta.impact(x, z, age, size);
    if (age < 0 || age >= 0.92) return;
    for (let i = 0; i < 11; i++) {
      const d = size * (0.28 + Math.sin(i) ** 2 * 0.57);
      const height = size * (0.6 + 1.5 * Math.cos(i * 7) ** 2) * (1 - age / 0.92) ** 2;
      this.jet(x + d * Math.sin(2.4 * i), 0, z + d * Math.cos(2.4 * i), height, i + z, 0.47);
    }
    this.glow(x, 0.06, z, size * 1.75, 2.15 * (1 - age * 3.9), gold);
    this.glow(x, 0.04, z, size * 3, 0.99 * (1 - age / 0.92));
    for (let i = 0; i < 62; i++) {
      const a = i * 2.4;
      const u = age * (1.16 + (i % 9) * 0.172);
      if (u >= 1) continue;
      const sparks = i % 3 !== 0;
      const r = size * (sparks ? 2.35 : 0.81) * u * (0.58 + 0.47 * Math.sin(17 * a));
      const h = size * u * (1 - u) * (2.68 + (i % 7) * 1.13);
      this.glow(
        x + r * Math.cos(a),
        0.012 + h,
        z + r * Math.sin(a),
        sparks ? 0.015 : size * (1 - u) * 0.73,
        (sparks ? 3.25 : 1.53) * (1 - u),
        sparks ? gold : red,
        1.65,
      );
    }
  }

  front(x: number, z: number, width: number, phase: number, brightness: number): void {
    for (let i = 0; i < 42; i++) {
      const u = (i * 0.24 + phase * 9) % 1;
      const h = u * (0.14 + (i % 7) * 0.051);
      const side = Math.sin(i * 2.4) * width;
      if (i < 7) this.jet(x + side, 0.003, z - u * 0.085, (0.21 + 0.38 * u) * brightness, i + 2, 0.62);
      this.glow(
        x + side,
        0.02 + h,
        z - u * 0.23,
        i % 3 ? 0.096 * (1 - u) : 0.014,
        brightness * (1 - u) * 1.74,
        i % 3 ? red : gold,
        2.35,
      );
    }
  }

  wave(radius: number, t: number, brightness: number): void {
    for (let i = 0; i < 175; i++) {
      const a = (i * tau) / 175;
      const r = radius * (1 - 0.03 * Math.sin(12 * a) ** 2);
      const x = r * Math.cos(a);
      if (i % 3 === 0) {
        const release = Math.sin(i * 41.3);
        const at = r * (0.99 + 0.13 * Math.cos(i * 21.7));
        const loft = Math.max(0, Math.sin((Math.PI * radius) / 1.54 + release * 0.65));
        const size = 0.055 * brightness * loft * (0.19 + Math.cos(i * 7.4) ** 4);
        this.ejecta.shard(
          at * Math.cos(a),
          0.006 + 0.29 * loft * release ** 4,
          at * Math.sin(a),
          size,
          a * 6,
          t * 10 + i,
          1.64,
        );
      }
      const z = r * Math.sin(a);
      this.glow(x, 0.034, z, 0.117, brightness * 0.82, i % 4 ? red : gold);
      const u = (i * 0.271 + t * 7) % 1;
      const y = u * (0.116 + 0.189 * Math.sin(i * 2.8) ** 2);
      this.glow(x, 0.042 + y, z, i % 3 ? 0.072 * (1 - u) : 0.016, 2 * (1 - u) * brightness, i % 3 ? red : gold, 3);
    }
  }
}
