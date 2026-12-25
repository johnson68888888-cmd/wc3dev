// The horde's four helpers on the legion page. Each round only sets the match state the button is named after: the
// clip follows from it exactly as in a battle.
import { freshHorde } from '../ai/faction-state.ts';
import type { Retainer } from '../ai/horde-industry-state.ts';
import { horde } from '../ai/horde-state.ts';
import { type Building, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { DUTY } from '../data/duty.ts';
import { FACTION } from '../data/factions.ts';
import { HELPERS, type Helper } from '../data/horde-industry.ts';
import { G } from '../sim/game-state.ts';
import { uHalt } from '../units/unit-orders.ts';
import { uClear, uSpawn } from '../units/units.ts';
import { cellIdx } from '../world/grid.ts';
import { zStatusAdd } from '../zombies/status.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { Z, zClear, zId, zIndex, zSpawn } from '../zombies/zombies.ts';
import { type Drill, SPOT } from './drill-fixture.ts';

/** Seconds of each round. */
const ROUNDS = {
  待机: 9,
  潜行: 9,
  移动: 9,
  疾跑: 5,
  施工: 9,
  装卸: 7,
  负重移动: 9,
  攻击: 8,
  回防: 7,
  死亡: 4.6,
};
type Round = keyof typeof ROUNDS;
const MOVES: Readonly<Record<Helper, readonly Round[]>> = {
  H01: ['待机', '移动', '施工', '攻击', '死亡'],
  H02: ['待机', '移动', '装卸', '负重移动', '攻击', '死亡'],
  H03: ['待机', '潜行', '疾跑', '攻击', '死亡'],
  H04: ['待机', '移动', '回防', '攻击', '死亡'],
};
const TOUGH = 1e6;
/** Share of its pace a creeping scout keeps: about its sneak's own 1.5 m/s. */
const CREEP = 0.33;
/** Corners of a walk that also shows the turns, from SPOT. */
const SQUARE = [
  [6, 0],
  [6, 4.2],
  [-2.4, 4.2],
  [0, 0],
];

class DutyDrill implements Drill {
  readonly name: string;
  readonly shelf = '后勤';
  readonly moves: Drill['moves'];
  readonly view: Drill['view'];
  private readonly job: Helper;
  private post: Building | undefined;
  private site: Building | undefined;
  private round: Round = '待机';
  private began = 0;

  constructor(job: Helper) {
    const h = DUTY[job].height;
    this.job = job;
    this.name = HELPERS[job].name;
    this.moves = MOVES[job].map((name) => ({ name, seconds: ROUNDS[name] }));
    this.view = [4 + h * 1.7, h * 0.5, 0.75, 0.2, 0];
  }
  enter(): void {
    this.site = undefined;
    // a commander that gives no orders of its own
    G.factions[FACTION.horde].horde = freshHorde(false);
    this.post = placeBuilding('pool', SPOT.x - 9, SPOT.z - 9, true);
    this.post.seen = true;
  }
  play(k: number): void {
    zClear();
    uClear();
    if (this.site?.alive) bDestroy(this.site, true);
    this.site = undefined;
    this.round = MOVES[this.job][k];
    this.began = G.time;
    const at = this.hire();
    this.set(at);
    zIndex();
  }
  /** One helper standing on SPOT, sent nowhere. */
  private hire(): Retainer {
    const { industry } = horde() ?? {};
    if (!industry || !this.post) throw Error('Enter the drill first');
    const row = zSpawn(HELPERS[this.job].type, SPOT.x, SPOT.z, true);
    Z.hp[row] = Z.mhp[row] = TOUGH;
    Z.yaw[row] = Z.pyaw[row] = Math.PI / 2;
    Z.duty[row] = 1;
    const goal = cellIdx(SPOT.x, SPOT.z);
    const at = { id: zId(row), job: this.job, home: this.post.id, goal, loaded: false, path: [], index: 0 };
    industry.builder = -1;
    industry.helpers = [at];
    return at;
  }
  private set(at: Retainer): void {
    const { round } = this;
    at.loaded = round === '负重移动';
    if (round === '潜行') zStatusAdd(0, 'slow', TOUGH, CREEP);
    if (round === '潜行' || round === '疾跑' || round.endsWith('移动'))
      at.path = SQUARE.map(([x, z]) => [SPOT.x + x, SPOT.z + z]);
    if (round === '攻击') {
      const man = uSpawn('guardsman', SPOT.x + 1.6, SPOT.z - 1.1);
      man.hp = TOUGH;
      man.ai = false;
      uHalt([man], 'hold');
    }
    if (round === '施工' || round === '回防') this.build(round === '回防');
  }
  private build(struck: boolean): void {
    const site = placeBuilding('D03', SPOT.x + 2.6, SPOT.z, struck, FACTION.horde);
    const industry = horde()?.industry;
    if (struck) site.hitT = G.time;
    else if (industry) industry.builder = site.id;
    this.site = site;
  }
  focus(): { x: number; z: number } {
    return { x: Z.x[0], z: Z.z[0] };
  }
  step(): void {
    const age = G.time - this.began;
    const at = horde()?.industry.helpers[0];
    if (this.round === '装卸' && at) at.loaded = age > 0.8 && age < 4;
    if (this.round === '死亡' && age > 0.7) zDamage(0, TOUGH * 9, 'chaos');
  }
}
export const dutyDrills = (): Drill[] => (Object.keys(HELPERS) as Helper[]).map((job) => new DutyDrill(job));
