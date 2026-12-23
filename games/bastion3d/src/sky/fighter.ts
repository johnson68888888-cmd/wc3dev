// One machine of the forge with its own mind: it picks a foe, closes in, strikes, is hurt and falls. In a match a
// zombie row or a soldier lives for it (host.ts): that body walks, chooses whom to fight and counts the wounds, and the
// machine only makes its blows.
import { type Foe, foe } from '../units/foes.ts';
import { nearest } from './blows.ts';
import { DRILLS } from './drills.ts';
import { ACTS } from './fighter-acts.ts';
import { mateAt } from './roster.ts';
import { Striker } from './striker.ts';
import { note } from './war.ts';

const SIGHT = 26;
const LEASH = 24;

export class Fighter extends Striker {
  private round = 0;
  protected override renew(): void {
    this.hp = this.def.hp;
    this.sore = 0;
    [this.x, this.z, this.yaw] = [this.home.x, this.home.z, this.home.yaw];
    [this.px, this.pz, this.pyaw] = [this.x, this.z, this.yaw];
    this.begin('Idle');
    note('mend', this.x, 0, this.z, 0, this.def.body * 1.6);
  }
  protected override think(dt: number): void {
    if (this.key) {
      this.tread(dt);
      return;
    }
    if (this.calm > 6) this.heal(this.def.hp * 0.04 * dt);
    const drill = DRILLS[this.drill];
    if (drill) drill(this, dt);
    else this.fight(dt);
  }
  /** What it would rather do than fight; false when there is nothing. */
  private help(dt: number): boolean {
    const own = ACTS[this.id].mind?.(this);
    if (!own) return false;
    if (own !== 'blow') {
      this.go(own[0], own[1], dt);
      return true;
    }
    this.stand();
    const { x, z } = (this.friend && mateAt(this.friend)) ?? this;
    if (this.face(x, z, dt) < 0.3 && this.rest <= 0) this.strike(this.wait <= 0 ? 'Skill' : 'Attack');
    return true;
  }
  /** Goes for the nearest foe it can see from its post. */
  private fight(dt: number): void {
    if (this.help(dt)) return;
    let q = foe(this.mark);
    if (!q || this.gap(q) > this.def.reach) {
      this.mark = nearest(this.by, this.x, this.z, SIGHT);
      q = foe(this.mark);
    }
    const { home } = this;
    if (!q || Math.hypot(q.x - home.x, q.z - home.z) > LEASH) this.back(dt);
    else this.engage(q, dt);
  }
  /** Home, and there facing as posted. */
  back(dt: number): void {
    const { x, z, yaw } = this.home;
    if (Math.hypot(this.x - x, this.z - z) > 0.6) this.go(x, z, dt);
    else {
      this.stand();
      this.face(this.x + Math.sin(yaw), this.z + Math.cos(yaw), dt, 0.4);
    }
  }
  private engage(q: Foe, dt: number): void {
    const gap = this.gap(q);
    const skill = this.wait <= 0 && gap < this.def.cast;
    const blow = this.rest <= 0 ? this.blow(gap) : '';
    if (!skill && !blow) {
      if (gap > this.def.reach * 0.8) this.go(q.x, q.z, dt);
      else {
        this.stand();
        this.face(q.x, q.z, dt);
      }
      return;
    }
    if (this.face(q.x, q.z, dt) > 0.35) return;
    this.strike(skill ? 'Skill' : blow);
  }
  /** How close a drill brings it to its mark before a skill (m). */
  protected get near(): number {
    return Math.min(this.def.cast, 9);
  }
  /** A drill's blow: from its post, at whoever stands nearest; a machine with a long arm shows both of its blows. */
  practise(clip: 'blow' | 'skill', dt: number): void {
    if (clip === 'blow' && this.help(dt)) return;
    this.mark = nearest(this.by, this.x, this.z, 40);
    const q = foe(this.mark);
    const lost = Math.hypot(this.x - this.home.x, this.z - this.home.z) > 26;
    if (!q || lost) {
      this.back(dt);
      return;
    }
    const far = ACTS[this.id].far;
    const gap = this.gap(q);
    const long = !!far && clip === 'blow' && this.round % 2 === 1 && gap > far.from && gap < far.to;
    const near = clip === 'skill' ? this.near : this.def.reach * 0.8;
    if (!long && gap > near) {
      this.go(q.x, q.z, dt);
      return;
    }
    this.stand();
    if (this.rest > 0 || this.face(q.x, q.z, dt) > 0.3) return;
    this.round++;
    const blow = long ? far.clip : this.blow(0);
    this.strike(clip === 'skill' ? 'Skill' : blow);
  }
}
