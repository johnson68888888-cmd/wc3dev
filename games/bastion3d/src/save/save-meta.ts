// Save slot bookkeeping: per-slot meta records (what the slot list shows), slot keys, newest slot, legacy key move.
import type { SaveFault, SaveSlots } from '@wc3dev/core';
import { DIFFICULTIES } from '../data/game.ts';
import { MAP_CHOICES, type MapSpec } from '../data/map.ts';
import { t } from '../i18n/t.ts';
import type { Save } from './save.ts';

/** What a slot list row shows; stored beside the save so listing never loads a whole save. */
export interface SaveMeta {
  v: number;
  /** epoch ms the slot was written */
  time: number;
  wave: number;
  /** map size and biome names */
  map: string;
  difficulty: string;
  heroLevel: number;
}

/** Key of slot `n` (0: quick save / autosave); the meta record sits under `metaKey`. */
export const slotKey = (n: number): string => `slot${n}`;
export const metaKey = (n: number): string => `meta${n}`;
/** The single key saves lived under before slots. */
export const LEGACY_KEY = 'quick';

function mapLabel(map: MapSpec): string {
  return t`${MAP_CHOICES.size.options[map.size]}图·${MAP_CHOICES.biome.options[map.biome]}`;
}
export function difficultyName(diff: number): string {
  return DIFFICULTIES.find((d) => d.v === diff)?.name ?? `×${diff}`;
}
/** Where a game stands: before the first wave it is still preparing. */
export const waveName = (wave: number): string => (wave ? t`第 ${wave} 波` : t`备战中`);
export function slotMeta(save: Save, time: number): SaveMeta {
  const { g } = save;
  return {
    v: save.v,
    time,
    wave: g.wave,
    map: mapLabel(g.map),
    difficulty: difficultyName(g.diff),
    heroLevel: g.hero.level,
  };
}
/** Slot number of the newest meta, -1 when every slot is empty. */
export function newestSlot(metas: readonly (SaveMeta | undefined)[]): number {
  let best = -1;
  for (let n = 0; n < metas.length; n++) {
    const m = metas[n];
    if (m && (best < 0 || m.time > (metas[best]?.time ?? 0))) best = n;
  }
  return best;
}

/** Writes `save` and its meta into slot `n`; null when stored, else why not. */
export async function writeSlot(
  saves: SaveSlots<Save>,
  metas: SaveSlots<SaveMeta>,
  n: number,
  save: Save,
  time: number,
): Promise<SaveFault | null> {
  return (await saves.put(slotKey(n), save)) ?? metas.put(metaKey(n), slotMeta(save, time));
}
export async function clearSlot(saves: SaveSlots<Save>, metas: SaveSlots<SaveMeta>, n: number): Promise<void> {
  await metas.remove(metaKey(n));
  await saves.remove(slotKey(n));
}
/** Moves a save under the old single key into slot 0 (its time unknown: 0); nothing is lost when a write fails. */
export async function migrateLegacy(saves: SaveSlots<Save>, metas: SaveSlots<SaveMeta>): Promise<void> {
  const old = await saves.get(LEGACY_KEY);
  if (old && !(await saves.get(slotKey(0)))) {
    if (await writeSlot(saves, metas, 0, old, 0)) return;
  }
  await saves.remove(LEGACY_KEY);
}
