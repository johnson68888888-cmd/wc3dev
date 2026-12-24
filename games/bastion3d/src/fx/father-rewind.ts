// The father turns time back: he sinks to his knees, the shattered dial of his great move flies together again over his
// palms, dust and rubble of the field run back to where they lay, and at last he is dust himself. All of it stays about
// him; the rest of the picture is untouched.
import type { Crowd } from '@wc3dev/figure';
import { REWIND } from '../data/calamity-war.ts';
import { CANTICLE } from '../data/father.ts';
import { FATHER_SOCKETS, fatherClip, readFather } from '../render/father-pose.ts';
import { groundY } from '../world/heights.ts';
import { midnight } from './father-midnight.ts';
import { vestments } from './father-regalia.ts';
import { RITE } from './ritual-batch.ts';
import { TONE } from './ritual-mats.ts';

const { sin, cos, min, max, PI } = Math;
const unit = (x: number): number => min(1, max(0, x));
const ease = (x: number): number => unit(x) ** 2 * (3 - 2 * unit(x));
/** Shares of his height he goes down, seconds that takes; the clip's moment when his hands have closed. */
const KNEE = { down: 0.62, takes: 0.9, closed: 0.56 } as const;
/** The dial's own clock: from where it lies in splinters to before it was gathered. */
const DIAL = { from: 0.9, to: -1.55 } as const;
const STONES = { n: 64, near: 3, far: 13, high: 3.4 } as const;

/** Rubble leaves the ground where it fell, one piece after another, and goes back the way it came. */
function rubble(x: number, z: number, age: number): void {
  for (let i = 0; i < STONES.n; i++) {
    const [f, g] = [(i * 0.618) % 1, (i * 0.387) % 1];
    const u = unit((age - 0.3 - g * 2.6) / 1.9);
    if (u <= 0 || u >= 1) continue;
    const a = i * 2.39996 + u * 0.5;
    const r = STONES.near + (STONES.far - STONES.near) * f * (1 - u) ** 1.4;
    const [px, pz] = [x + sin(a) * r, z + cos(a) * r];
    const y = groundY(px, pz) + sin(u * PI) * STONES.high * (0.4 + g);
    const size = (0.07 + 0.17 * g) * min(1, u * 6, (1 - u) * 6);
    RITE.rock.stand(px, y, pz, size, size * 1.3, 0.9, TONE.iron, a - age * 2, age * -3 + i, i);
    if (i % 4 === 0) RITE.star.face(px, y, pz, size * 2.4, 0.4, TONE.gilt);
  }
}
/** Draws him `age` seconds after he went down; m is his body as the crowd is about to have it. */
export function poseKneeling(m: Crowd['next'], age: number, clock: number): void {
  m.mode = fatherClip(CANTICLE.knell);
  m.mt = KNEE.closed * ease(age / REWIND.opens);
  m.vr = 0;
  m.y -= KNEE.down * m.s * ease(age / KNEE.takes);
  readFather(m.mode, m.mt, m.x, m.y, m.z, m.yaw, m.s);
  // the hands of his clock run the other way, faster and faster
  vestments(CANTICLE.knell, 0.5, -clock - age * age);
  midnight(m.x, m.z, m.yaw, DIAL.from + (DIAL.to - DIAL.from) * unit(age / (REWIND.opens + 0.4)), false);
  rubble(m.x, m.z, age);
  const [right, left] = FATHER_SOCKETS;
  const glow = ease(age / REWIND.opens) * (1 - unit((age - REWIND.dust + 0.6) / 0.6));
  RITE.star.face(
    (right.x + left.x) / 2,
    (right.y + left.y) / 2,
    (right.z + left.z) / 2,
    0.5 + 0.35 * sin(age * 9),
    glow,
    TONE.sun,
  );
}
/** He falls to dust: `age` seconds after his death. */
export function poseDust(m: Crowd['next'], age: number): void {
  m.y -= m.s * (KNEE.down + age * 1.1);
  const left = unit(1 - age / 2.4);
  if (!left) return;
  for (let i = 0; i < 40; i++) {
    const [f, g] = [(i * 0.618) % 1, (i * 0.387) % 1];
    const a = i * 2.39996 + age * (0.6 + f);
    const r = (0.3 + age * (0.5 + 1.4 * f)) * m.s * 0.5;
    const [px, pz] = [m.x + sin(a) * r, m.z + cos(a) * r];
    const y = groundY(px, pz) + m.s * 1.9 * g * left + 0.1;
    const size = 0.09 * left * (0.5 + f);
    RITE.rock.stand(px, y, pz, size, size, left, TONE.iron, a, a + age, i);
    if (i % 5 === 0) RITE.star.face(px, y, pz, size * 3, left * 0.5, TONE.gilt);
  }
}
