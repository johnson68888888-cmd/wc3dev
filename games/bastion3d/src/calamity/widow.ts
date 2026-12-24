// The pale widow in the fight: how her moves are aimed, how she leaves the ground and her court, and how she wakes on
// her own wings. What each move does to its victims is in widow-acts.ts and crimson-acts.ts.
import type { CalamityId } from '../data/calamity.ts';
import { LANCE, PUPPETS, RIP, SWARM } from '../data/calamity-crimson.ts';
import { BAT_SWAP, SHOWER, TALONS, WIDOW } from '../data/calamity-widow.ts';
import { Calamity } from './calamity.ts';
import { proclaim } from './chorus.ts';
import { chooseCrimson, duringCrimson, landCrimson } from './crimson-acts.ts';
import { NEST } from './nest.ts';
import { alivePrey, type Prey, thickOf } from './prey.ts';
import { Retinue } from './retinue.ts';
import type { Actor } from './roll.ts';
import { chooseWidow, landWidow } from './widow-acts.ts';

const NEAR: Readonly<Record<string, number>> = {
  Talons: TALONS.reach * 0.6,
  Shower: SHOWER.far * 0.7,
  Summon: 24,
  Swap: BAT_SWAP.r * 0.6,
  Banquet: 21,
  Rip: RIP.reach * 0.75,
  Lance: LANCE.far * 0.55,
  Swarm: SWARM.long * 0.45,
  Puppets: PUPPETS.reach * 0.55,
};
/** Moves that go for the thick of them, and the second at which the place is settled. */
const SETTLES: Readonly<Record<string, number>> = {
  Banquet: 0.38,
  Shower: 0.5,
  Lance: 0.82,
  Swarm: 0.28,
  Puppets: 0.3,
};

/** Second of her birth at which the bats have become her. */
export const FORMS = 2.05;
export class PaleWidow extends Calamity {
  readonly retinue = new Retinue();
  /** Where she stood as the running move began. */
  readonly left = { x: 0, z: 0 };
  /** Whose threads she holds. */
  drinks: Prey[] = [];
  private readonly first: CalamityId;

  constructor(x: number, z: number, yaw: number, form: CalamityId = 'V12') {
    super(form, x, z, yaw);
    this.first = form;
  }
  get awake(): boolean {
    return this.form === 'V13';
  }
  override get train(): readonly Actor[] {
    return this.retinue.all;
  }
  /** In the dark of her court, or nothing but bats. */
  override get buried(): boolean {
    if (this.clip === 'Swap') return this.t > 0.36 && this.t < 0.8;
    if (this.clip === 'Swarm') return this.t > SWARM.from && this.t < SWARM.to - 0.02;
    if (this.clip === 'Birth') return this.t < FORMS;
    return this.drill === 'birth' && this.clip !== 'Birth';
  }
  override start(move: string): void {
    super.start(move);
    this.settle();
  }
  settle(): void {
    Object.assign(this.left, { x: this.x, z: this.z });
  }
  override step(dt: number): void {
    super.step(dt);
    if (this.clip === 'Birth' && this.t > (this.clipOf().hits?.[0] ?? 0))
      for (const s of this.retinue.servants) s.release();
    this.retinue.step(dt, this);
  }
  override fall(): void {
    super.fall();
    this.retinue.end();
  }
  protected override follow(dt: number, hit: number): void {
    const { mark, clip } = this;
    const by = SETTLES[clip];
    super.follow(dt, by === undefined ? hit : by + 0.12);
    if (by !== undefined && mark && this.t < by && alivePrey(mark)) Object.assign(this.aim, thickOf(mark));
  }
  /** On show, too, she waits until the last of them have gone. */
  override approach(move: string, dt: number): void {
    if (move === 'Summon' && this.retinue.servants.length) this.stand();
    else super.approach(move, dt);
  }
  protected near(move: string): number {
    return NEAR[move] ?? this.nature.close;
  }
  choose(mark: Prey): string | undefined {
    return this.awake ? chooseCrimson(this, mark) : chooseWidow(this, mark);
  }
  protected land(k: number): void {
    if (this.awake) landCrimson(this, k);
    else landWidow(this, k);
  }
  protected during(was: number, dt: number): void {
    if (this.awake) duringCrimson(this, was, dt);
  }
  protected override think(dt: number): void {
    if (!this.awake && this.fights && this.wounds > this.full * (1 - WIDOW.wakes)) this.awaken();
    else super.think(dt);
  }
  override awaken(): void {
    if (this.first === 'V13') this.stand();
    else {
      this.form = 'V12';
      this.retinue.swear();
      proclaim(this);
      this.begin('Redden');
      landWidow(this, 0);
    }
  }
  protected override finish(): void {
    if (this.clip === 'Redden') {
      this.form = 'V13';
      this.begin('Unfurl');
      return;
    }
    super.finish();
    if (this.drill === 'awaken') this.rest = 3;
  }
  protected override renew(): void {
    super.renew();
    this.form = this.first;
  }
  comeOut(): void {
    this.retinue.escort();
    if (NEST.state !== 'out') return;
    // whatever she is to become, she comes out in white
    this.form = 'V12';
    this.x = NEST.x + Math.sin(this.yaw) * NEST.stands;
    this.z = NEST.z + Math.cos(this.yaw) * NEST.stands;
    [this.px, this.pz] = [this.x, this.z];
    this.begin('Birth');
  }
}
/** The same one, awake from the start. */
export class CrimsonWidow extends PaleWidow {
  constructor(x: number, z: number, yaw: number) {
    super(x, z, yaw, 'V13');
  }
}
