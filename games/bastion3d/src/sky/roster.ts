// Who of the forge stands on the field, and whom its menders look after: machines and every friend on two legs.
import { UNIT } from '../data/sky-units.ts';
import { foe, patients, restore } from '../units/foes.ts';
import type { Fighter } from './fighter.ts';
import type { Striker } from './striker.ts';
import type { Tower } from './tower.ts';
import { WAR } from './war.ts';

export const FIGHTERS: Fighter[] = [];
/** The towers that are in the fight. */
export const TOWERS: Tower[] = [];
export function clearRoster(): void {
  FIGHTERS.length = TOWERS.length = 0;
}
export const fighterBy = (who: number): Fighter | undefined => FIGHTERS.find((f) => f.who === who);

/** Somebody to mend: a machine that nobody else keeps count of by its number, anybody else by his key as a foe. */
export interface Mate {
  readonly who: number;
  readonly key: number;
}
interface Worn extends Mate {
  x: number;
  z: number;
  /** Height of its middle, radius of its body. */
  y: number;
  r: number;
  share: number;
  /** Its life when whole. */
  full: number;
}
/** Friends of `by` within `r` metres who have lost blood, the worst first. */
export function worn(by: Striker, r: number): Worn[] {
  const out: Worn[] = [];
  for (const f of FIGHTERS) {
    const { hp: full, high, body } = UNIT[f.id];
    const share = f.hp / full;
    if (f === by || f.key || f.f !== by.f || f.down || share >= 0.995 || Math.hypot(f.x - by.x, f.z - by.z) > r)
      continue;
    out.push({ who: f.who, key: 0, x: f.x, z: f.z, y: high, r: body, share, full });
  }
  for (const p of patients(by.f, by.x, by.z, r))
    if (p.key !== by.key)
      out.push({ who: 0, key: p.key, x: p.x, z: p.z, y: p.y, r: p.r, share: p.share, full: p.full });
  return out.sort((a, b) => a.share - b.share || a.who - b.who || a.key - b.key);
}
/** Where a mate is now, or nothing once it has fallen. */
export function mateAt(m: Mate): { x: number; z: number } | undefined {
  if (!m.who) return foe(m.key);
  const f = fighterBy(m.who);
  return f?.down ? undefined : f;
}
export function mendMate(m: Mate, by: number): void {
  WAR.mended += m.who ? (fighterBy(m.who)?.heal(by) ?? 0) : restore(m.key, by);
}
