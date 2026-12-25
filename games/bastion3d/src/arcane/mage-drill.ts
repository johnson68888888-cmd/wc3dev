// Whom one of the court goes for when nobody lives for it: an image in a match, or a fighter in the lab, which can
// also be drilled in one move at a time.
import { MAGE_MOVES } from '../data/arcane.ts';
import { nearest } from '../sky/blows.ts';
import { foe } from '../units/foes.ts';
import type { Mage } from './mage.ts';
import { REALM } from './realm.ts';

const SIGHT = 34;
const LEASH = 30;
export function fend(m: Mage, dt: number): void {
  if (m.drill === 'free') fight(m, dt);
  else practise(m, dt);
}
function fight(o: Mage, dt: number): void {
  const m = o.choice();
  if (m) {
    const q = foe(o.mark);
    o.stand();
    if (q && o.face(q.x, q.z, dt) > 0.3) return;
    o.strike(m);
    return;
  }
  const key = foe(o.mark) ? o.mark : nearest(o.by, o.x, o.z, SIGHT);
  const q = foe(key);
  o.mark = key;
  if (!q || Math.hypot(q.x - o.home.x, q.z - o.home.z) > LEASH + SIGHT) back(o, dt);
  else if (o.gap(q) > o.near) o.go(q.x, q.z, dt);
  else {
    o.stand();
    o.face(q.x, q.z, dt);
  }
}
function back(o: Mage, dt: number): void {
  const { x, z, yaw } = o.home;
  if (Math.hypot(o.x - x, o.z - z) > 0.5) o.go(x, z, dt);
  else {
    o.stand();
    o.face(o.x + Math.sin(yaw), o.z + Math.cos(yaw), dt, 0.5);
  }
}
function practise(o: Mage, dt: number): void {
  if (o.drill === 'idle' || o.drill === 'turn') back(o, dt);
  else if (o.drill === 'walk') pace(o, dt);
  else if (o.rest > 0) o.stand();
  else if (o.drill === 'hurt' || o.drill === 'fall') {
    o.rest = 1.2;
    if (o.drill === 'hurt') o.begin('Hurt');
    else o.fall();
  } else again(o, dt);
}
/** The one move of the drill, from its post. */
function again(o: Mage, dt: number): void {
  const m = MAGE_MOVES[o.id][Number(o.drill.slice(4))];
  if (!m) return;
  if (!o.wants(m)) {
    back(o, dt);
    return;
  }
  const q = foe(o.mark);
  o.stand();
  if (q && o.face(q.x, q.z, dt) > 0.25) return;
  o.strike(m);
}
/** Round and round its post, with a stop now and then. */
function pace(o: Mage, dt: number): void {
  const { x, z } = o.home;
  const at = REALM.time * 0.12;
  if (at % 1 > 0.88) o.stand();
  else {
    const turn = Math.atan2(o.x - x, o.z - z) + 0.5;
    const r = 4 + o.kin.body * 3;
    o.go(x + Math.sin(turn) * r, z + Math.cos(turn) * r, dt);
  }
}
