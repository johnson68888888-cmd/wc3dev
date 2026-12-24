// Who she was, beside the empress as long as she stands: the witch and the goddess float behind her, untouchable, and
// follow her moves with their own. Her ordinary blow one of them in turn, a greater move both.
import { beatOf, type MageMove } from '../data/arcane.ts';
import { MOMENT, STROKE, TRINE } from '../data/arcane-lord.ts';
import type { P3 } from '../sky/act-kit.ts';
import { foe } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { DEEDS } from './acts.ts';
import { dealCard } from './acts-witch.ts';
import type { Mage } from './mage.ts';
import { sweepOut } from './page-blows.ts';
import { fallsDue, REALM, sign } from './realm.ts';
import { mageBy } from './roster.ts';

/** 1 the witch, on her right; -1 the goddess. */
export type Side = 1 | -1;
interface Trio {
  readonly from: number;
  /** How many ordinary blows and how many cards they have answered with. */
  blows: number;
  cards: number;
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
    TRIOS.set(m.who, { from: REALM.time, blows: 0, cards: 0, beats: [] });
    sign('trinity', m.x, groundY(m.x, m.z), m.z, m.yaw);
  }
}
/** Which blow of a move they answer, and what that is worth in ordinary ones. Into the black sun they only pour their
 *  light: whoever stands in a lane is safe from them too. */
const ANSWERS: Readonly<Record<string, readonly [blow: number, worth: number]>> = {
  Attack: [0, 1],
  Pull: [1, 1.6],
  Flash: [2, 2],
  Ultimate: [0, 0],
};
function answer(m: Mage, t: Trio, side: Side, at: number, worth: number): void {
  t.beats.push({ at: REALM.time + at, side });
  if (!worth) return;
  const keys = [m.mark, side > 0 ? t.cards++ % 3 : 0];
  const dmg = m.dmg * TRINE.share * worth;
  fallsDue(at, side > 0 ? 'witchfollows' : 'goddessfollows', m.by, m.cast, m.x, m.z, { dmg, keys });
}
/** She begins `move`. */
export function followed(m: Mage, move: MageMove): void {
  const own = ANSWERS[move.clip];
  if (m.id !== 'S07' || !own) return;
  accompany(m);
  const t = TRIOS.get(m.who);
  if (!t) return;
  const [blow, worth] = own;
  const beat = beatOf('S07', move.clip, blow);
  t.beats = t.beats.filter((b) => b.at > REALM.time - 3);
  if (move.clip === 'Attack') answer(m, t, t.blows++ % 2 ? -1 : 1, beat + 0.2, worth);
  else {
    answer(m, t, 1, worth ? beat + 0.16 : beat, worth);
    answer(m, t, -1, worth ? beat + 0.5 : beat, worth);
  }
}
/** The one they go for now, or where she aimed. */
function goalOf(m: Mage, key: number): [number, number] {
  const q = foe(key);
  return q ? [q.x, q.z] : [m.aim.x, m.aim.z];
}
Object.assign(DEEDS, {
  witchfollows({ by, cast, dmg, keys }) {
    const m = mageBy(by.who);
    if (!m) return;
    const [x, y, z] = phantomAt(m, 1);
    dealCard({ by, cast }, [x, y + 2.8, z], goalOf(m, keys[0]), keys[1], dmg, keys[0]);
  },
  goddessfollows({ by, cast, dmg, keys }) {
    const m = mageBy(by.who);
    if (!m) return;
    const [x, , z] = phantomAt(m, -1);
    const [tx, tz] = goalOf(m, keys[0]);
    const yaw = Math.atan2(tx - x, tz - z);
    sign('stroke', x, groundY(x, z), z, yaw, STROKE.far, [1]);
    sweepOut({ by, cast }, { x, z, yaw }, { far: STROKE.far, half: STROKE.ink, lasts: STROKE.lasts }, dmg);
  },
} satisfies typeof DEEDS);
