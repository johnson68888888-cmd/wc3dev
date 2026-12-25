// One piece of an army by itself on the lab page of its side: a building at each level, going up, damaged and firing; a
// soldier or a common zombie standing, walking and striking.
import { type Building, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { setLevel } from '../buildings/upgrade.ts';
import { BDEF, type BuildingKey } from '../data/buildings.ts';
import type { Paraded, ParadeRow } from '../data/parade.ts';
import { UDEF, type UnitKey } from '../data/units.ts';
import { UPG } from '../data/upgrades.ts';
import { ZTYPE } from '../data/zombies.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { uHalt } from '../units/unit-orders.ts';
import { type Soldier, UNIT_KEYS, uClear, uSpawn } from '../units/units.ts';
import { Z, zClear, zIndex, zSpawn } from '../zombies/zombies.ts';
import { type Drill, SPOT } from './drill-fixture.ts';
import { alone, rise } from './parade-fixture.ts';

const LEVELS = ['一级', '二级', '三级'];
const TOUGH = 1e6;
const RAISING = 7;
type Act = '展示' | '施工' | '受损' | '开火' | '出训';

function crew(b: Building): void {
  b.garN = b.st.garrison ?? 0;
  for (let i = 0; i < b.garN; i++) {
    b.garU[i] = UNIT_KEYS.indexOf('ranger');
    b.garHp[i] = UDEF.ranger.hp;
  }
}
function train(b: Building): void {
  b.queue.push('ranger', 'ranger');
  b.qt = UDEF.ranger.bt - 1.2;
}
/** They stand where they are, whatever strikes them. */
function dummies(): void {
  Z.hp.fill(TOUGH, 0, Z.n);
  Z.mhp.fill(TOUGH, 0, Z.n);
  Z.stun.fill(60, 0, Z.n);
  Z.stunFull.fill(60, 0, Z.n);
}
/** Somebody to shoot at, `far` metres to the east, who neither falls nor strikes back. */
function targets(b: Building, far: number): void {
  if (b.f === HUMAN) {
    for (let k = 0; k < 9; k++) zSpawn(ZTYPE.walker, SPOT.x + far + (k % 3), SPOT.z + 2 * Math.floor(k / 3) - 2, true);
    dummies();
    return;
  }
  const men = [-1.6, 0, 1.6].map((dz) => uSpawn('guardsman', SPOT.x + far, SPOT.z + dz));
  uHalt(men, 'hold');
  for (const s of men) {
    s.ai = false;
    s.hp = TOUGH;
    s.yaw = s.pyaw = -Math.PI / 2;
  }
}
interface Round {
  name: string;
  act: Act;
  seconds: number;
  level: number;
  out?: number;
}
const LOOK = 60;
/** How far the building shoots at its best. */
const reach = (key: BuildingKey): number =>
  [...(UPG[key] ?? []), BDEF[key]].reduce((far, d) => Math.max(far, 'range' in d ? (d.range ?? 0) : 0), 0);
/** Where its targets stand. */
const aimed = (key: BuildingKey): number => {
  const { minRange: least = 0 } = BDEF[key] as { minRange?: number };
  return Math.max(least + 2, Math.min(9, reach(key) * 0.55));
};
function buildingRounds(key: BuildingKey): Round[] {
  const levels = 1 + (UPG[key]?.length ?? 0);
  const rounds: Round[] = Array.from({ length: levels }, (_, i) => ({
    name: levels > 1 ? LEVELS[i] : '展示',
    act: '展示',
    seconds: LOOK,
    level: i + 1,
  }));
  rounds.push({ name: '施工', act: '施工', seconds: RAISING + 1.5, level: 1 });
  rounds.push({ name: '受损', act: '受损', seconds: LOOK, level: levels });
  if (reach(key)) rounds.push({ name: '开火', act: '开火', seconds: 12, level: levels, out: aimed(key) * 1.2 + 12 });
  if (key === 'barracks') rounds.push({ name: '出训', act: '出训', seconds: 12, level: 1 });
  return rounds;
}
class BuildingDrill implements Drill {
  readonly name: string;
  readonly moves: readonly Round[];
  readonly view: Drill['view'];
  private readonly key: BuildingKey;
  private made: Building[] = [];
  private now: Round;
  private began = 0;

  constructor(key: BuildingKey) {
    const def: { name: string; w: number; h?: number } = BDEF[key];
    const high = def.h ?? 3;
    this.key = key;
    this.name = def.name;
    this.moves = buildingRounds(key);
    this.now = this.moves[0];
    this.view = [Math.max(def.w * 1.9, high * 2.3) + 4, high * 0.42, 0.45, 0.34, 0];
  }
  enter(): void {
    this.made = [];
  }
  play(k: number): void {
    const { key } = this;
    this.now = this.moves[k];
    this.began = G.time;
    zClear();
    uClear();
    for (const b of this.made) if (b.alive) bDestroy(b, true);
    const raised = this.now.act !== '施工';
    const row = BDEF[key].w === 1 ? [-2, -1, 0, 1, 2] : [0];
    this.made = row.map((dx) => placeBuilding(key, SPOT.x + dx, SPOT.z, raised));
    for (const b of this.made) this.set(b);
    zIndex();
  }
  private set(b: Building): void {
    const { act, level } = this.now;
    alone(b);
    if (level > 1) setLevel(b, level);
    if (act !== '施工') crew(b);
    if (act === '受损') b.hp = b.mhp * 0.3;
    if (act === '开火') targets(b, aimed(this.key));
    if (act === '出训') train(b);
  }
  step(): void {
    if (this.now.act !== '施工') return;
    for (const b of this.made) if (!b.done) b.prog = Math.min(0.98, (G.time - this.began) / RAISING);
  }
}

const ROUND = [
  [5, 0],
  [5, 4],
  [-3, 4],
  [0, 0],
] as const;
function march(s: Soldier): void {
  for (const [n, [x, z]] of ROUND.entries())
    command({ t: 'order', ids: [s.id], kind: 'move', x: SPOT.x + x, z: SPOT.z + z, ...(n ? { queued: true } : {}) });
}
function spar(far: number): void {
  for (const dz of [-1.2, 0, 1.2]) zSpawn(ZTYPE.walker, SPOT.x + far, SPOT.z + dz, true);
  dummies();
}
function soldierDrill(unit: UnitKey): Drill {
  const def = UDEF[unit];
  return {
    name: def.name,
    moves: [
      { name: '待机', seconds: 12 },
      { name: '行走', seconds: 9 },
      { name: '攻击', seconds: 9 },
    ],
    view: [7, 1, 0.6, 0.28, 1],
    enter() {},
    play(k) {
      zClear();
      uClear();
      const s = uSpawn(unit, SPOT.x, SPOT.z);
      s.yaw = s.pyaw = k ? Math.PI / 2 : 0.5;
      s.ai = false;
      uHalt([s], 'hold');
      if (k === 1) march(s);
      if (k === 2) {
        spar(def.range > 3 ? Math.min(9, def.range * 0.7) : 1.3);
      }
      zIndex();
    },
  };
}
/** Walks up to a line of guardsmen and does to them what it does in a match. */
function deadDrill(p: Extract<Paraded, { enemy: string }>): Drill {
  const big = p.enemy === 'boss' || p.rank === 'father';
  return {
    name: p.name,
    moves: [
      { name: '待机', seconds: 12 },
      { name: '进攻', seconds: big ? 18 : 10 },
    ],
    view: [
      p.rank === 'father' ? 25 : big ? 19 : 8,
      p.rank === 'father' ? 4 : big ? 2.6 : 1.1,
      0.6,
      0.28,
      big ? 3 : 1.5,
    ],
    enter() {},
    play(k) {
      zClear();
      uClear();
      const row = rise(p, SPOT.x, SPOT.z, !!k);
      Z.yaw[row] = Z.pyaw[row] = k ? Math.PI / 2 : 0.5;
      if (k) {
        const men = [-3, -1.5, 0, 1.5, 3].map((dz) => uSpawn('guardsman', SPOT.x + (big ? 9 : 5), SPOT.z + dz));
        uHalt(men, 'hold');
        for (const s of men) {
          s.yaw = s.pyaw = -Math.PI / 2;
          s.hp = big ? s.hp : TOUGH;
        }
      }
      zIndex();
    },
  };
}
/** Whoever of `zone` has no page of moves of its own yet. */
export const postDrills = (zone: ParadeRow): Drill[] => {
  const seen = new Set<BuildingKey>();
  return zone.posts.flatMap((p): Drill[] => {
    if ('building' in p) {
      if (seen.has(p.building)) return [];
      seen.add(p.building);
      return [new BuildingDrill(p.building)];
    }
    if ('unit' in p) return UDEF[p.unit].hero ? [] : [soldierDrill(p.unit)];
    return 'enemy' in p ? [deadDrill(p)] : [];
  });
};
