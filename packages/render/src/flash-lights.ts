// FlashLights: a fixed pool of point lights for short flashes (impacts, slams) that stay in the scene at 0 when idle.
import * as THREE from 'three/webgpu';

/** Pool size, colour, range (m) and fade rate (1/s) of a flash pool. */
export interface FlashPool {
  readonly n: number;
  readonly color: number;
  readonly range: number;
  readonly decay: number;
}

/** `fire` lights the pool's lights in turn, `step(dt)` fades them. Add `.group` to the scene. The lights never leave
 *  it: a changed light set recompiles every lit material (docs/rules/performance.md). */
export class FlashLights {
  readonly group = new THREE.Group();
  private readonly lights: THREE.PointLight[];
  private readonly decay: number;
  private readonly color: number;
  private next = 0;

  constructor(pool: FlashPool) {
    this.decay = pool.decay;
    this.color = pool.color;
    this.lights = Array.from({ length: pool.n }, () => new THREE.PointLight(pool.color, 0, pool.range, 2));
    this.group.add(...this.lights);
  }

  /** The oldest light jumps to (x, y, z) at intensity `power`, in the pool's colour unless `color` is given. */
  fire(x: number, y: number, z: number, power: number, color = this.color): void {
    const L = this.lights[this.next];
    this.next = (this.next + 1) % this.lights.length;
    L.position.set(x, y, z);
    L.color.setHex(color);
    L.intensity = power;
  }

  clear(): void {
    for (const light of this.lights) light.intensity = 0;
    this.next = 0;
  }

  step(dt: number): void {
    const k = Math.exp(-dt * this.decay);
    for (const L of this.lights) L.intensity *= k;
  }
}
