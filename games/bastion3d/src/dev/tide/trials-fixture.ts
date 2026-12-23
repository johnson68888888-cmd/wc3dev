// The rounds of the lab's coast: who stands where and which move starts. Everything after that is the match's own work.
import { COURT_KEY } from '../../data/court-wild.ts';
import { COURT, type CourtId } from '../../data/tide.ts';
import type { UnitKey } from '../../data/units.ts';
import { ZTYPE } from '../../data/zombies.ts';
import { HUMAN } from '../../sim/faction.ts';
import { G } from '../../sim/game-state.ts';
import { join, type Member, type Move, TIDES } from '../../tide/court.ts';
import { spawnRival } from '../../tide/rival.ts';
import { begin } from '../../tide/step.ts';
import { shoveSoldier } from '../../units/ailments.ts';
import { CRACKED } from '../../units/guest.ts';
import { uAttack, uOrder } from '../../units/unit-orders.ts';
import { SOL, uDamage, uSpawn } from '../../units/units.ts';
import { Z, zIndex, zSpawn } from '../../zombies/zombies.ts';
import { LEAD, type RoundKey, type Target } from './rounds.ts';
import { emptyShore, SHORE } from './shore-fixture.ts';
import { put, targets, woundedTroop } from './targets-fixture.ts';

const EAST = Math.PI / 2;
function enlist(id: CourtId, x: number, z: number, yaw = EAST): Member {
  const s = uSpawn(COURT_KEY[id], x, z, HUMAN);
  s.yaw = s.pyaw = yaw;
  return join(s, id);
}
/** What one round still has to do, by the second at which it does it. */
type Cue = readonly [at: number, act: () => void];
export class Trial {
  actor: Member | undefined;
  private cues: Cue[] = [];
  private from = 0;
  private fight = false;
  /** A battle that one side has won. */
  get decided(): boolean {
    if (!this.fight || this.cues.length || G.time - this.from < 6) return false;
    const men = SOL.some((s) => s.alive && s.f === HUMAN);
    return !men || (this.actor ? !this.actor.s.alive : !Z.n);
  }
  /** The horde comes for the men instead of the far-off command centre. */
  private herd = false;

  private clear(): void {
    emptyShore();
    CRACKED.clear();
    this.herd = this.fight = false;
    this.cues = [];
    this.from = G.time;
    this.actor = undefined;
  }
  step(): void {
    if (this.herd) drive();
    while (this.cues.length && G.time - this.from >= this.cues[0][0]) this.cues.shift()?.[1]();
  }

  /** One fighter, one move. */
  play(id: CourtId, key: RoundKey, target: Target): void {
    this.clear();
    TIDES.only = 'none';
    const m = enlist(id, SHORE.x, SHORE.z);
    this.actor = m;
    if (key === 'idle') return;
    if (key === 'walk') this.cues = this.pacing(m);
    else if (key === 'hurt')
      this.cues = [0.8, 1.9, 3].map((t) => [t, () => uDamage(m.s, 24, 'normal', -1, true)] as const);
    else if (key === 'death') this.cues = [[0.9, () => uDamage(m.s, 1e6, 'normal', -1, true)]];
    else if (key === 'passive') this.passive(m);
    else this.move(m, key, target);
    zIndex();
  }
  private pacing(m: Member): Cue[] {
    const go = (dx: number, dz: number) => () => uOrder([m.s], 'move', SHORE.x + dx, SHORE.z + dz);
    return [
      [0.3, go(13, 0)],
      [6, go(2, 6)],
      [9.6, go(0, 0)],
    ];
  }
  private move(m: Member, key: Move, target: Target): void {
    const { blow, skills } = COURT[m.id];
    if (key === 'mend') {
      woundedTroop();
      this.cues = [[LEAD, () => begin(m, 'mend', 0, SHORE.x + 5, SHORE.z)]];
      return;
    }
    if (key === 'blow') {
      // it walks up from out of reach and strikes on its own
      const id = targets(target, blow.range + 3.5);
      TIDES.only = 'blow';
      this.cues = [[0.2, () => uAttack([m.s], id)]];
      return;
    }
    const act = skills[key];
    const id = targets(target, Math.min(act.range * 0.72, key === 'depths' ? 16 : 9.5));
    this.herd = key === 'veil' || target === 'walk' || target === 'press';
    if (key === 'veil') for (let k = 0; k < 9; k++) put(6 + (k % 3), k * 1.1 - 4.4, false, 700);
    this.cues = [[LEAD, () => begin(m, key, id, ...this.aim(id))]];
    if (key === 'veil') this.cues.push([5.4, () => uDamage(m.s, 6000, 'normal', -1, true)]);
  }
  private aim(id: number): [number, number] {
    for (let i = 0; i < Z.id.length; i++) if (Z.id[i] === id) return [Z.x[i], Z.z[i]];
    return [SHORE.x + 5, SHORE.z];
  }
  private passive(m: Member): void {
    if (m.id === 'QE') {
      const id = targets('one', 9);
      TIDES.only = 'blow';
      this.cues = [[0.2, () => uAttack([m.s], id)]];
      return;
    }
    const push = () => shoveSoldier(m.s, -1, 0, 3);
    this.cues = [
      [1.4, push],
      [2.2, push],
      [3.2, () => uOrder([m.s], 'move', SHORE.x + 8, SHORE.z)],
      [3.6, push],
    ];
  }

