// The codex: carried legends, set pieces and special gear light their entries in the legacy record; a full page
// pays CODEX.reward shards once.
import { expect, test } from 'vitest';
import { CODEX } from '../data/codex.ts';
import { HERO_KINDS, HEROES, type HeroKindDef } from '../data/hero.ts';
import { LEGEND, LEGEND_KEYS } from '../data/legend.ts';
import { Q } from '../data/quality.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import type { Gear } from '../gear/gear.ts';
import { G } from '../sim/game-state.ts';
import { CODEX_PAGES, codexId, codexSeen } from './codex.ts';
import { legacy } from './legacy.ts';

const leg = (k: (typeof LEGEND_KEYS)[number]): Gear => ({ base: LEGEND[k].base, q: Q.orange, lv: 5, aff: [], leg: k });

test('every page entry has a unique id that codexId gives its gear', () => {
  const ids = CODEX_PAGES.flatMap((p) => p.entries.map((e) => e.id));
  expect(new Set(ids).size).toBe(ids.length);
  expect(codexId(leg('thunder'))).toBe('leg:thunder');
  expect(codexId({ base: 'bow', q: 0, lv: 1, aff: [] })).toBe('');
});

test('the special page has every hero kind artifact; an artifact lights its kind entry', () => {
  freshGame();
  const ids = CODEX_PAGES.find((p) => p.key === 'special')?.entries.map((e) => e.id);
  const arts = HERO_KINDS.flatMap((k) => (HEROES[k] as HeroKindDef).artifact ?? []);
  expect(arts.length).toBeGreaterThan(0);
  for (const A of arts) expect(ids).toContain(A.codexId);
  for (const k of HERO_KINDS) {
    const A = HEROES[k].artifact;
    G.hero.kind = k;
    expect(codexId({ base: A.base, q: Q.purple, lv: 5, aff: [], art: true })).toBe(A.codexId);
  }
});

test('carried gear lights its entry; the full legend page pays once', () => {
  freshGame();
  legacy.value = { v: 1, shards: 0, vault: [], tree: {}, trial: 0, codex: [], paid: [], ach: [] };
  G.hero.items[0] = leg('thunder');
  expect(codexSeen()).toEqual([]);
  expect(legacy.value.codex).toEqual(['leg:thunder']);
  LEGEND_KEYS.forEach((k, i) => {
    G.hero.items[i % G.hero.items.length] = leg(k);
    codexSeen();
  });
  expect(legacy.value.paid).toEqual(['legend']);
  expect(legacy.value.shards).toBe(CODEX.reward);
  expect(codexSeen()).toEqual([]);
  expect(legacy.value.shards).toBe(CODEX.reward);
});
