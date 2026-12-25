// Selected zombie name including horde helpers and legion members.
import { horde } from '../ai/horde-state.ts';
import { BLOAT } from '../data/bloat.ts';
import { BREAKER } from '../data/breaker.ts';
import { CAMPS } from '../data/camps.ts';
import { FATHER } from '../data/father.ts';
import { fieldModel, wildKind } from '../data/frontier.ts';
import { HELPERS, type Helper } from '../data/horde-industry.ts';
import { hostType } from '../data/legion.ts';
import { statsOf } from '../data/lords.ts';
import { ELITE } from '../data/night.ts';
import { RAM } from '../data/ram.ts';
import { WITCH } from '../data/siege.ts';
import { SPITTER, ZRANK, ZT } from '../data/zombies.ts';
import { t, tr } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
import { Z } from '../zombies/zombies.ts';
/** The horde's trade zombie row i has, if any. */
export function helperOf(i: number): Helper | undefined {
  const a = horde()?.industry.helpers[Z.duty[i] - 1];
  return a?.id === Z.id[i] ? a.job : undefined;
}
export function zombieName(i: number): string {
  const job = helperOf(i);
  if (job) return HELPERS[job].name;
  const wild = wildKind(Z.rank[i]);
  if (wild) return fieldModel(wild).name;
  const actor = hostType(Z.host[i]);
  if (actor) return tr(actor.name);
  const base = ZT[Z.type[i]].name;
  const r = Z.rank[i];
  const lord = statsOf(r);
  if (lord) return lord.name;
  const e = ELITE[r];
  if (e) return r === ZRANK.champion ? e.name : t`${e.name}${base}`;
  if (r === ZRANK.father) return FATHER.name;
  if (r === ZRANK.witch) return WITCH.name;
  if (r === ZRANK.spitter) return SPITTER.name;
  if (r === ZRANK.breaker) return BREAKER.name;
  if (r === ZRANK.bloat) return BLOAT.name;
  if (r === ZRANK.ram) return RAM.name;
  const c = G.camps[Z.camp[i] - 1];
  if (!c) return base;
  const camp = CAMPS.tiers[c.tier].name;
  return r === ZRANK.leader ? t`${base}首领（${camp}）` : t`${base}（${camp}）`;
}
