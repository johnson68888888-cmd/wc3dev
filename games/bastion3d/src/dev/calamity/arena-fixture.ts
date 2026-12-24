// The calamities' proving ground: who stands before them, and the rounds that start their moves. The fighting itself is
// the match's own.

import { BLD, placeBuilding } from '../../buildings/buildings.ts';
import { ARENA, clearArena, forgetOmens, runDue } from '../../calamity/arena.ts';
import { type Calamity, HUNTERS, stepHunters } from '../../calamity/calamity.ts';
import { isHusk, partCrowd, shedHusks } from '../../calamity/husk.ts';
import { LENS, setLens, worldX, worldZ } from '../../calamity/lens.ts';
import { layNest, NEST, nestState, stepNest } from '../../calamity/nest.ts';
import { NATURES, ROSTER } from '../../calamity/roster.ts';
import type { CalamityId } from '../../data/calamity.ts';
import type { UnitKey } from '../../data/units.ts';
import { HUMAN } from '../../sim/faction.ts';
import { GUEST, setGuests } from '../../units/guest.ts';
import { uAttack, uOrder } from '../../units/unit-orders.ts';
import { SOL, type Soldier, uSpawn } from '../../units/units.ts';
import { Z } from '../../zombies/zombies.ts';
import { emptyPlain } from '../sky/field-fixture.ts';

export const QUARRY = {
  one: '单体木桩',
  row: '成排木桩',
  pack: '扎堆木桩',
  flee: '后退目标',
  hero: '英雄',
  fort: '塔和墙',
  army: '部队',
} as const;
export type TargetKey = keyof typeof QUARRY;
/** Where she stands, facing east. */
export const DEN = { x: -34, z: 6 };
const EAST = Math.PI / 2;
const DUMMY = 9000;
const ARMY: readonly UnitKey[] = ['guardsman', 'guardsman', 'sniper', 'guardsman', 'sniper', 'priest'];
/** How many of its own metres the crowd stands ahead of her for a drill. */
const RANGE: Readonly<Record<string, number>> = {
  Bite: 9.5,
  Siphon: 11,
  Sweep: -5,
  Decree: 7,
  Rake: 9,
  Knell: 8,
  Cleave: 10,
  Rift: 12,
  Quills: 14,
  Starfall: 19,
  Sunder: 14,
  Parasol: 12,
  Shower: 16,
  Summon: 20,
  Swap: 3,
  Banquet: 20,
  Thrust: 14,
  Rend: 9,
  Fury: 8,
  Spikes: 17,
  Ram: 17,
  Overload: 5,
  Beats: 22,
  broken: 13,
  free: 24,
};
/** Drills nobody else takes part in. */
export const QUIET: readonly string[] = ['idle', 'alert', 'walk', 'turn', 'hurt', 'death', 'awaken'];

/** A dummy neither fights nor walks, but whatever throws it does; once she is done it goes back to its place. */
function stay(s: Soldier, [x, z]: readonly [number, number], quiet: boolean): void {
  s.daze = Math.max(s.daze, 0.2);
  if (!quiet || s.shove > 0) return;
  s.x += Math.max(-0.05, Math.min(0.05, x - s.x));
  s.z += Math.max(-0.05, Math.min(0.05, z - s.z));
}
export class Proving {
  private target: TargetKey = 'pack';
  private drill = 'free';
  private id: CalamityId = 'M33';
  private readonly posts = new Map<Soldier, readonly [number, number]>();
  private again = 0;
  private broke = -1;