  /** The court with a troop of the player's against wave after wave. */
  battle(): void {
    this.clear();
    this.herd = this.fight = true;
    const { x, z } = SHORE;
    const line: [CourtId, number, number][] = [
      ['T1', 5, -4.5],
      ['T1', 5, 4.5],
      ['C2', 6.5, 0],
      ['C2', 4, 8],
      ['HB', -1, -6],
      ['HB', -1, 6],
      ['JA', 1, -2.5],
      ['JA', 1, 2.5],
      ['PB', -3, -2],
      ['PB', -3, 2],
      ['QE', -5, 0],
    ];
    for (const [id, a, b] of line) enlist(id, x + a, z + b);
    troop('guardsman', 10, x + 7.5, z, 10);
    troop('ranger', 8, x - 2, z, 8);
    this.cues = [
      [0.4, wave(54)],
      [13, wave(66)],
      [27, wave(80)],
    ];
    zIndex();
  }
  /** The empress against the player's men. */
  challenge(): void {
    this.clear();
    this.fight = true;
    const { x, z } = SHORE;
    this.actor = spawnRival(x + 18, z);
    // the men get to close before the leviathan comes
    this.actor.wait.depths = 13;
    this.actor.s.yaw = this.actor.s.pyaw = -EAST;
    troop('guardsman', 24, x + 3, z, 12);
    troop('ranger', 20, x - 1, z, 10);
    this.cues = [
      [
        0.6,
        () =>
          uAttack(
            SOL.filter((s) => s.f === HUMAN),
            this.actor?.proxy ?? 0,
          ),
      ],
    ];
  }
  /** Everyone of the court in a row, facing the viewer. */
  parade(): void {
    this.clear();
    TIDES.only = 'none';
    for (const [id, x, z] of PARADE) enlist(id, x, z, 0);
  }
  empty(): void {
    this.clear();
  }
}
const PARADE: readonly [CourtId, number, number][] = [
  ['T1', -13, -31],
  ['C2', -8.2, -30],
  ['PB', -4.2, -30],
  ['QE', 1, -33],
  ['HB', 6, -30],
  ['JA', 10.5, -31],
];
const wave = (n: number) => () => {
  const { x, z } = SHORE;
  for (let k = 0; k < n; k++) {
    const kind = k % 4 === 1 ? ZTYPE.runner : ZTYPE.walker;
    const i = zSpawn(k % 9 === 4 ? ZTYPE.fat : kind, x + 27 + (k % 8) * 1.3, z - 9 + ((k * 7) % 19));
    Z.hp[i] = Z.mhp[i] *= 2.2;
  }
  zIndex();
  // everyone from where he stands, or they would crowd onto one spot
  for (const s of SOL) if (s.alive) uOrder([s], 'attack', Math.min(s.x + 7, x + 15), s.z);
};
function troop(kind: UnitKey, n: number, x: number, z: number, file: number): void {
  for (let k = 0; k < n; k++) {
    const s = uSpawn(kind, x - Math.floor(k / file) * 1.7, z + ((k % file) - (file - 1) / 2) * 1.7, HUMAN);
    s.yaw = s.pyaw = EAST;
    s.hp = s.def.hp;
  }
}
/** Zombies without a target take the nearest soldier. */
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
