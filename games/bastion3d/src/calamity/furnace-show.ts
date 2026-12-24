// The corrupted furnace: its heart shakes it while its great wheel spins ever faster; three claws of bone stop the
// wheel dead, a fist of steel comes through the door, the frame goes, and he bursts out in the melt. The mouth stays
// torn open until it is bred in again, when it is welded shut.
import * as T from 'three/webgpu';
import { engineClip } from '../data/calamity-engine.ts';
import { dice } from '../fx/dice.ts';
import { camShake } from '../render/camera.ts';
import type { Point } from './blood-solids.ts';
import { type Brood, CLOD } from './brood.ts';
import { coronaRing, unit } from './crags.ts';
import { sparksOf, steam } from './engine-show.ts';
import { HOT } from './engine-view.ts';
import { cutOut } from './gate-show.ts';
import { IronRun, rampAt } from './iron-run.ts';
import { floorY } from './lens.ts';
import { NEST, nestSpot } from './nest.ts';
import { circling } from './plates-show.ts';
import { lumpsOf, WallBreak } from './wall-break.ts';

/** The porch round the mouth, metres of the model with the mouth towards +z. */
const PORCH = { half: 6.6, foot: 5, top: 17.5, back: 9.5, front: 19.6, cut: [5, 5] } as const;
const [FIST = 0, FRAME = 0, BURST = 0] = engineClip('Birth').hits ?? [];
/** The wheel before the dome. */
const WHEEL = { x: -0.8, y: 25.5, z: 15.2, size: 15.5, turn: 0 } as const;
/** Seconds at which the mouth is shut again once he grows. */
const WELDED = 2.6;

export class FurnaceView {
  readonly group = new T.Group();
  private readonly wall = new WallBreak(10, rampAt);
  private readonly run = new IronRun();
  private spun = 0;
  private last = 0;

