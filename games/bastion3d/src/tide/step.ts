// The court's rules for the army's step: who starts which move, the clock of each move, and the water let loose.
import { hypot, lerpAngle } from '@wc3dev/core';
import { COURT_STATS, EMPRESS_RAGE, isCourt } from '../data/court-wild.ts';
import { COURT, courtClip, type Deed, TIDE } from '../data/tide.ts';
import { ANIM } from '../sim/anim-mode.ts';
import { G } from '../sim/game-state.ts';
import { countFoes } from '../units/foe-query.ts';
import { foe, nearestBody } from '../units/foes.ts';
import { addHouse, type GuestRules, type Shape } from '../units/guest.ts';
import { pushApart } from '../units/soldier-spacing.ts';
import type { Soldier } from '../units/units.ts';
import { Z } from '../zombies/zombies.ts';
import { type Cast, cast, join, type Member, type Move, memberOf, splash, TIDES } from './court.ts';
import { keyOf } from './foes.ts';
import { BEATS, forewarn, slideBy } from './moves.ts';
import { arcStep, flyStep, mendStep, mineStep, wounded } from './shots.ts';
import { backflowStep, depthsStep, eddyStep, slamStep, spillStep, wallsStep } from './waters.ts';
import { enrol, wildOf, wildStep, wildStrike } from './wild.ts';

const TURN = 7;
export const actOf = (m: Member, move: Move): Deed => (move === 'blow' ? COURT[m.id].blow : COURT[m.id].skills[move]);

/** Starts `move` at foe `mark` or, without one, at (x, z). */
export function begin(m: Member, move: Move, mark: number, x: number, z: number): void {
  const act = actOf(m, move);
  const { s } = m;
  const left = move === 'blow' && m.id === 'C2' && m.left;
  Object.assign(m, { move, clip: left ? 'AttackL' : act.clip, t: 0, beats: 0, mark, x, z, thrown: 0 });
  if (move === 'blow') m.left = !m.left;
  else m.wait[move] = act.cd;
  s.vx = s.vz = 0;
  s.mode = ANIM.attack;
  // the ground is told at once where the blow falls, so she faces it before the water does
  if (mark || x !== s.x || z !== s.z)
    if (['slam', 'walls', 'depths'].includes(move)) s.yaw = Math.atan2(x - s.x, z - s.z);
  forewarn(m);
  if (move !== 'blow') splash('cast', m, s.x, COURT_STATS[m.id].sc, s.z);
}
/** A daze or death: the move ends, and water not yet loose sinks away. */
function breakOff(m: Member): void {
  m.move = '';
  m.thrown = 0;
  for (const c of TIDES.casts)
    if (c.by === m && !c.loose && c.end < 0) {
      c.end = c.t;
      c.cut = true;
    }
}
function run(m: Member, dt: number): void {
  const { s } = m;
  const act = actOf(m, m.move as Move);
  const clip = courtClip(m.id, m.clip);
  const q = foe(m.mark);
  if (q && m.t < act.lock) {
    m.x = q.x;
    m.z = q.z;
    if (!['slam', 'walls', 'depths', 'eddy'].includes(m.move))
      s.yaw = lerpAngle(s.yaw, Math.atan2(q.x - s.x, q.z - s.z), Math.min(1, dt * TURN));
  }
  m.t += dt;
  if (m.move === 'shear') slideBy(m, dt);
  const hits = clip.hits ?? [];
  while (m.beats < hits.length && m.t >= hits[m.beats]) BEATS[m.move as Move](m, m.beats++);
  s.vx = s.vz = 0;
  if (!m.wild) pushApart(s, dt);
  if (m.t < clip.seconds) return;
  m.move = '';
  s.mode = ANIM.idle;
}

