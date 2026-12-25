// The faction registry (design/horde-buildings.md 2.1): rows match FACTION ids, every building and soldier kind has
// one default owner, relations are symmetric, territory bits fit a byte.
import { expect, test } from 'vitest';
import { CAMP_F, FLOW_F, HUMAN, TERR_RING, terrBit } from '../sim/faction.ts';
import { BDEF } from './buildings.ts';
import { FACTION, FACTION_COUNT, FACTIONS, RELATION, RELATIONS, RES_KEYS } from './factions.ts';
import { UDEF } from './units.ts';

test('each row sits at its FACTION id', () => {
  expect(FACTIONS.map((d) => d.key)).toEqual(Object.keys(FACTION));
  for (const [k, f] of Object.entries(FACTION)) expect(FACTIONS[f].key).toBe(k);
});

test('every building and soldier kind has exactly one default owner', () => {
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
});

test('rows use known resources and building keys in their lose rules', () => {
  for (const d of FACTIONS) {
    for (const r of d.res) expect(RES_KEYS).toContain(r);
    for (const r of d.lose) if (r.kind === 'fallen') for (const k of r.keys) expect(d.builds).toContain(k);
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
