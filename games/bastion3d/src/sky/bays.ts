// Machines in the buildings: one walks out of each of the hive's bays as its door opens, and a damaged one stands in
// the repair station until it is whole.
import { UNIT, type UnitId } from '../data/sky-units.ts';
import { groundY } from '../world/heights.ts';
import { Fighter } from './fighter.ts';
import { FIGHTERS } from './roster.ts';
import { BAYS, repairing } from './shifts.ts';
import { note } from './war.ts';
import type { Plant } from './works.ts';

/** Who comes out of each bay, its middle, and the floor's height by metres from the building's heart. */
const GATES: readonly { id: UnitId; z: number; floor: readonly (readonly [number, number])[] }[] = [
  {
    id: 'U01',
    z: 0,
    floor: [
      [1.4, 2.28],
      [5.9, 0.9],
      [6.7, 0],
    ],
  },
  {
    id: 'U06',
    z: 5.44,
    floor: [
      [1.6, 1.3],
      [3, 0],
    ],
  },
  {
    id: 'U04',
    z: -5.44,
    floor: [
      [1.6, 1.3],
      [3, 0],
    ],
  },
];
const INSIDE = -2.6;
const POST = 9.5;
/** The station's bay: its patient's place, and what one weld gives back. */
const BAY = { id: 'U03', x: 0.5, y: 1.35, hurt: 0.22, weld: 0.045, every: 0.32 } as const;

const heightAt = (floor: readonly (readonly [number, number])[], x: number): number => {
  if (x <= floor[0][0]) return floor[0][1];
  for (let k = 1; k < floor.length; k++) {
    const [[ax, ay], [bx, by]] = [floor[k - 1], floor[k]];
    if (x < bx) return ay + ((by - ay) * (x - ax)) / (bx - ax);
  }
  return 0;
};
function place(w: Plant, x: number, z: number): [number, number, number] {
  const { root } = w.m;
  const yaw = root.rotation.y + Math.PI / 2;
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  const { x: px, z: pz } = root.position;
  return [px + s * x - c * z, pz + c * x + s * z, yaw];
}
const dismissOne = (f: Fighter): void => {
  const k = FIGHTERS.indexOf(f);
  if (k >= 0) FIGHTERS.splice(k, 1);
};

/** What is in the buildings that are running now. */
export class Bays {
  private readonly out = new Map<string, { f: Fighter; turn: number }>();
  private patient: Fighter | undefined;
  private next = 0;

  clear(): void {
    this.out.clear();
    this.patient = undefined;
    this.next = 0;
  }
  step(works: readonly Plant[]): void {
    for (const [i, w] of works.entries()) {
      if (w.m.id === 'B04C') for (const k of GATES.keys()) this.gate(w, k, `${i}/${k}`);
      if (w.m.id === 'P03') this.mend(w);
    }
  }
  /** Bay `k`: the one from last time is called back in light just before the door goes up for the next. */
  private gate(w: Plant, k: number, key: string): void {
    const round = BAYS.every * GATES.length;
    const turn = Math.floor((w.t - k * BAYS.every) / round);
    const u = w.t - k * BAYS.every - turn * round;
    const { id, z, floor } = GATES[k];
    const was = this.out.get(key);
    if (was) {
      const { f } = was;
      const { root } = w.m;
      const [x0, z0] = [f.x - root.position.x, f.z - root.position.z];
      f.rise = heightAt(floor, x0 * Math.sin(f.home.yaw) + z0 * Math.cos(f.home.yaw));
    }
    if (was && was.turn === turn && u > round - 0.7) {
      note('mend', was.f.x, groundY(was.f.x, was.f.z), was.f.z, 0, was.f.def.body * 1.6);
      this.out.set(key, { f: was.f, turn: turn + 0.5 });
    }
    if (was && was.turn < turn) {
      dismissOne(was.f);
      this.out.delete(key);
    }
    if (this.out.has(key) || turn < 0 || u < BAYS.open * 0.45 || u > BAYS.stay) return;
    const [x, y, yaw] = place(w, INSIDE, z);
    const f = new Fighter(id, x, y, yaw);
    const [hx, hz] = place(w, POST + (k ? -1 : 1), z * 1.12);
    f.home = { x: hx, z: hz, yaw };
    f.drill = 'idle';
    f.rise = heightAt(floor, INSIDE);
    FIGHTERS.push(f);
    this.out.set(key, { f, turn });
  }
  private mend(w: Plant): void {
    if (!this.patient) {
      const [x, z, yaw] = place(w, BAY.x, 0);
      const f = new Fighter(BAY.id, x, z, yaw);
      f.drill = 'idle';
      f.rise = BAY.y;
      f.hp *= BAY.hurt;
      FIGHTERS.push(f);
      this.patient = f;
    }
    const f = this.patient;
    if (!repairing(w)) return;
    if (f.hp >= f.def.hp) {
      // whole: the light runs over it, and the next one is brought in
      note('mend', f.x, groundY(f.x, f.z) + f.rise, f.z, 0, UNIT[BAY.id].body * 1.4);
      f.hp = f.def.hp * BAY.hurt;
    }
    if (w.t < this.next && w.t > this.next - 1) return;
    this.next = w.t + BAY.every;
    f.heal(f.def.hp * BAY.weld);
  }
}
