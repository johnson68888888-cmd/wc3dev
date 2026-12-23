// The firing range: which towers stand where, and what is sent against them, dummies or a real horde.
import { isForm } from '../../data/sky-boss.ts';
import { CLOSE, FRONT, SKY, type SkyId, type Supply } from '../../data/sky-lab.ts';
import { UNIT, UNIT_IDS, type UnitId } from '../../data/sky-units.ts';
import { isTower, TOWER } from '../../data/sky-war.ts';
import { ZTYPE } from '../../data/zombies.ts';
import { HUMAN } from '../../sim/faction.ts';
import { Bays } from '../../sky/bays.ts';
import type { SkyDrill } from '../../sky/drills.ts';
import { Emperor } from '../../sky/emperor.ts';
import { Fighter } from '../../sky/fighter.ts';
import { clearForge } from '../../sky/forge.ts';
import { TOWERS } from '../../sky/roster.ts';
import { Tower } from '../../sky/tower.ts';
import { WAR } from '../../sky/war.ts';
import type { Plant } from '../../sky/works.ts';
import { YARD, yardStep } from '../../sky/yard.ts';
import { rowOf } from '../../units/foes.ts';
import { addHouse } from '../../units/guest.ts';
import { SOL, uSpawn } from '../../units/units.ts';
import { Z, type ZType, zIndex, zSpawn } from '../../zombies/zombies.ts';
import { dismiss, field, herd, machineOf } from './decoy-fixture.ts';
import { emptyPlain, PLINTH } from './field-fixture.ts';

export const RANGE_AIMS = {
  one: '单体木桩',
  row: '成排木桩',
  pack: '扎堆木桩',
  walk: '移动目标',
  horde: '尸潮',
} as const;
export type RangeAim = keyof typeof RANGE_AIMS;
const DUMMY = 6000;
/** Seconds between two waves. */
const WAVE = 6;
/** Most zombies on the field and how many a wave brings, by the width (m) it comes on over. */
const CROWDS = [
  { wide: 90, most: 420, wave: 150 },
  { wide: 50, most: 170, wave: 90 },
  { wide: 0, most: 170, wave: 34 },
] as const;
/** Share of the emperor's life that a second of the whole fight takes: the lab does not wait for the horde. */
const BLEED = 0.013;
type Place = readonly [x: number, z: number, yaw: number];

export class Range {
  private aim: RangeAim = 'one';
  /** The horde heads for these men and never gets past the towers. */
  private front: Place = [0, 0, 0];
  private wide = 14;
  private far = 14;
  private next = 0;
  private live = false;
  /** Zombies (by id) that only stand there. */
  private readonly held = new Set<number>();