  constructor(model: T.Object3D) {
    model.updateMatrixWorld(true);
    let body: T.Mesh | undefined;
    model.traverse((o) => {
      if (o instanceof T.Mesh && o.layers.isEnabled(0)) body ??= o;
    });
    if (!body) throw Error('The furnace has no walls');
    const lump = lumpsOf(PORCH);
    // the ramp and its side walls stay
    const parts = cutOut(body, (x, y, z) => (y < rampAt(z) + 0.7 ? undefined : lump(x, y, z)));
    for (const mesh of parts.values()) this.wall.add(mesh);
    this.group.add(this.wall.group, this.run.group);
  }
  frame(s: Brood, a: number, now: number, force: number): void {
    const { state } = NEST;
    const out = state === 'out';
    const dt = Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    const pace = out ? 0 : force;
    this.spun += dt * (0.4 + 13 * pace ** 2);
    this.wheel(s, a, now, out, pace);
    const every = 1.25 - 0.75 * pace;
    const knock = out ? 0 : Math.exp(-((now % every) / every) * 6) * force;
    const strain = out ? unit((a - 0.4) / 1.2) ** 1.5 * 1.3 : 0.35 * force;
    const hit = out ? 1.4 * (Math.exp(-Math.max(0, a - FIST) * 6) * (a > FIST ? 1 : 0)) : knock;
    this.wall.frame(now, hit, strain, out ? a - BURST : -1);
    this.run.frame(out ? a - FRAME : -1, out ? unit(a * 2) : force * (0.5 + 0.5 * knock), now);
    camShake(0.03 * knock);
    if (out) this.opens(s, a);
    else if (state !== 'off') this.works(s, now, now % every, force, a);
  }
  /** Spins, smokes at its hub, and stops dead under the claws. */
  private wheel(s: Brood, a: number, now: number, out: boolean, pace: number): void {
    const [x, z] = nestSpot(WHEEL.z, -WHEEL.x);
    const y = floorY(NEST.x, NEST.z) + WHEEL.y;
    const yaw = NEST.yaw + WHEEL.turn;
    const jolt = out ? 0.09 * Math.exp(-a * 7) * Math.sin(a * 60) : 0;
    const turn = this.spun + jolt;
    s.iron.wheel([x, y, z], yaw, turn, WHEEL.size, out ? 0.95 * Math.exp(-a * 0.55) : 0.1 + 0.75 * pace);
    const r = WHEEL.size * 0.46;
    for (const [i, at] of [0.6, 1.5, 2.4].entries()) {
      const p: Point = [
        x + Math.cos(yaw) * Math.sin(at) * r,
        y + Math.cos(at) * r,
        z - Math.sin(yaw) * Math.sin(at) * r,
      ];
      if (out) sparksOf(s, p, a - i * 0.03, { n: 40, speed: 27, up: 0.9 }, i * 200);
      else if (pace > 0.55) {
        const u = (now * 2.6 + i * 0.33) % 1;
        sparksOf(s, p, u * 0.7, { n: 6, speed: 15 }, Math.floor(now * 2.6 + i * 0.33) * 17 + i * 90);
      }
    }
    if (out) camShake(0.1 * Math.exp(-a * 9));
  }
  /** At work: every beat drives sparks and breath out of the mouth; at first arms of light weld it shut. */
  private works(s: Brood, now: number, b: number, force: number, a: number): void {
    const j = Math.floor(now * 1.3) * 41;
    const [x, z] = nestSpot(17.5, 0);
    const y = floorY(x, z) + 7.5;
    sparksOf(s, [x, y, z], b, { n: Math.ceil(12 * force), speed: 12, yaw: NEST.yaw, up: 0.5 }, j);
    for (let i = 0; i < 16; i++) {
      const u = b * 1.5 * (0.6 + 0.5 * dice(j + i, 1));
      const [px, pz] = nestSpot(17 + u * 6, (dice(j + i, 2) - 0.5) * (5 + u * 3));
      if (u < 1)
        s.dust(px, floorY(px, pz) + 5.8 + u * 5, pz, 1 + u * 1.8, i, 0.25 + u * 0.7, i % 3 ? [0.3, 0.2, 0.15] : CLOD);
    }
    if (NEST.state !== 'grow' || a > WELDED) return;
    for (let i = 0; i < 4; i++) {
      const u = (a / WELDED + i / 4) % 1;
      const turn = u * Math.PI * 1.5 - Math.PI * 0.75;
      const [px, pz] = nestSpot(18.4, Math.sin(turn) * 6);
      const at: Point = [px, floorY(px, pz) + 9 + Math.cos(turn) * 6.5, pz];
      s.air.glow(...at, 1.5, [0.6, 0.85, 1], 0.9 + 0.5 * dice(Math.floor(now * 40), i));
      sparksOf(s, at, (now * 3 + i * 0.2) % 0.5, { n: 6, speed: 9 }, Math.floor(now * 3 + i * 0.2) * 13 + i);
    }
  }
  /** Fist, frame, and all of him. */
  private opens(s: Brood, a: number): void {
    const [x, z] = nestSpot(19, 0);
    const y = floorY(x, z);
    const door: Point = [x, y + 9, z];
    if (a > FIST) {
      sparksOf(s, door, a - FIST, { n: 34, speed: 26, yaw: NEST.yaw, up: 0.5 }, 11);
      camShake(0.08 * Math.exp(-(a - FIST) * 9));
    }
    if (a > FRAME) {
      const [fx, fz] = nestSpot(19, -5.5);
      sparksOf(s, [fx, y + 11, fz], a - FRAME, { n: 26, speed: 19 }, 57);
      steam(s, door, a - FRAME, { n: 16, far: 6, size: 1.6 }, 3);
    }
    const b = a - BURST;
    if (b > 0) this.bursts(s, door, b);
    if (a > BURST) circlingAt(s, a);
  }
  private bursts(s: Brood, [x, y, z]: Point, b: number): void {
    camShake(0.13 * Math.exp(-b * 6));
    sparksOf(s, [x, y, z], b, { n: 60, speed: 34, yaw: NEST.yaw, up: 0.9, size: 0.45 }, 101);
    steam(s, [x, y, z], b, { n: 34, far: 12, size: 2.2 }, 9);
    for (let i = 0; i < 3; i++) {
      const [px, pz] = nestSpot(19 + i * 4.5, 0);
      coronaRing(s, px, pz, b - i * 0.07, { r: 3, high: 12 - i * 2.5, out: 2.2 }, 60 + i * 9);
    }
    const [hx, hz] = nestSpot(24, 0);
    s.hurl(hx, hz, 2, b, 18, 18, 1.8, 77);
    if (b < 0.35)
      for (const side of [-0.6, 0, 0.6]) {
        const way = NEST.yaw + side;
        s.air.jet(x, y - 1, z, Math.sin(way), 0.3, Math.cos(way), 16, 5, HOT, side * 9, b * 2);
      }
  }
}
/** The plates go round the place where he hangs in the air. */
function circlingAt(s: Brood, a: number): void {
  // as he rises: tools/calamity/engine-birth.mjs, about his middle
  const u = unit((a - BURST) / 0.65);
  const along = NEST.stands - 23 + 15.5 * u;
  const [x, z] = nestSpot(along, 0);
  circling(s, x, floorY(x, z) + 8 + 13.5 * (1 - (1 - u) ** 2), z, a, 5);
}
