// One of the crowd on the lab page of its side: standing, going for a line of guardsmen, and what only its kind does.
import { BOSS, bossEnrage, bossPlay, bossReset, bossSpawned } from '../boss/boss-state.ts';
import { type Building, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import type { Paraded } from '../data/parade.ts';
import { BOSS_DEF, BOSS_PHASE, ZTYPE } from '../data/zombies.ts';
import { G } from '../sim/game-state.ts';
import { uHalt } from '../units/unit-orders.ts';
import { uClear, uSpawn } from '../units/units.ts';
import { zKill } from '../zombies/zombie-damage.ts';
import { Z, zClear, zIndex, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { type Drill, SPOT } from './drill-fixture.ts';
import { rise } from './parade-fixture.ts';

const TOUGH = 1e6;
/** What stands in its way: a house to ram, the dead to raise, or men, nearer to one about to burst. */
function meet(act: string | undefined, p: Dead, id: number): Building | undefined {
  if (act === '撞墙') return placeBuilding('house', SPOT.x + 5, SPOT.z, true);
  if (act === '复活') fallen(id);
  else if (p.enemy === 'boss') king(act, zRowOf(id, -1));
  else line(act ? 1.9 : p.rank === 'father' ? 9 : 5);
  return undefined;
}

const KING_ROUNDS = [
  { name: '重击与余震', seconds: 2.85 },
  { name: '裂地冲锋', seconds: 3.3 },
  { name: '召唤暗夜精锐', seconds: 4.2 },
  { name: '死亡新星', seconds: 3.8 },
];
/** Real phase AI: start within arm's reach for the slam, outside it for the rush. */
function king(act: string | undefined, row: number): void {
  bossSpawned();
  line(act === '裂地冲锋' ? BOSS_PHASE.chargeMin + 1 : BOSS_DEF.reach);
  if (act === '召唤暗夜精锐') {
    Z.hp[row] = Z.mhp[row] * BOSS_PHASE.p2Hp;
    return;
  }
  bossEnrage();
  if (!act) return;
  bossPlay('walk');
  BOSS.novaCd = act === '死亡新星' ? 0 : BOSS_PHASE.novaCd;
  // Let both the horde controller and the campaign king select the nova before another arm swing.
  if (act === '死亡新星') BOSS.atkCd = BOSS_DEF.roarDur;
}
type Dead = Extract<Paraded, { enemy: string }>;
/** The third move of those who have something of their own to show. */
const OWN: Readonly<Partial<Record<NonNullable<Dead['rank']>, string>>> = {
  bloat: '自爆',
  breaker: '自爆',
  witch: '复活',
  ram: '撞墙',
};
/** Seconds before the burst, and before the witch calls. */
const FUSE = 0.8;

/** Guardsmen who neither move nor fall, `far` metres to the east and away from the camera. */
function line(far: number): void {
  const men = [-3, -1.5, 0].map((dz) => uSpawn('guardsman', SPOT.x + far, SPOT.z + dz));
  uHalt(men, 'hold');
  for (const s of men) {
    s.yaw = s.pyaw = -Math.PI / 2;
    s.hp = TOUGH;
  }
}
/** Three who have just fallen round the witch, who is about to call. */
function fallen(witch: number): void {
  for (const [dx, dz] of [
    [2.2, -1.2],
    [2.8, 0.9],
    [1, 2.2],
  ])
    zKill(zSpawn(ZTYPE.walker, SPOT.x + dx, SPOT.z + dz, true));
  Z.cast[zRowOf(witch, -1)] = FUSE;
}
function viewOf(p: Dead): Drill['view'] {
  if (p.rank === 'father') return [25, 4, 0.6, 0.28, 3];
  return p.enemy === 'boss' ? [19, 2.6, 0.6, 0.28, 3] : [9.5, 1.1, 0.35, 0.3, 2.2];
}
export function deadDrill(p: Dead): Drill {
  const big = p.enemy === 'boss' || p.rank === 'father';
  const own = p.rank && OWN[p.rank];
  let id = 0;
  let fuse = 0;
  let wall: Building | undefined;
  return {
    name: p.name,
    moves: [
      { name: '待机', seconds: 12 },
      { name: '进攻', seconds: big ? 18 : 10 },
      ...(p.enemy === 'boss' ? KING_ROUNDS : []),
      ...(own ? [{ name: own, seconds: own === '撞墙' ? 9 : 4 }] : []),
    ],
    view: viewOf(p),
    enter() {
      wall = undefined;
    },
    play(k) {
      zClear();
      uClear();
      if (wall?.alive) bDestroy(wall);
      const act = p.enemy === 'boss' ? KING_ROUNDS[k - 2]?.name : k === 2 ? own : undefined;
      if (p.enemy === 'boss') bossReset();
      const row = rise(p, SPOT.x, SPOT.z, !!k);
      Z.yaw[row] = Z.pyaw[row] = k ? Math.PI / 2 : 0.5;
      id = Z.id[row];
      fuse = act === '自爆' ? G.time + FUSE : Number.POSITIVE_INFINITY;
      wall = k ? meet(act, p, id) : undefined;
      zIndex();
    },
    step() {
      if (G.time < fuse) return;
      fuse = Number.POSITIVE_INFINITY;
      const row = zRowOf(id, -1);
      if (row >= 0) zKill(row);
    },
  };
}
