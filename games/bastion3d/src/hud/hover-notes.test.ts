// Hover notes added for icons that had none: the anvil's result, codex entries and shards follow the rules they name.
import { expect, test } from 'vitest';
import { CODEX } from '../data/codex.ts';
import { UPGRADE } from '../data/forge.ts';
import { LEGACY } from '../data/legacy.ts';
import { QUALITY } from '../data/quality.ts';
import { withHero } from '../dev/test-fixtures.ts';
import type { Gear } from '../gear/gear.ts';
import { socketCount } from '../gear/jewels.ts';
import { CODEX_PAGES } from '../meta/codex.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { codexLines, shardLines } from './codex-text.ts';
import { promotedTip } from './promote-text.ts';

test('the promotion preview lists what the promotion then does', () => {
  withHero();
  const g: Gear = {
    base: 'mail',
    q: 2,
    lv: 10,
    aff: [
      { k: 'hp', t: 4, v: 25 },
      { k: 'armor', t: 4, v: 1 },
      { k: 'agi', t: 4, v: 3 },
    ],
  };
  G.hero.items[3] = g;
  G.mats.essence = 4;
  const rows = new Map(promotedTip(g).rows?.map((r) => [r.k, r.v]));
  const before = { q: g.q, aff: g.aff.length - 1, holes: socketCount(g) };
  expect(command({ t: 'promote', slot: 3 })).toBe('');
  expect(rows.get('品质')).toBe(`${QUALITY[before.q].grade} → ${QUALITY[g.q].grade}`);
  expect(rows.get('副词条')).toBe(`${before.aff} → ${g.aff.length - 1}`);
  expect(rows.get('强化上限')).toBe(`+${UPGRADE.caps[before.q]} → +${UPGRADE.caps[g.q]}`);
  expect(rows.get('宝石孔')).toBe(`${before.holes} → ${socketCount(g)}`);
  const floor = Number(rows.get('词条档位')?.slice(4));
  expect(g.aff.every((a) => (a.t ?? 0) <= floor)).toBe(true);
});

test('every codex entry explains itself once lit, and the shard note carries the shard rules', () => {
  for (const page of CODEX_PAGES) for (const e of page.entries) expect(codexLines(e.id).join(''), e.id).not.toBe('');
  const shards = shardLines().join('');
  for (const n of [LEGACY.perNight, LEGACY.perKills, LEGACY.boss, LEGACY.win, CODEX.reward])
    expect(shards).toContain(String(n));
});
