// Drops: quality odds per source, the orange gate, item level from the night, the boss's guaranteed orange; the
// chance per kill; replay and save keep every drop.
import { expect, test } from 'vitest';
import { LOOT, LOOT_SRC, type LootSource } from '../data/loot.ts';
import { Q } from '../data/quality.ts';
import { LOOT_VIEW } from '../data/view.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { zKill } from '../zombies/zombie-damage.ts';
import { zSpawn } from '../zombies/zombies.ts';
import { rollGear } from './gear.ts';
import { dropGear, lootLevel, lootRoll, rollQuality } from './loot.ts';

const N = 20000;
function shares(src: LootSource, lv: number): number[] {
  const n = [0, 0, 0, 0, 0];
  for (let i = 0; i < N; i++) n[rollQuality(src, lv)]++;
  return n.map((c) => c / N);
}

test('quality odds follow the source table', () => {
  freshGame();
  for (const src of Object.values(LOOT_SRC)) {
    const total = src.odds.reduce((a, b) => a + b, 0);
    const got = shares(src, LOOT.lvMax);
    for (const [q, o] of src.odds.entries()) expect(Math.abs((got[q] ?? 0) - o / total)).toBeLessThan(0.02);
  }
});

test('below the orange gate only bosses drop orange; others drop purple instead', () => {
  freshGame();
  const src: LootSource = { chance: 1, n: 1, bonus: 0, odds: [0, 0, 0, 0, 1] };
  expect(rollQuality(src, LOOT.orangeFrom - 1)).toBe(Q.purple);
  expect(rollQuality(src, LOOT.orangeFrom)).toBe(Q.orange);
  expect(rollQuality({ ...src, boss: true }, LOOT.lvMin)).toBe(Q.orange);
});

test('item level: the night plus the source bonus, clamped', () => {
  freshGame();
  G.wave = 0;
  expect(lootLevel(LOOT_SRC.walker)).toBe(Math.max(LOOT.lvMin, 1 + LOOT_SRC.walker.bonus));
  G.wave = 9;
  expect(lootLevel(LOOT_SRC.king)).toBe(Math.min(LOOT.lvMax, 9 + LOOT_SRC.king.bonus));
});

test('drop chance per kill follows the table', () => {
  freshGame();
  const src = LOOT_SRC.fat;
  for (let i = 0; i < N; i++) lootRoll('fat', 0, 0);
  expect(Math.abs((G.loot.next - 1) / N - src.chance)).toBeLessThan(src.chance * 0.25);
});

test('the boss drops its items around it, the last one orange; ids are unique', () => {
  freshGame();
  G.wave = 9;
  const i = zSpawn(ZTYPE.boss, 10, 10, true);
  zKill(i);
  const drops = G.loot.drops;
  expect(drops.length).toBe(LOOT_SRC.king.n);
  expect(drops.at(-1)?.gear.q).toBeGreaterThanOrEqual(LOOT.kingFloor);
  expect(new Set(drops.map((d) => d.id)).size).toBe(drops.length);
  for (const d of drops) expect(Math.hypot(d.x - 10, d.z - 10)).toBeLessThanOrEqual(LOOT.scatter + 1e-9);
});

test('save / load keeps the drops and the loot stream', () => {
  freshGame();
  for (let i = 0; i < 200; i++) lootRoll('fat', i, 0);
  const s = saveGame();
  const h = stateHash();
  lootRoll('king', 0, 0);
  const after = stateHash();
  loadGame(s);
  expect(stateHash()).toBe(h);
  lootRoll('king', 0, 0);
  expect(stateHash()).toBe(after);
});

test('pity: after pityAfter pity drops below purple the next one is purple or better', () => {
  freshGame();
  G.wave = 1;
  let dry = 0;
  for (let i = 0; i < 400; i++) {
    lootRoll('chief', 0, 0);
    const q = G.loot.drops.at(-1)?.gear.q ?? 0;
    if (dry >= LOOT.pityAfter) expect(q).toBeGreaterThanOrEqual(Q.purple);
    dry = q >= Q.purple ? 0 : dry + 1;
    expect(G.loot.dry).toBe(dry);
  }
});

test('a late mid boss with no orange seen yet has boosted orange odds', () => {
  const src = LOOT_SRC.midBoss;
  freshGame();
  const share = (boost: number): number => {
    let n = 0;
    for (let i = 0; i < N; i++) if (rollQuality(src, LOOT.lvMax, boost) === Q.orange) n++;
    return n / N;
  };
  const total = src.odds.reduce((a, b) => a + b, 0);
  const o = src.odds[Q.orange];
  expect(share(LOOT.orangeBoost)).toBeCloseTo((o * LOOT.orangeBoost) / (total + o * (LOOT.orangeBoost - 1)), 1);
  expect(share(1)).toBeCloseTo(o / total, 1);
});

test('the ground holds at most dropCap items: the oldest lowest-quality non-lock one is salvaged', () => {
  freshGame();
  const at = (q: number, lock = false): number => {
    dropGear(rollGear(q, 1, SR.loot), 0, 0, lock);
    return G.loot.next - 1;
  };
  const lockedLow = at(Q.white, true);
  const oldestLow = at(Q.white);
  const newerLow = at(Q.white);
  for (let i = 3; i < LOOT.dropCap; i++) at(Q.orange);
  expect(G.loot.drops.length).toBe(LOOT.dropCap);
  EV.clear();
  const fresh = at(Q.orange);
  const ids = G.loot.drops.map((d) => d.id);
  expect(ids.length).toBe(LOOT.dropCap);
  expect(ids).not.toContain(oldestLow);
  expect(ids).toContain(lockedLow);
  expect(ids).toContain(newerLow);
  expect(ids).toContain(fresh);
  expect(EV.n).toBe(2); // its salvage and the new drop
  G.time += LOOT.lockT; // a put-down long left behind is fair game again
  at(Q.orange);
  expect(G.loot.drops.map((d) => d.id)).not.toContain(lockedLow);
  for (let i = 0; i < 500; i++) at(Q.purple);
  expect(G.loot.drops.length).toBe(LOOT.dropCap);
});

test('every capped drop is drawn', () => {
  expect(LOOT.dropCap).toBeLessThanOrEqual(LOOT_VIEW.max);
});
