// The empress's curtain of water: a tall shell that climbs from the ground, dented where it is struck.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { TIDE } from '../data/tide.ts';
import { groundY } from '../world/heights.ts';
import type { Member } from './court.ts';
import { sat } from './lane.ts';
import { DENTS, veilSkin } from './water-ink.ts';

const [WIDE, HALF] = [2.5, 3.75];
export class Veil {
  readonly mesh: T.Mesh;
  private readonly dents = Array.from({ length: DENTS }, () => new T.Vector4());
  private readonly life = uniform(new T.Vector2(-HALF, 1));
  private readonly way = new T.Vector3();

  constructor(time: T.Node<'float'>) {
    const geo = new T.SphereGeometry(1, 72, 48).scale(WIDE, HALF, WIDE);
    // a bell, not an egg: below its waist it falls outwards to the ground
    const at = geo.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      const y = at.getY(i);
      if (y >= 0) continue;
      const [x, z] = [at.getX(i), at.getZ(i)];
      const r = Math.hypot(x, z) || 1;
      const k = (WIDE * (1 + 0.09 * y * y * 0.35)) / r;
      at.setXYZ(i, x * k, y, z * k);
    }
    this.mesh = new T.Mesh(geo, veilSkin(time, this.dents, this.life));
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
  }
  /** `lag`: seconds the picture is behind the rules. */
  show(m: Member, x: number, z: number, lag: number): void {
    const { mesh, dents, life, way } = this;
    mesh.visible = true;
    mesh.position.set(x, groundY(x, z) + 2.9, z);
    const age = TIDE.veil.lasts - m.veilT - lag;
    const up = 1 - (1 - sat(age / 0.55)) ** 3;
    life.value.set(-HALF + up * (HALF * 2 + 0.6), 0.55 + 0.45 * Math.max(0.2, m.veil / TIDE.veil.hp));
    dents.forEach((d, k) => {
      const e = m.dents[k];
      if (!e) {
        d.set(0, 1, 0, 0);
        return;
      }
      const a = Math.max(0, e.t - lag);
      // it gives, springs back past its place and settles
      const deep = Math.exp(-a * 4.5) * Math.cos(a * 15);
      way.set(Math.sin(e.yaw), -0.25 + 0.2 * Math.sin(e.yaw * 5 + k), Math.cos(e.yaw)).normalize();
      d.set(way.x, way.y, way.z, deep);
    });
  }
}
