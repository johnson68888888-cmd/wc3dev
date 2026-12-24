// Who she was, beside the empress: the witch and the goddess float behind her, untouchable, and follow her next moves
// each with one of their own.
import { beatOf, type MageMove } from '../data/arcane.ts';
import { STROKE, TRINE } from '../data/arcane-lord.ts';
import type { P3 } from '../sky/act-kit.ts';
import { foe } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { DEEDS } from './acts.ts';
import { dealCard } from './acts-witch.ts';
import type { Mage } from './mage.ts';
import { sweepOut } from './page-blows.ts';
import { fallsDue, REALM, sign } from './realm.ts';
import { mageBy } from './roster.ts';

interface Trio {
  readonly from: number;
  until: number;
  left: number;
  /** When the witch deals and when the goddess writes. */
  readonly beats: [witch: number, goddess: number][];
}
/** By the empress they belong to. */
export const TRIOS = new Map<number, Trio>();
export function trioOf(m: Pick<Mage, 'who' | 'down'>): Trio | undefined {
  const t = TRIOS.get(m.who);
  return t && t.until > REALM.time && !m.down ? t : undefined;
}
/** Where one of them floats: `side` 1 the witch, -1 the goddess. */
export const phantomAt = (m: Pick<Mage, 'spot'>, side: number): P3 => m.spot(-TRINE.back, TRINE.up, side * TRINE.side);
export function callTrio(m: Mage): void {
  TRIOS.set(m.who, { from: REALM.time, until: REALM.time + TRINE.lasts, left: TRINE.moves, beats: [] });
}
/** What each of her moves is worth when it is followed, in ordinary blows. */
const WORTH: Readonly<Record<string, number>> = { Attack: 1, Pull: 2, Ultimate: 4 };
/** She begins `move`: half a beat after its blow the witch deals, and after her the goddess writes. */
export function followed(m: Mage, move: MageMove): void {
  const t = trioOf(m);
  const worth = WORTH[move.clip];
  if (!t?.left || m.id !== 'S07' || !worth) return;
  const beat = beatOf('S07', move.clip, move.clip === 'Attack' ? 0 : 1);
  t.left--;
  t.beats.push([REALM.time + beat + 0.12, REALM.time + beat + 0.5]);
  const dmg = m.dmg * TRINE.share * worth;
  fallsDue(beat + 0.12, 'witchfollows', m.by, m.cast, m.x, m.z, { size: t.left % 3, dmg, keys: [m.mark] });
  fallsDue(beat + 0.5, 'goddessfollows', m.by, m.cast, m.x, m.z, { dmg, keys: [m.mark] });
  if (!t.left) t.until = Math.min(t.until, REALM.time + beat + 1.7);
}
/** The one they go for now, or where she aimed. */
function goalOf(m: Mage, key: number): [number, number] {
  const q = foe(key);
  return q ? [q.x, q.z] : [m.aim.x, m.aim.z];
}
Object.assign(DEEDS, {
  witchfollows({ by, cast, size, dmg, keys }) {
    const m = mageBy(by.who);
    if (!m) return;
    const [x, y, z] = phantomAt(m, 1);
    dealCard({ by, cast }, [x, y + 2.8, z], goalOf(m, keys[0]), size, dmg, keys[0]);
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
