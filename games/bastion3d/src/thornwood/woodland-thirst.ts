// The crowned stag's passive aura: his heart drinks the land. Within the radius the grass dies and blood wells up into
// the hollows of the soil; beads of it tear loose, hang in the air like rain falling upwards, and on every heartbeat a
// swarm of them is dragged into the open ribs. Pools stay where they rose and dry out once he has walked on. There is
// no ring and no light: the ragged edge of the dead ground is the edge of the aura.
import * as T from 'three/webgpu';
import { BLOOD_THIRST as AURA } from '../data/thornwood-skills.ts';
import { dice } from '../fx/cards.ts';
import { groundY } from '../world/heights.ts';
import type { Moment, Rgb, WoodlandFx } from './woodland-fx.ts';
import { heartbeat, PULSE } from './woodland-heart.ts';
import { GORE } from './woodland-thorns.ts';

const HAZE: Rgb = [0.1, 0.008, 0.011];
/** Rounds remembered at once; more than are ever in the air. */
const KEPT = 8;
const heart = new T.Vector3();
const p = new T.Vector3();
const next = new T.Vector3();
const dir = new T.Vector3();

/** World points picked once per numbered round, spread over the aura as he stood then. */
class Springs {
  private readonly round = new Int32Array(KEPT).fill(-1);
  private readonly spots: T.Vector3[][];

  constructor(count: number) {
    this.spots = Array.from({ length: KEPT }, () => Array.from({ length: count }, () => new T.Vector3()));
  }

  clear(): void {
    this.round.fill(-1);
  }

  of(n: number, root: T.Object3D): readonly T.Vector3[] {
    const slot = n % KEPT;
    const spots = this.spots[slot];
    if (this.round[slot] === n) return spots;
    this.round[slot] = n;
    for (const [i, s] of spots.entries()) {
      const a = ((i + dice(n * 53 + i, 1)) / spots.length) * Math.PI * 2;
      const r = AURA.radius * 0.94 * Math.sqrt(0.06 + 0.94 * dice(n * 53 + i, 2));
      s.set(root.position.x + Math.sin(a) * r, 0, root.position.z + Math.cos(a) * r);
      s.y = groundY(s.x, s.z);
    }
    return spots;
  }
}

/** Where bead `k` out of spring `s` is, `left` seconds before it reaches the heart: slowly up and adrift, then
 *  pulled in ever faster. */
function drawn(s: T.Vector3, k: number, left: number, out: T.Vector3): T.Vector3 {
  const rise = 1 - Math.max(0, left - AURA.pull) / AURA.hang;
  const high = (0.5 + 2.9 * dice(k, 3) ** 1.5) * rise ** 1.4;
  const sway = 0.16 * rise;
  out.set(s.x + sway * Math.sin(left * 1.7 + k), s.y + high, s.z + sway * Math.cos(left * 1.3 + k * 2));
  const u = Math.max(0, 1 - left / AURA.pull);
  return out.lerp(heart, u ** 2.6);
}

export class BloodThirst {
  private readonly beads = new Springs(AURA.beads);
  private readonly mist = new Springs(AURA.haze);

  /** `life` runs from 1 to 0 as he dies: the ground is let go and what hangs in the air thins out. */
  draw(fx: WoodlandFx, m: Moment, root: T.Object3D, core: T.Object3D, life = 1): void {
    if (m.jump) {
      this.beads.clear();
      this.mist.clear();
    }
    if (life <= 0) return;
    core.getWorldPosition(heart);
    if (life === 1) this.bleed(fx, m, root);
    this.haze(fx, m, root, life);
    this.rain(fx, m, root, life);
  }

  /** Dead, blood-soaked soil on world cells within the radius; the beat fills its hollows. */
  private bleed(fx: WoodlandFx, m: Moment, root: T.Object3D) {
    const { x, z } = root.position;
    const c = AURA.cell;
    const wet = 0.74 + 0.6 * (heartbeat(m.t, 0) - 0.48);
    const gain = m.jump ? 1 : Math.min(1, m.dt * 7);
    const span = Math.ceil(AURA.radius / c);
    const cx = Math.round(x / c);
    const cz = Math.round(z / c);
    for (let i = cx - span; i <= cx + span; i++)
      for (let j = cz - span; j <= cz + span; j++) {
        const k = i * 911 + j;
        const px = (i + dice(k, 4) - 0.5) * c;
        const pz = (j + dice(k, 5) - 0.5) * c;
        const far = Math.hypot(px - x, pz - z);
        const size = c * (0.5 + 0.65 * dice(k, 6));
        if (far + size > AURA.radius * (0.8 + 0.2 * dice(k, 7))) continue;
        fx.ground.field.ring(px, pz, 0, size, Math.min(1, wet * (0.72 + 0.4 * dice(k, 8))), 0, gain);
      }
  }

  /** A low dark-red haze over the soaked ground that creeps towards him. */
  private haze(fx: WoodlandFx, m: Moment, root: T.Object3D, life: number) {
    const last = Math.floor(m.t / AURA.drift);
    for (let n = Math.max(0, last - 1); n <= last; n++)
      for (const [i, s] of this.mist.of(n, root).entries()) {
        const k = n * 71 + i;
        const u = (m.t / AURA.drift - n) / (1.4 + 0.6 * dice(k, 9));
        const size = 2.4 + 1.8 * dice(k, 10) + u;
        const pull = 0.3 * u * u;
        p.set(s.x + (heart.x - s.x) * pull, 0, s.z + (heart.z - s.z) * pull);
        p.y = groundY(p.x, p.z) + size * 0.26 + 0.4 * u;
        fx.vapour(p, size * life, k, u, HAZE);
      }
  }

  /** Every beat drinks one round of beads; the next rounds already hang in the air behind it. */
  private rain(fx: WoodlandFx, m: Moment, root: T.Object3D, life: number) {
    const whole = AURA.hang + AURA.pull;
    const first = Math.max(0, Math.floor(m.t * PULSE.rate - PULSE.peak));
    for (let n = first; ; n++) {
      const left = (n + PULSE.peak) / PULSE.rate - m.t;
      if (left > whole) break;
      for (const [i, s] of this.beads.of(n, root).entries()) {
        const k = n * 53 + i;
        this.bead(fx, s, k, left + 0.35 * dice(k, 11), whole, life);
      }
    }
  }

  private bead(fx: WoodlandFx, s: T.Vector3, k: number, left: number, whole: number, life: number) {
    if (left <= 0.02 || left >= whole) return;
    drawn(s, k, left, p);
    drawn(s, k, left - 0.02, next);
    const speed = dir.subVectors(next, p).length() / 0.02;
    if (speed < 1e-3) return;
    // it swells out of the pool, hangs round, and is drawn out thin as the pull takes it
    const size = (0.07 + 0.12 * dice(k, 12) ** 2.4) * Math.min(1, (whole - left) / 0.35) * life;
    const long = Math.min(9, 1.2 + speed * 0.42);
    fx.fling(p, dir.divideScalar(speed * 0.02), size / long ** 0.3, long, GORE);
  }
}
