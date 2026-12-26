// Qualified troop events. A secondary hit never enters this module. Resolve shields now, defer spatial work until
// the step's other grid queries have ended. Delayed hits keep the world point and radius that the warning showed.
import type { TroopAction, TroopEvent } from '../data/army-rules.ts';
import { troopRadius } from '../data/unit-boost.ts';
import { G } from '../sim/game-state.ts';
import { Z, zId } from '../zombies/zombies.ts';
import { battleOf, grantShield, spendTrigger, type TroopBlow, type Trooper } from './troop-state.ts';

const spare: TroopBlow[] = [];
export function recycleBlow(p: TroopBlow): void {
  spare.push(p);
}

function enqueue(s: Trooper, type: TroopBlow['type'], i: number): TroopBlow {
  const p: TroopBlow = spare.pop() ?? {
    type,
    at: 0,
    f: s.f,
    x: 0,
    z: 0,
    yaw: 0,
    victim: 0,
    dmg: 0,
    atk: 'normal',
    targets: 0,
    radius: 0,
    push: 0,
    halfWidth: 0,
    seconds: 0,
  };
  p.at = G.time;
  p.type = type;
  p.f = s.f;
  p.x = s.x;
  p.z = s.z;
  p.yaw = i >= 0 ? Math.atan2(Z.x[i] - s.x, Z.z[i] - s.z) : s.yaw;
  p.victim = i >= 0 ? zId(i) : 0;
  p.dmg = p.push = p.halfWidth = p.seconds = p.radius = p.targets = 0;
  p.atk = 'magic';
  G.troopWar.queue.push(p);
  return p;
}

/** Only a direct melee attacker is known here. A faction number alone never identifies the culprit. */
export function reflectBlow(s: Trooper, i: number, lost: number): void {
  const share = s.def.boost?.reflect;
  if (share && i >= 0 && lost > 0) enqueue(s, 'reflect', i).dmg = lost * share;
}

function action(s: Trooper, a: TroopAction, i: number, raw: number, originX: number, originZ: number): void {
  if (a.type === 'shield') {
    grantShield(s, a.points, a.seconds);
    return;
  }
  if (a.type === 'survive') {
    const b = battleOf(s);
    b.immuneEnd = Math.max(b.immuneEnd, G.time + a.seconds);
    return;
  }
  const p = enqueue(s, a.type, i);
  if (i >= 0) p.yaw = Math.atan2(Z.x[i] - originX, Z.z[i] - originZ);
  if (a.type === 'lion') {
    p.dmg = a.points;
    p.radius = i >= 0 ? Math.hypot(Z.x[i] - s.x, Z.z[i] - s.z) : 0;
    return;
  }
  p.radius = troopRadius(s.def, a.radius, a.type === 'burst' && !!a.contact);
  if (a.type === 'inherit') {
    p.dmg = a.dmg;
    p.seconds = a.seconds;
    return;
  }
  attack(s, p, a, i, raw);
}

function attack(s: Trooper, p: TroopBlow, a: Extract<TroopAction, { targets: number }>, i: number, raw: number): void {
  p.dmg = (a.points ?? 0) + (a.share ?? 0) * raw;
  p.atk = a.atk ?? (a.type === 'chain' ? 'magic' : s.def.atkType);
  p.targets = a.targets;
  if (a.type !== 'burst' || a.center === 'victim') {
    p.x = Z.x[i];
    p.z = Z.z[i];
  }
  if (a.type === 'pierce') p.halfWidth = a.halfWidth;
  if (a.type !== 'burst') return;
  if (a.center === 'front') {
    p.x += Math.sin(p.yaw) * p.radius;
    p.z += Math.cos(p.yaw) * p.radius;
  }
  if (a.center !== 'victim') p.victim = 0;
  p.push = a.push ?? 0;
  p.seconds = a.delay ?? 0;
  p.at += p.seconds;
}

export function troopEvent(s: Trooper, on: TroopEvent, i = -1, raw = 0, originX = s.x, originZ = s.z): void {
  const rules = s.def.boost?.rules;
  if (!rules) return;
  for (let k = 0; k < rules.length; k++) {
    const r = rules[k];
    if (r.on !== on) continue;
    if (on === 'low') {
      const line = (r.below ?? 0) * s.def.hp;
      if (raw < line || s.hp >= line) continue;
    }
    if (!spendTrigger(s, r)) continue;
    action(s, r.action, i, raw, originX, originZ);
    if (on === 'fatal') return;
  }
}
