// The court's step: one clock for its fighters, its towers, everything in flight and every blow still to come.
import './acts-elite.ts';
import './acts-empress.ts';
import './acts-goddess.ts';
import './acts-rank.ts';
import './acts-witch.ts';
import { rake } from '../sky/blows.ts';
import { clearWar } from '../sky/war.ts';
import { DEEDS } from './acts.ts';
import { flyShots } from './flight.ts';
import type { Mage } from './mage.ts';
import { atEase } from './mage-kit.ts';
import { clearMarks, pair } from './marks.ts';
import { clearRealm, forgetSigns, REALM } from './realm.ts';
import { MAGES, mageBy } from './roster.ts';
import { SPIRES } from './spires.ts';
import { TRIOS } from './trio.ts';
import { dropWards, stepWards } from './wards.ts';
import { fadeGhosts, SHELTER } from './weaver.ts';

const TICK = 0.5;
function runDue(): void {
  const { time } = REALM;
  const now = REALM.due.filter((d) => d.at <= time);
  if (!now.length) return;
  REALM.due = REALM.due.filter((d) => d.at > time);
  for (const d of now.sort((a, b) => a.at - b.at)) if (!d.by.who || !mageBy(d.by.who)?.down) DEEDS[d.deed](d);
}
function burn(): void {
  for (const s of REALM.strips) {
    if (s.next > REALM.time) continue;
    s.next += TICK;
    for (const key of rake(s.by, s.x, s.z, s.yaw, -s.long / 2, s.long / 2, s.half, s.dmg))
      pair('steam', s.by, key, s.dmg * 3, s.cast);
  }
  REALM.strips = REALM.strips.filter((s) => s.until > REALM.time);
}
/** Room each keeps round the body, in its radii, and how fast one gives way, m/s. */
const ROOM = 1.15;
const GIVES = 3;
/** Nobody stands in a comrade: the lighter gives way, whoever is striking holds the ground. */
function spread(dt: number): void {
  const all = MAGES.filter((m) => !m.down && !m.key);
  for (const [k, m] of all.entries()) for (const o of all.slice(k + 1)) shove(m, o, dt);
}
function shove(m: Mage, o: Mage, dt: number): void {
  const [dx, dz] = [o.x - m.x || 0.01, o.z - m.z];
  const d = Math.hypot(dx, dz);
  const over = (m.kin.body + o.kin.body) * ROOM - d;
  if (over <= 0) return;
  const push = Math.min(over, GIVES * dt) / d;
  const [a, b] = [atEase(m.clip) ? o.kin.body : 0, atEase(o.clip) ? m.kin.body : 0];
  if (!(a + b)) return;
  m.shift((-dx * push * a) / (a + b), (-dz * push * a) / (a + b));
  o.shift((dx * push * b) / (a + b), (dz * push * b) / (a + b));
}
/** `live`: one step of a fighter, who may have a body in the match (house.ts). */
export function stepCourt(dt: number, live: (m: Mage, dt: number) => void): void {
  REALM.time += dt;
  stepWards();
  forgetSigns();
  if (quiet()) return;
  // whoever is called during the step takes his first one in the next
  for (const m of [...MAGES]) live(m, dt);
  spread(dt);
  fadeGhosts();
  for (const s of SPIRES) s.step(dt);
  flyShots(dt);
  runDue();
  burn();
}
/** Nobody of the court is about, nor anything of theirs in the air: most steps of most matches. */
const quiet = (): boolean =>
  !(MAGES.length + SPIRES.length + REALM.shots.length + REALM.due.length + REALM.strips.length);
/** Nobody of the court is left, nor anything of what they did. */
export function clearRoll(): void {
  MAGES.length = SPIRES.length = 0;
  dropWards();
  clearMarks();
  clearRealm();
  SHELTER.clear();
  TRIOS.clear();
}
export function clearCourt(): void {
  clearRoll();
  clearWar();
}
