// Shared save & metadata stores (zero 3D imports so the launcher reads continue info on instant boot).
// Uses Tauri Rust async atomic file IO on desktop (off main thread, zero IndexedDB stalls) and IndexedDB on web.

import { createSaveSlots, type SaveSlots } from '@wc3dev/core';
import { tauriInvoke } from '../app/tauri.ts';
import { BUILDING_STUDY, STUDY_SLOT } from '../data/building-study.ts';
import { SAVE_SLOTS } from '../data/view.ts';
import { canContinue, slotList } from '../hud/state.ts';
import { SAVE_VERSION, type Save } from './save.ts';
import { clearSlot, metaKey, migrateLegacy, newestSlot, type SaveMeta } from './save-meta.ts';
import { createTauriSlots } from './tauri-slots.ts';

function pickSlots<T extends { v: number }>(name: string, version: number): SaveSlots<T> {
  return !BUILDING_STUDY && tauriInvoke() ? createTauriSlots<T>(version) : createSaveSlots<T>(name, version);
}

export const saves = pickSlots<Save>(STUDY_SLOT, SAVE_VERSION);
export const metas = pickSlots<SaveMeta>(STUDY_SLOT, SAVE_VERSION);

export function readMetas(): Promise<(SaveMeta | undefined)[]> {
  return Promise.all(Array.from({ length: SAVE_SLOTS + 1 }, (_, n) => metas.get(metaKey(n))));
}

/** Re-reads the slot metas into `slotList` and the continue button's visibility. */
export async function refreshSlots(): Promise<void> {
  const list = await readMetas();
  slotList.value = list;
  canContinue.value = newestSlot(list) >= 0;
}

/** Deletes slot `n` and refreshes the live slot list and continue button state. */
export async function removeSlot(n: number): Promise<void> {
  await clearSlot(saves, metas, n);
  await refreshSlots();
}

let migrated = false;
/** Shows the continue button when a save exists (first call also moves a pre-slot save into slot 0). */
export async function offerContinue(): Promise<void> {
  if (!migrated && !BUILDING_STUDY) {
    migrated = true;
    await migrateLegacy(saves, metas);
  }
  await refreshSlots();
}
