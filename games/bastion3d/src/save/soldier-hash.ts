// The soldiers' part of the state hash (state-hash.ts): rows, orders, queues and what boss skills left on them.

import type { Hasher } from '@wc3dev/core';
import type { UnitOrder } from '@wc3dev/rts/sim';
import { isHealer } from '../data/priest.ts';
import type { Ailments } from '../units/ailments.ts';
import { SOL } from '../units/units.ts';
import { battleHash } from './troop-hash.ts';

const SOL_NUMS = [
  'id',
  'x',
  'z',
  'hp',
  'tid',
  'cd',
  'postX',
  'postZ',
  'task',
  'enter',
  'mt',
  'kills',
  'stuck',
  'ttl',
] as const;
const orderHash = (h: Hasher, o: UnitOrder): void => {
  h.str(o.kind).num(o.x).num(o.z).num(o.x2).num(o.z2).num(o.target);
};

function ailmentsHash(h: Hasher, s: Ailments): void {
  if (s.bind) h.num(s.bind);
  if (s.bleed || s.hush) h.num(s.bleed).num(s.bleedBy).num(s.hush);
  if (s.daze || s.sunder || s.shove)
    h.num(s.daze).num(s.sunder).num(s.sunderBy).num(s.shove).num(s.shoveX).num(s.shoveZ);
}
/** Soldiers with their orders and queues. */
function ministryHash(h: Hasher, s: (typeof SOL)[number]): void {
  if (isHealer(s.def.key)) h.num(Number(s.autoHeal)).num(s.healReady);
  if (s.dying) h.num(Number(s.sanctified));
}
export function* soldiersHash(h: Hasher): Generator<void> {
  for (let j = 0; j < SOL.length; j++) {
    if (!(j % 128)) yield;
    const s = SOL[j];
    h.num(s.alive ? 1 : 0).num(s.dying ? 1 : 0);
    ministryHash(h, s);
    ailmentsHash(h, s);
    if (s.battle) battleHash(h, s.battle);
    for (const k of SOL_NUMS) h.num(s[k]);
    orderHash(h, s.order);
    h.num(s.qn);
    for (let i = 0; i < s.qn; i++) orderHash(h, s.queue[i] as UnitOrder);
  }
}
