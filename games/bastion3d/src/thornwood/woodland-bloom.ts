// The crowned stag's circle skill. Warning: the soil heaves from under his hooves out to the exact radius, creepers
// crawl outward and thorn tips tremble in blood. Impact: thickets burst out all round him, inner ones first, every
// thorn clawing outward like an opening crown. Carry: they stand, bleeding. Aftermath: they dry, droop and crumble.
import * as T from 'three/webgpu';
import { THORN_BLOOM as BLOOM, WITHER } from '../data/thornwood-skills.ts';
import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import type { CastMark } from './stag-state.ts';
import { EARTH, type Moment, type WoodlandFx } from './woodland-fx.ts';
import { type Clump, creeper, driveUp, GORE, SPENT, splatter, thicket } from './woodland-thorns.ts';

const SPREAD = 1;
const p = new T.Vector3();
const q = new T.Vector3();
const clump: Clump = { k: 0, x: 0, z: 0, spread: SPREAD, yaw: 0, since: 0, age: 0, hold: BLOOM.hold, tall: 1 };

/** Seconds after the strike until the last of it is gone. */
const OVER = BLOOM.wave + BLOOM.hold + 0.4 + SPENT * WITHER;

export class ThornBloom {
  private before = 0;
  private at = -1;

  draw(fx: WoodlandFx, m: Moment, mark: Readonly<CastMark>): void {
    const cast = m.t - mark.at;
    if (cast < -BLOOM.warn || cast > OVER) return;
    if (mark.at !== this.at) this.before = -BLOOM.warn;
    this.at = mark.at;
    for (let i = 0; i < BLOOM.clumps; i++) {
      // a sunflower spread, shaken up so that no ring or spoke shows
      const f = Math.sqrt((i + 0.5) / BLOOM.clumps);
      const turn = i * 2.4 + (dice(i, 31) - 0.5) * 0.9;
      const near = BLOOM.inner + BLOOM.body * Math.abs(Math.cos(turn));
      const far = near + (BLOOM.radius - SPREAD - near) * Math.min(1, f + (dice(i, 32) - 0.5) * 0.16);
      const yaw = mark.yaw + turn;
      p.set(mark.x + Math.sin(yaw) * far, 0, mark.z + Math.cos(yaw) * far);
      p.y = groundY(p.x, p.z);
      const late = BLOOM.wave * f;
      const since = cast + BLOOM.warn * (1 - 0.7 * f);
      this.stir(fx, m, i, since, cast - late, yaw);
      clump.k = i + 100;
      clump.x = p.x;
      clump.z = p.z;
      clump.yaw = yaw;
      clump.since = since;
      clump.age = cast - late;
      clump.tall = 0.72 + 0.62 * f;
      thicket(fx, m, clump);
      if ((m.jump || this.before < late) && cast >= late) fx.ground.strike(p.x, p.z, 1.5, 1);
      this.burst(fx, i, cast - late);
    }
    this.before = cast;
  }

  /** The soil heaves as the warning reaches clump `i`, blood wells up, and a creeper crawls outward over it. */
  private stir(fx: WoodlandFx, m: Moment, i: number, since: number, age: number, yaw: number) {
    if (since < 0) return;
    if (age < 0) fx.ground.strike(p.x, p.z, 1.45, 0.72, Math.min(1, m.dt * 6));
    const u = driveUp((since - 0.05) / 0.5);
    const dead = Math.max(0, age - BLOOM.hold - 0.3) / WITHER;
    const x = p.x + (dice(i, 41) - 0.5) * 1.6;
    const z = p.z + (dice(i, 42) - 0.5) * 1.6;
    creeper(fx, x, z, 1.4 + 1.3 * dice(i, 43), u, yaw + dice(i, 44) * 1.4, dead, 1 - 0.4 * u);
    for (let j = 0; j < 3; j++) fx.toss(p, j, i * 13 + 300, since, 1, 0.6, 0.26, 0);
    fx.dust(q.set(p.x, p.y + 0.2 + 0.4 * since, p.z), 0.8 + since, i + 500, since / 0.9, EARTH);
  }

  private burst(fx: WoodlandFx, i: number, age: number) {
    if (age <= 0) return;
    splatter(fx, p, age, 8, 1.9, 2, i * 9 + 400, GORE);
    for (let j = 0; j < 4; j++) fx.toss(p, j, i * 31 + 409, age, 1.7, 1.3, 0.34, 0.22);
    const u = age / 1.2;
    for (let j = 0; j < 3; j++) {
      const a = j * 2.1 + dice(i, j + 60);
      const out = 0.5 + 1.4 * Math.sqrt(u);
      q.set(p.x + Math.cos(a) * out, p.y + 0.25 + 0.7 * u, p.z + Math.sin(a) * out);
      fx.dust(q, 0.9 + 1.4 * u, i * 4 + j + 600, u, EARTH);
    }
  }
}
