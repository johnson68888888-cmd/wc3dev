// The iron guard's hammer tears the ground up in rings of slabs. His shields: rites-wall.ts.
import { between } from '../data/cast-beat.ts';
import { RITE_BLOW, STOMP_RITE } from '../data/hero-rites.ts';
import { dice } from '../fx/cards.ts';
import { throwRock, throwSparks } from '../fx/thrown.ts';
import { ease } from '../scar/gestures.ts';
import { crossed, DUST, type HeroStage, type Rite, upthrust } from './hero-stage.ts';

/** Loose stones creep up off the ground, `high` metres when `u` reaches 1. */
export function shiver(s: HeroStage, u: number, r: number, high: number): void {
  for (let i = 0; i < 22; i++) {
    const turn = i * 2.4;
    const d = r * (0.15 + 0.7 * Math.sqrt(dice(i, 51)));
    const p = s.at(Math.sin(turn) * d, Math.cos(turn) * d);
    const size = (0.12 + 0.2 * dice(i, 52)) * Math.min(1, u * 4);
    s.rock.push(p.x, p.y + u * u * high * dice(i, 53), p.z, size, size, size, turn, u * 4, u * 3, 0);
  }
}

export function drawStomp(s: HeroStage, c: Rite): void {
  const blow = RITE_BLOW.stomp.at;
  const a = c.t - blow;
  const { r } = c;
  if (a <= 0) {
    // the ground shivers under the raised hammer
    shiver(s, c.t / blow, r, 0.7);
    return;
  }
  if (crossed(c, blow)) {
    s.mark(0, 0, 0, r * 0.96, 0.3, 0);
    s.mark(0, 0, 0, r * 0.3, 1, 0);
    for (let i = 0; i < STOMP_RITE.cracks; i++) {
      const turn = ((i + 0.6 * dice(i, c.seed)) / STOMP_RITE.cracks) * Math.PI * 2;
      const far = r * (0.55 + 0.4 * dice(i, c.seed + 1));
      for (let d = r * 0.25; d < far; d += 0.3) {
        const bend = turn + 0.22 * Math.sin(d * 1.7 + i);
        s.mark(Math.sin(bend) * d, Math.cos(bend) * d, 0, 0.42 - (0.2 * d) / far, 0.95, 0);
      }
    }
  }
  slabs(s, c, a, STOMP_RITE);
  s.crown(a, r * 0.42, 3, 13, c.seed);
  throwRock(s, 0, 0, a, 34, 0.55, r * 1.25, c.seed);
  throwSparks(s, 0, 0, a, 26, r * 1.1, c.seed);
  s.dustRing(a, r * 1.15, 26, 1.9, c.seed, DUST, 1.15);
}

interface Slabs {
  rings: readonly (readonly [share: number, n: number, long: number])[];
  /** Metres they start under the ground. */
  deep: number;
  spread: number;
  sink: number;
  fall: number;
}
/** Slabs upthrust up ring after ring, leaning away from the hammer, and sink back. */
export function slabs(s: HeroStage, c: Rite, a: number, L: Slabs): void {
  for (const [k, [share, n, long]] of L.rings.entries()) {
    const own = a - share * L.spread;
    if (own <= 0) continue;
    for (let i = 0; i < n; i++) {
      const id = i + k * 20 + c.seed;
      const turn = ((i + 0.7 * dice(id, 54)) / n) * Math.PI * 2 + k;
      const d = c.r * share * (0.9 + 0.2 * dice(id, 55));
      const up = upthrust(own - 0.03 * dice(id, 56), 0.09) * (1 - ease(between(L.sink, L.sink + L.fall, a)));
      const size = long * (0.6 + 0.65 * dice(id, 57) ** 2);
      const p = s.at(Math.sin(turn) * d, Math.cos(turn) * d);
      const lean = -(0.75 + 0.5 * dice(id, 58)) * up;
      s.crust.push(
        p.x,
        p.y - L.deep + up * size * 0.36,
        p.z,
        size,
        size,
        size * 0.85,
        c.yaw + turn,
        lean,
        (dice(id, 59) - 0.5) * 0.6,
        Math.max(0, 0.95 - a * 1.1),
      );
    }
  }
}
