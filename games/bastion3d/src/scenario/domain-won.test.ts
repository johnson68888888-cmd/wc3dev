// Vitest: a neutral domain is won once all of it is ours, pays once, and its boon stays for the match.
import { beforeEach, describe, expect, test } from 'vitest';
import { bldAtkBreakdown } from '../buildings/bld-breakdown.ts';
import { bldDmg } from '../buildings/bld-mods.ts';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { boonText, DOMAIN_BOON, DOMAIN_PRIZE, MARCH_SHARE } from '../data/domain-boon.ts';
import { DOMAIN_IDS } from '../data/domains.ts';
import { DEFAULT_MAP, type MapSize } from '../data/map.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { cdOf } from '../heroes/hero-skills.ts';
import { domainLines } from '../hud/site-hover-text.ts';
import { stateHash } from '../save/state-hash.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { atkBreakdown, regenBreakdown } from '../units/stat-breakdown.ts';
import { shotDmg } from '../units/stat-mods.ts';
import { SOL, uDamage, uSpawn } from '../units/units.ts';
import { DOMAINS, type DomainSpot } from '../world/domain-ground.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { CAMP } from '../world/grid.ts';
import { domainLeft, domainStep, domainWon } from './domain-won.ts';
import { LAYER } from './layer-gen.ts';

const start = (size: MapSize): void => {
  newGame(1, 1, { ...DEFAULT_MAP, size });
  if (!G.founded) foundBaseAt(CAMP.x, CAMP.z, false);
};
/** Puts down every pack of `d` and takes its landmarks. */
function sweep(d: DomainSpot): void {
  for (const k of d.camps) if (G.scn.camp[k] >= 0) G.camps[G.scn.camp[k]].left = 0;
  for (const k of d.sites) if (LAYER.doc?.sites[k].kind !== 'seat') G.scn.own[k] = 1;
}
const spot = (id: DomainSpot['id']): DomainSpot => DOMAINS.find((d) => d.id === id) as DomainSpot;

describe('winning one', () => {
  beforeEach(() => start('vast'));
  test('takes every guard and every landmark; the gold comes once', () => {
    for (const d of DOMAINS) {
      expect(domainLeft(d).packs, d.id).toBeGreaterThan(0);
      expect(domainLeft(d).sites, d.id).toBeGreaterThan(0);
      sweep(d);
      G.scn.own[d.sites.find((k) => LAYER.doc?.sites[k].kind !== 'seat') as number] = 0;
      domainStep();
      expect(domainWon(d), d.id).toBe(false);
      sweep(d);
      wallet(HUMAN).gold = 0;
      const drops = G.loot.drops.length;
      domainStep();
      expect([domainWon(d), wallet(HUMAN).gold], d.id).toEqual([true, DOMAIN_PRIZE.whole.gold]);
      expect(G.loot.drops.length).toBe(drops + DOMAIN_PRIZE.whole.rolls);
      domainStep();
      expect(wallet(HUMAN).gold).toBe(DOMAIN_PRIZE.whole.gold);
    }
    expect(Object.keys(G.scn.won).sort()).toEqual([...DOMAIN_IDS].sort());
  });
  test('a pack that comes back later does not undo it, a lost landmark does not take the boon', () => {
    const d = spot('canyon');
    const [k] = d.camps;
    G.camps[G.scn.camp[k]].left = 0;
    domainStep();
    G.camps[G.scn.camp[k]].left = 5;
    expect(domainLeft(d).packs).toBe(d.camps.length - 1);
    sweep(d);
    domainStep();
    G.scn.own[d.sites[0]] = 0;
    domainStep();
    expect(domainWon(d)).toBe(true);
  });
  test('its landmarks tell what is missing, then what it brought', () => {
    const d = spot('sky');
    const k = d.sites[1];
    const { packs, sites } = domainLeft(d);
    expect(domainLines(k)).toEqual([
      `拿下整片苍穹神庭：${boonText('sky', 1)}`,
      `还差 ${packs} 处守军、${sites} 座建筑`,
    ]);
    sweep(d);
    domainStep();
    expect(domainLines(k)).toEqual([`已拿下整片苍穹神庭：${boonText('sky', 1)}`]);
    expect(domainLines(-1)).toEqual([]);
  });
  test('the save tells it apart', () => {
    const was = stateHash();
    sweep(spot('grove'));
    const swept = stateHash();
    domainStep();
    expect(new Set([was, swept, stateHash()]).size).toBe(3);
  });
});

describe('the boons', () => {
  beforeEach(() => start('vast'));
  test('attack, healing, wounds, towers and the hero’s skills, as the panels say', () => {
    const s = uSpawn('guardsman', CAMP.x - 9, CAMP.z + 9, HUMAN);
    const b = placeBuilding('tower', CAMP.x + 14, CAMP.z + 14, true) ?? BLD[BLD.length - 1];
    const wound = (): number => {
      s.hp = s.def.hp;
      uDamage(s, 10, 'normal');
      return s.def.hp - s.hp;
    };
    const now = (): number[] => [shotDmg(s, 100), regenBreakdown(s).final, wound(), bldDmg(b), cdOf('dawn', 1)];
    const was = now();
    G.scn.won = { canyon: 1, grove: 1, court: 1, sky: 1, arcane: 1 };
    const { canyon, grove, court, sky, arcane } = DOMAIN_BOON;
    const want = [
      was[0] * (1 + canyon),
      was[1] + grove,
      was[2] * (1 - court),
      was[3] * (1 + sky),
      was[4] * (1 - arcane),
    ];
    now().forEach((v, k) => {
      expect(v, `${k}`).toBeCloseTo(want[k], 4);
    });
    for (const a of [atkBreakdown(s), bldAtkBreakdown(b)])
      expect(a.base + a.parts.reduce((n, p) => n + p.delta, 0)).toBeCloseTo(a.final, 4);
  });
  test('the grove heals by itself', () => {
    const healed = (won: number): number => {
      SOL.length = 0;
      G.scn.won = { grove: won };
      const s = uSpawn('guardsman', CAMP.x - 9, CAMP.z + 9, HUMAN);
      s.hp = 10;
      runSim(2);
      return s.hp;
    };
    expect(healed(1) - healed(0)).toBeCloseTo(DOMAIN_BOON.grove * 2, 0);
  });
});

test('a march on a small map brings half of it', () => {
  start('small');
  const [d] = DOMAINS;
  sweep(d);
  wallet(HUMAN).gold = 0;
  domainStep();
  expect(G.scn.won[d.id]).toBe(MARCH_SHARE);
  expect(wallet(HUMAN).gold).toBe(DOMAIN_PRIZE.march.gold);
});
