// The legacy record across games (IndexedDB, apart from saves and replays): shards, the vault, the item picked to
// bring in. Settles a game's shards at its end; a stored item becomes a vault heirloom (legacy-gear.ts).
import { signal } from '@preact/signals';
import { createSaveSlots } from '@wc3dev/core';
import { LEGACY } from './data/legacy.ts';
import { G } from './game-state.ts';
import type { Gear } from './gear.ts';
import { heirloom, runShards } from './legacy-gear.ts';

/** The stored record. Bump `v` when its shape changes (an older record then reads as a fresh one). */
export interface LegacyRec {
  v: number;
  shards: number;
  vault: Gear[];
}
const VERSION = 1;
const KEY = 'legacy';
const store = createSaveSlots<LegacyRec>('bastion3d-legacy', VERSION);
const fresh = (): LegacyRec => ({ v: VERSION, shards: 0, vault: [] });

/** The record as last read or written. */
export const legacy = signal<LegacyRec>(fresh());
/** Vault index of the item the next game brings in, or -1. */
export const carryPick = signal(-1);
/** The game that ended: shards it earned, whether an item of it went to the vault. Null while playing. */
export const runEnd = signal<{ shards: number; stored: boolean } | null>(null);

function save(rec: LegacyRec): void {
  legacy.value = rec;
  void store.put(KEY, rec);
}
export async function loadLegacy(): Promise<void> {
  legacy.value = (await store.get(KEY)) ?? fresh();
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

/** The item the next game brings in (a copy: it stays in the vault), or null. */
export const carried = (): Gear | null => legacy.value.vault[carryPick.value] ?? null;
