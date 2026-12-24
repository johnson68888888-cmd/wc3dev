// All five on one field: each strikes those before it and nobody else, whatever the scale of the others, and a match
// saved in the middle of any move goes on as if it had not been.
import { beforeEach, describe, expect, it } from 'vitest';
import type { CalamityId } from '../data/calamity.ts';
import { NATURES } from '../data/calamity-natures.ts';
import { emptyPlain } from '../dev/sky/field-fixture.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { FLOW_F, HUMAN } from '../sim/faction.ts';
import { simStep } from '../sim/sim.ts';
import { SOL, type Soldier, uSpawn } from '../units/units.ts';
import { Z, zRowOf } from '../zombies/zombies.ts';
import { ARENA } from './arena.ts';
import { bring } from './bring.ts';
import type { Calamity } from './calamity.ts';
import { through, worldX, worldZ } from './lens.ts';
import { HUNTERS } from './roll.ts';

const FIVE = ['K24', 'N01', 'V12', 'M33', 'R01'] as const satisfies readonly CalamityId[];
const EAST = Math.PI / 2;
const at = (m: Calamity): [number, number] => through(m.hand.lens, () => [worldX(m.x), worldZ(m.z)]);
const run = (steps: number): void => {
  for (let k = 0; k < steps; k++) simStep(0.05);
};
function crowd(x: number, z: number, n = 14): Soldier[] {
  return Array.from({ length: n }, (_, k) => {
    const s = uSpawn('guardsman', x + (k % 4) * 0.9, z + Math.floor(k / 4) * 0.9 - 1.4, HUMAN);
    s.hp = 9000;
    s.daze = 1e6;
    return s;
  });
}
const lost = (men: readonly Soldier[]): number => men.reduce((n, s) => n + 9000 - Math.max(0, s.hp), 0);
beforeEach(() => {
  freshGame(true, 'off');
  emptyPlain();
});

describe('five of them on one field', () => {
  it('each strikes its own crowd, at its own scale, and nobody else', () => {
    const rows = FIVE.map((id, k) => {
      const z = -76 + k * 34;
      const m = bring(id, -50, z, EAST, FLOW_F);
      return { id, m, z, men: crowd(-50 + 15 * NATURES[id].scale + 2, z) };
    });
    const far = crowd(70, 60);
    run(200);
    for (const { id, m, z, men } of rows) {
      expect(lost(men), id).toBeGreaterThan(500);
      const [x, own] = at(m);
      expect(Math.abs(own - z), id).toBeLessThan(17);
      const i = zRowOf(m.key, -1);
      expect(Math.hypot(Z.x[i] - x, Z.z[i] - own), id).toBeLessThan(2.5);
    }
    expect(lost(far)).toBe(0);
    // every record lies on the strip of the one whose lens it has
    for (const o of ARENA.omens) {
      const [x, z] = through(o.lens, () => [worldX(o.x), worldZ(o.z)]);
      const near = rows.some((r) => r.m.hand.lens.k === o.lens.k && Math.abs(z - r.z) < 17 && x > -80 && x < 10);
      expect(near, `${o.kind} at ${x}, ${z}`).toBe(true);
    }
  });
  it('is wounded through its own row, and falls with it', () => {
    const [a, b] = [bring('K24', -30, 0, EAST, FLOW_F), bring('N01', 30, 0, EAST, FLOW_F)];
    run(2);
    Z.hp[zRowOf(a.key, -1)] -= 1000;
    run(1);
    expect(a.hp).toBeCloseTo(a.full - 1000, 0);
    expect(b.hp).toBe(b.full);
  });
});
/** Runs on from step `k` and compares with the run that was not broken. */
function sameFrom(k: number, hashes: readonly string[]): void {
  for (let i = k; i < k + 25 && i < hashes.length; i++) {
    simStep(0.05);
    if (hashes[i]) expect(stateHash(), `saved at ${k}, step ${i}`).toBe(hashes[i]);
  }
}
describe('a save in the middle of the fight', () => {
  it.each(['M33', 'K24', 'N01', 'N02', 'V12', 'V13', 'R01'] as const)('goes on alike: %s', (id) => {
    bring(id, -30, 0, EAST, FLOW_F);
    crowd(-14, 0, 40);
    for (const s of SOL) s.daze = 0;
    const saves: { k: number; save: ReturnType<typeof saveGame> }[] = [];
    const hashes: string[] = [];
    const seen = new Set<string>();
    for (let k = 0; k < 600; k++) {
      if (k % 37 === 11) saves.push({ k, save: saveGame() });
      simStep(0.05);
      seen.add(HUNTERS[0].clip);
      hashes[k] = k % 8 ? '' : stateHash();
    }
    expect(seen.size).toBeGreaterThan(4);
    for (const { k, save } of saves) {
      loadGame(save, { owned: true });
      sameFrom(k, hashes);
    }
  });
});
