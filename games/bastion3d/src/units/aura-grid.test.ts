// Compare layered lookup to a full live scan, including perches, cell seams and slot reuse.
import { expect, test } from 'vitest';
import { BOOST_KINDS } from '../data/unit-boost.ts';
import { UDEF } from '../data/units.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { HUMAN, SUPPORT_F } from '../sim/faction.ts';
import { armyAuraAt, armyAuraRate } from './army-aura.ts';
import { setUnitBoost } from './army-boost.ts';
import { solIndex, solMoved } from './soldier-grid.ts';
import { releaseSoldier, SOL, uSpawn } from './units.ts';

function direct(x: number, z: number): number {
  let best = 0;
  for (const s of SOL) {
    const b = s.def.boost;
    if (!s.alive || s.f !== HUMAN || !b?.auraHaste) continue;
    if ((s.x - x) ** 2 + (s.z - z) ** 2 <= (b.auraRadius ?? 0) ** 2) best = Math.max(best, b.auraHaste);
  }
  return 1 / (1 + best);
}

function compare(): void {
  for (let i = 0; i < 200; ++i) {
    const x = ((i * 7) % 100) - 50;
    const z = ((i * 13) % 89) - 44;
    expect(armyAuraAt(UDEF.ranger, HUMAN, x, z)).toBe(direct(x, z));
  }
  for (const s of SOL) if (s.alive && s.f === HUMAN && s.def.boost) expect(armyAuraRate(s)).toBe(direct(s.x, s.z));
}

test('the strongest living bearer wins through displacement, equal powers, replacement and a new index', () => {
  freshGame(true);
  for (const [k, kind] of BOOST_KINDS.entries())
    setUnitBoost(kind, { auraHaste: [0.1, 0.28, 0.1, 0.2][k], auraRadius: [15, 2, 6, 9][k] });
  for (let k = 0; k < 560; k++)
    uSpawn(BOOST_KINDS[k % 4], ((k * 29) % 373) / 4 - 45, ((k * 23) % 397) / 5 - 40, k % 7 === 0 ? SUPPORT_F : HUMAN);
  const s = uSpawn('hammer-guard', 26, 0, HUMAN);
  solIndex();
  compare();
  s.x = 2;
  solMoved(s.slot);
  expect(armyAuraAt(UDEF.ranger, HUMAN, 0, 0)).toBe(1 / 1.28);
  compare();
  s.f = SUPPORT_F;
  compare();
  setUnitBoost('sniper', { auraHaste: 0.4, auraRadius: 4 });
  setUnitBoost('ranger');
  compare();
  releaseSoldier(s);
  const next = uSpawn('sniper', 2, 0, HUMAN);
  expect(next.slot).toBe(s.slot);
  solMoved(next.slot);
  compare();
  solIndex();
  compare();
});
