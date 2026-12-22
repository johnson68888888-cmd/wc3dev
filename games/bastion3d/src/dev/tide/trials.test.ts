// Every round of the coast page really starts the move its button names, and leaves nothing behind for the next.
import { beforeEach, expect, test } from 'vitest';
import { COURT, type CourtId } from '../../data/tide.ts';
import { ANIM } from '../../sim/anim-mode.ts';
import { HUMAN } from '../../sim/faction.ts';
import { TIDES } from '../../tide/court.ts';
import { SOL } from '../../units/units.ts';
import { Z } from '../../zombies/zombies.ts';
import { freshGame, runSim } from '../test-fixtures.ts';
import { AIMS, bestTarget, type RoundKey, roundsOf, type Target } from './rounds.ts';
import { Trial } from './trials-fixture.ts';

const IDS = Object.keys(COURT) as CourtId[];
beforeEach(() => freshGame());

const run = (trial: Trial, seconds: number, until?: () => boolean) => runSim(seconds, until, () => trial.step());

test.each(IDS)('%s: each round plays what it says and the next one starts clean', (id) => {
  const trial = new Trial();
  for (const { key, name, seconds } of roundsOf(id)) {
    trial.play(id, key, bestTarget(key));
    expect(TIDES.casts.length + TIDES.members.length, `${name}: clean start`).toBe(1);
    const m = trial.actor;
    if (!m) throw new Error(id);
    const plays: Partial<Record<RoundKey, () => boolean>> = {
      idle: () => m.move === '' && !m.dead,
      walk: () => m.s.mode === ANIM.move,
      passive: () => (id === 'QE' ? TIDES.casts.some((c) => c.kind === 'backflow') : m.s.x !== m.s.px),
      hurt: () => m.s.hp < m.s.def.hp,
      death: () => m.dead > 0,
    };
    expect(run(trial, seconds, plays[key] ?? (() => m.move === key)), name).toBe(true);
  }
});

test.each(IDS)('%s: every attack hurts somebody, whoever it is played against', (id) => {
  const trial = new Trial();
  for (const { key, name, seconds } of roundsOf(id)) {
    if (key !== 'blow' && !(key in COURT[id].skills)) continue;
    if (key === 'mend' || key === 'veil') continue;
    for (const target of Object.keys(AIMS) as Target[]) {
      // the leviathan's lane opens ahead of her: a crowd already at her feet is out of it
      if (key === 'depths' && target === 'press') continue;
      trial.play(id, key, target);
      const struck = () => Array.from({ length: Z.n }, (_, i) => i).some((i) => Z.hp[i] < Z.mhp[i]);
      expect(run(trial, seconds, struck), `${name} / ${AIMS[target]}`).toBe(true);
    }
  }
});

test('the priest heals the wounded only', () => {
  const trial = new Trial();
  trial.play('PB', 'mend', 'one');
  const hurt = SOL.filter((s) => s.alive && s.hp < s.def.hp);
  const before = hurt.map((s) => s.hp);
  run(trial, 5);
  expect(hurt.filter((s, k) => s.hp > before[k]).length).toBeGreaterThan(2);
  for (const s of SOL) expect(s.hp).toBeLessThanOrEqual(s.def.hp);
});

test('the battle and the duel are fought out and one side wins', () => {
  const trial = new Trial();
  trial.battle();
  expect(run(trial, 5, () => Array.from({ length: Z.n }, (_, i) => Z.hp[i] < Z.mhp[i]).some(Boolean))).toBe(true);
  expect(run(trial, 150, () => trial.decided)).toBe(true);
  trial.challenge();
  const men = () => SOL.filter((s) => s.alive && s.f === HUMAN).length;
  const all = men();
  expect(run(trial, 20, () => men() < all)).toBe(true);
  expect(run(trial, 120, () => trial.decided)).toBe(true);
});
