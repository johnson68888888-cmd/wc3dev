// A stat breakdown (units/stat-breakdown.ts) as the panel writes it: the plain value in white, the change in green
// (red when it hurts), and the hover rows listing every source. No formula of its own.

import { t } from '../i18n/t.ts';
import type { StatBreakdown } from '../units/stat-breakdown.ts';
import { pctOf } from './format.ts';

/** How a stat is written: decimals, a unit after the number, a percent, and whether less is better (攻速). */
export interface StatFmt {
  dp?: number;
  unit?: string;
  pct?: boolean;
  lowerBetter?: boolean;
}

/** One hover row: a source and what it adds; good: green, bad: red. */
export interface TipRow {
  k: string;
  v: string;
  good?: boolean;
  bad?: boolean;
}

/** A breakdown as panel text: white value, delta, whether the delta hurts, and the hover rows. */
export interface ShownStat {
  value: string;
  delta?: string;
  bad?: boolean;
  rows: () => TipRow[];
}

/** v as `f` writes it, without a sign. */
function fmtStat(v: number, f: StatFmt): string {
  if (f.pct) return pctOf(v);
  return `${+v.toFixed(f.dp ?? 1)}${f.unit ?? ''}`;
}

/** d with its sign ('+3', '-0.2s'); '' when it rounds to nothing. */
function signed(d: number, f: StatFmt): string {
  const t = fmtStat(Math.abs(d), f);
  if (!/[1-9]/.test(t)) return '';
  return `${d < 0 ? '-' : '+'}${t}`;
}

const hurts = (d: number, f: StatFmt): boolean => (f.lowerBetter ? d > 0 : d < 0);

/** The source rows of b: base, each part, and the value now (only when anything changes it). */
export function breakdownRows(b: StatBreakdown, f: StatFmt): TipRow[] {
  const rows: TipRow[] = [];
  for (const p of b.parts) {
    const v = signed(p.delta, f);
    if (v) rows.push({ k: p.label, v, good: !hurts(p.delta, f), bad: hurts(p.delta, f) });
  }
  if (!rows.length) return rows;
  return [{ k: t`基础`, v: fmtStat(b.base, f) }, ...rows, { k: t`当前`, v: fmtStat(b.final, f) }];
}

/** b as the panel shows it: the plain value, and the change from it (green when it helps). */
export function shownStat(b: StatBreakdown, f: StatFmt): ShownStat {
  const d = b.final - b.base;
  const delta = signed(d, f) || undefined;
  return { value: fmtStat(b.base, f), delta, bad: delta ? hurts(d, f) : undefined, rows: () => breakdownRows(b, f) };
}
