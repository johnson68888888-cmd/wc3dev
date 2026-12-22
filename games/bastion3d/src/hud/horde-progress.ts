// Building intelligence exists only during a live sighting.

import { discipline, helper, refines, worksAt } from '../ai/horde-orders.ts';
import { poolJob } from '../ai/horde-research.ts';
import type { Building } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { ENDLESS } from '../data/game.ts';
import { DISCIPLINES, HELPERS, HORDE_REFINE } from '../data/horde-industry.ts';
import { hostType } from '../data/legion.ts';
import { MUTATIONS } from '../data/mutations.ts';
import { t, tr } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
export function industryProgress(b: Building): { title: string; pct: number } | undefined {
  if (!b.done || !inspectable(b)) return;
  return revivalProgress(b) ?? workProgress(b);
}
function revivalProgress(b: Building) {
  const a = G.siege.trial?.active;
  if (b.def.lair && a) {
    const name = a.kind === 'king' ? t`尸王` : t`哀恸天父`;
    return {
      title: a.paused ? t`复活暂停 · ${name}` : t`复活 ${name}`,
      pct: Math.floor(100 * (1 - a.remaining / ENDLESS[a.kind].seconds)),
    };
  }
  return undefined;
}
function workProgress(b: Building) {
  const m = poolJob(b.id);
  const o = worksAt(b.id);
  if (m)
    return {
      title: t`研究 ${MUTATIONS[m.key].name}`,
      pct: Math.floor(100 * (1 - (m.end - G.time) / MUTATIONS[m.key].time)),
    };
  if (!o) return;
  const remaining = o.end - G.time;
  const duration = o.end - o.start;
  const pct = Math.min(100, Math.max(0, Math.floor((1 - remaining / duration) * 100)));
  const k = o.product;
  if (discipline(k)) return { title: t`研究 ${DISCIPLINES[k].name}`, pct };
  if (refines(k)) return { title: t`精研 ${HORDE_REFINE[k].name}`, pct };
  const u = hostType(b.host ?? 0);
  const name = helper(k) ? HELPERS[k].name : tr(u?.name ?? '');
  return { title: o.retry ? t`等待出场 ${name}` : u?.boss ? t`培育 ${name}` : t`生产 ${name}`, pct };
}
