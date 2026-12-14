// Active shop item effects: healing potion, scroll of haste (army bloodlust), scroll of town portal (recall to CC).
import { hypot } from '@wc3dev/core';
import { BLD } from '../buildings/buildings.ts';
import type { ItemDef } from '../data/items.ts';
import { healable } from '../gear/curses.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { SOL, type Soldier } from '../units/units.ts';
import { nearestFree } from '../world/flow.ts';
import { cellIdx, cellX, cellZ } from '../world/grid.ts';

/** Activates the army-wide haste buff for at least `dur` seconds. */
export function grantHaste(dur: number): void {
  if (dur > G.buffs.haste) {
    G.buffs.haste = dur;
    G.buffs.hasteFull = Math.max(G.buffs.hasteFull, dur);
  }
}

/** Activates the army-wide double-damage buff for at least `dur` seconds. */
export function grantDmg2x(dur: number): void {
  if (dur > G.buffs.dmg2x) {
    G.buffs.dmg2x = dur;
    G.buffs.dmg2xFull = Math.max(G.buffs.dmg2xFull, dur);
  }
}

/** Per step: ticks down army-wide timed buffs (haste, dmg2x). Allocates nothing. */
export function buffStep(dt: number): void {
  const b = G.buffs;
  if (b.haste > 0) {
    b.haste = Math.max(0, b.haste - dt);
    if (b.haste === 0) b.hasteFull = 0;
  }
  if (b.dmg2x > 0) {
    b.dmg2x = Math.max(0, b.dmg2x - dt);
    if (b.dmg2x === 0) b.dmg2xFull = 0;
  }
}

/** Validates consumable-specific preconditions (potion hp/curse, town portal living CC). */
export function consumableCheck(s: Soldier, d: ItemDef): string {
  if (d.heal) {
    if (!healable(s)) return why('cursedHeal');
    return s.hp >= s.def.hp ? why('hpFull') : '';
  }
  if (d.tp) return BLD.some((b) => b.alive && b.def.key === 'cc') ? '' : why('badTarget');
  return '';
}

/** Teleports hero s and living soldiers within `r` m beside the command centre, healing each by `heal`. */
function townPortal(s: Soldier, r: number, heal: number): void {
  const cc = BLD.find((b) => b.alive && b.def.key === 'cc');
  if (!cc) return;
  const hx = s.x;
  const hz = s.z;
  EV.emit(E.heroHeal, hx, 0, hz, 0);
  const targets: Soldier[] = [s];
  for (let k = 0; k < SOL.length; k++) {
    const o = SOL[k];
    if (o !== s && o.alive && hypot(o.x - hx, o.z - hz) <= r) targets.push(o);
  }
  const destZ = cc.z + cc.def.w / 2 + 1.8;
  for (let i = 0; i < targets.length; i++) {
    const u = targets[i];
    const gx = cc.x + ((i % 5) - 2) * 1.1;
    const gz = destZ + Math.floor(i / 5) * 1.1;
    const c = cellIdx(gx, gz);
    const f = c >= 0 ? nearestFree(c) : -1;
    const tx = f >= 0 ? cellX(f) : gx;
    const tz = f >= 0 ? cellZ(f) : gz;
    u.x = u.px = u.postX = tx;
    u.z = u.pz = u.postZ = tz;
    u.path = null;
    u.pi = 0;
    u.tid = -1;
    u.order.kind = 'stop';
    if (heal > 0 && healable(u)) u.hp = Math.min(u.def.hp, u.hp + heal);
  }
  G.hero.x = s.x;
  G.hero.z = s.z;
  EV.emit(E.heroHeal, s.x, 0, s.z, heal);
}

/** Executes the active consumable item d used by hero s. */
export function applyConsumable(s: Soldier, d: ItemDef): void {
  if (d.heal) {
    const before = s.hp;
    s.hp = Math.min(s.def.hp, s.hp + d.heal);
    EV.emit(E.heroHeal, s.x, 0, s.z, s.hp - before);
    return;
  }
  if (d.haste) {
    grantHaste(d.haste);
    EV.emit(E.heroHeal, s.x, 0, s.z, 0);
    return;
  }
  if (d.tp) townPortal(s, d.tp, d.tpHeal ?? 0);
}
