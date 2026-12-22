// Public camp diamonds let a detachment approach a lair. Only a sighting identifies an attack target.

import { MAP_SIZES } from '../data/map.ts';
import { RECON as R } from '../data/recon.ts';
import { CAMP_F, HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { N } from '../world/grid.ts';
import { inSight, zInSight } from '../world/vision.ts';
import { campLord } from '../zombies/lord-camps.ts';
import { Z, ZSTATE, zId, zRowOf } from '../zombies/zombies.ts';
import type { ArmyState } from './army-state.ts';
import { travel } from './commander.ts';
import { issue } from './issue.ts';
import { abroad } from './recon.ts';

function visible(i: number) {
  return i >= 0 && zInSight(i) && Z.f[i] === CAMP_F && Z.state[i] !== ZSTATE.dying;
}
const eligible = (s: Soldier) =>
  s.alive &&
  s.ai &&
  s.f === HUMAN &&
  !s.def.hero &&
  !s.dying &&
  !s.def.summon &&
  s.enter < 0 &&
  s.hp > s.def.hp * R.huntHealth;

function remember(a: ArmyState) {
  let pick = -1;
  let best = R.huntRadius as number;
  for (const camp of G.camps) {
    if (!camp.chief) continue;
    const i = zRowOf(camp.chief, -1);
    if (!visible(i)) continue;
    if (Z.id[i] === a.patrol.hunt.target) {
      pick = i;
      break;
    }
    const d = Math.hypot(Z.x[i] - G.campX, Z.z[i] - G.campZ);
    if (d < best) {
      pick = i;
      best = d;
    }
  }
  const t = a.patrol.hunt;
  if (pick >= 0) {
    t.x = Z.x[pick];
    t.z = Z.z[pick];
    t.seen = Z.id[pick];
    t.at = G.time;
  } else if (G.time - t.at > (inSight(t.x, t.z) ? R.reacquire : R.huntRecall)) t.seen = -1;
}
function available(a: ArmyState, s: Soldier) {
  return (
    s.hp >= s.def.hp * (1 - R.retreat) &&
    eligible(s) &&
    !a.patrol.returning.includes(s.id) &&
    !abroad(a, s.id) &&
    !a.patrol.ids.includes(s.id)
  );
}
function surveyDiamond(a: ArmyState) {
  const t = a.patrol.hunt;
  let best = R.huntRadius as number;
  let k = -1;
  for (let i = 0; i < G.camps.length; i++) {
    const c = G.camps[i];
    if (!campLord(i) || !c.left || inSight(c.x, c.z)) continue;
    const d = Math.hypot(c.x - G.campX, c.z - G.campZ);
    if (d >= R.huntRadius) continue;
    const score = t.searches % 2 ? R.huntRadius - d : d;
    if (score < best) {
      best = score;
      k = i;
    }
  }
  if (k < 0) return false;
  t.x = G.camps[k].x;
  t.z = G.camps[k].z;
  return true;
}
function reserves(a: ArmyState) {
  let ready = 0;
  for (const s of SOL) if (available(a, s)) ready++;
  return ready;
}
const minimumRifles = () => (N >= MAP_SIZES.huge ? R.huntMin : R.battery);
const fire = (s: Soldier) => (s.def.dmg * s.def.range) / s.def.rate;
function assign(a: ArmyState, ready: number) {
  const team = a.patrol.hunt;
  // The ready count already excludes scouts and troops resting after a sortie.
  const cap = Math.min(R.huntTeam, Math.ceil(ready / 2), ready - R.huntGuard);
  if (cap < (team.seen < 0 ? minimumRifles() : R.huntMin)) return;
  const remaining = R.huntWindow;
  const crew = SOL.filter((s) => available(a, s) && travel(s, team.x, team.z) * R.outbound + R.huntMargin <= remaining);
  if (team.seen < 0 && crew.filter((s) => s.def.key === 'sniper').length < minimumRifles()) return;
  crew.sort((u, v) => fire(v) - fire(u) || u.id - v.id);
  for (const s of crew) {
    team.ids.push(s.id);
    if (team.ids.length >= cap) break;
  }
}
function choose(a: ArmyState) {
  const team = a.patrol.hunt;
  const ready = reserves(a);
  if (ready < R.huntMin + R.huntGuard) return;
  if (team.seen < 0 && !surveyDiamond(a)) return;
  assign(a, ready);
  if (team.ids.length < R.huntMin) {
    if (team.seen < 0) {
      team.x = 0;
      team.z = 0;
    }
    team.ids.length = 0;
    return;
  }
  team.committed = team.seen >= 0;
  team.target = team.seen;
  team.until = G.time + R.huntWindow;
  if (team.target >= 0) team.attempts++;
  else team.searches++;
}

function canDepart(a: ArmyState) {
  const t = a.patrol.hunt;
  const cooldown = t.seen >= 0 ? 0 : R.huntInterval - R.huntWindow;
  return (
    !G.night &&
    G.time >= t.until + (t.searches ? cooldown : 0) &&
    G.nextWave - G.time > (N >= MAP_SIZES.huge ? R.opening : R.huntMargin) &&
    !a.sides.some((s) => s.pressure > 0 && s.distance < R.huntSafe ** 2)
  );
}
function viable(a: ArmyState) {
  const ids = a.patrol.hunt.ids;
  let n = 0;
  for (const s of SOL) if (ids.includes(s.id) && eligible(s)) n++;
  return n * 2 >= ids.length;
}
function continueHunt(a: ArmyState) {
  const t = a.patrol.hunt;
  if (t.target < 0 && t.seen >= 0) {
    t.committed = true;
    t.target = t.seen;
    t.attempts++;
  }
  return t.target < 0 ? !inSight(t.x, t.z) : t.seen === t.target;
}
export function planHunt(a: ArmyState): void {
  const t = a.patrol.hunt;
  remember(a);
  const safe = a.breach < 0 && !G.finalSpawned;
  if (t.ids.length && t.target < 0 && !t.committed) t.committed = assembled(a);
  // The daylight interval is shorter than the walk round a ridge. A half-strength detachment may
  // finish its trip after dusk, but never leave a breached city or keep marching with a broken party.
  if (safe && t.ids.length && G.time < t.until && viable(a) && continueHunt(a)) return;
  if (t.ids.length) t.until = Math.min(t.until, G.time);
  t.target = -1;
  t.ids.length = 0;
  if (safe && canDepart(a)) choose(a);
}
// Stage on the near side of a public camp. Avoid touching off a counterattack just before a wave.
function assembled(a: ArmyState): boolean {
  const t = a.patrol.hunt;
  if (G.nextWave - G.time < R.opening) return false;
  let n = 0;
  for (const s of SOL) {
    if (t.ids.includes(s.id) && eligible(s) && Math.hypot(s.x - t.x, s.z - t.z) <= R.readyRadius) n++;
  }
  return n >= Math.min(minimumRifles(), t.ids.length);
}
function advance(a: ArmyState, s: Soldier) {
  const t = a.patrol.hunt;
  const arc = N >= MAP_SIZES.huge ? R.arc / 2 : R.arc;
  const angle = Math.atan2(G.campZ - t.z, G.campX - t.x) + (t.ids.indexOf(s.id) - (t.ids.length - 1) / 2) * arc;
  const radius = t.target >= 0 ? R.near : t.committed ? s.def.range * R.skim : R.rendezvous;
  return march(s, t.x + Math.cos(angle) * radius, t.z + Math.sin(angle) * radius);
}
function march(s: Soldier, x: number, z: number) {
  if (s.order.kind === 'move' && s.order.x === x && s.order.z === z && s.path) return true;
  return !issue({ t: 'order', ids: [s.id], kind: 'move', x, z });
}
export function hunt(a: ArmyState, s: Soldier): boolean {
  const t = a.patrol.hunt;
  if (!t.ids.includes(s.id) || !eligible(s) || a.breach >= 0) return false;
  const i = t.target < 0 ? -1 : zRowOf(t.target, -1);
  if (!visible(i)) {
    if (t.target < 0 && inSight(t.x, t.z)) return false;
    return advance(a, s);
  }
  if (pullBack(s, i)) {
    const angle = Math.atan2(s.z - Z.z[i], s.x - Z.x[i]);
    const radius = s.def.range * R.reach;
    return march(s, Z.x[i] + Math.cos(angle) * radius, Z.z[i] + Math.sin(angle) * radius);
  }
  if (s.order.kind === 'target' && s.order.target === t.target) return true;
  return !issue({ t: 'attack', ids: [s.id], zid: zId(i) });
}

function pullBack(s: Soldier, i: number) {
  if (s.def.melee) return false;
  // A distant hunt has no immediate relief. Only the chased shooter kites, between shots.
  if (N >= MAP_SIZES.huge && (Z.tgt[i] !== s.slot || s.cd <= 0)) return false;
  return Math.hypot(s.x - Z.x[i], s.z - Z.z[i]) < s.def.range * R.skim;
}
