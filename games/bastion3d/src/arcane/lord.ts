// The master of the arcane court: one body in three forms. At two shares of her life she becomes the next, in order and
// once each, whatever struck her: what a blow had left over waits until the change is done.
import { LORD_TURNS, LORDS, type LordId, type MageId, type MageMove, moveOf } from '../data/arcane.ts';
import { nearest } from '../sky/blows.ts';
import { groundY } from '../world/heights.ts';
import { Mage } from './mage.ts';
import { atEase } from './mage-kit.ts';
import { sign, voidOf } from './realm.ts';
import { slipAway } from './traps.ts';
import { accompany, followed } from './trio.ts';

/** Life above a change that counts as none: a row's life is a rounded number. */
const CLOSE = 0.5;

export class Lord extends Mage {
  private readonly first: LordId;
  /** She has lost enough and turns as soon as her move lets her. */
  private ripe = false;

  constructor(id: LordId, x: number, z: number, yaw: number, f: number) {
    super(id, x, z, yaw, f);
    this.first = id;
    this.reset();
  }
  private reset(): void {
    this.turned = LORDS.indexOf(this.first);
    this.hp = this.whole * (this.turned ? LORD_TURNS[this.turned - 1] : 1);
    this.ripe = false;
  }
  /** In a match no wound reaches her while she turns, and none carries her past a change. */
  override guard(dmg: number): number {
    if (!this.key) return super.guard(dmg);
    if (this.turning || this.ripe) return 0;
    const left = super.guard(dmg);
    return this.turned < LORD_TURNS.length ? Math.min(left, Math.max(0, this.hp - this.line)) : left;
  }
  private get line(): number {
    return (LORD_TURNS[this.turned] ?? 0) * this.whole;
  }
  override feel(dmg: number): void {
    if (this.turning || this.ripe) {
      this.owed += dmg;
      return;
    }
    const { line } = this;
    if (this.turned >= LORD_TURNS.length || this.hp - dmg > line + CLOSE) {
      super.feel(dmg);
      return;
    }
    this.owed = dmg - (this.hp - line);
    this.hp = line;
    this.ripe = true;
    if (!moveOf(this.id, this.clip)?.great) this.turn();
  }
  /** Only her last form knows how to fall. */
  override begin(clip: string): void {
    if (clip === 'Death') this.id = LORDS[LORDS.length - 1];
    super.begin(clip);
  }
  override strike(m: MageMove): void {
    super.strike(m);
    followed(this, m);
  }
  /** Leaves what she was doing and changes. */
  private turn(): void {
    this.ripe = false;
    voidOf(this.who);
    this.begin('Change');
    sign('turn', this.x, groundY(this.x, this.z), this.z, this.yaw, this.kin.tall, [this.turned]);
  }
  protected override over(): void {
    if (this.clip === 'Change') {
      this.id = LORDS[++this.turned] as MageId;
      this.rest = 0;
      this.mark = nearest(this.by, this.x, this.z, 20) || this.mark;
      this.begin('Arise');
      return;
    }
    const risen = this.clip === 'Arise';
    super.over();
    if (this.ripe) {
      this.turn();
      return;
    }
    if (!risen) return;
    if (this.drill === 'turn') this.drill = 'idle';
    const { owed } = this;
    this.owed = 0;
    this.feel(owed);
  }
  protected override renew(): void {
    super.renew();
    this.id = this.first;
    this.lights = 0;
    this.reset();
  }
  /** The witch again, whole. */
  override calmDown(): void {
    super.calmDown();
    this.id = this.first;
    this.hp = this.whole;
    this.reset();
    accompany(this);
  }
  override live(dt: number): void {
    super.live(dt);
    if (this.asleep) return;
    slipAway(this);
    if (!this.turning) accompany(this);
    if (this.drill !== 'turn' || !atEase(this.clip) || this.rest > 0) return;
    // the same way as in a fight: a wound that takes her across the line
    this.take(this.hp - (LORD_TURNS[this.turned] ?? 0) * this.whole + 1);
  }
}
