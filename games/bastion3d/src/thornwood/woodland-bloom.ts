// The crowned stag's circle skill. Charge: blood seeps out along the exact radius and streams back over the ground
// into his heart, which swells with every beat, while the thorns rise round him and bend inwards like a cage. Impact:
// the heart bursts in a ring of blood and the whole cage whips outwards. Aftermath: it dries, droops and crumbles.
import * as T from 'three/webgpu';
import { between } from '../data/cast-beat.ts';
import { bloodCharge, bloodThrob } from '../data/stag-beat.ts';
import { THORN_BLOOM as BLOOM, WITHER } from '../data/thornwood-skills.ts';
import { dice } from '../fx/cards.ts';
import type { Curtain } from '../fx/melt.ts';
import { groundY } from '../world/heights.ts';
import type { CastMark } from './stag-state.ts';
import { EARTH, type Moment, type WoodlandFx } from './woodland-fx.ts';
import { type Clump, creeper, driveUp, GORE, goreGobs, SPENT, splatter, thicket } from './woodland-thorns.ts';

const SPREAD = 1;
/** Beads streaming home to the heart. */
const STREAM = 90;
const EDGE = 128;
const p = new T.Vector3();
const q = new T.Vector3();
const core = new T.Vector3();
const way = new T.Vector3();
const clump: Clump = {
  ...{ k: 0, x: 0, z: 0, spread: SPREAD, yaw: 0, since: 0, age: 0, hold: BLOOM.hold, tall: 1, cage: 0 },
};
const ring: Curtain = {
  ...{
    x: 0,
    z: 0,
    yaw: 0,
    rx: 1,
    rz: 1,
    high: 2.3,
    out: 1.3,
    age: 0,
    rise: 0.08,
    hang: 0.14,
    fall: 0.4,
    run: 0,
    seed: 5,
  },
};

/** Seconds after the strike until the last of it is gone. */
const OVER = BLOOM.wave + BLOOM.hold + 0.4 + SPENT * WITHER;

export class ThornBloom {
  private before = 0;
  private at = -1;
  private readonly heart: T.Object3D;

  constructor(heart: T.Object3D) {
    this.heart = heart;
  }

  draw(fx: WoodlandFx, m: Moment, mark: Readonly<CastMark>): void {
    const cast = m.t - mark.at;
    if (cast < -BLOOM.warn || cast > OVER) return;
    if (mark.at !== this.at) this.before = -BLOOM.warn;
    this.at = mark.at;
    const cage = cast < 0 ? between(0.15, 1, bloodCharge(1, cast)) : 1;
    if (cast < 0) this.charge(fx, mark, cast);
    else this.release(fx, mark, cast);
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
      // the outermost stir first: the cage closes in on him
      const since = cast + BLOOM.warn * (0.4 + 0.6 * f);
      this.stir(fx, m, i, since, cast - late, yaw);
      clump.k = i + 100;
      clump.x = p.x;
      clump.z = p.z;
      clump.yaw = yaw;
      clump.since = since;
      clump.age = cast - late;
      clump.tall = 0.72 + 0.62 * f;
      clump.cage = cage * f;
      thicket(fx, m, clump);
      if ((m.jump || this.before < late) && cast >= late) fx.ground.strike(p.x, p.z, 1.5, 1);
      this.burst(fx, i, cast - late);
    }
    this.before = cast;
  }

  /** The radius bleeds, and the blood runs home along the ground and up into the swelling heart. */
  private charge(fx: WoodlandFx, mark: Readonly<CastMark>, cast: number) {
    const c = bloodCharge(1, cast);
    for (let i = 0; i < EDGE * Math.min(1, c * 2.5); i++) {
      const a = mark.yaw + ((i % 2 ? i : -i) / EDGE) * Math.PI;
      const r = BLOOM.radius - 0.25 + 0.12 * (dice(i, 91) - 0.5);
      fx.ground.bleed(mark.x + Math.sin(a) * r, mark.z + Math.cos(a) * r, 0.3, 1);
    }
    this.heart.getWorldPosition(core);
    for (let i = 0; i < STREAM * Math.min(1, c * 1.8); i++) {
      // faster and faster: every bead has run its way four times by the end
      const u = (dice(i, 92) + 1.2 * c + 2.8 * c * c) % 1;
      const a = dice(i, 93) * 6.283 + 0.7 * u;
      const r = BLOOM.radius * (0.45 + 0.55 * dice(i, 94)) * (1 - u) ** 0.8;
      q.set(mark.x + Math.sin(a) * r, 0, mark.z + Math.cos(a) * r);
      const up = between(0.6, 1, u) ** 1.5;
      q.x += (core.x - q.x) * up;
      q.z += (core.z - q.z) * up;
      const floor = groundY(q.x, q.z) + 0.12;
      q.y = floor + (core.y - floor) * up;
      way.set(core.x - q.x, (core.y - q.y) * up, core.z - q.z).normalize();
      if (i % 3) fx.fling(q, way, 0.06 + 0.05 * dice(i, 95), 3 + 4 * c, GORE);
      else fx.gore.gob(q.x, q.y, q.z, way.x * 14, way.y * 14, way.z * 14, 0.12 + 0.16 * dice(i, 95), 0.8);
    }
    const size = 0.25 + 1.0 * c + 0.3 * bloodThrob(1, cast);
    fx.gore.gob(core.x, core.y, core.z, 0, 0, 0, size, 1);
  }

  /** The heart bursts: a wall of blood runs from him to the radius. */
  private release(fx: WoodlandFx, mark: Readonly<CastMark>, cast: number) {
    const r = 1.2 + (BLOOM.radius - 2) * Math.min(1, cast / BLOOM.wave) ** 0.8;
    Object.assign(ring, { x: mark.x, z: mark.z, rx: r, rz: r, age: cast });
    fx.gore.curtain(ring);
    core.set(mark.x, groundY(mark.x, mark.z) + 1.6, mark.z);
    goreGobs(fx, core, cast, 46, 11, 8, 450);
    splatter(fx, core, cast, 30, 6, 3, 460, GORE);
  }

  /** The soil heaves as the warning reaches clump `i`, blood wells up, and a creeper crawls over it. */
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
    for (let j = 0; j < 4; j++) fx.toss(p, j, i * 31 + 409, age, 2, 1.7, 0.36, 0.22);
    const u = age / 1.2;
    for (let j = 0; j < 3; j++) {
      const a = j * 2.1 + dice(i, j + 60);
      const out = 0.5 + 1.4 * Math.sqrt(u);
      q.set(p.x + Math.cos(a) * out, p.y + 0.25 + 0.7 * u, p.z + Math.sin(a) * out);
      fx.dust(q, 0.9 + 1.4 * u, i * 4 + j + 600, u, EARTH);
    }
  }
}
