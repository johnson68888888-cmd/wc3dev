// Normal campaign loot census: count generated items, including automatic salvage, before the next game resets RUN.

import { expect, test } from 'vitest';
import { SALVAGE } from '../data/forge.ts';
import { DIFFICULTIES } from '../data/game.ts';
import type { HeroKind } from '../data/hero.ts';
import { HERO } from '../data/hero.ts';
import { SIGNATURE } from '../data/legend.ts';
import { Q, QUALITY } from '../data/quality.ts';
import { RS, RUN } from '../meta/run-stats.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { playGame } from './playtest.ts';

const heroes = ['watcher', 'iron', 'blademaster'] as const satisfies readonly HeroKind[];
const seeds = [1, 2, 4, 5];

function collect(hero: HeroKind, withWish: boolean, claimed: boolean): void {
  const offer = G.loot.offers[0];
  if (!offer) return;
  const key = SIGNATURE[hero][0];
  const pick = withWish && offer.keys.includes(key) ? key : offer.keys[0];
  if (command({ t: 'wish', key: pick, offer: offer.id }) || !withWish || claimed || pick !== key) return;
  const d = G.loot.drops.at(-1);
  if (d) command({ t: 'pickup', drop: d.id });
}
function census(hero: HeroKind, seed: number) {
  let claimed = false;
  const key = SIGNATURE[hero][0];
  const withWish = process.env.LOOT_WISH === '1';
  const { end } = playGame(seed, DIFFICULTIES[1].v, hero, undefined, () => {
    if (!G.hero.summoned) return;
    if (withWish && !G.loot.wish) command({ t: 'wish', key });
    collect(hero, withWish, claimed);
    if (withWish && !claimed) claimed = G.hero.items.some((x) => x && typeof x === 'object' && x.leg === key);
  });
  const counts = QUALITY.map((_, i) => RUN[RS.item + i]);
  const total = counts.reduce((sum, count) => sum + count, 0);
  // The scripted player neither forges nor spends materials, so the final stock is the collected total.
  // Compare actual stock with the design budget including dismantling. Keep at least a full loadout
  // (highest quality first), never count an auto-salvaged drop twice. No playthrough state is changed.
  const spare = G.loot.drops
    .map((d) => d.gear)
    .filter((g) => !g.keep && !g.shop)
    .sort((a, b) => b.q - a.q);
  const worn = G.hero.items.slice(0, HERO.slots).filter((it) => it && typeof it === 'object').length;
  const recoverable = spare.slice(HERO.slots - worn).reduce((sum, g) => sum + SALVAGE[g.q].scrap, 0);
  return {
    budget: G.mats.scrap + recoverable,
    hero,
    seed,
    end,
    total,
    white: counts[Q.white],
    green: counts[Q.green],
    blue: counts[Q.blue],
    purple: counts[Q.purple],
    orange: counts[Q.orange],
    ...G.mats,
    claimed,
  };
}

test('normal campaign drops stay within the gear and rarity budgets', () => {
  const row = census('watcher', 1);
  expect(row.end).not.toBe('timeout');
  expect(row.white).toBe(0);
  expect(row.total).toBeGreaterThanOrEqual(30);
  expect(row.total).toBeLessThanOrEqual(60);
  expect(row.purple).toBeGreaterThanOrEqual(5);
  expect(row.purple).toBeLessThanOrEqual(20);
  expect(row.orange).toBeGreaterThanOrEqual(2);
  expect(row.orange).toBeLessThanOrEqual(9);
}, 120_000);

test.runIf(process.env.LOOT_CENSUS === '1')(
  'full loot census',
  () => {
    const rows = heroes.flatMap((hero) => seeds.map((seed) => census(hero, seed)));
    console.table(rows);
    const avg = (field: 'total' | 'purple' | 'orange' | 'budget' | 'scrap' | 'dust' | 'essence') =>
      rows.reduce((sum, row) => sum + row[field], 0) / rows.length;
    console.table([
      {
        total: avg('total'),
        purple: avg('purple'),
        orange: avg('orange'),
        budget: avg('budget'),
        scrap: avg('scrap'),
        dust: avg('dust'),
        essence: avg('essence'),
      },
    ]);
    for (const row of rows) expect(row.end).not.toBe('timeout');
  },
  1_800_000,
);
