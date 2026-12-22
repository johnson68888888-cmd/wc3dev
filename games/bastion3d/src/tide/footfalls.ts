// The drowned guard's weight on the ground: every footfall knocks a low ring of muddy water loose, blows dust out from
// under the sole, makes the pebbles jump and leaves a wet print that dries behind him.
import { courtClip } from '../data/tide.ts';
import { dice } from '../fx/cards.ts';
import { CAM, camShake } from '../render/camera.ts';
import { groundY } from '../world/heights.ts';
import type { Hue, Spray } from './spray.ts';

const DUST: Hue = [0.42, 0.34, 0.25];
const MUD: Hue = [0.25, 0.27, 0.25];
const LIFE = 1.25;
const MOST = 28;
/** Where the sole comes down, from his middle: metres ahead and to the side. */
const SOLE = { ahead: 0.78, side: 0.67 } as const;
/** Farther off than this (m) the camera does not feel him. */
const FELT = 34;

interface Fall {
  x: number;
  z: number;
  yaw: number;
  at: number;
  k: number;
}

export class Footfalls {
  private readonly falls: Fall[] = [];
  private count = 0;

  /** He walked from `was` to `now` metres; the right foot lands as a stride begins, the left one halfway. */
  walk(was: number, now: number, x: number, z: number, yaw: number, t: number): void {
    const half = (courtClip('T1', 'Walk').stride ?? 1) / 2;
    const n = Math.floor(now / half);
    if (n === Math.floor(was / half)) return;
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    const side = n % 2 ? -SOLE.side : SOLE.side;
    if (this.falls.length >= MOST) this.falls.shift();
    this.falls.push({
      x: x + s * SOLE.ahead - c * side,
      z: z + c * SOLE.ahead + s * side,
      yaw,
      at: t,
      k: this.count++ * 17,
    });
    if (CAM.dist < FELT) camShake(0.07 * (1 - CAM.dist / FELT) + 0.03);
  }
  draw(s: Spray, t: number): void {
    const { falls } = this;
    // a new round starts the clock again
    while (falls.length && (t - falls[0].at > LIFE || t < falls[0].at)) falls.shift();
    for (const f of falls) stamp(s, f, t - f.at);
  }
}

function stamp(s: Spray, f: Fall, a: number): void {
  const { x, z, k } = f;
  const y = groundY(x, z);
  if (a < 0.16) s.wet(x, z, 0, 0.45, 0.12, 0.7, 0.05);
  crown(s, f, a);
  s.scatter(x, y + 0.1, z, a, 9, 4.2, 2.6, 0.13, k);
  // dust rolls out low and fast, then hangs
  const out = 1 - Math.exp(-a * 5);
  for (let i = 0; i < 9; i++) {
    const turn = i * 0.698 + k + dice(i + k, 61) * 0.5;
    const r = 0.45 + out * (1.1 + 0.7 * dice(i + k, 62));
    const [px, pz] = [x + Math.cos(turn) * r, z + Math.sin(turn) * r];
    const size = 0.9 + 1.4 * out + 0.4 * dice(i + k, 63);
    s.mist(px, groundY(px, pz) + size * 0.42 + a * 0.3, pz, size, i + k, a / (0.75 + 0.45 * dice(i + k, 64)), DUST);
  }
  for (let i = 0; i < 4; i++) {
    const turn = i * 1.57 + k + 0.6;
    s.gout(x + Math.cos(turn) * 0.5, y, z + Math.sin(turn) * 0.5, 0.6, 0.75, i + k, a / 0.42);
  }
  s.mist(x, y + 0.65 + a * 0.8, z, 1.5 + a * 2, k + 40, a / 0.5, MUD);
  pebbles(s, f, y, a);
}

function pebbles(s: Spray, { x, z, k }: Fall, y: number, a: number): void {
  for (let i = 0; i < 6; i++) {
    const turn = i * 2.4 + k;
    const v = 1.2 + 1.8 * dice(i + k, 65);
    const lift = 3 + 2.4 * dice(i + k, 66);
    const h = lift * a - 8.5 * a * a;
    if (h < 0) continue;
    const size = 0.07 + 0.11 * dice(i + k, 67);
    const r = 0.55 + v * a;
    s.stones.push(x + Math.cos(turn) * r, y + h, z + Math.sin(turn) * r, size, size * 0.7, size, turn, a * 9, a * 6, 0);
  }
}

/** One low lip of water around the sole; `Spray.ring` would run out and foam the ground far past it. */
function crown(s: Spray, { x, z, yaw, k }: Fall, a: number): void {
  const lip = { x, z, yaw, rx: 0.5, rz: 0.5, high: 0.34, out: 0.3, age: a, run: 0, seed: k };
  s.melt.curtain({ ...lip, rise: 0.08, hang: 0.03, fall: 0.2 });
}
