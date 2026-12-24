// The arcane court in the fight: every move lands, the master changes in order, marks are spent once, the passive
// feeds on nothing of its own, images and called shapes end, friends come home as themselves, walls stop what crosses
// them, and the black sun spares its two lanes.
import { beforeEach, describe, expect, it } from 'vitest';
import { BLACK_SUN, ECHO, HATS, inLane, LIGHTS, MAGE_IDS, MAGE_MOVES, type MageId, mageClip } from '../data/arcane.ts';
import { ZTYPE } from '../data/zombies.ts';
import { CourtTrial } from '../dev/arcane/trial-fixture.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { FLOW_F, HUMAN } from '../sim/faction.ts';
import { simStep } from '../sim/sim.ts';
import { WAR } from '../sky/war.ts';
import { foe } from '../units/foes.ts';
import { SOL } from '../units/units.ts';
import { blockedAt } from '../world/grid.ts';
import { Z, zIndex, zSpawn } from '../zombies/zombies.ts';
import { laneSpares } from './acts-lord.ts';
import { shoot } from './flight.ts';
import type { Mage } from './mage.ts';
import { chill, frosted, pair } from './marks.ts';
import { REALM } from './realm.ts';
import { MAGES } from './roster.ts';
import { SPIRES } from './spires.ts';
import { raiseWard, WARDS, wardCrossing } from './wards.ts';
import { berth, calledBy, ghostsOf } from './weaver.ts';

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
const by = { f: HUMAN, who: 0, key: 0, atk: 'magic' as const };
beforeEach(() => {
  freshGame(true, 'off');
  made ??= new CourtTrial();
  trial = made;
  trial.clear();
});
const cases = MAGE_IDS.flatMap((id) => MAGE_MOVES[id].map((m, k) => [id, m.name, k] as const));

describe('every move', () => {
  it.each(cases)('%s %s lands', (id, _name, k) => {
    trial.drill(id, `move${k}`, 'pack');
    const kinds = new Set<string>();
    run(9, () => {
      for (const s of REALM.signs) kinds.add(s.kind);
    });
    expect(kinds.size).toBeGreaterThan(0);
    const clip = MAGE_MOVES[id][k].clip;
    const mends = id === 'U06' || (id === 'E05R' && clip === 'Ultimate');
    const holds = (id === 'E03R' && clip === 'Law') || (id === 'U05' && clip === 'Skill');
    if (mends) expect(REALM.healed).toBeGreaterThan(20);
    else if (!holds) expect(WAR.dealt).toBeGreaterThan(20);
    for (const m of MAGES) expect(Number.isFinite(m.x + m.z + m.yaw + m.hp)).toBe(true);
  });
  it('has a clip for each', () => {
    for (const id of MAGE_IDS)
      for (const m of MAGE_MOVES[id]) expect(mageClip(id, m.clip).seconds).toBeGreaterThan(0.5);
  });
});

describe('the master', () => {
  const forms = (blow: (m: Mage) => void): string[] => {
    const m = trial.enter('F1', 0, 0, 0, 'idle');
    m.lights = 4;
    const seen = [m.id as string];
    blow(m);
    run(12, () => {
      if (seen[seen.length - 1] !== m.id) seen.push(m.id);
    });
    return seen;
  };
  it('goes through both changes in order, however hard one blow is', () => {
    const seen = forms((m) => m.take(m.whole * 0.8));
    expect(seen).toEqual(['F1', 'S03A', 'S07']);
    const [m] = MAGES;
    expect(m.lights).toBe(4);
    expect(m.hp / m.whole).toBeCloseTo(0.2, 1);
    expect(MAGES).toHaveLength(1);
  });
  it('dies only in her last form', () => {
    const m = trial.enter('F1', 0, 0, 0, 'idle');
    m.take(m.whole * 5);
    expect(m.down).toBe(false);
    run(11);
    expect(m.id).toBe('S07');
    expect(m.down).toBe(true);
  });
  it('turns once at each line', () => {
    const m = trial.enter('F1', 0, 0, 0, 'idle');
    let turns = 0;
    let was = '';
    run(20, () => {
      m.take(m.whole * 0.0012);
      if (m.clip === 'Change' && was !== 'Change') turns++;
      was = m.clip;
    });
    expect(turns).toBe(2);
  });
  it('ends a great move before she turns', () => {
    trial.drill('F1', 'move3', 'pack');
    const [m] = MAGES;
    run(5, () => {
      if (m.clip === 'Ultimate' && m.t > 0.3 && m.turned === 0) m.take(m.whole * 0.5);
    });
    expect(REALM.signs.some((s) => s.kind === 'startide')).toBe(true);
    run(5);
    expect(m.id).toBe('S03A');
  });
});

