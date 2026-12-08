// Settings backup: the prefs (best scores included) and the legacy record as one versioned JSON file, exported to disk
// and imported back with strict validation (a bad file changes nothing).

import { parseGear } from './backup-gear.ts';
import { CODEX_PAGES } from './codex.ts';
import { ACHIEVEMENTS } from './data/achievements.ts';
import { LEGACY, TREE, TREE_KEYS } from './data/legacy.ts';
import { TRIALS } from './data/trials.ts';
import { carryPick, LEGACY_VERSION, type LegacyRec, legacy, saveLegacy } from './legacy.ts';
import { normalizePrefs, PREFS, type Prefs, replacePrefs } from './prefs.ts';

export const BACKUP_VERSION = 1;
const APP = 'bastion3d';
const MAX_SHARDS = 1e9;

/** What a backup file holds. */
export interface Backup {
  app: typeof APP;
  v: number;
  prefs: Prefs;
  legacy: LegacyRec;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const intIn = (v: unknown, lo: number, hi: number): v is number =>
  Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;

/** `v` as a list of distinct ids from `allowed`, or null. */
function idList(v: unknown, allowed: ReadonlySet<string>): string[] | null {
  if (!Array.isArray(v) || v.length > allowed.size) return null;
  if (!v.every((x) => typeof x === 'string' && allowed.has(x))) return null;
  return new Set(v).size === v.length ? (v as string[]) : null;
}

const ACH_IDS = new Set<string>(ACHIEVEMENTS.map((a) => a.id));
const PAGE_KEYS = new Set(CODEX_PAGES.map((p) => p.key));
const CODEX_IDS = new Set(CODEX_PAGES.flatMap((p) => p.entries.map((e) => e.id)));

function parseTree(v: unknown): LegacyRec['tree'] | null {
  if (!isObj(v)) return null;
  const tree: LegacyRec['tree'] = {};
  for (const [k, n] of Object.entries(v)) {
    const key = TREE_KEYS.find((t) => t === k);
    if (!key || !intIn(n, 0, TREE[key].cost.length)) return null;
    tree[key] = n;
  }
  return tree;
}

/** The legacy record in `v`, or null when it has the wrong version, an unknown field or an out-of-range value. */
export function parseLegacy(v: unknown): LegacyRec | null {
  if (!isObj(v) || v.v !== LEGACY_VERSION) return null;
  const tree = parseTree(v.tree);
  const codex = idList(v.codex, CODEX_IDS);
  const paid = idList(v.paid, PAGE_KEYS);
  const ach = idList(v.ach, ACH_IDS);
  const vault = Array.isArray(v.vault) && v.vault.length <= LEGACY.vaultSlots ? v.vault.map(parseGear) : null;
  if (!tree || !codex || !paid || !ach || !vault || vault.includes(null)) return null;
  if (!intIn(v.shards, 0, MAX_SHARDS) || !intIn(v.trial, 0, TRIALS.max)) return null;
  return {
    v: LEGACY_VERSION,
    shards: v.shards,
    vault: vault as LegacyRec['vault'],
    tree,
    trial: v.trial,
    codex,
    paid,
    ach,
  };
}

/** The backup file's text for these prefs and legacy record. */
export function serializeBackup(prefs: Prefs, rec: LegacyRec): string {
  const b: Backup = { app: APP, v: BACKUP_VERSION, prefs, legacy: rec };
  return JSON.stringify(b);
}

/** The backup in `text` (prefs clamped by the prefs normaliser), or why the file can't be used. */
export function parseBackup(text: string): Backup | string {
  let o: unknown;
  try {
    o = JSON.parse(text);
  } catch {
    return '不是备份文件';
  }
  if (!isObj(o) || o.app !== APP) return '不是备份文件';
  if (o.v !== BACKUP_VERSION) return '备份文件版本不支持';
  if (!isObj(o.prefs)) return '备份文件已损坏';
  const rec = parseLegacy(o.legacy);
  if (!rec) return '备份文件已损坏';
  return { app: APP, v: BACKUP_VERSION, prefs: normalizePrefs(o.prefs), legacy: rec };
}

/** Downloads the prefs and the legacy record as a backup file. */
export function exportBackup(): void {
  const url = URL.createObjectURL(new Blob([serializeBackup(PREFS, legacy.value)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'bastion3d.backup.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url));
}

/** Replaces the prefs and the legacy record with the backup in `text`: '' once done, else why it can't. */
export function importBackup(text: string): string {
  const b = parseBackup(text);
  if (typeof b === 'string') return b;
  replacePrefs(b.prefs);
  saveLegacy(b.legacy);
  carryPick.value = -1;
  return '';
}
