// Shared save & metadata stores (zero 3D imports so the launcher reads continue info on instant boot).
// Uses Tauri Rust async atomic file IO on desktop (off main thread, zero IndexedDB stalls) and IndexedDB on web.

import { createSaveSlots, type SaveSlots } from '@wc3dev/core';
import { tauriInvoke } from '../app/tauri.ts';
import { BUILDING_STUDY, STUDY_SLOT } from '../data/building-study.ts';
import { SAVE_SLOTS } from '../data/view.ts';
import { activeSlotSandbox, campaignSlots, sandboxSlots } from '../hud/state.ts';
import { SAVE_VERSION, type Save } from './save.ts';
import { clearSlot, metaKey, migrateLegacy, type SaveMeta } from './save-meta.ts';
import { createTauriSlots } from './tauri-slots.ts';

function pickSlots<T extends { v: number }>(name: string, version: number): SaveSlots<T> {
  return !BUILDING_STUDY && tauriInvoke() ? createTauriSlots<T>(version) : createSaveSlots<T>(name, version);
}

export const saves = pickSlots<Save>(STUDY_SLOT, SAVE_VERSION);
export const metas = pickSlots<SaveMeta>(STUDY_SLOT, SAVE_VERSION);

/** Each bank has its own autosave and manual slots; existing campaign keys stay unchanged. */
export const bankSlot = (n: number, sandbox: boolean): number => (sandbox ? n + 100 : n);

export function readMetas(sandbox = false): Promise<(SaveMeta | undefined)[]> {
  return Promise.all(Array.from({ length: SAVE_SLOTS + 1 }, (_, n) => metas.get(metaKey(bankSlot(n, sandbox)))));
}

/** Updates a slot bank without switching the visible selection. */
export async function refreshSlots(sandbox: boolean): Promise<void> {
  const bank = sandbox ? sandboxSlots : campaignSlots;
  bank.value = await readMetas(sandbox);
}

/** Deletes slot `n` and refreshes the live slot list and continue button state. */
export async function removeSlot(n: number): Promise<void> {
  const sandbox = activeSlotSandbox.value;
  await clearSlot(saves, metas, bankSlot(n, sandbox));
  await refreshSlots(sandbox);
}

let migrated = false;
/** Shows the continue button when a save exists (first call also moves a pre-slot save into slot 0). */
export async function offerContinue(): Promise<void> {
  if (!migrated && !BUILDING_STUDY) {
    migrated = true;
    await migrateLegacy(saves, metas);
  }
  await Promise.all([refreshSlots(false), refreshSlots(true)]);
}
