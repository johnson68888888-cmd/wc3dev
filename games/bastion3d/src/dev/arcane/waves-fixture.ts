// What is sent against the court in its proving ground, and how it goes about the fight.

import { REALM } from '../../arcane/realm.ts';
import { uAttack } from '../../units/unit-orders.ts';
import { SOL, type Soldier } from '../../units/units.ts';
import { Z } from '../../zombies/zombies.ts';
import { isStandIn, mageOf } from './stand-in-fixture.ts';

export const TRIAL_AIMS = {
  one: '单体木桩',
  row: '成排木桩',
  pack: '扎堆木桩',
  walk: '移动目标',
  volley: '远程敌人',
  horde: '尸潮',
} as const;
export type TrialAim = keyof typeof TRIAL_AIMS;
const DUMMY = 7000;
/** One of a wave: metres before the stage and beside it, whether he stands, his life (0: his kind's own). */
export interface Comer {
  readonly a: number;
  readonly b: number;
  readonly still: boolean;
  readonly hp: number;
  readonly fat: boolean;
}
const some = (n: number, one: (k: number) => Comer): Comer[] =>
  Array.from({ length: Math.max(0, n) }, (_, k) => one(k));
const heap = (far: number): Comer[] =>
  some(22, (k) => {
    const [t, d] = [k * 2.4, Math.sqrt(k) * 1.15];
    return { a: far + Math.cos(t) * d, b: Math.sin(t) * d, still: true, hp: DUMMY, fat: k % 6 === 0 };
  });
export const COMERS: Readonly<Record<TrialAim, (far: number, wide: number) => Comer[]>> = {
  one: (far) => [{ a: far, b: 0, still: true, hp: DUMMY * 2, fat: true }],
  row: (far) => some(8, (k) => ({ a: far - 5 + k * 1.9, b: (k % 2) - 0.5, still: true, hp: DUMMY, fat: false })),
  pack: heap,
  volley: heap,
  walk: (far) => some(7, (k) => ({ a: far + 10, b: (k - 3) * 2.2, still: false, hp: 900, fat: false })),
  horde: (far, wide) =>
    some(wide > 50 ? Math.min(330 - Z.n, 110) : Math.min(140 - Z.n, 34), (k) => ({
      a: far + 14 + (k % 9) * 1.5,
      b: (((k * 0.618) % 1) - 0.5) * wide,
      still: false,
      hp: 0,
      fat: k % 5 === 4,
    })),
};
/** Men go for whoever of the wild court is nearest. */
export function leadMen(): void {
  if (Math.floor(REALM.time * 2) === Math.floor((REALM.time - 1 / 60) * 2)) return;
  const foes = Array.from({ length: Z.n }, (_, i) => i).filter(isStandIn);
  const idle = SOL.filter((s) => s.alive && s.order.kind !== 'attack' && !mageOf(s));
  const far = (s: Soldier, i: number) => (Z.x[i] - s.x) ** 2 + (Z.z[i] - s.z) ** 2;
  for (const i of foes) {
    const own = idle.filter((s) => foes.every((k) => far(s, k) >= far(s, i)));
    if (own.length) uAttack(own, Z.id[i]);
  }
}
/** Zombies without a target take the nearest man. */
export function drive(): void {
  for (let i = 0; i < Z.n; i++) {
    if (Z.tgt[i] >= 0) continue;
    let near = 1e9;
    for (const [k, s] of SOL.entries()) {
      const d = (s.x - Z.x[i]) ** 2 + (s.z - Z.z[i]) ** 2;
      if (!s.alive || d >= near) continue;
      near = d;
      Z.tgt[i] = k;
    }
  }
}
