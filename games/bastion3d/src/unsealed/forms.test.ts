// Every form of the five in a match: whoever has suffered enough wakes with its wounds on it, the slighter ones reach
// further with all but their great moves, nothing breaks a great move off, and one saved in the middle goes on alike.
import { describe, expect, test } from 'vitest';
import { ARENA } from '../calamity/arena.ts';
import type { Calamity } from '../calamity/calamity.ts';
import { as } from '../calamity/hand.ts';
import { preyNear } from '../calamity/prey.ts';
import { choice } from '../calamity/reach.ts';
import type { CalamityId } from '../data/calamity.ts';
import { type CalamityKind, kindOf } from '../data/calamity-nests.ts';
import { LONGER, SPOILS } from '../data/calamity-war.ts';
import { cradle, fiendOf, hasten, openGame, pass, placeOf } from '../dev/seal-fixture.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { calamitiesLoom, sink, siteOf } from './seal.ts';

/** One of them out of its nest, grown and awake if the form asks for it. */
function field(form: CalamityId): Calamity {
  // a map with open ground before every nest, so each kind of strike comes up in the time given
  openGame(1.5, 5);
  G.unsealed.closed = true;
  const c = cradle(kindOf(form));
  hasten(c, 5.6);
  pass(20, () => !!c.born && !fiendOf(c).den && fiendOf(c).hand.lens.k === fiendOf(c).nature.scale);
  const m = fiendOf(c);
  if (m.form !== form) {
    m.awaken();
    pass(14, () => m.still);
  }
  expect(m.form).toBe(form);
  return m;
}
/** Men who stand before m, `ahead` metres from its middle. */
function ranks(m: Calamity, ahead: number, n = 9): void {
  const [x, z] = placeOf(m);
  for (let k = 0; k < n; k++) {
    const [d, side] = [ahead + (k % 3), Math.floor(k / 3) - 1];
    const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    const man = uSpawn('guardsman', x + s * d + c * side, z + c * d - s * side, HUMAN);
    man.hp = 9000;
    man.daze = 1e6;
  }
  pass(0.05);
  as(m.hand, () => {
    m.mark = preyNear(m.x, m.z, 60).find((p) => p.kind !== 'wall');
  });
}
const GREATS: [CalamityId, string][] = [
  ['K24', 'Uproot'],
  ['N01', 'Sunder'],
  ['N02', 'Seven'],
  ['V13', 'Banquet'],
  ['M33', 'Devour'],
  ['R01', 'Beats'],
];

describe('waking', () => {
  test.each([
    ['N01', 'N02', 0.45],
    ['V12', 'V13', 0.5],
  ] as [CalamityKind, CalamityId, number][])(
    '%s wakes as %s by what it has suffered, not by what is left',
    (kind, woken, at) => {
      const m = field(kind);
      const gold = wallet(HUMAN).gold;
      for (const part of [at / 2, at / 2 - 0.02]) {
        m.take(m.full * part);
        m.hp += m.full * 0.1;
      }
      ranks(m, 4);
      pass(6);
      expect(m.form).toBe(kind);
      m.take(m.full * 0.03);
      pass(12, () => m.form === woken);
      expect(m.form).toBe(woken);
      expect(m.hp).toBeLessThan(m.full * (1.24 - at));
      expect(wallet(HUMAN).gold - gold).toBeLessThan(SPOILS.gold / 4);
      expect(cradle(kind).dead).toBe(0);
    },
  );
});
describe('her retinue', () => {
  test('serves the widow on a map, goes down with her and holds nothing up', () => {
    const m = field('V12');
    ranks(m, 6, 12);
    pass(60, () => m.train.some((a) => !a.down && !a.buried));
    const maids = m.train.filter((a) => !a.down);
    expect(maids.length).toBeGreaterThan(0);
    for (const a of maids) expect(a.hand.f).toBe(m.hand.f);
    m.fall();
    pass(12);
    expect(m.train.filter((a) => !a.down && !a.buried)).toEqual([]);
    for (const c of G.unsealed.cradles) if (siteOf(c)) sink(c);
    expect(calamitiesLoom()).toBe(false);
  });
});
describe('reach', () => {
  test.each(['N01', 'N02', 'V12', 'V13'] as CalamityId[])(
    '%s strikes from further off, body and great moves as ever',
    (form) => {
      const m = field(form);
      const { k } = m.hand.lens;
      ranks(m, 6);
      const seen = new Set<number>();
      const body = m.trunk;
      pass(14, () => {
        for (const o of ARENA.omens) seen.add(Math.round((o.lens.k / k) * 100) / 100);
        return false;
      });
      expect([...seen]).toContain(LONGER.by);
      expect(m.hand.lens.k).toBe(k);
      expect(m.trunk).toBe(body);
      expect(m.reach).toBe(1);
    },
  );
  test('the lab knows nothing of it', () => {
    const m = field('N01');
    const { mark } = m;
    m.duty = undefined;
    expect(as(m.hand, () => choice(m))).toBe(mark && as(m.hand, () => m.choose(mark)));
  });
});
describe('a great move', () => {
  test.each(GREATS)('of %s, %s: no wound breaks it off, and saved in the middle it goes on alike', (form, move) => {
    const m = field(form);
    ranks(m, 5, 12);
    as(m.hand, () => m.start(move));
    const { hits = [], seconds } = m.clipOf();
    const mid = Math.max(0.4, (hits[0] ?? seconds) * 0.6);
    pass(mid);
    m.take(m.full * 0.2);
    pass(0.1);
    expect(m.clip).toBe(move);
    const save = structuredClone(saveGame());
    pass(seconds + 3);
    const told = stateHash();
    loadGame(save, { owned: true });
    pass(seconds + 3);
    expect(stateHash()).toBe(told);
    expect(SOL.some((s) => s.hp < 9000)).toBe(true);
  });
});
