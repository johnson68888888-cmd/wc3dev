// The mountain lord's own stage: the shared fire layers in lava, his three great stones and the canyon floor he burns.
import { FireStage } from '../fx/fire-stage.ts';
import { HotRock } from '../fx/hot-rock.ts';
import { Melt } from '../fx/melt.ts';
import { groundY } from '../world/heights.ts';
import { blaze, lava } from './caldera-ink.ts';
import { Scorch } from './scorch.ts';

export class CalderaFire extends FireStage {
  readonly bomb = new HotRock({ max: 3, shade: 0.8, tinted: false, glow: blaze, piece: 'lavaBomb', great: true });
  readonly melt = new Melt(this.time, 14, 220, lava);
  readonly scorch: Scorch;

  constructor() {
    super({ rock: 260, crust: 90, seams: { shade: 0.7, tinted: false, glow: blaze } });
    this.scorch = new Scorch(this.field, this.time);
    this.group.add(this.scorch.mesh, this.bomb.mesh, this.melt.group);
  }

  /** Fire clinging to a body `size` metres tall at world (x, z); `age` is the time since it last took damage. */
  burn(x: number, z: number, size: number, t: number, age: number): void {
    const spike = Math.max(0, 1 - age * 3.6);
    const y = groundY(x, z);
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4;
      const r = size * 0.2;
      const h = size * (0.42 + 0.16 * Math.sin(t * 6 + i * 2) + spike * 0.24);
      this.flame(x + r * Math.cos(a), y + (i % 3) * size * 0.2, z + r * Math.sin(a), h, h * 0.62, i * 4.27 + x, 0.5);
    }
    for (let i = 0; i < 4; i++) {
      const u = (t * 1.3 + i * 0.27) % 1;
      const a = i * 2.4 + t;
      const r = size * 0.22;
      this.spark(x + r * Math.cos(a), y + u * 1.3 * size, z + r * Math.sin(a), 0.07, (1 - u) * 2.4, 0.7, 1.8);
    }
  }

  override end(): void {
    super.end();
    this.bomb.end();
    this.melt.end();
  }
}
