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
import { clearMarks, EMBERS, FROST, pair, SEALS } from './marks.ts';
import { clearRealm, type Due, forgetSigns, REALM } from './realm.ts';
import { MAGES, mageBy } from './roster.ts';
import { SPIRES } from './spires.ts';
import { TRIOS } from './trio.ts';
import { dropWards, stepWards } from './wards.ts';
import { fadeGhosts, SHELTER } from './weaver.ts';

const TICK = 0.5;
// Take the due batch before dispatch. Another spell scheduled by a landing belongs to the next step.
const ready: Due[] = [];
const byTime = (a: Due, b: Due): number => a.at - b.at;
function runDue(): void {
  const { due, time } = REALM;
  if (!due.length) return;
  let left = 0;
  for (let k = 0; k < due.length; k++) {
    const d = due[k];
    if (d.at <= time) ready.push(d);
    else due[left++] = d;
  }
  if (!ready.length) return;
  due.length = left;
  if (ready.length > 1) ready.sort(byTime);
  for (let k = 0; k < ready.length; k++) {
    const d = ready[k];
    if (!d.by.who || !mageBy(d.by.who)?.down) DEEDS[d.deed](d);
  }
  ready.length = 0;
}
function burn(): void {
  if (!REALM.strips.length) return;
  for (const s of REALM.strips) {
    if (s.next > REALM.time) continue;
    s.next += TICK;
    for (const key of rake(s.by, s.x, s.z, s.yaw, -s.long / 2, s.long / 2, s.half, s.dmg))
      pair('steam', s.by, key, s.dmg * 3, s.cast);
  }
  const strips = REALM.strips;
  let kept = 0;
  for (let k = 0; k < strips.length; k++) if (strips[k].until > REALM.time) strips[kept++] = strips[k];
  strips.length = kept;
}
/** Room each keeps round the body, in its radii, and how fast one gives way, m/s. */
const ROOM = 1.15;
const GIVES = 3;
/** Nobody stands in a comrade: the lighter gives way, whoever is striking holds the ground. */
function spread(dt: number): void {
  for (let k = 0; k < MAGES.length; k++) {
    const m = MAGES[k];
    if (m.down || m.key) continue;
    for (let j = k + 1; j < MAGES.length; j++) {
      const o = MAGES[j];
      if (!o.down && !o.key) shove(m, o, dt);
    }
  }
}
function shove(m: Mage, o: Mage, dt: number): void {
  const dx = o.x - m.x || 0.01;
  const dz = o.z - m.z;
  const d = Math.hypot(dx, dz);
  const over = (m.kin.body + o.kin.body) * ROOM - d;
  if (over <= 0) return;
  const push = Math.min(over, GIVES * dt) / d;
  const a = atEase(m.clip) ? o.kin.body : 0;
  const b = atEase(o.clip) ? m.kin.body : 0;
  if (!(a + b)) return;
  m.shift((-dx * push * a) / (a + b), (-dz * push * a) / (a + b));
  o.shift((dx * push * b) / (a + b), (dz * push * b) / (a + b));
}
// Expired entries need not survive the whole match. Derive the sweep from the saved clock,
// even if the last caster has fallen. Map.forEach avoids an iterator and a pair for every entry.
function forgetCold(until: number, key: number): void {
  if (until <= REALM.time) FROST.delete(key);
}
function forgetLayer<T extends { until: number }>(own: T, key: number, all: Map<number, T>): void {
  if (own.until <= REALM.time) all.delete(key);
}
function forgetMarks(): void {
  FROST.forEach(forgetCold);
  EMBERS.forEach(forgetLayer);
  SEALS.forEach(forgetLayer);
  SHELTER.forEach(forgetLayer);
}

/** `live`: one step of a fighter, who may have a body in the match (house.ts). */
export function stepCourt(dt: number, live: (m: Mage, dt: number) => void): void {
  const sweep = Math.floor(REALM.time / TICK);
  REALM.time += dt;
  if (Math.floor(REALM.time / TICK) !== sweep) forgetMarks();
  stepWards();
  forgetSigns();
  if (quiet()) return;
  // whoever is called during the step takes his first one in the next
  // Roster removals run below and in the owning house after the court step.
  for (let i = 0, n = MAGES.length; i < n; i++) live(MAGES[i], dt);
  spread(dt);
  fadeGhosts();
  for (let i = 0; i < SPIRES.length; i++) SPIRES[i].step(dt);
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
