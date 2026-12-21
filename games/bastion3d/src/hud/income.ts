// Income breakdown behind the gold / wood chip tip: per-source rates per minute from the finished buildings, and the
// gold / wood actually gained over the last minute from a sampler of the run counters.

import { t } from '../i18n/t.ts';
import { IN, IN_COUNT, type In } from '../meta/run-stats.ts';
import { compact, signed } from './format.ts';

/** What a building contributes per economy tick (the fields of ecoRecalc's sum). */
export interface IncomeSource {
  key: string;
  name: string;
  /** gold and wood per economy tick */
  gold: number;
  wood: number;
}

interface IncomeRow {
  name: string;
  count: number;
  /** per minute */
  gold: number;
  wood: number;
}

export interface Breakdown {
  rows: IncomeRow[];
  /** per minute, the sum of the rows */
  gold: number;
  wood: number;
}

/** Rows by building key (richest first) and their sum, per minute; `tick` = seconds between payouts. */
export function breakdown(sources: readonly IncomeSource[], tick: number): Breakdown {
  const per = 60 / tick;
  const by = new Map<string, IncomeRow>();
  for (const s of sources) {
    if (!s.gold && !s.wood) continue;
    const r = by.get(s.key) ?? { name: s.name, count: 0, gold: 0, wood: 0 };
    r.count++;
    r.gold += s.gold * per;
    r.wood += s.wood * per;
    by.set(s.key, r);
  }
  const rows = [...by.values()].sort((a, b) => b.gold + b.wood - (a.gold + a.wood));
  return { rows, gold: rows.reduce((t, r) => t + r.gold, 0), wood: rows.reduce((t, r) => t + r.wood, 0) };
}

/** Tip lines for one resource: a row per source with its rate, the total, and the last-minute actual. */
export function incomeLines(
  b: Breakdown,
  res: 'gold' | 'wood',
  sec: number,
  received: number,
  spent: number,
): string[] {
  const unit = res === 'gold' ? t`金` : t`木`;
  const lines = b.rows.filter((r) => r[res] > 0).map((r) => t`${r.name} ×${r.count}  ${signed(r[res])} ${unit}/分`);
  lines.push(t`合计 ${signed(b[res])} ${unit}/分`);
  if (sec > 0) {
    lines.push(t`近 ${sec} 秒　收入 ${compact(received)}　支出 ${compact(spent)}`);
    lines.push(t`净收支 ${signed(received - spent)} ${unit}`);
  } else lines.push(t`实际收支统计中…`);
  return lines;
}

/** Names of the earning sources (run-stats.ts IN), by IN value. */
const IN_NAMES: Record<(typeof IN)[keyof typeof IN], string> = {
  [IN.eco]: t`建筑收入`,
  [IN.camp]: t`营地`,
  [IN.elite]: t`精英`,
  [IN.sale]: t`出售`,
  [IN.refund]: t`退还`,
  [IN.other]: t`其他`,
};

/** Rows of what this run earned so far per source (RUN goldBy / woodBy slice, index = IN value); they sum to the
 *  run's total income. Sources that paid nothing are left out. */
export function earnedLines(res: 'gold' | 'wood', by: ArrayLike<number>): string[] {
  const unit = res === 'gold' ? t`金` : t`木`;
  const rows: string[] = [];
  let total = 0;
  for (let k = 0; k < IN_COUNT; k++) {
    if (by[k] > 0) rows.push(t`${IN_NAMES[k as In]}  累计 ${compact(by[k])} ${unit}`);
    total += by[k];
  }
  return total > 0 ? [...rows, t`本局累计 ${compact(total)} ${unit}`] : [];
}
