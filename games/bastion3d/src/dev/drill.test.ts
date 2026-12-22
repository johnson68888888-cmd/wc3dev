// Each round on the lab's cast pages really starts the move its button names.
import { expect, test } from 'vitest';
import { UPGRADE } from '../data/forge.ts';
import { HOST } from '../data/legion.ts';
import { SKILL, type SkillKey } from '../data/skills.ts';
import { weaponReady } from '../heroes/awakening.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { Z } from '../zombies/zombies.ts';
import { type Drill, emptyField } from './drill-fixture.ts';
import { heroDrills } from './hero-drill-fixture.ts';
import { legionDrills } from './legion-drill-fixture.ts';
import { freshGame, runSim } from './test-fixtures.ts';

function open(d: Drill): void {
  freshGame();
  emptyField();
  d.enter();
}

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
