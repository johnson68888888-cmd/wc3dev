// The legacy record across games (IndexedDB, apart from saves and replays): shards, the vault, the item picked to
// bring in. Settles a game's shards at its end; a stored item becomes a vault heirloom (legacy-gear.ts).
import { signal } from '@preact/signals';
import { createSaveSlots } from '@wc3dev/core';
import { LEGACY, TREE, TREE_KEYS, type TreeKey, type TreeLevels } from './data/legacy.ts';
import { G } from './game-state.ts';
import type { Gear } from './gear.ts';
import { heirloom, runShards } from './legacy-gear.ts';

/** The stored record. Bump `v` when its shape changes (an older record then reads as a fresh one). */
export interface LegacyRec {
  v: number;
  shards: number;
  vault: Gear[];
  /** legacy talent levels bought (data/legacy.ts TREE) */
  tree: TreeLevels;
}
const VERSION = 1;
const KEY = 'legacy';
const store = createSaveSlots<LegacyRec>('bastion3d-legacy', VERSION);
const fresh = (): LegacyRec => ({ v: VERSION, shards: 0, vault: [], tree: {} });

/** The record as last read or written. */
export const legacy = signal<LegacyRec>(fresh());
/** Vault index of the item the next game brings in, or -1. */
export const carryPick = signal(-1);
/** The next game starts without legacy: no item, no talents. */
export const pureRun = signal(false);
/** The game that ended: shards it earned, whether an item of it went to the vault. Null while playing. */
export const runEnd = signal<{ shards: number; stored: boolean } | null>(null);

function save(rec: LegacyRec): void {
  legacy.value = rec;
  void store.put(KEY, rec);
}
export async function loadLegacy(): Promise<void> {
  legacy.value = { ...fresh(), ...(await store.get(KEY)) };
}

/** The game ended: its shards go to the record. */
export function settleRun(win: boolean): void {
  const shards = runShards(win);
  runEnd.value = { shards, stored: false };
  save({ ...legacy.value, shards: legacy.value.shards + shards });
}

/** Why the gear in hero slot `slot` can't go to the vault now, or ''. */
export function storeCheck(slot: number): string {
  if (!runEnd.value) return '对局结束后才能存入';
  if (runEnd.value.stored) return '每局只能存入一件';
  if (legacy.value.vault.length >= LEGACY.vaultSlots) return '传承仓库已满';
  const it = G.hero.items[slot];
  return typeof it === 'object' && it ? '' : '只能存入装备';
}

/** Stores the gear in hero slot `slot` as a vault heirloom. */
export function storeGear(slot: number): void {
  const it = G.hero.items[slot];
  if (storeCheck(slot) || typeof it !== 'object' || !it) return;
  runEnd.value = { shards: runEnd.value?.shards ?? 0, stored: true };
  save({ ...legacy.value, vault: [...legacy.value.vault, heirloom(it)] });
}

/** Throws vault item i away. */
export function dropVault(i: number): void {
  if (carryPick.value === i) carryPick.value = -1;
  else if (carryPick.value > i) carryPick.value--;
  save({ ...legacy.value, vault: legacy.value.vault.filter((_, k) => k !== i) });
}

/** Why legacy talent k can't be raised a level now, or ''. */
export function treeBuyCheck(k: TreeKey): string {
  const lv = legacy.value.tree[k] ?? 0;
  const cost = TREE[k].cost[lv];
  if (cost === undefined) return '已满级';
  return legacy.value.shards < cost ? '碎片不足' : '';
}

/** Raises legacy talent k a level for its shards. */
export function treeBuy(k: TreeKey): void {
  if (treeBuyCheck(k)) return;
  const lv = legacy.value.tree[k] ?? 0;
  const rec = legacy.value;
  save({ ...rec, shards: rec.shards - (TREE[k].cost[lv] as number), tree: { ...rec.tree, [k]: lv + 1 } });
}

/** The legacy start command for the next game (a copy of the vault item, the talents), or null for a pure game. */
export function legacyCmd(): { t: 'legacy'; gear: Gear | null; tree: TreeLevels } | null {
  if (pureRun.value) return null;
  const gear = legacy.value.vault[carryPick.value] ?? null;
  const tree = legacy.value.tree;
  if (!gear && !TREE_KEYS.some((k) => tree[k])) return null;
  return { t: 'legacy', gear: gear && structuredClone(gear), tree: { ...tree } };
}
