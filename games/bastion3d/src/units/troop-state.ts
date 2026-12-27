// Sparse combat state. A recruit pays for no clocks or shields until one is used. A perch carries the same ledger.
import { TROOP_LIMIT, type TroopRule } from '../data/army-rules.ts';
import type { AtkType } from '../data/damage.ts';
import type { FactionId } from '../data/factions.ts';
import { troopCooldown } from '../data/unit-boost.ts';
import type { UnitDef, UnitKey } from '../data/units.ts';
import { G } from '../sim/game-state.ts';
import type { ZombieId } from '../sim/ids.ts';

interface Clock {
  id: number;
  kind: UnitKey | null;
  count: number;
  fired: number;
  wave: number;
  used: number;
  ready: number;
}
export interface TroopState {
  clocks: Clock[];
  shield: number;
  shieldEnd: number;
  immuneEnd: number;
  bonus: number;
  bonusEnd: number;
  stacks: number;
  next: number;
  until: number;
}
/** Common view of a soldier in the field and a soldier shooting from a garrison. */
export interface Trooper {
  battle: TroopState | null;
  def: UnitDef;
  hp: number;
  f: FactionId;
  x: number;
  z: number;
  yaw: number;
}
export interface TroopBlow {
  type: 'chain' | 'pierce' | 'burst' | 'reflect' | 'inherit' | 'lion';
  at: number;
  f: FactionId;
  x: number;
  z: number;
  yaw: number;
  victim: ZombieId | 0;
  dmg: number;
  atk: AtkType;
  targets: number;
  radius: number;
  push: number;
  halfWidth: number;
  seconds: number;
}
export interface TroopWar {
  shared: Clock[];
  queue: TroopBlow[];
}

export function battleOf(s: Trooper): TroopState {
  s.battle ??= {
    clocks: [],
    shield: 0,
    shieldEnd: 0,
    immuneEnd: 0,
    bonus: 0,
    bonusEnd: 0,
    stacks: 0,
    next: 0,
    until: 0,
  };
  return s.battle;
}

/** Exact deadline comparisons tolerate accumulated 20 Hz clock error. */
export const activeUntil = (end: number): boolean => end > G.time + 1e-8;

/** Reading the panel must never create a ledger or spend a charge. */
export function triggerClock(s: Trooper, r: TroopRule): Readonly<Clock> | undefined {
  const clocks = r.scope === 'army' || r.scope === 'kind' ? G.troopWar.shared : s.battle?.clocks;
  if (!clocks) return;
  const kind = r.scope === 'kind' ? s.def.key : null;
  for (let i = 0; i < clocks.length; i++) {
    const c = clocks[i];
    if (c.id === r.id && c.kind === kind) return c;
  }
  return undefined;
}

function clockOf(s: Trooper, r: TroopRule): Clock {
  const found = triggerClock(s, r);
  if (found) return found;
  const kind = r.scope === 'kind' ? s.def.key : null;
  const clocks = kind !== null || r.scope === 'army' ? G.troopWar.shared : battleOf(s).clocks;
  const c = { id: r.id, kind, count: 0, fired: 0, wave: G.wave, used: 0, ready: 0 };
  clocks.push(c);
  return c;
}

/** An army or kind clock is independent of whichever soldier spent it. */
export function ruleCooldown(s: Trooper, r: TroopRule): number {
  const base = r.cooldown ?? 0;
  return r.scope === 'kind' || r.scope === 'army' ? base : troopCooldown(s.def, base);
}

/** Commit before dispatch. Events on cooldown never bank extra charges. Re-equipping cannot refill a wave. */
export function spendTrigger(s: Trooper, r: TroopRule): boolean {
  if (!(r.cooldown || r.limit || r.perWave || (r.every ?? 1) > 1)) return true;
  const c = clockOf(s, r);
  if (activeUntil(c.ready) || (r.limit && c.fired >= r.limit)) return false;
  if (c.wave !== G.wave) {
    c.used = 0;
    c.wave = G.wave;
  }
  if (r.perWave && c.used >= r.perWave) return false;
  if (++c.count < (r.every ?? 1)) return false;
  c.count = 0;
  c.used++;
  c.fired++;
  if (r.cooldown) c.ready = G.time + ruleCooldown(s, r);
  return true;
}

export const troopShield = (s: Trooper): number =>
  s.battle && activeUntil(s.battle.shieldEnd) ? Math.min(s.battle.shield, s.def.hp * TROOP_LIMIT.shield) : 0;

export function grantShield(s: Trooper, points: number, seconds: number): void {
  const value = Math.min(points, s.def.hp * TROOP_LIMIT.shield);
  const held = troopShield(s);
  if (value < held || value <= 0) return;
  const b = battleOf(s);
  if (value === held && b.shieldEnd >= G.time + seconds) return;
  b.shield = value;
  b.shieldEnd = G.time + seconds;
}

/** Only the excess after all healing modifiers converts. Smaller overheals never prolong a larger barrier. */
export function excessShield(s: Trooper, excess: number): void {
  const boost = s.def.boost;
  if (!boost?.overheal || excess <= 0) return;
  const held = troopShield(s);
  const value = Math.min(held + excess * boost.overheal, s.def.hp * (boost.shieldCap ?? 0));
  if (value > held) grantShield(s, value, boost.shieldTime ?? 0);
}

export const inheritedDmg = (b: TroopState | null | undefined): number =>
  b && activeUntil(b.bonusEnd) ? 1 + b.bonus : 1;
