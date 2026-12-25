// The boss as a fighter: he chooses among his great moves, gathers his passive, and becomes his second form when the
// first has had enough.
import { type FormId, MOVES, SWAP, TURNS } from '../data/sky-boss.ts';
import { UNIT } from '../data/sky-units.ts';
import { foe } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { Fighter } from './fighter.ts';
import { note } from './war.ts';

/** Nothing reaches him while he sleeps, wakes or changes. */
const SAFE = ['Sleep', 'Wake', 'Ascend', 'Born'];

export class Emperor extends Fighter {
  /** First form: blows stored in the heart (three let it go). Second form: wings alight, 0..4. */
  charge = 0;
  /** Where a great move's middle lies, once it is cast. */
  readonly focus = { x: 0, z: 0 };
  /** The second form's running move was cast with all four wings alight. */
  full = false;
  private readonly first: FormId;
  private turn = 0;
  /** He kneels until somebody wakes him. */
  override get restless(): boolean {
    return !this.asleep;
  }

  constructor(form: FormId, x: number, z: number, yaw: number, f?: number) {
    super(form, x, z, yaw, f);
    this.first = form;
  }
  get form(): FormId {
    return this.id === 'J3' ? 'J3' : 'J2';
  }
  /** Waking or changing: neither wounds nor stuns reach him. */
  override get sealed(): boolean {
    return SAFE.includes(this.clip);
  }
  sleep(): void {
    this.asleep = true;
    this.begin('Sleep');
  }
  override rouse(): void {
    this.asleep = false;
    this.begin('Wake');
  }
  /** The other body, whole again. */
  become(form: FormId): void {
    this.id = form;
    this.hp = this.whole = UNIT[form].hp;
    this.charge = 0;
    this.full = false;
    this.turn = 0;
  }
  override live(dt: number): void {
    if (this.drill === 'wake' && this.clip === 'Sleep' && this.t > 2.4) this.begin('Wake');
    const wild = this.form === 'J3';
    // overload makes the claws faster, never the great moves
    super.live(wild && this.clip.startsWith('Attack') ? dt * (1 + 0.09 * this.charge) : dt);
  }
  override guard(dmg: number): number {
    if (this.sealed) return 0;
    // no blow is great enough to spare him his second form
    return super.guard(this.form === 'J2' ? Math.min(dmg, this.hp - 1) : dmg);
  }
  override feel(dmg: number): void {
    super.feel(dmg);
    if (this.form === 'J2' && this.hp < this.whole * TURNS && this.clip !== 'Ascend') this.begin('Ascend');
  }
  /** Asleep in his first form again, whole: nothing he had gathered is left. */
  override calmDown(): void {
    super.calmDown();
    this.become('J2');
    this.sleep();
  }
  protected override over(): void {
    if (this.clip === 'Dive' && this.full) {
      // the star falls twice
      this.full = false;
      this.begin('Dive');
      return;
    }
    if (this.clip !== 'Ascend') {
      if (this.asleep) this.begin('Sleep');
      else super.over();
      return;
    }
    const { t } = this;
    this.become('J3');
    this.begin('Born');
    this.t = t - SWAP;
  }
  protected override renew(): void {
    this.become(this.first);
    super.renew();
  }
  protected override think(dt: number): void {
    if (this.drill === 'turn') this.change();
    else super.think(dt);
  }
  /** Change after change, for the lab. */
  private change(): void {
    if (this.form === 'J2') {
      if (this.t > 0.8) this.begin('Ascend');
      return;
    }
    if (this.t < 3.5) return;
    note('mend', this.x, groundY(this.x, this.z), this.z, 0, this.def.body * 1.8);
    this.become('J2');
    this.begin('Idle');
  }
  /** The move he would make now. */
  private choose(gap: number): string {
    const all = MOVES[this.form];
    if (this.drill.startsWith('move')) return (all[Number(this.drill.slice(4)) - 1] ?? all[0]).clip;
    for (let k = 0; k < all.length; k++) {
      const m = all[(this.turn + k) % all.length];
      if (gap > m.near + 2) continue;
      this.turn += k + 1;
      return m.clip;
    }
    return all[this.turn++ % all.length].clip;
  }
  protected override get near(): number {
    const clip = this.choose(0);
    return Math.min(12, MOVES[this.form].find((m) => m.clip === clip)?.near ?? 9);
  }
  protected override strike(clip: string): void {
    const q = foe(this.mark);
    super.strike(clip === 'Skill' ? this.choose(q ? this.gap(q) : 0) : clip);
    if (clip !== 'Skill') return;
    this.settle();
    this.full = this.form === 'J3' && this.charge >= 4;
    if (this.full) this.charge = 0;
  }
  /** Each great move of the second form leaves one more wing alight. */
  kindle(k: number): void {
    const great = MOVES.J3.some((m) => m.clip === this.clip);
    if (great && k === 1 && !this.full) this.charge = Math.min(4, this.charge + 1);
  }
}
