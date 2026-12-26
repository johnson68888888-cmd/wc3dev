// The hired ones of a neutral house (lodge.ts): a soldier lives for each. He walks, takes orders, picks his foe and
// counts the wounds; the tenant makes the blows, and moves him while one runs.
import { GUARD_KEY, type GuardId } from '../data/hall-posts.ts';
import { UDEF } from '../data/units.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { Z } from '../zombies/zombies.ts';
import { rollShot } from './combat-stats.ts';
import { soldierOf } from './foes.ts';
import { fall, type House, lodge, STEP, type Tenant } from './lodge.ts';
import { rankedDef, rankOf } from './soldier-rank.ts';
import { pushApart } from './soldier-spacing.ts';
import type { Soldier } from './units.ts';

export class Hired<T extends Tenant> {
  private readonly house: House<T>;
  constructor(house: House<T>) {
    this.house = house;
  }
  /** Whoever fights in soldier `s`. */
  of(s: Soldier): T | undefined {
    return this.house.tenants.find((m) => m.key === -s.id);
  }
  private enlist(s: Soldier): T | undefined {
    const id = s.def.guest?.id;
    if (!id || !(id in this.house.ranks)) return;
    return lodge(this.house, id as GuardId, s, -s.id);
  }
  /** Before the army's own step of `s`; true while a move of the tenant is all he does. */
  step(s: Soldier, dt: number): boolean {
    const m = this.of(s) ?? this.enlist(s);
    if (!m) return false;
    follow(m, s);
    const dazed = s.daze > 0 && !m.sealed;
    if (dazed && !m.still) m.begin('Idle');
    m.live(dt);
    this.reshape(m, s);
    if (dazed || (m.still && !m.tend())) return false;
    [s.x, s.z, s.yaw] = [m.x, m.z, m.yaw];
    s.vx = s.vz = 0;
    s.mode = ANIM.attack;
    // the next blow is asked for as soon as this move is over
    s.cd = Math.max(s.cd, STEP);
    pushApart(s, dt);
    return true;
  }
  /** The soldier takes the shape of the form the lord is in now. */
  private reshape(m: T, s: Soldier): void {
    if (s.def.guest?.id === m.guardId) return;
    s.def = rankedDef(UDEF[GUARD_KEY[m.guardId] as keyof typeof UDEF], rankOf(s.kills), s.f);
    s.hp = this.house.carries?.(m)[0] ?? s.def.hp;
  }
  /** Before zombie row `zi`: true once a blow runs or it only turns to face him. */
  blow(s: Soldier, zi: number): boolean {
    const m = this.of(s);
    if (!m) return false;
    [m.x, m.z, m.yaw] = [s.x, s.z, s.yaw];
    if (!m.meet(Z.id[zi], STEP)) return false;
    s.yaw = m.yaw;
    s.vx = s.vz = 0;
    const waits = m.still;
    s.mode = waits ? ANIM.idle : ANIM.attack;
    // rank, aura and luck count for the whole move
    if (!waits) m.might = rollShot(s).dmg / m.blow;
    else if (s.cd > STEP) s.cd = STEP;
    return true;
  }
  /** What a hit of `dmg`, of which `share` reaches his life, leaves of it; the tenant feels it. */
  take(s: Soldier, dmg: number, share: number): number {
    const m = this.of(s);
    if (!m || share <= 0) return dmg;
    m.hp = s.hp;
    const left = m.guard(dmg * share);
    m.feel(left);
    return left / share;
  }
  /** Once per step, after the army's: the tenant of a fallen soldier falls. */
  end(m: T, dt: number): void {
    if (m.down || !soldierOf(m.key)) fall(this.house, m, dt);
  }
}
function follow(m: Tenant, s: Soldier): void {
  [m.px, m.pz, m.pyaw] = [m.x, m.z, m.yaw];
  [m.x, m.z, m.yaw] = [s.x, s.z, s.yaw];
  m.hp = s.hp;
  m.whole = s.def.hp;
}
