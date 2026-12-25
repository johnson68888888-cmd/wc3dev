// What every fighter's row holds, whoever it fights for, and the one list that gives a kind its names and its rank.
import type { ArmorType, AtkType } from './damage.ts';

/**
 * The numbers a duel is made of. The rows of soldiers, guards, lords and the horde all extend it: one name per number.
 */
export interface Worth {
  name: string;
  hp: number;
  /** One basic blow. */
  dmg: number;
  /** m from its own middle to the victim's. */
  range: number;
  /** Seconds from one basic blow to the next. */
  rate: number;
  /** m/s */
  spd: number;
  /** Damage taken is cut by armor × ARMOR_K / (1 + armor × ARMOR_K) (units.ts). */
  armor: number;
  armorType: ArmorType;
  atkType: AtkType;
}

/** One kind's line: the rank its zombie row carries, what `ZRANK` calls that rank, and the army's name for it (its
 *  portrait, icon and camp too). */
export type Line = readonly [rank: number, call: string, key: string];
interface Names<T extends Readonly<Record<string, Line>>> {
  readonly rank: { readonly [K in keyof T]: T[K][0] };
  readonly call: { readonly [K in keyof T as T[K][1]]: T[K][0] };
  readonly key: { readonly [K in keyof T]: T[K][2] };
}
/** Reads a power's lines three ways: rank by id, rank by `ZRANK` name, army key by id. */
export function roster<const T extends Readonly<Record<string, Line>>>(lines: T): Names<T> {
  const all = Object.entries(lines);
  return {
    rank: Object.fromEntries(all.map(([id, [rank]]) => [id, rank])),
    call: Object.fromEntries(all.map(([, [rank, call]]) => [call, rank])),
    key: Object.fromEntries(all.map(([id, [, , key]]) => [id, key])),
  } as unknown as Names<T>;
}
