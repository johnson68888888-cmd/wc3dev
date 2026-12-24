// The master's own magic: the black sun spares its two lanes, cards wait for a step and change places with her, and who
// she was only follows.
import { beforeEach, describe, expect, it } from 'vitest';
import { MAGE_MOVES } from '../data/arcane.ts';
import { BLACK_SUN, inLane, MOMENT, WRECK } from '../data/arcane-lord.ts';
import { ZTYPE } from '../data/zombies.ts';
import { CourtTrial } from '../dev/arcane/trial-fixture.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { simStep } from '../sim/sim.ts';
import { WAR } from '../sky/war.ts';
import { foe } from '../units/foes.ts';
import { Z, zIndex, zSpawn } from '../zombies/zombies.ts';
import { REALM } from './realm.ts';
import { TRIOS } from './trio.ts';

const DT = 1 / 30;
let made: CourtTrial | undefined;
let trial: CourtTrial;
const run = (seconds: number, watch: () => void = () => {}): void => {
  for (let t = 0; t < seconds; t += DT) {
    simStep(DT);
    watch();
  }
};
const dummy = (x: number, z: number, hp = 1e5): number => {
  const i = zSpawn(ZTYPE.walker, x, z);
  Z.hp[i] = Z.mhp[i] = hp;
  zIndex();
  return Z.id[i];
};
beforeEach(() => {
  freshGame(true, 'off');
  made ??= new CourtTrial();
  trial = made;
  trial.clear();
});
describe('the black sun', () => {
  it('spares whoever stands in a lane and nobody beside it', () => {
    const m = trial.enter('S07', 0, 0, 0, 'idle');
    const at = (x: number) => dummy(x, 10);
    const [mid, lane, other, out] = [at(0), at(BLACK_SUN.lane), at(-BLACK_SUN.lane), at(11.5)];
    // the crowd she aims at the heart of
    for (const k of [-1, 1]) dummy(k, 10);
    m.mark = mid;
    m.strike(MAGE_MOVES.S07[3]);
    run(3);
    expect(foe(mid)).toBeDefined();
    const life = (key: number): number => Z.hp[Array.from(Z.id).indexOf(key)];
    expect(life(lane)).toBe(1e5);
    expect(life(other)).toBe(1e5);
    expect(life(mid)).toBeLessThan(1e5);
    expect(life(out)).toBeLessThan(1e5);
    expect(inLane(BLACK_SUN.lane + BLACK_SUN.half + 0.1)).toBe(false);
    // the cards it leaves strike a second time, and keep to the same lanes
    const once = WAR.dealt;
    run(2.6);
    expect(REALM.signs.filter((s) => s.kind === 'cardshot')).toHaveLength(WRECK.length);
    expect(WAR.dealt).toBeGreaterThan(once);
    expect([life(lane), life(other)]).toEqual([1e5, 1e5]);
  });
  it('does not fall once she is dead', () => {
    const m = trial.enter('S07', 0, 0, 0, 'idle');
    dummy(0, 10);
    m.mark = Z.id[0];
    m.strike(MAGE_MOVES.S07[3]);
    run(1.5);
    m.take(m.whole * 2);
    run(4);
    expect(WAR.dealt).toBe(0);
    expect(REALM.due).toHaveLength(0);
  });
});

describe("the witch's cards", () => {
  it('lie still until somebody steps on one', () => {
    const m = trial.enter('F1', 0, -12, 0, 'idle');
    Object.assign(m.aim, { x: 0, z: 0 });
    m.strike(MAGE_MOVES.F1[1]);
    Object.assign(m.aim, { x: 0, z: 0 });
    run(2);
    const waiting = REALM.due.filter((d) => d.deed === 'trapwait');
    expect(waiting).toHaveLength(3);
    expect(WAR.dealt).toBe(0);
    const [{ x, z }] = waiting;
    const [step, dragged] = [dummy(x, z), dummy(x, z + 6)];
    run(1.2);
    expect(WAR.dealt).toBeGreaterThan(0);
    const q = foe(dragged);
    expect(Math.hypot((q?.x ?? 99) - x, (q?.z ?? 99) - z)).toBeLessThan(5.5);
    expect(foe(step)).toBeDefined();
    expect(REALM.due.filter((d) => d.deed === 'trapwait').length).toBeLessThan(3);
  });
  it('give up by themselves', () => {
    const m = trial.enter('F1', 0, -12, 0, 'idle');
    Object.assign(m.aim, { x: 0, z: 0 });
    m.strike(MAGE_MOVES.F1[1]);
    run(8);
    expect(REALM.due).toHaveLength(0);
    expect(WAR.dealt).toBe(0);
  });
  it('change places with her when she is pressed', () => {
    const m = trial.enter('F1', 0, 0, 0, 'idle');
    Object.assign(m.aim, { x: 0, z: 11 });
    m.strike(MAGE_MOVES.F1[1]);
    run(2.2);
    expect(REALM.due.filter((d) => d.deed === 'trapwait')).toHaveLength(3);
    dummy(1, -2);
    run(0.2);
    expect(Math.hypot(m.x, m.z)).toBeGreaterThan(5);
    expect(REALM.signs.some((s) => s.kind === 'traded')).toBe(true);
  });
});

describe('the empress', () => {
  const count = (kind: string): number => REALM.signs.filter((s) => s.kind === kind).length;
  it('takes who she was into her blows, one after the other', () => {
    const m = trial.enter('S07', 0, 0, 0, 'idle');
    const mark = dummy(0, 9);
    run(0.2);
    expect(TRIOS.has(m.who)).toBe(true);
    const [cut] = MAGE_MOVES.S07;
    for (const want of [
      [1, 0],
      [1, 1],
    ]) {
      m.mark = mark;
      m.strike(cut);
      run(1.6);
      expect([count('suncards'), count('sunice')]).toEqual(want);
    }
    m.take(m.whole * 2);
    run(0.1);
    expect(TRIOS.size).toBe(0);
  });
  it('walks through them, stands behind them and only then are they cut', () => {
    const m = trial.enter('S07', 0, 0, 0, 'idle');
    const mark = dummy(0, 9);
    m.mark = mark;
    m.strike(MAGE_MOVES.S07[2]);
    run(1.2);
    expect(m.z).toBeGreaterThan(9 + MOMENT.past - 1);
    expect(Math.abs(m.yaw)).toBeLessThan(0.1);
    const nicked = WAR.dealt;
    expect(count('sundered')).toBe(0);
    run(0.4);
    expect(count('sundered')).toBe(1);
    expect(WAR.dealt).toBeGreaterThan(nicked * 2);
  });
});