/** Not now, whatever the crowd: resting, too far off, or a veil nobody needs yet. */
function idleSkill(m: Member, move: Move, range: number, d: number): boolean {
  if ((m.wait[move] ?? 0) > 0 || d > range || move === 'mend') return true;
  if (move === 'depths' && m.wild && m.s.hp > m.s.def.hp * EMPRESS_RAGE) return true;
  return move === 'veil' && !TIDES.only && (m.veil > 0 || m.s.hp > m.s.def.hp * 0.75);
}
/** The first skill that is ready, has its reach and finds the crowd it wants. */
function choose(m: Member, x: number, z: number, d: number): Move | '' {
  const { only } = TIDES;
  if (only === 'none' || only === 'blow') return '';
  for (const [key, act] of Object.entries(COURT[m.id].skills).reverse()) {
    const move = key as Move;
    if ((only && only !== move) || idleSkill(m, move, act.range, d)) continue;
    if (!only && !m.wild && act.crowd && countFoes(m.s.f, x, z, 4.5) < act.crowd) continue;
    return move;
  }
  return '';
}
export function tryCast(m: Member, key: number, x: number, z: number): boolean {
  const move = choose(m, x, z, hypot(x - m.s.x, z - m.s.z));
  if (!move) return false;
  begin(m, move, key, x, z);
  return true;
}
function healer(m: Member): boolean {
  if (m.id !== 'PB' || (m.wait.mend ?? 0) > 0 || (TIDES.only && TIDES.only !== 'mend')) return false;
  const act = COURT.PB.skills.mend;
  const s = wounded(m.s.f, m.s.x, m.s.z, act.range);
  if (!s || (!TIDES.only && s.share > 0.85)) return false;
  begin(m, 'mend', 0, s.x, s.z);
  if (s.key !== keyOf(m)) m.s.yaw = Math.atan2(s.x - m.s.x, s.z - m.s.z);
  return true;
}
/** Bow and staff step back from whoever has come too close, unless the next shot is ready. */
function giveGround(m: Member, dt: number): boolean {
  const { keep } = COURT[m.id];
  const { s } = m;
  if (!keep || s.cd <= 0 || s.path) return false;
  const q = nearestBody(s.f, s.x, s.z, keep);
  if (!q) return false;
  const d = Math.max(0.1, hypot(q.x - s.x, q.z - s.z));
  s.vx = ((s.x - q.x) / d) * s.def.spd * 0.8;
  s.vz = ((s.z - q.z) / d) * s.def.spd * 0.8;
  s.yaw = lerpAngle(s.yaw, Math.atan2(s.vx, s.vz), Math.min(1, dt * TURN));
  s.mode = ANIM.move;
  pushApart(s, dt);
  return true;
}
function clocks(m: Member, dt: number): void {
  const { s } = m;
  for (const k of Object.keys(m.wait) as Move[]) m.wait[k] = Math.max(0, (m.wait[k] ?? 0) - dt);
  m.hurt = s.hp < m.hp - 0.5 ? 0 : m.hurt + dt;
  m.hp = s.hp;
  m.still = hypot(s.x - s.px, s.z - s.pz) < 0.25 * dt || m.move ? m.still + dt : 0;
  for (const e of m.dents) e.t += dt;
  if (m.veil <= 0) return;
  m.veilT -= dt;
  if (m.veilT <= 0) spill(m);
}
function spill(m: Member): void {
  m.veil = 0;
  cast('spill', m, m.s.x, m.s.z, m.s.yaw, { loose: true });
}
/** Its step before the army's own; true when nothing is left to do. */
export function memberStep(m: Member, dt: number): boolean {
  clocks(m, dt);
  if (m.s.daze > 0) {
    if (m.move) breakOff(m);
    return false;
  }
  if (m.move) {
    m.s.cd = Math.max(m.s.cd, 0.05);
    run(m, dt);
    return true;
  }
  return healer(m) || giveGround(m, dt);
}

