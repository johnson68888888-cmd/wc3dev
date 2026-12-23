// The widow's coffin and whoever has come out of it. While it stands more may come; broken, it ends all that.
import { COFFIN, SUMMON } from '../data/calamity-widow.ts';
import { groundY } from '../world/heights.ts';
import { ARENA, after, callOff, omen } from './arena.ts';
import { bear } from './husk.ts';
import { GROWS, NEST, nestAge, nestSpot } from './nest.ts';
import { Servant } from './servant.ts';

export class Coffin {
  readonly nature = { trunk: { tail: 0, head: 0, body: 1.3 } };
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly born = ARENA.time;
  hp: number = COFFIN.hp;
  ward = 0;
  /** When it broke or sank. */
  ended: number | undefined;
  constructor(x: number, z: number, yaw: number) {
    this.x = x;
    this.z = z;
    this.yaw = yaw;
  }
  get down(): boolean {
    return this.ended !== undefined;
  }
  get buried(): boolean {
    return ARENA.time - this.born < COFFIN.rises;
  }
  take(dmg: number): void {
    const held = Math.min(this.ward, dmg);
    this.ward -= held;
    this.hp -= dmg - held;
  }
}
export class Retinue {
  readonly servants: Servant[] = [];
  coffin: Coffin | undefined;

  get stands(): boolean {
    return !!this.coffin && !this.coffin.down;
  }
  /** The coffin breaks out at (x, z); guards and warlock rise out of the blood before it. */
  call(x: number, z: number, yaw: number): void {
    this.end();
    const coffin = new Coffin(x, z, yaw);
    this.coffin = coffin;
    omen('coffin', x, groundY(x, z), z, yaw, 1);
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    const rise = (id: Servant['id'], wait: number, ahead: number, right: number) =>
      after(coffin, wait, () => {
        const [px, pz] = [x + s * ahead - c * right, z + c * ahead + s * right];
        omen('welling', px, groundY(px, pz), pz, yaw, 1.7);
        this.servants.push(new Servant(id, px, pz, yaw, coffin.born + SUMMON.lasts));
      });
    rise('R21', SUMMON.guards[0], 3.4, 2.6);
    rise('R21', SUMMON.guards[1], 3.4, -2.6);
    rise('R22', SUMMON.warlock, 1, -4.6);
  }
  /** Two guards come down the stairs before her while the nest still grows. */
  escort(): void {
    if (this.servants.length || NEST.state !== 'grow' || nestAge(ARENA.time) < GROWS - 5.3) return;
    for (const side of [1, -1]) {
      const [x, z] = nestSpot(13, side * 1.6);
      const own = new Servant('R21', x, z, NEST.yaw, Number.POSITIVE_INFINITY);
      const [px, pz] = nestSpot(NEST.stands - 3, side * 9);
      own.post = { x: px, z: pz };
      own.clip = 'Walk';
      this.servants.push(own);
    }
  }
  /** They swear themselves to what she has become, and are not called back any more. */
  swear(): void {
    if (this.coffin && !this.coffin.down) this.break();
    for (const s of this.servants) s.until = Number.POSITIVE_INFINITY;
  }
  private break(): void {
    const { coffin } = this;
    if (!coffin || coffin.down) return;
    callOff(coffin);
    coffin.ended = ARENA.time;
    bear(coffin);
    omen('splinters', coffin.x, groundY(coffin.x, coffin.z), coffin.z, coffin.yaw, 1);
    for (const s of this.servants) s.ward = 0;
  }
  /** Without her there is none of them. */
  end(): void {
    this.break();
    for (const s of this.servants) s.fall();
  }
  step(dt: number): void {
    const { coffin, servants } = this;
    if (coffin && !coffin.down) {
      bear(coffin);
      if (coffin.hp <= 0 || ARENA.time - coffin.born > SUMMON.lasts) this.break();
    }
    const all = coffin ? [...servants, coffin] : servants;
    for (const s of servants) s.step(dt, all);
    for (let i = servants.length - 1; i >= 0; i--) if (servants[i].gone) servants.splice(i, 1);
  }
}
