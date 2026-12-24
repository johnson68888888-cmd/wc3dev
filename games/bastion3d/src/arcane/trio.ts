// Who she was, beside the empress as long as she stands: the witch and the goddess float behind her, untouchable, and
// make her moves with her. Into her ordinary blow one of them in turn puts what is hers, into a greater move both.
import { beatOf, type MageMove } from '../data/arcane.ts';
import { MOMENT, TRINE } from '../data/arcane-lord.ts';
import type { P3 } from '../sky/act-kit.ts';
import { groundY } from '../world/heights.ts';
import type { Mage } from './mage.ts';
import { REALM, sign } from './realm.ts';

/** 1 the witch, on her right; -1 the goddess. */
export type Side = 1 | -1;
interface Trio {
  readonly from: number;
  /** How many ordinary blows they have had a hand in. */
  blows: number;
  /** When which of them strikes. */
  beats: { at: number; side: Side }[];
}
/** By the empress they belong to. */
export const TRIOS = new Map<number, Trio>();
/** Where one of them floats. */
export function phantomAt(m: Pick<Mage, 'spot' | 'clip' | 't'>, side: Side): P3 {
  // with her back to them she has the crowd behind her: they stand level with her
  const back = m.clip === 'Flash' && m.t >= MOMENT.gone ? 0 : TRINE.back;
  return m.spot(-back, TRINE.up, side * TRINE.side);
}
/** They are with her from now on; gone when she falls or is another. */
export function accompany(m: Mage): void {
  if (m.id !== 'S07' || m.down) TRIOS.delete(m.who);
  else if (!TRIOS.has(m.who)) {
    TRIOS.set(m.who, { from: REALM.time, blows: 0, beats: [] });
    sign('trinity', m.x, groundY(m.x, m.z), m.z, m.yaw);
  }
}
/** Whose turn it is in the ordinary blow she is striking. */
export const turnIn = (who: number): Side => ((TRIOS.get(who)?.blows ?? 1) % 2 ? 1 : -1);
/** The blow of each move they make with her. */
const TOGETHER: Readonly<Record<string, number>> = { Attack: 0, Pull: 0, Flash: 2, Ultimate: 0 };
/** She begins `move`. */
export function followed(m: Mage, move: MageMove): void {
  const blow = TOGETHER[move.clip];
  if (m.id !== 'S07' || blow === undefined) return;
  accompany(m);
  const t = TRIOS.get(m.who);
  if (!t) return;
  const at = REALM.time + beatOf('S07', move.clip, blow);
  t.beats = t.beats.filter((b) => b.at > REALM.time - 3);
  if (move.clip === 'Attack') t.blows++;
  for (const side of [1, -1] as const) if (move.clip !== 'Attack' || side === turnIn(m.who)) t.beats.push({ at, side });
}
