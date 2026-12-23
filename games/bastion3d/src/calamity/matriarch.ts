// The matriarch in the fight: how she moves over and under the ground, her hunger, and which way her moves are aimed.
// What each move does to its victims is in matriarch-acts.ts.
import {
  BURROW,
  HUNGER,
  JAWS,
  MATRIARCH_NATURE,
  type MatriarchMove,
  matriarchClip,
  SIPHON,
  SPIT,
  SWEEP,
} from '../data/calamity-matriarch.ts';
import { type Bearing, Calamity } from './calamity.ts';
import { duringMove, landMove } from './matriarch-acts.ts';
import { climbOut } from './matriarch-birth.ts';
import { chooseMove } from './matriarch-wits.ts';
import { alivePrey, type Prey, thickOf, whereIs } from './prey.ts';

export type MatriarchDrill = MatriarchMove | Bearing;
const NEAR: Readonly<Record<string, number>> = { Bite: 7.56, Siphon: SIPHON.reach * 0.8 };

export class Matriarch extends Calamity {
  /** Where a dive went in. */
  readonly gate = { x: 0, z: 0 };
  hunger = 0;
  frenzy = 0;

  constructor(x: number, z: number, yaw: number) {
    super(MATRIARCH_NATURE, x, z, yaw);
  }
  override get buried(): boolean {
    return this.clip === 'Under';
  }
  /** Raging makes her bites and her walk faster. */
  override get rate(): number {
    return this.clip === 'Bite' && this.frenzy > 0 ? HUNGER.rate : 1;
  }
  override get haste(): number {
    return this.frenzy > 0 ? 1.35 : 1;
  }
  /** One swallowed meal. Three, or a deep wound, wake the hunger. */
  feed(): void {
    if (this.frenzy <= 0) this.hunger = Math.min(HUNGER.full, this.hunger + 1);
  }
  override step(dt: number): void {
    this.frenzy = Math.max(0, this.frenzy - dt);
    super.step(dt);
  }
  protected override act(was: number, dt: number): void {
    if (!this.buried) super.act(was, dt);
    else if (this.t >= BURROW.under) this.rise();
  }
  protected override finish(): void {
    if (this.clip === 'Birth') this.drill = 'free';
    if (this.clip === 'Dive') this.begin('Under');
    else super.finish();
  }
  protected override follow(dt: number, hit: number): void {
    const { mark, clip } = this;
    const until = clip === 'Dive' ? BURROW.lock : hit - 0.12;
    if (!mark || this.t >= until || !alivePrey(mark) || clip === 'Sweep' || clip === 'Breach') return;
    const { x, z } = clip === 'Dive' || clip === 'Devour' ? thickOf(mark) : whereIs(mark);
    if (clip === 'Devour') this.aimJaws();
    else Object.assign(this.aim, { x, z });
    this.face(x, z, dt, 0.8);
  }
  /** Where the ground will open: the thickest of the crowd, within what her neck can reach. */
  aimJaws(): void {
    const { mark } = this;
    if (!mark) return;
    const { x, z } = thickOf(mark);
    const d = Math.min(JAWS.far, Math.max(JAWS.near, Math.hypot(x - this.x, z - this.z)));
    this.aim.x = this.x + Math.sin(this.yaw) * d;
    this.aim.z = this.z + Math.cos(this.yaw) * d;
  }
  /** Out of the ground under whoever she went for; she comes to rest a body's length beyond. */
  private rise(): void {
    const { leap: back = 0 } = matriarchClip('Breach');
    if (Math.hypot(this.aim.x - this.gate.x, this.aim.z - this.gate.z) > 1)
      this.yaw = Math.atan2(this.aim.x - this.gate.x, this.aim.z - this.gate.z);
    this.x = this.aim.x + Math.sin(this.yaw) * back;
    this.z = this.aim.z + Math.cos(this.yaw) * back;
    [this.px, this.pz, this.pyaw] = [this.x, this.z, this.yaw];
    this.begin('Breach');
  }
  protected override renew(): void {
    this.hunger = this.frenzy = 0;
    super.renew();
  }
  override start(move: string): void {
    super.start(move);
    if (move === 'Burrow') this.begin('Dive');
    if (move === 'Devour') this.aimJaws();
    if (move === 'Frenzy') this.hunger = 0;
  }
  /** To the side of her or behind, where the mouth does not reach. */
  behind(p: Prey): boolean {
    return Math.abs(this.bearing(p)) > SWEEP.dead;
  }
  override approach(move: string, dt: number): void {
    const { x, z } = this.home;
    if (this.mark && move === 'Frenzy' && this.frenzy > 0) this.hunt(dt);
    else if (this.mark && move === 'Sweep' && Math.hypot(x - this.x, z - this.z) < 30) this.start(move);
    else super.approach(move, dt);
  }
  protected near(move: string): number {
    return NEAR[move] ?? SPIT.far;
  }
  protected choose(mark: Prey): string | undefined {
    return chooseMove(this, mark);
  }
  protected land(k: number): void {
    landMove(this, k);
  }
  protected during(was: number, dt: number): void {
    duringMove(this, was, dt);
  }
  comeOut(): void {
    climbOut(this);
  }
}
