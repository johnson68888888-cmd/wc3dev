// The order of pushes matters. Do not use a snapshot of all final overlaps as earlier soldiers
// have already slid, and later ones may have been displaced, recruited or killed.
import { SpacingGrid } from '@wc3dev/kernels';
import { heftOf, YIELD } from '../data/heft.ts';
import { isGiant } from '../data/lords.ts';
import { MAX_MAP_EDGE } from '../data/map.ts';
import { SOLDIER } from '../data/units.ts';
import type { Soldier } from './units.ts';

const FIRST = 512;
const CAP = 16384;
let pool: SpacingGrid | undefined;
export let contacts: SpacingGrid | undefined;

export function spacingRadius(s: Soldier): number {
  if (s.def.guest) return s.def.guest.body;
  return isGiant(s.def.key) ? s.def.sc * 0.32 : SOLDIER.spacing * 0.5;
}

/** Before the first map. Never grow Wasm memory inside the army step. */
export function prepareContacts(): void {
  pool ??= new SpacingGrid(MAX_MAP_EDGE, 1, CAP, YIELD);
}

export function beginContacts(army: readonly Soldier[]): void {
  contacts = undefined;
  if (!pool || army.length < FIRST || army.length > CAP) return;
  const rows = pool.rows;
  for (let i = 0; i < army.length; i++) {
    const s = army[i];
    rows[i * 4] = s.x;
    rows[i * 4 + 1] = s.z;
    rows[i * 4 + 2] = s.alive ? spacingRadius(s) : -1;
    rows[i * 4 + 3] = heftOf(s.def);
  }
  pool.index(army.length);
  contacts = pool;
}

export function moveContact(s: Soldier): void {
  contacts?.move(s.slot, s.x, s.z, s.alive ? spacingRadius(s) : -1, heftOf(s.def));
}

/** A slot replacement or untracked scripted move resumes live candidate checks for the rest of this pass. */
export function endContacts(): void {
  contacts = undefined;
}
