// Bone anchors, footfalls and short histories for the Thornwood effects. What was shed stays where it was shed:
// a history keeps the world point and time of each puff, and a jump in the clock forgets it.
import * as T from 'three/webgpu';
import { groundY } from '../world/heights.ts';
import type { Moment, Rgb, WoodlandFx } from './woodland-fx.ts';

const at = new T.Vector3();
const q = new T.Vector3();
const d = new T.Vector3();

/** A point fixed to `bone`, given where it sits in the rest pose in the actor's root units (+Z ahead). */
export function anchor(root: T.Object3D, bone: string, point?: readonly [number, number, number]): T.Object3D {
  const host = root.getObjectByName(bone);
  if (!host) throw Error(`Missing bone ${bone}`);
  const mount = new T.Object3D();
  root.updateMatrixWorld(true);
  if (point) host.worldToLocal(root.localToWorld(at.fromArray(point)));
  else at.set(0, 0, 0);
  mount.position.copy(at);
  host.add(mount);
  return mount;
}

type Mark = { t: number; x: number; y: number; z: number; k: number };

/** Up to `size` marks, newest last. */
export class History {
  private readonly marks: Mark[];
  private head = 0;
  private count = 0;
  private last = -1e9;

  constructor(size: number) {
    this.marks = Array.from({ length: size }, () => ({ t: 0, x: 0, y: 0, z: 0, k: 0 }));
  }

  clear(): void {
    this.count = 0;
    this.last = -1e9;
  }

  /** Adds a mark now, or only once `every` seconds have passed since the last one. */
  add(t: number, p: T.Vector3, k = 0, every = 0): void {
    if (t - this.last < every) return;
    this.last = t;
    const m = this.marks[this.head];
    m.t = t;
    m.x = p.x;
    m.y = p.y;
    m.z = p.z;
    m.k = k;
    this.head = (this.head + 1) % this.marks.length;
    this.count = Math.min(this.count + 1, this.marks.length);
  }

  /** Every mark younger than `life`, with its age in seconds and its running number. */
  each(t: number, life: number, draw: (age: number, m: Mark, n: number) => void): void {
    const n = this.marks.length;
    for (let i = 0; i < this.count; i++) {
      const slot = (this.head - 1 - i + n) % n;
      const m = this.marks[slot];
      const age = t - m.t;
      if (age >= 0 && age < life) draw(age, m, Math.round(m.t * 97) + slot);
    }
  }
}

/** Feet that report the moment they plant, read from their bones against where the body stands. */
export class Feet {
  private readonly feet: T.Object3D[];
  private readonly rest: number[] = [];
  private readonly down: boolean[] = [];
  private readonly size: number;
  private readonly root: T.Object3D;

  constructor(root: T.Object3D, bones: readonly string[]) {
    this.feet = bones.map((b) => anchor(root, b));
    this.root = root;
    this.size = root.scale.x;
    for (const f of this.feet) {
      f.getWorldPosition(at);
      this.rest.push(at.y - root.position.y);
      this.down.push(true);
    }
  }

  /** Calls `plant` for each foot that just touched down this frame; a clock jump only resets them. */
  step(jump: boolean, plant: (p: T.Vector3, foot: number) => void): void {
    for (const [i, f] of this.feet.entries()) {
      f.getWorldPosition(at);
      const lift = at.y - this.root.position.y - this.rest[i];
      if (jump) this.down[i] = lift < 0.02 * this.size;
      else if (!this.down[i] && lift < 0.01 * this.size) {
        this.down[i] = true;
        at.y = groundY(at.x, at.z);
        plant(at, i);
      } else if (this.down[i] && lift > 0.025 * this.size) this.down[i] = false;
    }
  }
}

/** A short fading stroke behind a bone point (spear tip, tusk, root fist) through the fast part of its swing. */
export class Swing {
  private readonly tip: T.Object3D;
  private readonly path: History;
  private readonly tint: Rgb;
  private readonly width: number;

  /** `joints` is how many points of the stroke it keeps. */
  constructor(tip: T.Object3D, width: number, tint: Rgb, joints = 10) {
    this.path = new History(joints);
    this.tip = tip;
    this.width = width;
    this.tint = tint;
  }

  /** Strokes only while `live`; the ribbon narrows and fades over `life` seconds. */
  draw(fx: WoodlandFx, m: Moment, live: boolean, life = 0.16): void {
    if (m.jump) this.path.clear();
    if (live) this.path.add(m.t, this.tip.getWorldPosition(q), 0, 0.012);
    let prev: { x: number; y: number; z: number } | undefined;
    let young = 0;
    this.path.each(m.t, life, (age, s) => {
      if (prev) {
        d.set(prev.x - s.x, prev.y - s.y, prev.z - s.z);
        const length = d.length();
        if (length > 0.02 && length < 4) {
          q.set(s.x, s.y, s.z);
          fx.ribbon(q, d.divideScalar(length), length, this.width, age / life, young / life, this.tint);
        }
      }
      prev = s;
      young = age;
    });
  }
}
