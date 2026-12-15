// The faction registry (design/horde-buildings.md 2.1): rows match FACTION ids, every building and soldier kind has
// one default owner, colours are palette variables, relations are symmetric, territory bits fit a byte.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { CAMP_F, FLOW_F, HUMAN, TERR_RING, terrBit } from '../sim/faction.ts';
import { BDEF } from './buildings.ts';
import { FACTION, FACTION_COUNT, FACTIONS, RELATION, RELATIONS, RES_KEYS } from './factions.ts';
import { UDEF } from './units.ts';
import { ZTYPE } from './zombies.ts';

const css = readFileSync(new URL('../style/base.css', import.meta.url), 'utf8');

test('each row sits at its FACTION id', () => {
  expect(FACTIONS.map((d) => d.key)).toEqual(Object.keys(FACTION));
  for (const [k, f] of Object.entries(FACTION)) expect(FACTIONS[f].key).toBe(k);
});

test('every building and soldier kind has exactly one default owner; zombie kinds are known', () => {
  const once = (lists: readonly (readonly string[])[], all: readonly string[]): void => {
    const flat = lists.flat();
    expect([...flat].sort()).toEqual([...all].sort());
  };
  const primary = FACTIONS.filter((d) => d.key !== 'ally');
  for (const key of FACTIONS[FACTION.ally].builds) expect(FACTIONS[HUMAN].builds).toContain(key);
  expect(FACTIONS[FACTION.ally].units).toEqual(['ranger']);
  once(
    primary.map((d) => d.builds),
    Object.keys(BDEF),
  );
  once(
    primary.map((d) => d.units),
    Object.keys(UDEF),
  );
  // zombie kinds are shared: the flow faction's crowd has them all, camp guards are some of them
  expect([...FACTIONS[FLOW_F].crowd].sort()).toEqual(Object.keys(ZTYPE).sort());
  for (const d of FACTIONS) for (const k of d.crowd) expect(Object.keys(ZTYPE)).toContain(k);
});

test('rows use known resources, palette colours and building keys in their lose rules', () => {
  for (const d of FACTIONS) {
    for (const r of d.res) expect(RES_KEYS).toContain(r);
    expect(css).toContain(`${d.color}:`);
    for (const r of d.lose) if (r.kind === 'fallen') for (const k of r.keys) expect(d.builds).toContain(k);
    if (d.build === 'none') expect(d.builds).toEqual([]);
  }
});

test('one faction each is led by the player, walks the flow field and holds the camps', () => {
  expect(FACTIONS[HUMAN].lead).toBe('player');
  expect(FACTIONS[FLOW_F].flow).toBe(true);
  expect(FACTIONS[CAMP_F].camps).toBe(true);
});

test('relations are symmetric and each faction is its own ally', () => {
  expect(RELATIONS.length).toBe(FACTION_COUNT);
  for (let a = 0; a < FACTION_COUNT; a++) {
    expect(RELATIONS[a].length).toBe(FACTION_COUNT);
    expect(RELATIONS[a][a]).toBe(RELATION.ally);
    for (let b = 0; b < FACTION_COUNT; b++) expect(RELATIONS[a][b]).toBe(RELATIONS[b][a]);
  }
});

test('territory bits fit the byte grid', () => {
  expect(FACTION_COUNT).toBeLessThanOrEqual(8);
  expect(TERR_RING & terrBit(HUMAN)).not.toBe(0);
});
