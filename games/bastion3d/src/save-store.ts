// Shared IndexedDB save & metadata stores (zero 3D imports so the launcher reads continue info on instant boot).
import { createSaveSlots } from '@wc3dev/core';
import { SAVE_SLOTS } from './data/view.ts';
import { canContinue, slotList } from './hud/state.ts';
import { SAVE_VERSION, type Save } from './save.ts';
import { metaKey, migrateLegacy, newestSlot, type SaveMeta } from './save-meta.ts';

export const saves = createSaveSlots<Save>('bastion3d', SAVE_VERSION);
export const metas = createSaveSlots<SaveMeta>('bastion3d', SAVE_VERSION);

export function readMetas(): Promise<(SaveMeta | undefined)[]> {
  return Promise.all(Array.from({ length: SAVE_SLOTS + 1 }, (_, n) => metas.get(metaKey(n))));
}

/** Re-reads the slot metas into `slotList` and the continue button's visibility. */
export async function refreshSlots(): Promise<void> {
  const list = await readMetas();
  slotList.value = list;
  canContinue.value = newestSlot(list) >= 0;
}

let migrated = false;
/** Shows the continue button when a save exists (first call also moves a pre-slot save into slot 0). */
export async function offerContinue(): Promise<void> {
  if (!migrated) {
    migrated = true;
    await migrateLegacy(saves, metas);
  }
  await refreshSlots();
}
