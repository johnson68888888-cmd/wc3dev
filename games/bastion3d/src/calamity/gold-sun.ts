// The sun the eclipsed god carries in his sword, when it is out of it: a burning ball of two halves that can be cut.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { coreInk, haloInk, sunSkin } from './sun-ink.ts';

export class GoldSun {
  readonly group = new T.Group();
  private readonly heat = uniform(1);
  private readonly glow = uniform(1);
  private readonly halo: T.Mesh;
  private readonly halves: { turn: T.Group; roll: T.Group; side: number }[] = [];

  constructor() {
    this.halo = new T.Mesh(new T.SphereGeometry(1, 48, 32), haloInk(this.glow));
    this.halo.scale.setScalar(1.42);
    this.halo.renderOrder = 4;
    const skin = sunSkin(this.heat);
    const core = coreInk(this.heat);
    const [bulge, face] = [new T.SphereGeometry(1, 48, 40, 0, Math.PI), new T.CircleGeometry(0.995, 64)];
    for (const side of [-1, 1]) {
      const [turn, roll] = [new T.Group(), new T.Group()];
      roll.add(new T.Mesh(bulge, skin), new T.Mesh(face, core));
      turn.add(roll);
      this.group.add(turn);
      this.halves.push({ turn, roll, side });
    }
    this.group.add(this.halo);
    this.group.visible = false;
  }
  /** `r` metres round (x, y, z). */
  show(x: number, y: number, z: number, r: number, yaw: number, heat: number): void {
    this.split(x, y, z, r, yaw, heat, 0, 0, 0);
  }
  /** Cut along `yaw`: each half `apart` metres to its side and rolled outwards by `lean`; `flat` 0..1 crushed. */
  split(
    x: number,
    y: number,
    z: number,
    r: number,
    yaw: number,
    heat: number,
    apart: number,
    lean: number,
    flat: number,
  ): void {
    this.group.visible = r > 0.05;
    this.group.position.set(x, y, z);
    this.group.scale.setScalar(r);
    this.heat.value = heat;
    this.halo.visible = apart < 0.6 * r;
    this.glow.value = heat * Math.max(0, 1 - apart / (0.6 * r));
    for (const { turn, roll, side } of this.halves) {
      const out = yaw + (side * Math.PI) / 2;
      turn.position.set((Math.sin(out) * apart) / r, 0, (Math.cos(out) * apart) / r);
      turn.rotation.y = out;
      turn.scale.set(1 + 0.25 * flat, 1 - flat, 1 + 0.25 * flat);
      roll.rotation.x = lean;
    }
  }
  hide(): void {
    this.group.visible = false;
  }
}
