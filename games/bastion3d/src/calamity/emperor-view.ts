// The bone emperor on screen: his body, and the air his hands move.
import * as T from 'three/webgpu';
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { BONE, type Brood, CLOD } from './brood.ts';
import { CalamityBody } from './calamity-body.ts';
import type { BoneEmperor } from './emperor.ts';

function bone(src: T.MeshStandardMaterial): T.Material {
  const m = new T.MeshStandardNodeMaterial();
  const { map, normalMap, roughnessMap, metalnessMap } = src;
  Object.assign(m, { map, normalMap, roughnessMap, metalnessMap, metalness: 0.5, side: T.DoubleSide });
  return m;
}
const spot = new T.Vector3();
export class EmperorBody {
  readonly body = new CalamityBody('K24', bone);

  show(m: BoneEmperor, dt: number, a: number, lag: number): void {
    if (this.body.show(m, dt, a, lag) && !m.down) this.body.mark(m, [0], 3.6);
  }
  breathe(s: Brood, m: BoneEmperor): void {
    const t = m.t;
    if (m.clip === 'Knell' && t > 0.55 && t < 1.12) this.drawnIn(s, t - 0.55);
    if (m.clip === 'Uproot' && t > 0.85 && t < 2.2) this.strain(s, t);
  }
  /** The air between his arms goes to him before the clap. */
  private drawnIn(s: Brood, b: number): void {
    const { x, z } = this.body.root.position;
    const yaw = this.body.root.rotation.y + Math.PI / 2;
    for (let i = 0; i < 36; i++) {
      const u = (b * 2.4 + dice(i, 1)) % 1;
      if (b - u / 2.4 < 0) continue;
      const side = (i % 2 ? 1 : -1) * (1 - u) * (3 + 4 * dice(i, 2));
      const ahead = 10.8 - 4 * dice(i, 3) * u;
      const [px, pz] = [
        x + Math.sin(yaw) * ahead + Math.cos(yaw) * side,
        z + Math.cos(yaw) * ahead - Math.sin(yaw) * side,
      ];
      s.dust(px, groundY(px, pz) + 0.4 + 4.6 * u * u, pz, 1 - 0.4 * u, i, 0.2 + 0.5 * u, i % 3 ? CLOD : BONE);
    }
  }
  /** Dust shaken out of his arms while he pulls. */
  private strain(s: Brood, t: number): void {
    for (const [k, name] of ['ForeR', 'ForeL', 'ReachR', 'ReachL'].entries()) {
      spot.copy(this.body.bone(name));
      for (let i = 0; i < 4; i++) {
        const u = (t * 1.7 + dice(i + k * 5, 1)) % 1;
        const y = spot.y - 3.5 * u * u;
        if (y > 0.1)
          s.dust(
            spot.x + (dice(i, 2 + k) - 0.5) * 1.6,
            y,
            spot.z + (dice(i, 7 + k) - 0.5) * 1.6,
            0.5 + u,
            i + k * 9,
            0.25 + u * 0.7,
            BONE,
          );
      }
    }
  }
}