  constructor() {
    const { rules } = GUEST;
    setGuests({
      ...rules,
      after: (dt) => {
        rules.after(dt);
        ARENA.time += dt;
        runDue();
        stepNest();
        stepHunters(dt);
        for (const m of HUNTERS) partCrowd(m);
        forgetOmens();
        this.step();
      },
      holds: (i) => isHusk(i) || rules.holds(i),
    });
  }
  start(drill: string, target: TargetKey, id: CalamityId = 'M33'): void {
    this.id = id;
    setLens(NATURES[id].scale, DEN.x, DEN.z);
    this.drill = drill;
    this.target = target;
    HUNTERS.length = 0;
    clearArena();
    shedHusks();
    emptyPlain();
    this.posts.clear();
    this.broke = -1;
    nestState('none');
    if (drill === 'birth') {
      this.grow();
      return;
    }
    const m = new ROSTER[id](DEN.x, DEN.z, EAST);
    m.drill = drill;
    HUNTERS.push(m);
    if (!QUIET.includes(drill)) this.fill();
  }
  /** The nest behind her den, and she in the dark of it. */
  private grow(): void {
    layNest(this.id, DEN.x, DEN.z, EAST);
    nestState('grow');
    const m = new ROSTER[this.id](NEST.x + NEST.waits, NEST.z, EAST);
    m.drill = 'birth';
    HUNTERS.push(m);
  }
  /** Walls across the ramp, or away again. */
  bar(): void {
    const old = BLD.filter((b) => b?.alive);
    if (old.length) emptyPlain();
    else for (let k = -2; k <= 2; k++) placeBuilding('wall', worldX(NEST.x + NEST.mouth + 4), worldZ(NEST.z) + k, true);
  }
  /** Calls the growing off: she dies back into the dark, the ground settles. */
  callOffBirth(): void {
    if (NEST.state !== 'grow' && NEST.state !== 'wait') return;
    HUNTERS.length = 0;
    nestState('off');
  }
  /** A man at (ahead, right) of her den; a dummy takes everything and stays where it is put. */
  private put(key: UnitKey, a: number, b: number, dummy: boolean, hp = DUMMY): Soldier {
    const s = uSpawn(key, DEN.x + a, DEN.z + b, HUMAN);
    s.yaw = s.pyaw = -EAST;
    if (dummy) {
      s.hp = hp;
      this.posts.set(s, [s.x, s.z]);
    }
    return s;
  }
  private fill(): void {
    const far = (RANGE[this.drill] ?? 17) * LENS.k;
    this.again = ARENA.time + 7;
    this.posts.clear();
    const { x, z } = DEN;
    const rows: Record<TargetKey, () => void> = {
      army: () => this.army(),
      fort: () => this.fort(far),
      hero: () => this.put('hero', far, 0, true, 20000),
      one: () => this.put('guardsman', far, 0, true),
      row: () => {
        for (let k = 0; k < 9; k++)
          this.put('guardsman', far + (k - 2.5) * 1.6 * Math.sqrt(LENS.k), (k % 2) - 0.5, true, 260);
      },
      flee: () => {
        for (let k = 0; k < 8; k++) {
          const s = this.put('guardsman', far + (k % 2) * 1.5, k * 1.4 - 5, false);
          uOrder([s], 'move', x + 70, z + k * 2 - 8);
        }
      },
      pack: () => {
        for (let k = 0; k < 26; k++) {
          const [t, d] = [k * 2.4, Math.sqrt(k) * 1.05 * LENS.k ** 0.4];
          this.put(k % 4 ? 'guardsman' : 'sniper', far + Math.cos(t) * d, Math.sin(t) * d, true, 330);
        }
      },
    };
    rows[this.target]();
  }
  private fort(far: number): void {
    placeBuilding('tower', DEN.x + far + 3, DEN.z - 3, true);
    placeBuilding('tower', DEN.x + far + 3, DEN.z + 4, true);
    for (let k = -4; k <= 4; k++) placeBuilding('wall', DEN.x + far, DEN.z + k, true);
    for (let k = 0; k < 5; k++) this.put('guardsman', far + 5, k * 1.6 - 3, true, 400);
  }
  private army(far = 27 * LENS.k + 4): void {
    const men: Soldier[] = [];
    for (let k = 0; k < 44; k++)
      men.push(this.put(ARMY[k % ARMY.length], far + Math.floor(k / 11) * 1.7, (k % 11) * 1.7 - 8.5, false));
    men.push(this.put('hero', far + 3, 0, false));
  }
  private step(): void {
    const [m] = HUNTERS;
    if (this.drill === 'broken' && m?.clip === m?.nature.broken.move && m.t > m.nature.broken.at) m.breakOff();
    for (const [s, home] of this.posts) {
      if (s.alive) stay(s, home, !!m?.still);
      else this.posts.delete(s);
    }
    if (!m) return;
    if (this.drill === 'birth') this.greet(m);
    else this.relieve(m);
  }
  /** A new crowd once the old one is dead. */
  private relieve(m: Calamity): void {
    const some = SOL.some((s) => s.alive);
    if (this.target === 'army' && this.drill !== 'idle') this.march(m);
    if (some) this.again = ARENA.time + 2.2;
    else if (this.again > 0 && ARENA.time > this.again && m.still && !this.quiet()) {
      Object.assign(m, m.home);
      this.fill();
    }
  }
  /** Out of the nest she finds an army before her. */
  private greet(m: Calamity): void {
    if (m.drill === 'free' && m.t < 0.1 && !SOL.some((s) => s.alive)) this.army(52 * LENS.k);
    if (m.drill === 'free') this.march(m);
  }
  private quiet(): boolean {
    return QUIET.includes(this.drill);
  }
  /** The army goes for her. */
  private march(m: Calamity): void {
    if (Math.floor(ARENA.time * 2) === this.broke || m.buried) return;
    this.broke = Math.floor(ARENA.time * 2);
    const foes = Array.from({ length: Z.n }, (_, i) => i).filter(isHusk);
    const idle = SOL.filter((s) => s.alive && s.order.kind !== 'attack');
    // each goes for the one nearest to him
    for (const i of foes) {
      const own = idle.filter((s) => foes.every((k) => far(s, k) >= far(s, i)));
      if (own.length) uAttack(own, Z.id[i]);
    }
  }
}
const far = (s: { x: number; z: number }, i: number): number => (Z.x[i] - s.x) ** 2 + (Z.z[i] - s.z) ** 2;