describe('room', () => {
  it('lets nobody stand in a comrade', () => {
    const [a, b] = [trial.enter('U05', 0, 0, 0, 'idle'), trial.enter('U01', 0.1, 0, 0, 'idle')];
    run(1);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.kin.body + b.kin.body);
  });
});
describe('the black sun', () => {
  it('spares whoever stands in a lane and nobody beside it', () => {
    const m = trial.enter('S07', 0, 0, 0, 'idle');
    const at = (x: number) => dummy(x, 10);
    const [mid, lane, other, out] = [at(0), at(BLACK_SUN.lane), at(-BLACK_SUN.lane), at(8.8)];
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
  it('leaves a way out towards the true hat only', () => {
    expect(laneSpares(0, 5, 0)).toBe(true);
    expect(laneSpares(0, -5, 0)).toBe(false);
    expect(laneSpares(HATS.half + 0.2, 5, 0)).toBe(false);
  });
});

describe('marks', () => {
  it('are spent once, whoever comes for them', () => {
    const key = dummy(0, 0);
    chill(key);
    expect(pair('conduct', by, key, 10, 1)).toBe(true);
    expect(pair('steam', by, key, 10, 2)).toBe(false);
    expect(frosted(key)).toBe(false);
    expect(REALM.pairs).toBe(1);
  });
  it('light one light a cast, and the repeat lights none', () => {
    const m = trial.enter('S03A', 0, -6, 0, 'idle');
    const keys = Array.from({ length: LIGHTS }, (_, k) => dummy(k * 1.5, 4));
    for (const key of keys) chill(key);
    for (const key of keys) pair('conduct', by, key, 1, 900);
    expect(m.lights).toBe(1);
    for (let k = 0; k < LIGHTS - 1; k++) {
      chill(keys[k]);
      pair('steam', by, keys[k], 1, 901 + k);
    }
    expect(m.lights).toBe(0);
    for (const key of keys) chill(key);
    run(2);
    expect(REALM.replays).toBe(1);
    expect(m.lights).toBe(0);
  });
});

describe('the weaver', () => {
  it('keeps her images few and short', () => {
    const m = trial.enter('E05R', 0, 0, 0, 'idle');
    const [, mirror, call] = MAGE_MOVES.E05R;
    dummy(0, 9);
    m.mark = Z.id[0];
    let most = 0;
    for (const move of [mirror, call, mirror]) {
      m.strike(move);
      run(2.4, () => {
        most = Math.max(most, ghostsOf(m.who).length);
      });
    }
    expect(most).toBe(ECHO.most);
    m.drill = 'idle';
    run(ECHO.called + 2);
    expect(MAGES).toHaveLength(1);
  });
  it('calls two different ones, the same each time', () => {
    for (let k = 0; k < 24; k++) {
      const [a, b] = calledBy(k);
      expect(a).not.toBe(b);
      expect(calledBy(k)).toEqual([a, b]);
    }
  });
  it('brings friends home as themselves, onto free ground', () => {
    trial.drill('E05R', 'move3', 'one');
    const men = SOL.filter((s) => s.alive && !s.def.guest);
    const ids = men.map((s) => s.id);
    const guard = MAGES.find((m) => m.id === 'U05') as Mage;
    const was = guard.who;
    run(3.4);
    const [her] = MAGES;
    expect(guard.who).toBe(was);
    expect(Math.hypot(guard.x - her.x, guard.z - her.z)).toBeLessThan(9);
    expect(guard.shield).toBeGreaterThan(0);
    expect(men.map((s) => s.id)).toEqual(ids);
    for (const s of men) {
      expect(blockedAt(s.x, s.z)).toBe(false);
      expect(Math.hypot(s.x - her.x, s.z - her.z)).toBeLessThan(10);
    }
    for (const a of men)
      for (const b of men) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.6);
  });
  it('finds no berth where all is taken', () => {
    const m = trial.enter('E05R', 0, 0, 0, 'idle');
    expect(berth(m, 0.4, [{ x: 0, z: 0, r: 40 }])).toBeUndefined();
  });
});

describe('walls', () => {
  it('stop a shot where it crosses them, and only from the other side', () => {
    raiseWard({ who: 0, f: HUMAN, x: 0, z: 0, yaw: 0, r: 4, half: 1, until: 1e9, left: 2 });
    const [w] = WARDS;
    expect(wardCrossing(w, [0, 1, 9], [0, 1, 0])?.[2]).toBeCloseTo(Math.sqrt(15), 1);
    expect(wardCrossing(w, [0, 1, -9], [0, 1, -1])).toBeUndefined();
    const throwAt = (f: typeof HUMAN) =>
      shoot('boulder', { by: { ...by, f }, cast: 0 }, [0, 1, 20], [0, 1, 0], { speed: 30, dmg: 10 });
    throwAt(FLOW_F);
    throwAt(HUMAN);
    run(1.2);
    expect(REALM.stopped).toBe(1);
  });
  it('are up at the barrier tower and break after enough', () => {
    trial.tower('T06', 'volley');
    run(8);
    expect(REALM.stopped).toBeGreaterThan(10);
    expect(SPIRES[0].id).toBe('T06');
  });
});

describe('battles', () => {
  it.each(['T02', 'T03', 'T04', 'T05'] as const)('%s fires', (id) => {
    trial.tower(id, 'horde');
    run(12);
    expect(WAR.dealt).toBeGreaterThan(100);
  });
  it('hands spells on inside the spring', () => {
    trial.relayDrill();
    const seen = new Set<string>();
    run(20, () => {
      for (const s of REALM.signs) seen.add(s.kind);
    });
    expect(REALM.pairs).toBeGreaterThan(4);
    expect([...seen]).toEqual(expect.arrayContaining(['conduct', 'steam', 'omen', 'doom', 'replay']));
  });
  it.each([false, true])('carries the master through all three forms (against men: %s)', (hostile) => {
    trial.lordFight(hostile);
    const seen = new Set<MageId>();
    run(75, () => seen.add(MAGES[0].id));
    expect([...seen]).toEqual(['F1', 'S03A', 'S07']);
  });
  it('runs the whole war and leaves nothing behind', () => {
    trial.war();
    run(25);
    expect(WAR.felled).toBeGreaterThan(20);
    trial.wild();
    run(20);
    trial.clear();
    for (const all of [REALM.signs, REALM.shots, REALM.due, REALM.strips, MAGES, SPIRES, WARDS])
      expect(all).toHaveLength(0);
  });
});
