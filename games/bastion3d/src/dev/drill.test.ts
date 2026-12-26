// Each round on the lab's cast pages really starts the move its button names.
import { expect, test } from 'vitest';
import { DUTY } from '../data/duty.ts';
import { UPGRADE } from '../data/forge.ts';
import { HOST } from '../data/legion.ts';
import { SKILL, type SkillKey } from '../data/skills.ts';
import { weaponReady } from '../heroes/awakening.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { E, EV, KING_MOVE } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { deadDrill } from './dead-drill-fixture.ts';
import { type Drill, emptyField, LAB_MAP, SPOT } from './drill-fixture.ts';
import { dutyDrills } from './duty-drill-fixture.ts';
import { heroDrills } from './hero-drill-fixture.ts';
import { legionDrills } from './legion-drill-fixture.ts';
import { freshGame, runSim } from './test-fixtures.ts';

function open(d: Drill): void {
  freshGame(false, 'off', LAB_MAP);
  emptyField();
  d.enter();
}

function noteKing(fired: number[][]): void {
  for (let i = 0; i < EV.n; i++) {
    const e = EV.kind[i];
    if (e === E.kingMove) fired.push([e, EV.id[i]]);
    if (e === E.bossImpact || e === E.bossPhase) fired.push([e, EV.v[i]]);
    if (e === E.bossEcho || e === E.bossNova) fired.push([e]);
  }
}

test('king drills use actual impact, collision, guard and nova events', () => {
  const d = deadDrill({ name: '尸王', enemy: 'boss', ...SPOT });
  open(d);
  const expected = [
    [[E.kingMove, KING_MOVE.lift], [E.bossImpact, 0], [E.bossEcho]],
    [
      [E.kingMove, KING_MOVE.charge],
      [E.bossImpact, 1],
    ],
    [
      [E.kingMove, KING_MOVE.summon],
      [E.bossPhase, 2],
    ],
    [[E.bossNova]],
  ];
  for (const [k, events] of expected.entries()) {
    const action = d.moves[k + 2];
    d.play(k + 2);
    const fired: number[][] = [];
    runSim(action.seconds, undefined, () => noteKing(fired));
    expect(fired.slice(0, events.length), action.name).toEqual(events);
  }
});

test('four heroes with three casts each, and every round casts anew', () => {
  const drills = heroDrills();
  expect(drills.map((d) => d.moves.length)).toEqual([6, 6, 6, 6]);
  for (const d of drills) {
    open(d);
    for (const [k, move] of d.moves.slice(0, 3).entries())
      for (let round = 0; round < 2; round++) {
        d.play(k);
        runSim(0.1);
        const key = (Object.keys(SKILL) as SkillKey[]).find((s) => SKILL[s].name === move.name) as SkillKey;
        expect(G.hero.cd[key], move.name).toBeGreaterThan(1);
        expect(G.hero.cd[key], move.name).toBeLessThan(1e5);
        runSim(move.seconds, undefined, () => d.step?.());
      }
  }
});

test('a round shows every piece at +10, standing and then on a walk', () => {
  for (const d of heroDrills()) {
    open(d);
    d.play(3);
    expect(Math.min(...G.hero.upgrades[G.hero.kind])).toBe(UPGRADE.max);
    const { x } = G.hero;
    runSim(4, undefined, () => d.step?.());
    expect(Math.abs(G.hero.x - x)).toBeLessThan(1);
    expect(
      runSim(
        5,
        () => Math.abs(G.hero.x - x) > 2,
        () => d.step?.(),
      ),
      d.name,
    ).toBe(true);
    d.play(0);
    expect(Math.max(...G.hero.upgrades[G.hero.kind])).toBe(0);
  }
});

test('the last two rounds awaken the weapon and strike with it', () => {
  for (const d of heroDrills()) {
    open(d);
    d.play(4);
    expect([...EV.kind.slice(0, EV.n)], d.name).toContain(E.gearUp);
    expect(EV.y[[...EV.kind.slice(0, EV.n)].indexOf(E.gearUp)]).toBe(1);
    expect(weaponReady()).toBe(true);
    d.play(5);
    const hurt = () => Array.from({ length: Z.n }, (_, i) => i).filter((i) => Z.hp[i] < Z.mhp[i]).length;
    expect(
      runSim(4, () => hurt() > 1),
      d.name,
    ).toBe(true);
  }
});

test('each helper stands, walks, strikes and dies in the round its button names', () => {
  for (const d of dutyDrills()) {
    open(d);
    const start = (name: string) => d.play(d.moves.findIndex((m) => m.name === name));
    const step = () => d.step?.();
    start('待机');
    runSim(8, undefined, step);
    expect(Math.hypot(Z.x[0] - SPOT.x, Z.z[0] - SPOT.z), d.name).toBeLessThan(0.1);
    start('攻击');
    expect(
      runSim(7, () => Z.mode[0] === ANIM.attack, step),
      d.name,
    ).toBe(true);
    start('死亡');
    expect(
      runSim(2, () => Z.state[0] === ZSTATE.dying, step),
      d.name,
    ).toBe(true);
  }
});

test('the creeping round is slow enough for the sneak, the running one is not', () => {
  const scout = dutyDrills()[2];
  open(scout);
  const paces = ['潜行', '疾跑'].map((name) => {
    scout.play(scout.moves.findIndex((m) => m.name === name));
    runSim(1, undefined, () => scout.step?.());
    return Math.hypot(Z.vx[0], Z.vz[0]);
  });
  const run = DUTY.H03.run?.above ?? 0;
  expect(paces[0]).toBeGreaterThan(0.8);
  expect(paces[0]).toBeLessThan(run);
  expect(paces[1]).toBeGreaterThan(run);
});

test('each legion fighter starts the chosen move and finishes it inside the round', () => {
  legionDrills().forEach((d, i) => {
    open(d);
    for (const [k, move] of d.moves.entries()) {
      d.play(k);
      const state = G.cohorts[Z.id[0]];
      expect(
        runSim(
          1,
          () => state.move === k,
          () => d.step?.(),
        ),
        `${d.name} ${move.name}`,
      ).toBe(true);
      expect(move.seconds).toBeGreaterThan(HOST[i].moves[k].duration);
    }
  });
});
