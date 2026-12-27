// Timed shields, growth stacks and per-trigger cooldowns feed both the HUD and battlefield.
import { battleOf, type TroopState } from '../units/troop-state.ts';
import { type Soldier, UNIT_INDEX, UNIT_KEYS } from '../units/units.ts';

export function sendLedger(v: Float64Array, from: number, b: TroopState | null): number {
  let i = from;
  if (!b) {
    v[i++] = -1;
    return i;
  }
  v[i++] = b.clocks.length;
  v[i++] = b.shield;
  v[i++] = b.shieldEnd;
  v[i++] = b.immuneEnd;
  v[i++] = b.bonus;
  v[i++] = b.bonusEnd;
  v[i++] = b.stacks;
  v[i++] = b.next;
  v[i++] = b.until;
  for (let j = 0; j < b.clocks.length; j++) {
    const c = b.clocks[j];
    v[i++] = c.id;
    v[i++] = c.kind === null ? -1 : UNIT_INDEX[c.kind];
    v[i++] = c.count;
    v[i++] = c.fired;
    v[i++] = c.wave;
    v[i++] = c.used;
    v[i++] = c.ready;
  }
  return i;
}

export function receiveLedger(v: Float64Array, from: number, s: Soldier): number {
  let i = from;
  const count = v[i++];
  if (count < 0) {
    s.battle = null;
    return i;
  }
  const b = battleOf(s);
  b.shield = v[i++];
  b.shieldEnd = v[i++];
  b.immuneEnd = v[i++];
  b.bonus = v[i++];
  b.bonusEnd = v[i++];
  b.stacks = v[i++];
  b.next = v[i++];
  b.until = v[i++];
  for (let j = 0; j < count; j++) {
    b.clocks[j] ??= { id: 0, kind: null, count: 0, fired: 0, wave: 0, used: 0, ready: 0 };
    const c = b.clocks[j];
    c.id = v[i++];
    const k = v[i++];
    c.kind = k < 0 ? null : UNIT_KEYS[k];
    c.count = v[i++];
    c.fired = v[i++];
    c.wave = v[i++];
    c.used = v[i++];
    c.ready = v[i++];
  }
  if (b.clocks.length > count) b.clocks.length = count;
  return i;
}
