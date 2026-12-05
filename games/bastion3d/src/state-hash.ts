// Hash of the whole simulation state: replay / determinism / save tests compare it.
import { createHasher } from '@wc3dev/core';
import { BLD } from './buildings.ts';
import { G } from './game-state.ts';
import { rngStates } from './sim-rng.ts';
import { SOL } from './units.ts';
import { Z } from './zombies.ts';

const Z_COLS = ['x', 'z', 'hp', 'type', 'state', 'mode', 'id', 'tgt', 'think', 'wakeT'] as const;
const SOL_NUMS = ['id', 'x', 'z', 'hp', 'tid', 'cd'] as const;
const BLD_NUMS = ['hp', 'prog', 'lv', 'cd', 'rep'] as const;
const G_NUMS = ['step', 'gold', 'wood', 'wave', 'nextWave', 'kills', 'deaths', 'infected', 'bossId'] as const;

export function stateHash(): string {
  const h = createHasher();
  for (const k of G_NUMS) h.num(G[k]);
  for (const s of rngStates()) h.num(s);
  h.num(Z.n);
  for (const c of Z_COLS) h.arr(Z[c], Z.n);
  for (const s of SOL) {
    h.num(s.alive ? 1 : 0);
    for (const k of SOL_NUMS) h.num(s[k]);
  }
  for (const b of BLD) {
    h.num(b.alive ? 1 : 0).num(b.queue.length);
    for (const k of BLD_NUMS) h.num(b[k]);
  }
  return h.hex();
}
