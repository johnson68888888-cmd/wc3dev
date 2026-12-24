// The court's proving ground: who stands on the field for each page of the lab, and what is sent against them.
import '../../arcane/step.ts';
import { shoot } from '../../arcane/flight.ts';
import { Lord } from '../../arcane/lord.ts';
import { Mage } from '../../arcane/mage.ts';
import type { MageDrill } from '../../arcane/mage-kit.ts';
import { WELLS } from '../../arcane/marks.ts';
import { REALM } from '../../arcane/realm.ts';
import { MAGES } from '../../arcane/roster.ts';
import { SPIRES, Spire } from '../../arcane/spires.ts';
import { clearCourt, stepCourt } from '../../arcane/step.ts';
import { sheltered } from '../../arcane/weaver.ts';
import { ARCHMAGES, COURT_RANKS, isLord, isMage, KIN, MAGE_MOVES, type MageId } from '../../data/arcane.ts';
import { ARCANE, type ArcaneId, isSpire, SENTENCE, type SpireId } from '../../data/arcane-lab.ts';
import type { UnitKey } from '../../data/units.ts';
import { ZTYPE } from '../../data/zombies.ts';
import { FLOW_F, HUMAN } from '../../sim/faction.ts';
import { rowOf } from '../../units/foes.ts';
import { addHouse } from '../../units/guest.ts';
import { type Soldier, uSpawn } from '../../units/units.ts';
import { groundY } from '../../world/heights.ts';
import { Z, zIndex, zSpawn } from '../../zombies/zombies.ts';
import { emptyPlain, PLINTH } from '../sky/field-fixture.ts';
import { dismissAll, isStandIn, mageOf, shapeIn, standIn } from './stand-in-fixture.ts';
import { COMERS, type Comer, drive, leadMen, type TrialAim } from './waves-fixture.ts';

const EAST = Math.PI / 2;
const WAVE = 6;
/** Share of the master's life a second of the whole fight costs her beside her real wounds. */
const BLEED = 0.011;
const ARMY: readonly UnitKey[] = ['guardsman', 'guardsman', 'sniper', 'guardsman', 'sniper', 'priest'];
/** The towers' line, behind the army; x, z. */
const LINE: Record<SpireId, readonly [number, number]> = {
  T01: [0, -14],
  T02: [-13, -10],
  T03: [-6.5, -19],
  T04: [-19, -17],
  T05: [13, -10],
  T06: [0, -3.5],
  T07: [8, -20],
};

export class CourtTrial {
  /** The round: everybody's fight, or what one of them practises. */
  private front = { x: PLINTH.x, z: PLINTH.z, yaw: EAST, wide: 14, far: 12 };
  private aim: TrialAim | '' = '';
  private next = 0;
  private bleeding = false;
  private army = false;
  private readonly held = new Set<number>();
  private readonly posts = new Map<Soldier, readonly [number, number]>();
  private readonly wounded = new Set<Soldier>();

