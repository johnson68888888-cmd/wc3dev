// The fire on the sword in his hand. It hangs on the blade by its root only: its far end comes after the swing, bends
// with it and catches up.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { BRAND, sheath, sheathInk } from './sword-fire.ts';

/** How fast it catches up, per second; how far it may lag, in metres of the sword's own measure; and a jump. */
const [CATCHES, LAGS, JUMP] = [13, 6.5, 40];

export class SwordFlame {
  /** How much of it burns: 1 as a rule. */
  readonly burn = uniform(0);
  private readonly sway = uniform(new T.Vector3());
  readonly mesh = new T.Mesh(sheath(), sheathInk(this.burn, this.sway));
  private readonly end = new T.Vector3();
  private readonly late = new T.Vector3();
  private readonly back = new T.Matrix4();

  constructor() {
    this.mesh.frustumCulled = false;
  }
  /** `sword`: where it is now. */
  follow(sword: T.Matrix4, dt: number): void {
    this.mesh.visible = this.burn.value > 0.01;
    if (dt <= 0) return;
    const { end, late, sway } = this;
    end.set(0, BRAND.fire, 0).applyMatrix4(sword);
    if (late.distanceTo(end) > JUMP) late.copy(end);
    late.lerp(end, 1 - Math.exp(-dt * CATCHES));
    sway.value.copy(late).applyMatrix4(this.back.copy(sword).invert());
    sway.value.y -= BRAND.fire;
    sway.value.clampLength(0, LAGS);
  }
}
