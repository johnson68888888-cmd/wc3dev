// The widow's court at work: blood wells out of its door and comes down the stairs like a carpet, bats wheel about its
// spires, and when it is all laid out she comes down it.
import type * as T from 'three/webgpu';
import { Mesh, MeshStandardMaterial } from 'three/webgpu';
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { BLOOD_MIST, batFlight, bloodSpray } from './blood-kit.ts';
import { CourtSkin } from './blood-silk.ts';
import type { Brood } from './brood.ts';
import { unit } from './crags.ts';
import { GROWS, NEST, nestFloor, nestSpot, SETTLES } from './nest.ts';
import { TAU } from './show-kit.ts';

export class WidowCourtView {
  private readonly skin = new CourtSkin();
  private readonly court: T.Object3D;
  private ran = 0;

  constructor(court: T.Object3D) {
    this.court = court;
    court.traverse((o) => {
      if (o instanceof Mesh && o.material instanceof MeshStandardMaterial) o.material = this.skin.make(o.material);
    });
  }
  frame(s: Brood, a: number, now: number, force: number): void {
    const { state } = NEST;
    if (state === 'grow') this.ran = unit((a - 0.4) / (GROWS - 0.9));
    else if (state === 'off') this.ran = Math.min(this.ran, 1 - unit(a / SETTLES));
    else this.ran = 1;
    this.skin.ran.value = this.ran;
    if (this.court.parent)
      this.skin.place(this.court.parent, 0.25 + 0.9 * force + 0.5 * Math.sin(now * 2) ** 2 * force);
    this.wheel(s, now, state === 'off' ? 1 - unit(a / SETTLES) : 1);
    this.edge(s, now);
    this.door(s, a, now);
  }
  /** Where the carpet has got to it splashes from step to step. */
  private edge(s: Brood, now: number): void {
    const front = 11 + 20 * this.ran;
    if (this.ran > 0.99 || this.ran < 0.05) {
      if (this.ran > 0.99) s.sang.spill(...nestSpot(31, 0), 5.4, 3, 0.35);
      return;
    }
    for (let i = 0; i < 9; i++) {
      const [x, z] = nestSpot(front - 1.5 * dice(i, 1), (dice(i, 2) - 0.5) * 5);
      const y = groundY(x, z) + nestFloor(x, z) + 0.4;
      bloodSpray(
        s,
        [x, y, z],
        (now * 1.4 + dice(i, 3)) % 1,
        3,
        3.6,
        0.5,
        i * 17 + Math.floor(now * 1.4 + dice(i, 3)),
        NEST.yaw,
      );
    }
  }
  private wheel(s: Brood, now: number, left: number): void {
    for (let i = 0; i < 46; i++) {
      const turn = now * (0.5 + 0.35 * dice(i, 1)) * (i % 2 ? 1 : -1) + i * 2.4;
      const r = 13 + 9 * dice(i, 2);
      const [x, z] = nestSpot(Math.sin(turn) * r - 3, Math.cos(turn) * r);
      const y = groundY(x, z) + 24 + 18 * dice(i, 3) + 2 * Math.sin(now * 1.7 + i);
      s.sang.bat(x, y, z, 2 + dice(i, 4), i, left);
    }
  }
  /** Red mist in the door, and a cloud of bats out of it as she comes. */
  private door(s: Brood, a: number, now: number): void {
    const [x, z] = nestSpot(13.5, 0);
    const y = groundY(x, z) + 8.5;
    for (let i = 0; i < 10; i++) {
      const u = (now * 0.3 + dice(i, 1)) % 1;
      const [px, pz] = nestSpot(12 + 7 * u, (dice(i, 2) - 0.5) * 5);
      s.dust(px, groundY(px, pz) + nestFloor(px, pz) + 0.8 + u, pz, 1.4 + 1.6 * u, i, 0.3 + 0.65 * u, BLOOD_MIST);
    }
    if (NEST.state !== 'out' || a > 2.6) return;
    for (let i = 0; i < 80; i++) {
      const u = (a - 0.5 * dice(i, 3)) / (1.1 + 0.7 * dice(i, 4));
      if (u <= 0 || u >= 1) continue;
      const turn = dice(i, 5) * TAU;
      const [tx, tz] = nestSpot(38 + 8 * Math.sin(turn), 24 * Math.cos(turn));
      const to = [tx, groundY(tx, tz) + 8 + 22 * dice(i, 6), tz] as const;
      batFlight(s, [x, y + 3 * dice(i, 7), z], to, u, 5, 2.3, i * 3, unit((1 - u) * 4));
    }
  }
}
