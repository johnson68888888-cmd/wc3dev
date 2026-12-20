// One additive batch for pinned embers, travelling flame fronts, meteor wakes and radial sparks.
import * as T from 'three/webgpu';
import { camera } from '../render/render.ts';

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
const budget = 620;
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
  private readonly pin = new T.Object3D();
  private readonly tint = new T.Color();
  private readonly facing = new T.Quaternion();
  private readonly flat = new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2, 0, 0));
  private count = 0;

  constructor() {
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mesh.renderOrder = 6;
  }

  begin(root: T.Object3D): void {
    this.count = 0;
    root.getWorldQuaternion(this.facing).invert().multiply(camera.quaternion);
  }

  end(): void {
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

  vent(p: T.Vector3, t: number, power: number): void {
    const { x, y, z } = p;
    this.glow(x, y, z, 0.205, 0.5 + power);
    for (let i = 0; i < 19; i++) {
      const a = i * 2.4;
      const u = (t * 3 + i * 0.281) % 1;
      const r = 0.02 + u * 0.056;
      const h = u * (0.095 + 0.052 * (i % 3) + power * 0.085);
      const s = i % 3 ? 0.045 * (1 - u) : 0.009;
      this.glow(x + r * Math.sin(a), y + h, z + r * Math.cos(a), s, 1.82 * (1 - u), i % 3 ? red : gold, 2.5);
    }
  }

  burst(x: number, z: number, age: number, size: number): void {
    if (age < 0 || age >= 0.92) return;
    this.glow(x, 0.06, z, size * 1.95, 3.1 * (1 - age * 3.9), gold);
    this.glow(x, 0.04, z, size * 3, 1.31 * (1 - age / 0.92));
    for (let i = 0; i < 80; i++) {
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
      const z = r * Math.sin(a);
      this.glow(x, 0.034, z, 0.122, brightness * 1.4, i % 4 ? red : gold);
      const u = (i * 0.271 + t * 7) % 1;
      const y = u * (0.116 + 0.189 * Math.sin(i * 2.8) ** 2);
      this.glow(x, 0.042 + y, z, i % 3 ? 0.072 * (1 - u) : 0.016, 2 * (1 - u) * brightness, i % 3 ? red : gold, 3);
    }
  }
}
