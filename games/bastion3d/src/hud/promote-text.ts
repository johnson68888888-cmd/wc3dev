// What a quality upgrade changes on a piece (gear/promote.ts), for the hover note of the anvil's result icon.
import { GEAR } from '../data/affixes.ts';
import { UPGRADE } from '../data/forge.ts';
import { LEGEND, type LegendKey } from '../data/legend.ts';
import { QUALITY } from '../data/quality.ts';
import { bestTier } from '../gear/affix-roll.ts';
import type { Gear } from '../gear/gear.ts';
import { socketCount } from '../gear/jewels.ts';
import { affixPool } from '../gear/pools.ts';
import { t } from '../i18n/t.ts';
import type { RichTip } from './state.ts';

type Row = NonNullable<RichTip['rows']>[number];
const change = (k: string, from: string | number, to: string | number): Row => ({
  k,
  v: `${from} → ${to}`,
  good: true,
});

/** The piece after promotion: its name, and each thing that rises (quality, affixes, tier floor, cap, sockets). */
export function promotedTip(g: Gear, legend?: LegendKey): RichTip {
  const q = g.q + 1;
  const base = GEAR[g.base];
  const rows = [change(t`品质`, QUALITY[g.q].grade, QUALITY[q].grade)];
  if (affixPool(base.slot).some((k) => !g.aff.some((a) => a.k === k)))
    rows.push(change(t`副词条`, g.aff.length - 1, g.aff.length));
  const tier = Math.max(QUALITY[q].tier, bestTier(g.lv));
  if (g.aff.some((a) => a.t && a.t > tier)) rows.push({ k: t`词条档位`, v: t`至少 T${tier}`, good: true });
  if (UPGRADE.caps[q] > UPGRADE.caps[g.q])
    rows.push(change(t`强化上限`, `+${UPGRADE.caps[g.q]}`, `+${UPGRADE.caps[q]}`));
  const holes = socketCount({ ...g, q });
  if (holes > socketCount(g)) rows.push(change(t`宝石孔`, socketCount(g), holes));
  return { title: legend ? LEGEND[legend].name : `${QUALITY[q].grade}${base.name}`, rows };
}
