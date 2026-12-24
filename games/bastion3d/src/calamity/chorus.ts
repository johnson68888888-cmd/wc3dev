// Great moves take turns: over one place the next warning never lights before the last one has landed, and who has the
// answer to a move waits for it and gives it. One record of the match says what everybody hears now.
import { KINDS, kindOf } from '../data/calamity-nests.ts';
import { ANSWERS, CHORUS, GREAT } from '../data/calamity-war.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { ARENA } from './arena.ts';
import type { Calamity } from './calamity.ts';
import { LENS, ownX, ownZ, worldX, worldZ } from './lens.ts';
import { preyNear } from './prey.ts';

const { hypot } = Math;
const far = (m: Calamity, p: { x: number; z: number }): number => hypot(worldX(m.x) - p.x, worldZ(m.z) - p.z);
/** No great move of another falls, or has just fallen, where this one would strike. */
export function mayToll(m: Calamity): boolean {
  const { toll: heard } = G.unsealed;
  if (!heard || heard.who === m.who || ARENA.time >= heard.lands + CHORUS.gap[0]) return true;
  const at = m.mark ? { x: worldX(m.mark.x), z: worldZ(m.mark.z) } : { x: worldX(m.x), z: worldZ(m.z) };
  return hypot(at.x - heard.x, at.z - heard.z) > CHORUS.place;
}
/** m begins `move`: whoever stands about it hears a great one, or one that somebody answers. */
export function toll(m: Calamity, move: string): void {
  if (!GREAT.has(move) && ANSWERS[move]?.of !== m.form) return;
  const { hits = [], seconds } = m.clipOf();
  const { x, z } = m.mark ?? m;
  const lands = ARENA.time + (hits.at(-1) ?? seconds) / m.rate;
  // a small one does not take the word from a great one that still falls
  const heard = G.unsealed.toll;
  if (heard && heard.lands > ARENA.time && GREAT.has(heard.move) && !GREAT.has(move)) return;
  G.unsealed.toll = { who: m.who, move, x: worldX(x), z: worldZ(z), lands };
}
/** m has the answer to what is heard: it waits for the blow and strikes after it. True while it has nothing else to
 *  do. */
export function answer(m: Calamity, dt: number): boolean {
  const { toll: heard } = G.unsealed;
  const reply = heard && ANSWERS[heard.move];
  if (!reply || reply.by !== m.form || heard.who === m.who || far(m, heard) > CHORUS.reach) return false;
  const now = ARENA.time;
  if (now > heard.lands + CHORUS.gap[1] || (m.ready.get(reply.move) ?? 0) > heard.lands + CHORUS.gap[0]) return false;
  const [x, z] = [ownX(heard.x), ownZ(heard.z)];
  if (hypot(x - m.x, z - m.z) > m.nature.close) {
    m.go(x, z, dt);
    return true;
  }
  if (m.face(x, z, dt) > 0.2) m.go(x, z, dt);
  else m.stand();
  if (now < heard.lands + CHORUS.gap[0]) return true;
  const near = preyNear(x, z, 12 / LENS.k);
  m.mark = near.find((p) => p.kind !== 'wall') ?? near[0];
  if (m.mark && Math.abs(m.bearing(m.mark)) < 0.6) m.start(reply.move);
  return true;
}
/** m takes on its second form: on a map everybody is told. */
export function proclaim(m: Calamity): void {
  if (m.duty) EV.emit(E.calamityWoke, worldX(m.x), 0, worldZ(m.z), KINDS.indexOf(kindOf(m.form)), m.who);
}
