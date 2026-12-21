// The legacy record across games (IndexedDB, apart from saves and replays): shards, the vault, the item picked to
// bring in. Settles a game's shards at its end; a stored item becomes a vault heirloom (legacy-gear.ts).
import { signal } from '@preact/signals';
import { createSaveSlots } from '@wc3dev/core';
import { delegatedRun } from '../ai/control-state.ts';
import { LEGACY, TREE, TREE_KEYS, type TreeKey, type TreeLevels } from '../data/legacy.ts';
import { TRIALS } from '../data/trials.ts';
import type { Gear } from '../gear/gear.ts';
import { toast } from '../hud/toast.ts';
import { t } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
import { achName, check, runFacts } from './achievements.ts';
import { heirloom, runShards } from './legacy-gear.ts';

/** The stored record. Bump `v` when its shape changes (an older record then reads as a fresh one). */
export interface LegacyRec {
  v: number;
  shards: number;
  vault: Gear[];
  /** legacy talent levels bought (data/legacy.ts TREE) */
  tree: TreeLevels;
  /** the highest trial unlocked (data/trials.ts; 0: none yet) */
  trial: number;
  /** codex entries seen and codex pages paid (codex.ts) */
  codex: string[];
  paid: string[];
  /** achievements unlocked (data/achievements.ts ids) */
  ach: string[];
}
/** The record's current shape version. */
export const LEGACY_VERSION = 1;
const KEY = 'legacy';
const store = createSaveSlots<LegacyRec>('bastion3d-legacy', LEGACY_VERSION);
const fresh = (): LegacyRec => ({
  v: LEGACY_VERSION,
  shards: 0,
  vault: [],
  tree: {},
  trial: 0,
  codex: [],
  paid: [],
  ach: [],
});

/** The record as last read or written. */
export const legacy = signal<LegacyRec>(fresh());
/** Vault index of the item the next game brings in, or -1. */
export const carryPick = signal(-1);
/** The next game starts without legacy: no item, no talents. */
export const pureRun = signal(false);
/** The trial level the next game is played at (0: none). */
export const trialPick = signal(0);
/** The game that ended: shards it earned, whether an item of it went to the vault, a trial it unlocked (0: none).
 *  Null while playing. */
export const runEnd = signal<{ shards: number; stored: boolean; unlocked: number } | null>(null);

/** Writes the record. */
export function saveLegacy(rec: LegacyRec): void {
  legacy.value = rec;
  void store.put(KEY, rec);
}
export async function loadLegacy(): Promise<void> {
  legacy.value = { ...fresh(), ...(await store.get(KEY)) };
}

/** The game ended: its shards go to the record, new achievements unlock (toast); a win at the highest trial unlocked
 *  (on a hard enough difficulty) unlocks the next. */
export function settleRun(win: boolean): void {
  if (G.rules.dayCycle) return;
  const shards = runShards(win);
  const rec = legacy.value;
  const up = win && G.diff >= TRIALS.fromDiff && G.trial === rec.trial && rec.trial < TRIALS.max;
  const trial = up ? rec.trial + 1 : rec.trial;
  runEnd.value = { shards, stored: false, unlocked: up ? trial : 0 };
  const ach = delegatedRun() ? [] : check(runFacts(win), rec.ach);
  saveLegacy({ ...rec, shards: rec.shards + shards, trial, ach: [...rec.ach, ...ach] });
  for (const id of ach) toast(t`成就解锁：${achName(id)}`, 'good');
}

/** Why the gear in hero slot `slot` can't go to the vault now, or ''. Pass `replaceIdx` to swap into a full vault. */
export function storeCheck(slot: number, replaceIdx?: number): string {
  if (!runEnd.value) return t`对局结束后才能存入`;
  if (runEnd.value.stored) return t`每局只能存入一件`;
  const vault = legacy.value.vault;
  if (vault.length >= LEGACY.vaultSlots) {
    if (replaceIdx === undefined) return t`传承仓库已满`;
    if (replaceIdx < 0 || replaceIdx >= vault.length) return t`请先选择要替换的旧传承装备`;
  }
  const it = G.hero.items[slot];
  if (typeof it !== 'object' || !it) return t`只能存入装备`;
  return it.art ? t`神器不能存入传承仓库` : '';
}

/** Stores the gear in hero slot `slot` as a vault heirloom, replacing `replaceIdx` when the vault is full. */
export function storeGear(slot: number, replaceIdx?: number): void {
  const it = G.hero.items[slot];
  if (storeCheck(slot, replaceIdx) || typeof it !== 'object' || !it) return;
  const next = heirloom(it);
  const old = legacy.value.vault;
  const replacing = replaceIdx !== undefined && replaceIdx >= 0 && replaceIdx < old.length;
  const vault = replacing ? old.map((g, i) => (i === replaceIdx ? next : g)) : [...old, next];
  if (replacing && carryPick.value === replaceIdx) carryPick.value = -1;
  runEnd.value = { shards: runEnd.value?.shards ?? 0, stored: true, unlocked: runEnd.value?.unlocked ?? 0 };
  saveLegacy({ ...legacy.value, vault });
}

/** Throws vault item i away. */
export function dropVault(i: number): void {
  if (carryPick.value === i) carryPick.value = -1;
  else if (carryPick.value > i) carryPick.value--;
  saveLegacy({ ...legacy.value, vault: legacy.value.vault.filter((_, k) => k !== i) });
}

/** Why legacy talent k can't be raised a level now, or ''. */
export function treeBuyCheck(k: TreeKey): string {
  const lv = legacy.value.tree[k] ?? 0;
  const cost = TREE[k].cost[lv];
  if (cost === undefined) return t`已满级`;
  return legacy.value.shards < cost ? t`碎片不足` : '';
}

/** Raises legacy talent k a level for its shards. */
export function treeBuy(k: TreeKey): void {
  if (treeBuyCheck(k)) return;
  const lv = legacy.value.tree[k] ?? 0;
  const rec = legacy.value;
  saveLegacy({ ...rec, shards: rec.shards - (TREE[k].cost[lv] as number), tree: { ...rec.tree, [k]: lv + 1 } });
}

type LegacyCmd = { t: 'legacy'; gear: Gear | null; tree: TreeLevels; trial: number };
/** The legacy start command for the next game (a copy of the vault item, the talents, the trial; a pure game brings
 *  only the trial), or null when it brings nothing. */
export function legacyCmd(): LegacyCmd | null {
  const trial = Math.min(trialPick.value, legacy.value.trial);
  const gear = pureRun.value ? null : (legacy.value.vault[carryPick.value] ?? null);
  const tree = pureRun.value ? {} : legacy.value.tree;
  if (!gear && !trial && !TREE_KEYS.some((k) => tree[k])) return null;
  return { t: 'legacy', gear: gear && structuredClone(gear), tree: { ...tree }, trial };
}
