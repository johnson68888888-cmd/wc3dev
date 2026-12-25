// The table of fighters is whole: everyone who can take the field has one full row, and no second place holds a number.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { FIEND_STATS, isFiend } from './calamity-wild.ts';
import { ARMOR_TYPES, ATTACK_TYPES } from './damage.ts';
import { CROWD_STATS, HEFT, LEGION_STATS, SPECIAL_STATS, WILD_STATS } from './foe-stats.ts';
import { foeRow } from './foes.ts';
import { WILDLIFE } from './frontier.ts';
import { GUARD_IDS, GUARD_KEY, GUARD_RANK, guardOf } from './hall-posts.ts';
import { HOST } from './legion.ts';
import { statsOf } from './lords.ts';
import { ZRANK, ZT, ZTYPE } from './zombies.ts';

/** These borrow a body only: a plain zombie, and the two whose worth is their actor's (C01, C02). */
const BY_ACTOR: readonly string[] = ['none', 'champion', 'leader'];
const FIELDS = ['hp', 'dmg', 'bdmg', 'range', 'rate', 'spd', 'armor', 'body', 'heft'] as const;
const rows = [
  ...ZT.map((_, type) => foeRow(type, 0, 0)),
  ...Object.values(ZRANK).map((rank) => foeRow(ZTYPE.fat, rank, 0)),
  ...HOST.map((_, k) => foeRow(ZTYPE.walker, 0, k + 1)),
];

test('every kind has a full row of real numbers', () => {
  for (const r of rows) {
    for (const f of FIELDS) expect(Number.isFinite(r[f]) && r[f] >= 0, `${r.name} ${f}`).toBe(true);
    // a coffin neither walks nor strikes
    for (const f of ['hp', 'body'] as const) expect(r[f], `${r.name} ${f}`).toBeGreaterThan(0);
    expect(ATTACK_TYPES, r.name).toContain(r.atkType);
    expect(ARMOR_TYPES, r.name).toContain(r.armorType);
    expect(Object.values(HEFT), r.name).toContain(r.heft);
    expect(r.name).not.toBe('');
  }
  // one shape: the hot loops read these rows for every zombie, every step
  expect(new Set(rows.map((r) => Object.keys(r).join())).size).toBe(1);
});

test('every rank has a row of its own and none passes for the body it borrows', () => {
  for (const [key, rank] of Object.entries(ZRANK)) {
    if (BY_ACTOR.includes(key)) continue;
    expect(foeRow(ZTYPE.fat, rank, 0).name, key).not.toBe(CROWD_STATS.fat.name);
    const own = statsOf(rank);
    if (own) expect(foeRow(ZTYPE.fat, rank, 0), key).toMatchObject({ hp: own.hp, dmg: own.dmg, spd: own.spd });
  }
  for (const key of Object.keys(SPECIAL_STATS)) expect(ZRANK).toHaveProperty(key);
});

test('every rank has one number, one name and no gap, so that nobody passes for another', () => {
  const ranks = Object.values(ZRANK).toSorted((a, b) => a - b);
  expect(ranks).toEqual(ranks.map((_, k) => k));
  expect(new Set(Object.values(GUARD_KEY)).size).toBe(GUARD_IDS.length);
});

test('a falling tree spares the calamities alone: other halls have higher ranks than theirs', () => {
  for (const id of GUARD_IDS) expect(isFiend(guardOf(GUARD_RANK[id])), id).toBe(id in FIEND_STATS);
});

test('the legion and the wild have a row for each actor and no row without one', () => {
  expect(Object.keys(LEGION_STATS).sort()).toEqual(HOST.map((h) => h.id).sort());
  expect(Object.keys(WILD_STATS).sort()).toEqual(Object.keys(WILDLIFE).sort());
  for (const h of HOST) {
    const r = LEGION_STATS[h.id as keyof typeof LEGION_STATS];
    expect(h.moves[0].duration, `${h.id}: the period is the length of its basic blow`).toBe(r.rate);
    expect(h.moves[0].skill.amount, h.id).toBe(r.dmg);
  }
});

test('the files of ranks and moves hold rules, never a second set of numbers', () => {
  const FILES = ['night', 'ram', 'breaker', 'bloat', 'frontier', 'girth', 'heft', 'legion', 'zombies'];
  for (const f of FILES) {
    const text = readFileSync(new URL(`./${f}.ts`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    expect(text.match(/\b(hp|dmg|bdmg|rate|armor|health): [\d.]+/g) ?? [], f).toEqual(ALSO[f] ?? []);
  }
  const tracks: object[] = JSON.parse(readFileSync(new URL('./legion-tracks.json', import.meta.url), 'utf8'));
  for (const u of tracks) for (const k of ['hp', 'dmg', 'speed', 'range']) expect(u).not.toHaveProperty(k);
});
/** Numbers in those files that belong to a rule, not to a fighter: what a burst does, what night multiplies. */
const ALSO: Readonly<Record<string, readonly string[]>> = { night: ['dmg: 1.25'], bloat: ['dmg: 40'] };
