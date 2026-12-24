// The widow's three coffins and whoever steps out of them. One that is broken before its lid falls lets nobody out.
import type { ServantId } from '../data/calamity.ts';
import { COFFIN, SUMMON } from '../data/calamity-widow.ts';
import type { FiendId } from '../data/calamity-wild.ts';
import { ARENA, after, callOff, deed, omen } from './arena.ts';
import { HAND, type Hand } from './hand.ts';
import { bear } from './host.ts';
import { floorY, LENS } from './lens.ts';
import { GROWS, NEST, nestAge, nestSpot } from './nest.ts';
import { preyNear } from './prey.ts';
import { type Actor, actorOf } from './roll.ts';
import { Servant } from './servant.ts';
import type { PaleWidow } from './widow.ts';
import { drivePrey } from './widow-kit.ts';

const STONE = { tail: 0, head: 0, body: 1.3 } as const;
export class Coffin implements Actor {
  readonly hand: Hand = { ...HAND, who: ARENA.next++, lens: LENS };
  key = 0;
  shown = 0;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly born = ARENA.time;
  hp: number = COFFIN.hp;
  readonly holds: ServantId;
  /** When it broke or sank. */
  ended: number | undefined;
  constructor(x: number, z: number, yaw: number, holds: ServantId) {
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.holds = holds;
  }
  get who(): number {
    return this.hand.who;
  }
  get full(): number {
    return COFFIN.hp;
  }
  get guard(): FiendId {
    return 'coffin';
  }
  get trunk(): Actor['trunk'] {
    return STONE;
  }
  get down(): boolean {
    return this.ended !== undefined;
  }
  get buried(): boolean {
    return ARENA.time - this.born < SUMMON.stand;
  }
  take(dmg: number): void {
    this.hp -= dmg;
  }
}
/** Where she stands, or is gone from. */
type Lady = { readonly x: number; readonly z: number; readonly yaw: number; readonly buried: boolean };
/** Her skirt on the ground: how far it reaches behind and before her, how wide it is, and how fast one steps aside. */
const SKIRT = { back: -5, ahead: 1, r: 5, speed: 9 } as const;
/** Nobody stands in her train: who is caught in it walks out of it. */
function makeWay(s: Servant, lady: Lady, dt: number): void {
  if (s.down || s.buried || lady.buried) return;
  const [dx, dz] = [Math.sin(lady.yaw), Math.cos(lady.yaw)];
  const [x, z] = [s.x - lady.x, s.z - lady.z];
  const along = Math.min(SKIRT.ahead, Math.max(SKIRT.back, x * dx + z * dz));
  const [ox, oz] = [x - dx * along, z - dz * along];
  const d = Math.hypot(ox, oz);
  if (d >= SKIRT.r) return;
  const by = Math.min(SKIRT.r - d, SKIRT.speed * dt);
  // right on her line: to her right
  const [ux, uz] = d > 0.05 ? [ox / d, oz / d] : [-dz, dx];
  s.x += ux * by;
  s.z += uz * by;
}
/** Its lid falls: he who lies in it steps out. */
const lidFalls = deed('coffin-lid', (c: Coffin, lady: number) => {
  const m = actorOf(lady) as PaleWidow | undefined;
  m?.retinue.join(new Servant(c.holds, c.x, c.z, c.yaw, c.born + SUMMON.lasts));
});
export class Retinue {
  readonly servants: Servant[] = [];
  readonly coffins: Coffin[] = [];
  /** All of them who can be struck. */
  all: readonly Actor[] = [];

  muster(): void {
    this.all = [...this.servants, ...this.coffins.filter((c) => !c.down)];
  }
  join(s: Servant): void {
    this.servants.push(s);
    this.muster();
  }

  /** All three break out before her at once, open at once, and he who lies in each steps out. */
  call(m: PaleWidow): void {
    this.end();
    this.coffins.length = 0;
    const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    for (const [i, id] of SUMMON.who.entries()) {
      const right = (i - 1) * SUMMON.aside;
      // the outer ones stand a little back, so that they are seen as one row by her
      const ahead = SUMMON.ahead - (right ? 1.6 : 0);
      const [x, z] = [m.x + s * ahead - c * right, m.z + c * ahead + s * right];
      const coffin = new Coffin(x, z, m.yaw, id);
      this.coffins.push(coffin);
      for (const p of preyNear(x, z, 6)) drivePrey(p, m.x, m.z, 2.6);
      omen('coffin', x, floorY(x, z), z, m.yaw, 1);
      after(coffin, SUMMON.lids, lidFalls, m.who);
    }
    this.muster();
  }
  /** Two guards come down the stairs before her while the nest still grows. */
  escort(): void {
    if (this.servants.length || NEST.state !== 'grow' || nestAge(ARENA.time) < GROWS - 5.3) return;
    for (const [side, id] of [
      [1, 'R21'],
      [-1, 'R25'],
    ] as const) {
      const [x, z] = nestSpot(13, side * 1.6);
      const own = new Servant(id, x, z, NEST.yaw, Number.POSITIVE_INFINITY);
      const [px, pz] = nestSpot(NEST.stands - 3, side * 9);
      own.post = { x: px, z: pz };
      own.clip = 'Walk';
      this.join(own);
    }
  }
  /** They swear themselves to what she has become, and are not called back any more. */
  swear(): void {
    for (const c of this.coffins) this.break(c);
    for (const s of this.servants) s.until = Number.POSITIVE_INFINITY;
  }
  private break(coffin: Coffin): void {
    if (coffin.down) return;
    callOff(coffin);
    coffin.ended = ARENA.time;
    bear(coffin);
    omen('splinters', coffin.x, floorY(coffin.x, coffin.z), coffin.z, coffin.yaw, 1);
  }
  /** Without her there is none of them. */
  end(): void {
    for (const c of this.coffins) this.break(c);
    for (const s of this.servants) s.fall();
  }
  step(dt: number, lady: Lady): void {
    const { coffins, servants } = this;
    for (const c of coffins) {
      if (c.down) continue;
      bear(c);
      if (c.hp <= 0 || ARENA.time - c.born > SUMMON.lasts) this.break(c);
    }
    for (const s of servants) {
      s.step(dt);
      makeWay(s, lady, dt);
    }
    for (let i = servants.length - 1; i >= 0; i--) if (servants[i].gone) servants.splice(i, 1);
    if (this.all.length) this.muster();
  }
}