  constructor() {
    addHouse({
      after: (dt) => {
        herd();
        yardStep(dt);
        this.step(dt);
      },
      holds: (i) => this.held.has(Z.id[i]),
      // the hidden soldier of a machine walks and suffers through the machine
      step: (s) => !!machineOf(s),
      firm: (s) => !!machineOf(s),
      take(s, dmg) {
        const f = machineOf(s);
        f?.take(dmg);
        return f ? 0 : dmg;
      },
    });
  }
  clear(): void {
    this.live = false;
    this.held.clear();
    this.hurting = this.lord = undefined;
    this.bleeding = false;
    this.waking = -1;
    this.bays.clear();
    clearForge();
    dismiss();
    emptyPlain();
  }
  /** One tower on the stage against `aim`. */
  solo(id: SkyId, aim: RangeAim): void {
    this.clear();
    if (!isTower(id)) return;
    TOWERS.push(new Tower(id, PLINTH.x, PLINTH.z, Math.PI / 2));
    this.start(aim, [PLINTH.x, PLINTH.z, Math.PI / 2], 16, Math.min(TOWER[id].range * 0.72, 17));
  }
  /** One machine on the stage at its drill. */
  drill(id: UnitId, drill: SkyDrill, aim: RangeAim): void {
    this.clear();
    const f = this.enter(id, PLINTH.x, PLINTH.z, Math.PI / 2);
    f.drill = drill;
    if (id === 'U04' && drill !== 'fall' && drill !== 'hurt') this.patient();
    if (['idle', 'walk', 'hurt', 'fall', 'wake', 'turn'].includes(drill)) return;
    const near = UNIT[id].body + (drill === 'blow' ? Math.min(6, UNIT[id].reach + 1.2) : Math.min(7, UNIT[id].cast));
    const far = drill === 'free' && aim === 'horde' ? 10 : near;
    this.start(aim, [PLINTH.x, PLINTH.z, Math.PI / 2], 16, far);
  }
  private enter(id: UnitId, x: number, z: number, yaw: number): Fighter {
    return field(isForm(id) ? new Emperor(id, x, z, yaw) : new Fighter(id, x, z, yaw));
  }
  /** Both forms side by side, or the whole fight: the first against the horde until it becomes the second. */
  bosses(fight: boolean): void {
    this.clear();
    if (!fight) {
      this.pair();
      return;
    }
    this.lord = new Emperor('J2', PLINTH.x, PLINTH.z, Math.PI / 2);
    field(this.lord);
    this.bleeding = true;
    this.start('horde', [PLINTH.x, PLINTH.z, Math.PI / 2], 26, 12);
  }
  private pair(): void {
    for (const id of ['J2', 'J3'] as const) this.enter(id, SKY[id].x, SKY[id].z, 0).drill = 'idle';
  }
  /** He kneels before his shrine until it is started. */
  sleeper(): void {
    this.lord = new Emperor('J2', PLINTH.x + 13, PLINTH.z, Math.PI / 2);
    field(this.lord).drill = 'idle';
    this.lord.sleep();
  }
  rouse(): void {
    if (this.lord?.asleep) this.waking = 1.6;
  }
  /** Seconds until the sleeper stirs, below 0: nobody has called him. */
  private waking = -1;
  private lord: Emperor | undefined;
  private bleeding = false;
  /** Somebody for the healer to mend: a wolf that is never whole for long. */
  private patient(): void {
    const w = field(new Fighter('U03', PLINTH.x + 4.5, PLINTH.z + 4.2, Math.PI / 2));
    w.drill = 'idle';
    this.hurting = w;
  }
  private hurting: Fighter | undefined;
  private readonly bays = new Bays();
  /** All eight, at home, or against the horde. */
  company(fight: boolean): void {
    this.clear();
    this.muster(fight);
    if (fight) this.start('horde', [-2, -4, 0], 62, 16);
  }
  muster(fight = false): void {
    for (const id of UNIT_IDS) {
      const { x, z } = SKY[id];
      const f = field(new Fighter(id, x, z, 0));
      f.drill = fight ? 'free' : 'idle';
    }
    if (!fight) this.pair();
  }
  /** Everything the faction has against everything that comes: halls and plants run, the towers hold the line, the
   *  eight go out before it and the emperor before them. */
  war(works: readonly Plant[], supply: Supply): void {
    this.clear();
    YARD.works.push(...works);
    YARD.supply = supply;
    YARD.bombard = true;
    this.rank(FRONT);
    for (const id of UNIT_IDS) this.enter(id, ...(FRONT[id] ?? [0, 0]), 0);
    this.lord = new Emperor('J2', 0, 7, 0);
    field(this.lord);
    this.bleeding = true;
    this.start('horde', [0, 0, 0], 92, 20);
  }
  private rank(places: typeof CLOSE): void {
    for (const [id, at] of Object.entries(places)) if (isTower(id)) TOWERS.push(new Tower(id, ...at, 0));
  }
  /** A hall or plant at work, with whatever tries it: the fence is crossed, the dome is stoned. */
  yard(works: readonly Plant[], supply: Supply, at: Place): void {
    this.clear();
    YARD.works.push(...works);
    YARD.supply = supply;
    if (works.some((w) => w.m.id === 'P05') && works.length > 2) this.start('horde', at, 22, 3);
    if (works.length > 1 || works[0]?.m.id !== 'P06') return;
    YARD.bombard = true;
    this.start('horde', at, 14, 3);
  }
  /** All ten in two ranks, facing a horde that comes on along the whole line. */
  line(): void {
    this.clear();
    this.rank(CLOSE);
    this.start('horde', [0, -18, 0], 60, 22);
  }
  private start(aim: RangeAim, front: Place, wide: number, far: number): void {
    this.aim = aim;
    this.front = front;
    this.wide = wide;
    this.far = far;
    this.live = true;
    this.next = WAR.time + 0.4;
    if (aim === 'horde' || aim === 'walk') this.lures();
    zIndex();
  }
  /** World point `a` metres ahead of the towers and `b` along their line. */
  private at(a: number, b: number): [number, number] {
    const [x, z, yaw] = this.front;
    return [x + Math.sin(yaw) * a + Math.cos(yaw) * b, z + Math.cos(yaw) * a - Math.sin(yaw) * b];
  }
  private lures(): void {
    const n = Math.max(1, Math.round(this.wide / 17));
    for (let k = 0; k < n; k++) {
      const s = uSpawn('guardsman', ...this.at(-5, ((k + 0.5) / n - 0.5) * this.wide), HUMAN);
      s.hp = 1e7;
      s.yaw = s.pyaw = this.front[2];
    }
  }
  private put(a: number, b: number, still: boolean, hp = DUMMY, type: ZType = ZTYPE.walker): void {
    const i = zSpawn(type, ...this.at(a, b));
    if (still) this.held.add(Z.id[i]);
    if (hp) Z.hp[i] = Z.mhp[i] = hp;
    Z.yaw[i] = this.front[2] + Math.PI;
  }
  private step(dt: number): void {
    if (this.waking >= 0) {
      this.waking -= dt;
      if (this.waking < 0) this.lord?.rouse();
    }
    this.bays.step(YARD.works);
    const w = this.hurting;
    if (w && w.hp > UNIT.U03.hp * 0.93) w.hp = UNIT.U03.hp * 0.3;
    if (this.bleeding) this.lord?.take(this.lord.def.hp * BLEED * dt);
    if (!this.live) return;
    drive();
    const up = [...this.held].some((id) => rowOf(id) >= 0);
    if (up || WAR.time < this.next) return;
    this.next = WAR.time + WAVE;
    SEND[this.aim](this.far, (a, b, still, hp, type) => this.put(a, b, still, hp, type), this.wide);
  }
}
type Put = (a: number, b: number, still: boolean, hp?: number, type?: ZType) => void;
const HORDE = [ZTYPE.walker, ZTYPE.walker, ZTYPE.runner, ZTYPE.walker, ZTYPE.fat];
/** What each aim sends, `far` metres ahead over `wide` metres. */
const SEND: Record<RangeAim, (far: number, put: Put, wide: number) => void> = {
  one: (far, put) => put(far, 0, true),
  row(far, put) {
    for (let k = 0; k < 7; k++) put(far - 6 + k * 2.4, (k % 2) * 0.5 - 0.25, true);
  },
  pack(far, put) {
    for (let k = 0; k < 18; k++) {
      const [t, d] = [k * 2.4, k ? 1 + Math.sqrt(k) * 1.05 : 0];
      put(far + Math.cos(t) * d, Math.sin(t) * d, true, DUMMY, k % 6 ? ZTYPE.walker : ZTYPE.fat);
    }
  },
  walk(far, put) {
    for (let k = 0; k < 6; k++) put(far + 12, (k - 2.5) * 2.4, false, 900);
  },
  horde(far, put, wide) {
    const { most, wave } = CROWDS.find((c) => wide > c.wide) ?? CROWDS[2];
    const n = Math.min(most - Z.n, wave);
    for (let k = 0; k < n; k++) {
      const b = (((k * 0.618) % 1) - 0.5) * wide;
      put(far + 16 + (k % 9) * 1.5, b, false, 0, HORDE[k % 5]);
    }
  },
};
/** Zombies without a target take the nearest man. */
function drive(): void {
  for (let i = 0; i < Z.n; i++) {
    if (Z.tgt[i] >= 0) continue;
    let near = 1e9;
    for (const [k, s] of SOL.entries()) {
      const d = (s.x - Z.x[i]) ** 2 + (s.z - Z.z[i]) ** 2;
      if (!s.alive || d >= near) continue;
      near = d;
      Z.tgt[i] = k;
    }
  }
}