  constructor() {
    addHouse({
      after: (dt) => {
        stepCourt(dt);
        standIn();
        this.step(dt);
      },
      holds: (i) => this.held.has(Z.id[i]) || isStandIn(i),
      step: (s) => !!mageOf(s) || this.posts.has(s),
      firm: (s) => !!mageOf(s),
      shape: shapeIn,
      rooted: isStandIn,
      take(s, dmg) {
        const m = mageOf(s);
        m?.take(dmg);
        return m ? 0 : dmg;
      },
      ward: (_f, x, z, dmg) => sheltered(x, z, dmg),
    });
  }
  clear(): void {
    this.aim = '';
    this.bleeding = this.army = false;
    this.held.clear();
    this.posts.clear();
    this.wounded.clear();
    clearCourt();
    dismissAll();
    emptyPlain();
  }
  enter(id: MageId, x: number, z: number, yaw: number, drill: MageDrill = 'free', f = HUMAN): Mage {
    const m = isLord(id) ? new Lord(id, x, z, yaw, f) : new Mage(id, x, z, yaw, f);
    m.drill = drill;
    MAGES.push(m);
    return m;
  }
  /** One of them on the stage at its drill. */
  drill(id: MageId, drill: MageDrill, aim: TrialAim): void {
    this.clear();
    const m = this.enter(id, PLINTH.x, PLINTH.z, EAST, drill);
    if (['idle', 'walk', 'hurt', 'fall', 'turn'].includes(drill)) {
      if (drill === 'turn') m.rest = 0.8;
      return;
    }
    const k = drill === 'free' ? 0 : Number(drill.slice(4));
    const move = MAGE_MOVES[id][k];
    // enough practice for every trick at once
    if (drill !== 'free') m.waits[move.clip] = 0.4;
    if (id === 'U06') this.ward();
    if (id === 'E05R' && move.clip === 'Ultimate') this.scatter();
    if (id === 'U06') return;
    const near = KIN[id].body + Math.min(move.cast * 0.75, move.great ? 11 : 9);
    this.send(aim, PLINTH.x, PLINTH.z, EAST, 16, drill === 'free' && aim === 'horde' ? 12 : Math.max(2.4, near));
  }
  /** Men who are never whole for long. */
  private ward(): void {
    for (let k = 0; k < 6; k++) {
      const s = uSpawn('guardsman', PLINTH.x + 5 + (k % 2) * 2, PLINTH.z - 5 + k * 2, HUMAN);
      s.hp = s.def.hp * 0.35;
      this.posts.set(s, [s.x, s.z]);
      this.wounded.add(s);
    }
  }
  /** Wounded friends far from her, and two of her own. */
  private scatter(): void {
    for (let k = 0; k < 8; k++) {
      const turn = k * 0.785 + 0.3;
      const s = uSpawn(
        k % 3 ? 'guardsman' : 'sniper',
        PLINTH.x + Math.sin(turn) * 16,
        PLINTH.z + Math.cos(turn) * 16,
        HUMAN,
      );
      s.hp = s.def.hp * 0.3;
      this.posts.set(s, [s.x, s.z]);
    }
    for (const [k, id] of (['U05', 'E01S'] as const).entries()) {
      const m = this.enter(id, PLINTH.x - 13, PLINTH.z + (k ? 9 : -9), EAST, 'idle');
      m.hp = m.whole * 0.3;
    }
  }
  /** What the high tower lives on stands round it, and it has all it needs for its first sentence. */
  private sentence(x: number, z: number): void {
    for (const [k, a] of [
      ['T01', -9],
      ['T04', -13],
      ['T03', 13],
    ] as const)
      SPIRES.push(new Spire(k, x - (k === 'T01' ? 9 : 2), z + (k === 'T01' ? 0 : a), EAST, HUMAN));
    for (const w of WELLS) w.fed = SENTENCE.needs;
  }
  tower(id: SpireId, aim: TrialAim): void {
    this.clear();
    const { x, z } = PLINTH;
    SPIRES.push(new Spire(id, x, z, EAST, HUMAN));
    if (id === 'T01') this.relay(x, z, EAST);
    if (id === 'T07') this.sentence(x, z);
    this.send(id === 'T06' ? 'volley' : id === 'T01' || id === 'T07' ? 'pack' : aim, x, z, EAST, 22, 16);
  }
  private relay(x: number, z: number, yaw: number): void {
    for (const [id, a, b] of [
      ['T04', 2, -12],
      ['T03', 0, 12],
      ['T02', 9, 2],
    ] as const)
      SPIRES.push(new Spire(id, x + a, z + b, yaw, HUMAN));
  }
  /** Ice hands on to thunder and to fire, inside the spring's ground, and the master counts. */
  relayDrill(): void {
    this.clear();
    const { x, z } = PLINTH;
    SPIRES.push(new Spire('T01', x, z, EAST, HUMAN));
    this.relay(x, z, EAST);
    SPIRES.push(new Spire('T07', x - 9, z + 6, EAST, HUMAN));
    const m = this.enter('S03A', x + 4, z - 5, EAST, 'idle');
    m.lights = 2;
    this.send('pack', x, z, EAST, 22, 17);
  }
  /** The whole fight: she and four guards against what comes, through all three forms. */
  lordFight(hostile: boolean): void {
    this.clear();
    const f = hostile ? FLOW_F : HUMAN;
    const { x, z } = PLINTH;
    this.enter('F1', x, z, EAST, 'free', f);
    for (const [id, a, b] of [
      ['U03', 0, -6],
      ['U02', 0, 6],
      ['U03', -2, 9],
      ['U01', -2, -9],
    ] as const)
      this.enter(id, x + a, z + b, EAST, 'free', f);
    this.bleeding = true;
    if (hostile) this.march(x + 34, z, 46);
    else this.send('horde', x, z, EAST, 34, 18);
  }
  /** Everybody of one zone in a row. */
  muster(ids: readonly ArcaneId[]): void {
    this.clear();
    for (const id of ids) {
      const { x, z } = ARCANE[id];
      if (isMage(id)) this.enter(id, x, z, 0, 'idle');
      else if (isSpire(id)) SPIRES.push(new Spire(id, x, z, 0, HUMAN));
    }
  }
  /** All of the court, with the towers and an army of men, against the horde. */
  war(): void {
    this.clear();
    for (const [id, [x, z]] of Object.entries(LINE)) SPIRES.push(new Spire(id as SpireId, x, z, 0, HUMAN));
    this.enter('F1', 0, 6, 0);
    for (const [k, id] of ARCHMAGES.entries()) this.enter(id, (k - 2) * 7, 3, 0);
    for (let k = 0; k < 18; k++) this.enter(COURT_RANKS[k % 6], (k - 8.5) * 2.6, k % 6 === 4 ? 6 : 0.5, 0);
    for (let k = 0; k < 24; k++) uSpawn(ARMY[k % 6], (k - 11.5) * 2.2, 7.5 + (k % 2), HUMAN);
    this.bleeding = true;
    this.send('horde', 0, 0, 0, 70, 24);
  }
  /** The wild court holds its ground against men. */
  wild(): void {
    this.clear();
    this.enter('F1', 0, -8, 0, 'free', FLOW_F);
    for (const [k, id] of ARCHMAGES.entries()) this.enter(id, (k - 2) * 6, -4, 0, 'free', FLOW_F);
    for (let k = 0; k < 12; k++) this.enter(COURT_RANKS[k % 6], (k - 5.5) * 3, 0, 0, 'free', FLOW_F);
    this.bleeding = true;
    this.march(0, 34, 72);
  }
  private march(x: number, z: number, n: number): void {
    this.army = true;
    const side = x > z - PLINTH.z ? 1 : 0;
    for (let k = 0; k < n; k++) {
      const [a, b] = [Math.floor(k / 12) * 1.8, ((k % 12) - 5.5) * 2];
      uSpawn(ARMY[k % 6], x + (side ? a : b), z + (side ? b : a), HUMAN);
    }
    uSpawn('hero', x, z, HUMAN);
  }
  private send(aim: TrialAim, x: number, z: number, yaw: number, wide: number, far: number): void {
    this.aim = aim;
    this.front = { x, z, yaw, wide, far };
    this.next = REALM.time + 0.2;
    if (aim !== 'horde' && aim !== 'walk') return;
    for (let k = 0; k < Math.max(1, wide / 17); k++) {
      const s = uSpawn('guardsman', ...this.at(-7, (k + 0.5) * 17 - wide / 2), HUMAN);
      s.hp = 1e7;
      this.posts.set(s, [s.x, s.z]);
    }
  }
  private at(a: number, b: number): [number, number] {
    const { x, z, yaw } = this.front;
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    return [x + s * a + c * b, z + c * a - s * b];
  }
  private put({ a, b, still, hp, fat }: Comer): void {
    const i = zSpawn(fat ? ZTYPE.fat : ZTYPE.walker, ...this.at(a, b));
    if (still) this.held.add(Z.id[i]);
    if (hp) Z.hp[i] = Z.mhp[i] = hp;
    Z.yaw[i] = this.front.yaw + Math.PI;
  }
  /** Men on a post stay there; the mended are hurt anew. */
  private keep(): void {
    for (const [s, [x, z]] of this.posts) if (this.wounded.has(s) || s.hp > 1e6) Object.assign(s, { x, z });
    for (const s of this.wounded) if (s.hp > s.def.hp * 0.97) s.hp = s.def.hp * 0.3;
  }
  private step(dt: number): void {
    const [lord] = MAGES;
    if (this.bleeding && lord && isLord(lord.id)) lord.take(lord.whole * BLEED * dt);
    this.keep();
    if (this.army) leadMen();
    if (!this.aim) return;
    drive();
    if (this.aim === 'volley' && Math.floor(REALM.time * 5) !== Math.floor((REALM.time - dt) * 5)) this.stone();
    if ([...this.held].some((id) => rowOf(id) >= 0) || REALM.time < this.next) return;
    this.next = REALM.time + WAVE;
    this.held.clear();
    for (const c of COMERS[this.aim](this.front.far, this.front.wide)) this.put(c);
    zIndex();
  }
  /** One stone of the enemy's engines, aimed at the stage. */
  private stone(): void {
    const k = Math.floor(REALM.time * 5);
    const [x, z] = this.at(34, ((k * 0.618) % 1) * 24 - 12);
    const [tx, tz] = this.at((k * 0.37) % 1, ((k * 0.77) % 1) * 5 - 2.5);
    const hand = { by: { f: FLOW_F, who: 0, key: 0, atk: 'siege' as const }, cast: 0 };
    shoot('boulder', hand, [x, groundY(x, z) + 2, z], [tx, groundY(tx, tz) + 1.4, tz], {
      speed: 19,
      dmg: 40,
      splash: 1.2,
      arc: 4,
    });
  }
}
