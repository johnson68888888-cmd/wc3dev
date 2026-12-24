// The towers' great spells: the high tower's sentence in its order, and the dome that gives back what it held.
import { beforeEach, describe, expect, it } from 'vitest';
import { BLADE, SENTENCE } from '../data/arcane-lab.ts';
import { CourtTrial } from '../dev/arcane/trial-fixture.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { simStep } from '../sim/sim.ts';
import { REALM } from './realm.ts';
import { footAt } from './spire-acts.ts';
import { SPIRES, type Spire } from './spires.ts';

const STEP = 1 / 30;
let made: CourtTrial | undefined;
let trial: CourtTrial;
/** Every sign of the next `seconds`, once each, in order, with its second. */
const signsOf = (seconds: number): { kind: string; at: number }[] => {
  const seen = new Map<number, { kind: string; at: number }>();
  for (let t = 0; t < seconds; t += STEP) {
    simStep(STEP);
    for (const s of REALM.signs)
      if (!seen.has(s.seed + s.at * 1e4)) seen.set(s.seed + s.at * 1e4, { kind: s.kind, at: t });
  }
  return [...seen.values()];
};
beforeEach(() => {
  freshGame(true, 'off');
  made ??= new CourtTrial();
  trial = made;
  trial.clear();
});
describe('the great spells of the towers', () => {
  it('the high tower lets all its stars fall, and the greatest last', () => {
    trial.tower('T07', 'pack');
    const kinds = signsOf(6).map((s) => s.kind);
    expect(kinds.filter((k) => k === 'doom')).toHaveLength(SENTENCE.stars);
    expect(kinds.lastIndexOf('cataclysm')).toBeGreaterThan(kinds.lastIndexOf('doom'));
  });
  it('the lance draws one unbroken cut across the crowd and on to the end of its reach', () => {
    for (const far of [13, 22, 40]) {
      const [a, b, c] = [footAt(far, 0), footAt(far, BLADE.turns), footAt(far, 1)];
      expect(a.turn).toBeCloseTo(-b.turn);
      expect([a.out, b.out, c.out]).toEqual([far, far, BLADE.reach]);
      expect(c.turn).toBeCloseTo(0);
      for (let u = 0; u < 1; u += 0.01) {
        const [p, q] = [footAt(far, u), footAt(far, u + 0.01)];
        expect(Math.hypot(q.out - p.out, (q.turn - p.turn) * p.out)).toBeLessThan(1.6);
      }
    }
    trial.tower('T05', 'pack');
    const lance = SPIRES.find((s) => s.id === 'T05') as Spire;
    for (let t = 0; t < 3.5; t += STEP) {
      simStep(STEP);
      // the barrel never jumps
      if (lance.t >= 0) expect(Math.abs(lance.yaw - lance.pyaw)).toBeLessThan(0.16);
    }
    trial.tower('T05', 'pack');
    expect(signsOf(3.5).filter((s) => s.kind === 'scar')).toHaveLength(BLADE.cuts);
  });
  it('the dome throws back what it held when it breaks', () => {
    trial.tower('T06', 'volley');
    expect(signsOf(30).map((s) => s.kind)).toContain('backlash');
  });
});
