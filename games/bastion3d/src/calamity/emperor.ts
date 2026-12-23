// The bone emperor in the fight: how he goes on his hands, where his moves are aimed, and how he leaves the citadel.
// What each move does to its victims is in emperor-acts.ts.
import { CAGE, EMPEROR_NATURE, type EmperorMove, emperorClip, RAKE, UPROOT } from '../data/calamity-emperor.ts';
import { groundY } from '../world/heights.ts';
import { omen } from './arena.ts';
import { Calamity } from './calamity.ts';
import { chooseStroke, duringStroke, landStroke } from './emperor-acts.ts';
import { forgetMarks } from './marks.ts';
import { NEST } from './nest.ts';
import { alivePrey, type Prey, thickOf } from './prey.ts';

const NEAR: Readonly<Record<string, number>> = { Rake: RAKE.far * 0.8, Cage: CAGE.far, Knell: 10, Uproot: UPROOT.far };
/** Clips aimed at the thick of the crowd, no nearer and no further than his arms and the ground let him. */
const AIMED: Partial<Record<string, { near: number; far: number }>> = { Cage: CAGE, Uproot: UPROOT };
const { stride = 1 } = emperorClip('Walk');

export class BoneEmperor extends Calamity {
  constructor(x: number, z: number, yaw: number) {
    super(EMPEROR_NATURE, x, z, yaw);
    forgetMarks();
  }
  protected override follow(dt: number, hit: number): void {
    const reach = AIMED[this.clip];
    const { mark } = this;
    if (!reach) super.follow(dt, hit);
    if (!reach || !mark || this.t >= hit || !alivePrey(mark)) return;
    const { x, z } = thickOf(mark);
    this.face(x, z, dt, 0.8);
    const d = Math.min(reach.far, Math.max(reach.near, Math.hypot(x - this.x, z - this.z)));
    this.aim.x = this.x + Math.sin(this.yaw) * d;
    this.aim.z = this.z + Math.cos(this.yaw) * d;
  }
  /** Each hand that comes down is felt. */
  override go(x: number, z: number, dt: number): void {
    const was = Math.floor((this.walked / stride) * 2);
    super.go(x, z, dt);
    const now = Math.floor((this.walked / stride) * 2);
    if (now === was) return;
    const at = this.spot([4.3, 0, now % 2 ? -4.3 : 4.3]);
    omen('tread', at[0], groundY(at[0], at[2]), at[2], this.yaw, 0.6);
  }
  protected near(move: string): number {
    return NEAR[move] ?? this.nature.close;
  }
  protected choose(mark: Prey): EmperorMove | undefined {
    return chooseStroke(this, mark);
  }
  protected land(k: number): void {
    landStroke(this, k);
  }
  protected during(was: number, dt: number): void {
    duringStroke(this, was, dt);
  }
  /** He waits in the dark behind the gate; the clip itself brings him out. */
  comeOut(): void {
    if (NEST.state !== 'out') {
      this.stand(NEST.state === 'wait' ? 'Alert' : 'Idle');
      return;
    }
    this.x = NEST.x + Math.sin(this.yaw) * NEST.stands;
    this.z = NEST.z + Math.cos(this.yaw) * NEST.stands;
    [this.px, this.pz] = [this.x, this.z];
    this.begin('Birth');
  }
  protected override finish(): void {
    if (this.clip === 'Birth') this.drill = 'free';
    super.finish();
  }
}
