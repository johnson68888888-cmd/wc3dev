// The lists every move and every later blow is looked up in; the files of moves fill them.
import type { Mage } from './mage.ts';
import type { ArcaneShot, Due } from './realm.ts';

/** Blow `k` of a clip lands: by '<id>.<clip>'. */
export const MAGE_ACTS: Record<string, (m: Mage, k: number) => void> = {};
/** What goes on through a clip, once a step: by '<id>.<clip>'. */
export const DURING: Record<string, (m: Mage, was: number, t: number, dt: number) => void> = {};
/** Whether '<id>.<clip>' is worth making now, for moves that seek no foe. */
export const WANTS: Record<string, (m: Mage) => boolean> = {};
/** What a later blow does. */
export const DEEDS: Record<string, (d: Due) => void> = {};
/** What a shot does beside its wound: to `key`, or 0 when it met only the ground. */
export const LANDS: Partial<Record<ArcaneShot['kind'], (s: ArcaneShot, key: number) => void>> = {};
