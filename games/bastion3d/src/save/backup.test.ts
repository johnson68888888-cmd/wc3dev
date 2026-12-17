// Settings backup: the file round-trips prefs and the legacy record; a wrong version, an unknown field or an
// out-of-range value is refused and changes nothing; prefs are clamped by the prefs normaliser.
import { beforeEach, expect, test } from 'vitest';
import { PREF_DEFAULTS, PREFS } from '../app/prefs.ts';
import { ACHIEVEMENTS } from '../data/achievements.ts';
import { LEGACY, TREE_KEYS } from '../data/legacy.ts';
import { QUALITY } from '../data/quality.ts';
import { TRIALS } from '../data/trials.ts';
import type { Gear } from '../gear/gear.ts';
import { CODEX_PAGES } from '../meta/codex.ts';
import { carryPick, LEGACY_VERSION, type LegacyRec, legacy } from '../meta/legacy.ts';
import { BACKUP_VERSION, importBackup, parseBackup, parseLegacy, serializeBackup } from './backup.ts';

const gear: Gear = {
  base: 'bow',
  q: QUALITY.length - 1,
  lv: 3,
  heir: 7,
  holes: [null, 'jade'],
  aff: [
    { k: 'dmg', v: 20 },
    { k: 'hp', v: 300 },
  ],
};
const rec = (): LegacyRec => ({
  v: LEGACY_VERSION,
  shards: 123,
  vault: [structuredClone(gear)],
  tree: { [TREE_KEYS[0] as string]: 2 },
  trial: TRIALS.max,
  codex: CODEX_PAGES.flatMap((p) => p.entries.map((e) => e.id)).slice(0, 3),
  paid: [CODEX_PAGES[0]?.key as string],
  ach: ACHIEVEMENTS.map((a) => a.id).slice(0, 2),
});
const prefs = { ...PREF_DEFAULTS, gfx: 'low' as const, volFx: 0.5, best: { 'a.b': 80 } };
const file = (patch: Record<string, unknown> = {}): string =>
  JSON.stringify({ ...JSON.parse(serializeBackup(prefs, rec())), ...patch });
const withLegacy = (patch: Record<string, unknown>): string => file({ legacy: { ...rec(), ...patch } });

beforeEach(() => {
  Object.assign(PREFS, PREF_DEFAULTS);
  legacy.value = { ...rec(), shards: 0, vault: [], tree: {} };
  carryPick.value = 2;
});

test('a backup round-trips the prefs (best scores too) and the legacy record', () => {
  const b = parseBackup(serializeBackup(prefs, rec()));
  expect(b).toEqual({ app: 'bastion3d', v: BACKUP_VERSION, prefs, legacy: rec() });
});

test('an unknown version, a foreign file or broken JSON is refused', () => {
  for (const bad of [
    '{oops',
    '7',
    'null',
    '[]',
    file({ app: 'other' }),
    file({ v: BACKUP_VERSION + 1 }),
    file({ v: 0 }),
  ]) {
    expect(typeof parseBackup(bad)).toBe('string');
  }
  expect(typeof parseBackup(file({ prefs: 5 }))).toBe('string');
  expect(typeof parseBackup(withLegacy({ v: LEGACY_VERSION + 1 }))).toBe('string');
});

test('prefs are clamped by the prefs normaliser, not refused', () => {
  const b = parseBackup(file({ prefs: { gfx: 'nope', volFx: 7, lootMin: QUALITY.length, shake: false, x: 1 } }));
  expect(b).toMatchObject({ prefs: { ...PREF_DEFAULTS, shake: false } });
});

test('the legacy record is validated field by field', () => {
  expect(parseLegacy(rec())).toEqual(rec());
  const bad: Record<string, unknown>[] = [
    { shards: -1 },
    { shards: 1.5 },
    { shards: 'many' },
    { trial: TRIALS.max + 1 },
    { tree: { nope: 1 } },
    { tree: { [TREE_KEYS[0] as string]: 99 } },
    { ach: ['nope'] },
    { ach: [ACHIEVEMENTS[0]?.id, ACHIEVEMENTS[0]?.id] },
    { codex: ['leg:nope'] },
    { paid: ['nope'] },
    { vault: Array.from({ length: LEGACY.vaultSlots + 1 }, () => gear) },
    { vault: 'x' },
  ];
  for (const patch of bad) expect(parseLegacy({ ...rec(), ...patch }), JSON.stringify(patch)).toBeNull();
  expect(parseLegacy(null)).toBeNull();
});

test('vault gear: unknown fields, keys and out-of-range values are refused; extras do not leak in', () => {
  const vault = (g: unknown): LegacyRec | null => parseLegacy({ ...rec(), vault: [g] });
  expect(vault({ ...gear })).not.toBeNull();
  expect(vault({ ...gear, ate: [{ k: 'dmg', v: 5 }], lock: 1 })).not.toBeNull();
  const bad: Record<string, unknown>[] = [
    { base: 'nope' },
    { q: QUALITY.length },
    { lv: 0 },
    { aff: [{ k: 'nope', v: 1 }] },
    { aff: [{ k: 'dmg', v: Number.POSITIVE_INFINITY }] },
    { aff: 'x' },
    { art: true },
    { extra: 1 },
    { holes: ['nope'] },
    { constructor: 1 },
    { leg: 'nope' },
    { woke: true },
    { quest: 'dawn' },
    { qn: 1 },
    { curse: 'bleed' },
    { ate: [{ k: 'dmg', v: 5, x: 1 }] },
  ];
  for (const patch of bad) expect(vault({ ...gear, ...patch }), JSON.stringify(patch)).toBeNull();
  expect(vault(null)).toBeNull();
  expect(vault([])).toBeNull();
});

test('importing applies prefs and the record; a bad file changes nothing', () => {
  expect(importBackup(file())).toBe('');
  expect(PREFS).toMatchObject({ gfx: 'low', volFx: 0.5, best: { 'a.b': 80 } });
  expect(legacy.value).toEqual(rec());
  expect(carryPick.value).toBe(-1);
  const before = structuredClone({ ...PREFS });
  const bad = importBackup(withLegacy({ shards: -5 }));
  expect(bad).not.toBe('');
  expect({ ...PREFS }).toEqual(before);
  expect(legacy.value).toEqual(rec());
});
