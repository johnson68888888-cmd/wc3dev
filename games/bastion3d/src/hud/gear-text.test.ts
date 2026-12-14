// Item tips (gear-text.ts): set pieces carried and live bonuses, legend and socket lines, compare deltas against
// carried gear of the same kind, shop items on the same model.
import { beforeEach, expect, test } from 'vitest';
import { FORGESHIELD } from '../data/artifact.ts';
import { HERO } from '../data/hero.ts';
import { IDEF } from '../data/items.ts';
import { Q } from '../data/quality.ts';
import { SETS } from '../data/sets.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import type { Gear } from '../gear/gear.ts';
import { G } from '../sim/game-state.ts';
import { artText, compareTarget, gearDeltas, gearTip, shopTip } from './gear-text.ts';
import type { TipLine } from './state.ts';

const H = SETS.hunter;
const piece = (p: number): Gear => ({ base: H.pieces[p].base, q: Q.purple, lv: 5, aff: [], set: 'hunter', piece: p });
const ring = (aff: Gear['aff']): Gear => ({ base: 'ring', q: Q.blue, lv: 5, aff });
const of = (lines: readonly TipLine[], kind: TipLine['kind']): string[] =>
  lines.filter((l) => l.kind === kind).map((l) => `${l.text}${l.on === undefined ? '' : l.on ? ' ✓' : ' ✗'}`);

beforeEach(() => freshGame());

test('a set piece tip lists the pieces carried and which bonuses are live', () => {
  G.hero.items[0] = piece(0);
  G.hero.items[3] = piece(2);
  const t = gearTip(piece(0));
  expect(t.look).toBe('set');
  expect(of(t.lines, 'set')).toEqual([
    `${H.name}（2/3）`,
    `· ${H.pieces[0].name} ✓`,
    `· ${H.pieces[1].name} ✗`,
    `· ${H.pieces[2].name} ✓`,
    expect.stringMatching(/^2 件：.* ✓$/),
    expect.stringMatching(/^3 件：.* ✗$/),
  ]);
});

test('a compare against carried gear gives signed deltas per stat, better ones good', () => {
  const g = ring([
    { k: 'dmg', v: 10 },
    { k: 'crit', v: 0.04 },
  ]);
  const vs = ring([
    { k: 'dmg', v: 6 },
    { k: 'armor', v: 2 },
    { k: 'rate', v: 0.05 },
  ]);
  expect(gearDeltas(g, vs)).toEqual([
    { text: '攻击 +4', good: true },
    { text: '护甲 -2', good: false },
    { text: '攻速 -5%', good: false },
    { text: '暴击率 +4%', good: true },
  ]);
  expect(gearDeltas(g, g)).toEqual([]);
  const t = gearTip(g, vs);
  expect(t.vs?.rows).toHaveLength(4);
  expect(t.vs?.name).toBe('精良戒指（5 级）');
});

test('the compare target is carried gear of the same base, else of the same kind, never the item itself', () => {
  const amulet: Gear = { base: 'amulet', q: Q.white, lv: 1, aff: [{ k: 'hp', v: 100 }] };
  const bow: Gear = { base: 'bow', q: Q.white, lv: 1, aff: [{ k: 'dmg', v: 5 }] };
  const r1 = ring([{ k: 'dmg', v: 1 }]);
  const r2 = ring([{ k: 'dmg', v: 2 }]);
  expect(compareTarget(r1, [bow, amulet, r1, null, 'potion'], 2)).toBe(amulet);
  expect(compareTarget(r1, [bow, amulet, r1, r2], 2)).toBe(r2);
  expect(compareTarget(r1, [bow, r1], 1)).toBe(null);
  // a ground or bag item is weighed only against the active slots, never against the bag
  const bag: (Gear | null)[] = Array.from({ length: HERO.slots }, () => null);
  expect(compareTarget(r1, [...bag, r2])).toBe(null);
});

test('a legendary tip: orange title, base stat, affixes, legend effect, socket, price', () => {
  const g: Gear = {
    base: 'bow',
    q: Q.orange,
    lv: 12,
    aff: [
      { k: 'dmg', v: 20 },
      { k: 'crit', v: 0.05 },
    ],
    leg: 'thunder',
    sock: 'fire',
  };
  const t = gearTip(g, null, 'hint');
  expect(t.look).toBe('q4');
  expect(t.sub).toBe('传奇长弓 · 物品等级 12');
  expect(of(t.lines, 'stat')).toEqual(['攻击 +20']);
  expect(of(t.lines, 'affix')).toEqual(['暴击率 +5%']);
  expect(of(t.lines, 'legend')).toEqual([expect.stringMatching(/^传奇：/)]);
  expect(of(t.lines, 'socket')).toEqual([expect.stringMatching(/^镶嵌：/)]);
  expect(of(t.lines, 'flavour')).toEqual([expect.stringMatching(/出售 \d+ 金$/), 'hint']);
  expect(t.vs).toBe(null);
});

test('shop items and potions use the same tip', () => {
  const t = shopTip(IDEF.potion, '售价 40 金', '卖给英雄');
  expect(t.title).toBe(IDEF.potion.name);
  expect(of(t.lines, 'stat')).toEqual([`恢复 ${IDEF.potion.heal} 生命`]);
  const P = IDEF.potion;
  const use = `用完即消失，每格最多 ${P.stack} 个，冷却 ${P.cd} 秒`;
  expect(of(t.lines, 'flavour')).toEqual([`${use} · 售价 40 金`, '卖给英雄']);
});

test('an artifact tip follows the active hero kind', () => {
  G.hero.kind = 'iron';
  const g: Gear = { base: FORGESHIELD.base, q: FORGESHIELD.q, lv: 8, aff: [{ k: 'armor', v: 4 }], art: true };
  const t = gearTip(g);
  expect(t.title).toBe(FORGESHIELD.name);
  expect(t.icon.name).toBe('art:iron');
  expect(of(t.lines, 'legend')).toEqual([`神器：${artText('iron')}`]);
});
