// The runaway god-body in the fight: how his ribs close on his heart, where his moves are aimed, how he rams his way
// over the field and how he leaves the furnace. What each move does to its victims is in engine-acts.ts.
import { ENGINE_NATURE, type EngineMove, engineClip, GRIP, SPIKES } from '../data/calamity-engine.ts';
import { omen } from './arena.ts';
import { Calamity } from './calamity.ts';
import { chooseWrath, duringWrath, landWrath, type Raging } from './engine-acts.ts';
import { floorY } from './lens.ts';
import { NEST } from './nest.ts';
import { alivePrey, type Prey, thickOf } from './prey.ts';

const NEAR: Readonly<Record<string, number>> = { Spikes: SPIKES.far * 0.85, Ram: 22, Overload: 6, Beats: 28 };
const { stride = 1 } = engineClip('Walk');

export class EngineGod extends Calamity implements Raging {
  /** Notches the ribs have closed. */
  grip = 0;
  /** This move has both its waves at once. */
  both = false;
  /** Whom the pass or the swing now going on has already struck. */
  readonly struck = new Set<object>();
  /** Metres the pass now going on covers. */
  run = 0;

  constructor(x: number, z: number, yaw: number) {
    super(ENGINE_NATURE, x, z, yaw);
  }
  override get rate(): number {
    if (!this.both) return 1;
    if (this.clip === 'Ram') return this.t > 0.46 && this.t < 1.94 ? GRIP.rush : 1;
    const [first = 0, second = 0] = this.clipOf().hits ?? [];
    return this.t > first + 0.05 && this.t < second - 0.02 ? GRIP.quick : 1;
  }
  /** Seconds from the first wave of the move now going on to its second. */
  get gap(): number {
    const [first = 0, second = 0] = this.clipOf().hits ?? [];
    return this.both ? 0.07 + (second - first - 0.07) / GRIP.quick : second - first;
  }
  override start(move: string): void {
    const great = move === 'Beats';
    this.both = this.grip >= GRIP.full && !great && move !== 'Fury';
    this.grip = this.both || great ? 0 : Math.min(GRIP.full, this.grip + 1);
    super.start(move);
  }
  protected override renew(): void {
    this.grip = 0;
    super.renew();
  }
  /** The spikes and the ram go for the thick of the crowd; the great move locks as the wings close. */
  protected override follow(dt: number, hit: number): void {
    const { mark } = this;
    if (this.clip === 'Fury' || this.clip === 'Overload' || !mark) {
      super.follow(dt, hit);
      return;
    }
    if (this.t >= hit - 0.04 || !alivePrey(mark)) return;
    const { x, z } = thickOf(mark);
    this.face(x, z, dt, 1.2);
    const d = Math.hypot(x - this.x, z - this.z);
    const far = this.clip === 'Spikes' ? Math.min(SPIKES.far, Math.max(SPIKES.near, d)) : d;
    this.aim.x = this.x + Math.sin(this.yaw) * far;
    this.aim.z = this.z + Math.cos(this.yaw) * far;
  }
  /** The steel foot stamps; the other is dragged and hardly heard. */
  override go(x: number, z: number, dt: number): void {
    const was = Math.floor((this.walked / stride) * 2);
    super.go(x, z, dt);
    const now = Math.floor((this.walked / stride) * 2);
    if (now === was) return;
    const steel = now % 2 === 0;
    const at = this.spot(steel ? [2.1, 0, 2.7] : [2.1, 0, -3]);
    omen(steel ? 'stamp' : 'drag', at[0], floorY(at[0], at[2]), at[2], this.yaw, 1);
  }
  protected near(move: string): number {
    return NEAR[move] ?? this.nature.close;
  }
  protected choose(mark: Prey): EngineMove | undefined {
    return chooseWrath(this, mark);
  }
  protected land(k: number): void {
    landWrath(this, k);
  }
  protected during(was: number, dt: number): void {
    duringWrath(this, was, dt);
  }
  /** The recoil and the ram move him; his clip does not. */
  push(ahead: number): void {
    this.x += Math.sin(this.yaw) * ahead;
    this.z += Math.cos(this.yaw) * ahead;
  }
  /** Until the furnace opens there is nothing of him to be seen. */
  override get buried(): boolean {
    return this.drill === 'birth' && this.clip !== 'Birth';
  }
  comeOut(): void {
    if (NEST.state !== 'out') {
      this.stand('Idle');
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
