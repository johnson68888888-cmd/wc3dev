// The wall round a nest's gate, cut into lumps: blows from inside drive it out bit by bit, and shoulders burst it over
// the forecourt, where it lies until it sinks.
import * as T from 'three/webgpu';
import { dice } from '../fx/dice.ts';

/** Seconds after the citadel opens at which the bone emperor's shoulders go through. */
export const BREAKOUT = 2.6;
const SINKS = [5.5, 8] as const;
const G = 21;
/** The part that goes: half its width, its foot, its top, how deep it reaches, and into how many lumps. */
interface Breach {
  half: number;
  foot: number;
  top: number;
  back: number;
  front: number;
  cut: readonly [across: number, up: number];
}
type LumpOf = (x: number, y: number, z: number) => number | undefined;
/** Which lump a point of the wall belongs to; undefined: it stays. */
export function lumpsOf(wall: Breach): LumpOf {
  const [across, up] = wall.cut;
  /** Jittered middles of the lumps. */
  const seeds = Array.from({ length: across * up }, (_, i) => {
    const [c, r] = [i % across, Math.floor(i / across)];
    return [
      ((c + 0.5 + 0.7 * (dice(i, 1) - 0.5)) / across - 0.5) * 2 * wall.half,
      wall.foot + ((r + 0.5 + 0.7 * (dice(i, 2) - 0.5)) / up) * (wall.top - wall.foot),
    ] as const;
  });
  return (x, y, z) => {
    // a torn edge, not a doorway
    const [half, top] = [wall.half + 0.9 * Math.sin(y * 1.9 + x) - 0.6, wall.top + 0.8 * Math.sin(x * 1.4) - 0.9];
    if (Math.abs(x) > half || y < wall.foot || y > top || z < wall.back || z > wall.front) return undefined;
    let [best, near] = [0, Number.POSITIVE_INFINITY];
    for (const [i, [sx, sy]] of seeds.entries()) {
      const d = (x - sx) ** 2 + (y - sy) ** 2;
      if (d < near) [best, near] = [i, d];
    }
    return best;
  };
}
export const lumpOf: LumpOf = lumpsOf({ half: 8, foot: 1.2, top: 15.8, back: 12.4, front: 20.5, cut: [6, 7] });
interface Lump {
  pivot: T.Group;
  home: T.Vector3;
}
const clip = (u: number) => Math.min(1, Math.max(0, u));
export class WallBreak {
  readonly group = new T.Group();
  private readonly lumps: Lump[] = [];
  /** Height of the wall's middle, and how high the ground lies `z` metres out. */
  private readonly middle: number;
  private readonly ground: (z: number) => number;

  constructor(middle = 8, ground: (z: number) => number = () => 0) {
    this.middle = middle;
    this.ground = ground;
  }

  /** `mesh`: a lump where it stands in the citadel. */
  add(mesh: T.Mesh): void {
    const box = new T.Box3();
    const v = new T.Vector3();
    const ix = mesh.geometry.index as T.BufferAttribute;
    mesh.updateMatrix();
    for (let i = 0; i < ix.count; i++)
      box.expandByPoint(v.fromBufferAttribute(mesh.geometry.attributes.position, ix.getX(i)).applyMatrix4(mesh.matrix));
    const home = box.getCenter(new T.Vector3());
    const pivot = new T.Group();
    pivot.position.copy(home);
    mesh.position.sub(home);
    pivot.add(mesh);
    this.lumps.push({ pivot, home });
    this.group.add(pivot);
  }
  /** `knock`: the blow just felt, 0..1; `strain`: how far the wall already gives; `b`: seconds since it burst. */
  frame(now: number, knock: number, strain: number, b: number): void {
    for (const [i, l] of this.lumps.entries()) {
      const { pivot, home } = l;
      const off = Math.hypot(home.x, home.y - this.middle) / 9;
      const late = b - 0.09 * off;
      pivot.visible = late < SINKS[1];
      if (late > 0) {
        this.fly(l, i, late);
        continue;
      }
      const give = Math.max(0, 1.2 - off) * (1.15 * strain + 0.4 * knock);
      const shiver = 0.07 * strain * Math.sin(now * 57 + i * 2);
      pivot.position.set(home.x * (1 + 0.03 * strain), home.y + shiver, home.z + give * (0.5 + dice(i, 3)));
      pivot.rotation.set(give * 0.3 * (dice(i, 4) - 0.7), give * 0.35 * (dice(i, 5) - 0.5), shiver);
    }
  }
  private fly({ pivot, home }: Lump, i: number, b: number): void {
    const side = Math.sign(home.x) * (3 + 5 * dice(i, 6)) + home.x * 0.45;
    const [ahead, lift] = [6 + 11 * dice(i, 7), 2.5 + 6 * dice(i, 8)];
    const floor = 0.35 + this.ground(home.z + ahead);
    const down = (lift + Math.sqrt(lift * lift + 2 * G * Math.max(0, home.y - floor))) / G;
    const t = Math.min(b, down);
    const slid = 0.22 * (1 - Math.exp(-Math.max(0, b - down) * 6));
    const u = t / down;
    const hop = b > down && b < down + 0.3 ? 0.5 * Math.sin(((b - down) / 0.3) * Math.PI) : 0;
    const sunk = 2.2 * clip((b - SINKS[0]) / (SINKS[1] - SINKS[0])) ** 2;
    pivot.position.set(
      home.x + side * (t + slid),
      Math.max(floor, home.y + lift * t - 0.5 * G * t * t) + hop - sunk,
      home.z + ahead * (t + slid),
    );
    // it comes to lie on its broad side, whichever way up
    const turns = Math.PI * (0.5 + Math.floor(dice(i, 9) * 2));
    pivot.rotation.set(turns * u, (dice(i, 10) - 0.5) * 2.4 * u, (dice(i, 11) - 0.5) * 0.3 * u);
  }
}