/** Set by rival.ts: the step of a hostile one. */
export const RIVAL = { step: memberStep };
const house: Partial<GuestRules> = {
  enrol,
  step(s, dt) {
    const id = s.def.guest?.id;
    if (!id || !isCourt(id)) return false;
    const m = memberOf(s) ?? join(s, id);
    return !!m && (m.proxy ? RIVAL.step(m, dt) : memberStep(m, dt));
  },
  cast(s, zi) {
    const m = memberOf(s);
    return !!m && tryCast(m, Z.id[zi], Z.x[zi], Z.z[zi]);
  },
  blow(s, zi) {
    const m = memberOf(s);
    if (!m) return;
    if (TIDES.only && TIDES.only !== 'blow') s.cd = 0.1;
    else begin(m, 'blow', Z.id[zi], Z.x[zi], Z.z[zi]);
  },
  take(s, dmg) {
    const m = memberOf(s);
    return m ? soak(m, dmg) : dmg;
  },
  firm: (s: Soldier) => {
    const m = memberOf(s);
    return m?.id === 'T1' && m.still > TIDE.ballast.after;
  },
  after: tidesStep,
  holds(i) {
    if (TIDES.held.size && TIDES.held.has(Z.id[i])) return true;
    if (!Z.rank[i] || !TIDES.members.length) return false;
    const m = TIDES.members.find((q) => q.proxy === Z.id[i]);
    return !!m && (!m.wild || m.move !== '');
  },
  strike: (i, s) => wildStrike(i, s, ACTS),
  bear(i, dmg) {
    const m = wildOf(i);
    return m ? soak(m, dmg) : dmg;
  },
  rooted(i) {
    const m = wildOf(i);
    return m?.id === 'T1' && m.still > TIDE.ballast.after;
  },
  shape(i) {
    const m = TIDES.members.find((q) => q.proxy === Z.id[i]);
    return m && SHAPES[m.id];
  },
  // a hostile one is struck through its zombie row, never twice
  hides: (s) => TIDES.members.some((m) => m.s === s && m.proxy > 0 && !m.wild),
};
const HIGH = 2.6;
const SHAPES = Object.fromEntries(
  Object.entries(COURT_STATS).map(([id, { body }]) => [id, { body, high: HIGH }]),
) as Readonly<Record<Member['id'], Shape>>;
const ACTS = { clocks, run, breakOff, healer, tryCast, begin };
addHouse(house);

/** Her veil takes the blow and keeps its dent; what is too much for it goes through. */
function soak(m: Member, dmg: number): number {
  if (m.veil <= 0) return dmg;
  const near = nearestBody(m.s.f, m.s.x, m.s.z, 6);
  if (m.dents.length >= 6) m.dents.shift();
  m.dents.push({ yaw: near ? Math.atan2(near.x - m.s.x, near.z - m.s.z) : m.s.yaw, t: 0 });
  const left = m.veil - dmg;
  splash('block', m, m.s.x, 2, m.s.z, Math.min(dmg, m.veil), m.dents.at(-1)?.yaw);
  if (left > 0) {
    m.veil = left;
    return 0;
  }
  spill(m);
  return -left;
}

const STEPS: Readonly<Record<Cast['kind'], (c: Cast, dt: number) => void>> = {
  lance: flyStep,
  pearl: flyStep,
  spear: flyStep,
  pierce: flyStep,
  arc: arcStep,
  mend: mendStep,
  mine: (c) => mineStep(c, TIDES.casts),
  slam: slamStep,
  eddy: eddyStep,
  walls: wallsStep,
  spill: spillStep,
  backflow: backflowStep,
  depths: depthsStep,
};
/** How long the wet ground of each is still to be seen after it ended (s). */
const LINGER: Partial<Record<Cast['kind'], number>> = {
  eddy: 3.5,
  walls: 3.5,
  depths: 6,
  slam: 3,
  mine: 2.5,
  spill: 2,
  backflow: 2,
};

function ageStep(m: Member, dt: number): void {
  if (m.wild && !m.dead) wildStep(m, dt, ACTS);
  if (m.s.alive) return;
  if (!m.dead) breakOff(m);
  m.dead += dt;
}
/** A fallen fighter is forgotten after this many seconds. */
const GONE = 14;
/** Once per step, after the soldiers. */
function tidesStep(dt: number): void {
  TIDES.time = G.time;
  if (!TIDES.members.length && !TIDES.casts.length) return;
  for (let i = 0; i < TIDES.members.length; i++) ageStep(TIDES.members[i], dt);
  for (let i = 0; i < TIDES.casts.length; i++) {
    const c = TIDES.casts[i];
    c.t += dt;
    STEPS[c.kind](c, dt);
  }
  clearSpent(TIDES);
}
function clearSpent({ casts, members }: typeof TIDES): void {
  for (let k = casts.length - 1; k >= 0; k--)
    if (casts[k].end >= 0 && casts[k].t > casts[k].end + (LINGER[casts[k].kind] ?? 1)) casts.splice(k, 1);
  for (let k = members.length - 1; k >= 0; k--)
    if (members[k].dead > GONE && !casts.some((c) => c.by === members[k])) members.splice(k, 1);
}
