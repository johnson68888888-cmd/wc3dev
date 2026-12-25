// Selected zombie name including horde helpers and legion members.

import { horde } from '../ai/horde-state.ts';
import { CAMPS } from '../data/camps.ts';
import { HELPERS, type Helper } from '../data/horde-industry.ts';
import { t, tr } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
import { foeOf } from '../zombies/zombie-power.ts';
import { Z } from '../zombies/zombies.ts';
/** The horde's trade zombie row i has, if any. */
export function helperOf(i: number): Helper | undefined {
  const a = horde()?.industry.helpers[Z.duty[i] - 1];
  return a?.id === Z.id[i] ? a.job : undefined;
}
export function zombieName(i: number): string {
  const job = helperOf(i);
  if (job) return HELPERS[job].name;
  // the king and the plain crowd of a camp say where they belong, everyone else has a name of its own
  const base = tr(foeOf(i).name);
  if (Z.host[i] || Z.rank[i]) return base;
  const c = G.camps[Z.camp[i] - 1];
  if (!c) return base;
  const camp = CAMPS.tiers[c.tier].name;
  return t`${base}（${camp}）`;
}
