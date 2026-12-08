// Income breakdown behind the gold / wood chip tip: per-source rates per minute from the finished buildings, and the
// gold / wood actually gained over the last minute from a sampler of the run counters.
import { IN, IN_COUNT, type In } from '../run-stats.ts';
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

/** Window of the "actual" line, seconds. */
export const ACTUAL_SPAN = 60;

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

export interface IncomeSample {
  t: number;
  gold: number;
  wood: number;
}

/** Cumulative earnings over time (game seconds), oldest first; keeps one sample older than the window. */
export class IncomeLog {
  private readonly s: IncomeSample[] = [];

  /** Appends a sample; a clock that went back (new game, load) starts the log over. */
  add(t: number, gold: number, wood: number): void {
    const s = this.s;
    if (s.length && t < s[s.length - 1].t) s.length = 0;
    s.push({ t, gold, wood });
    while (s.length > 2 && s[1].t <= t - ACTUAL_SPAN) s.shift();
  }

  /** Earned since the oldest sample within ACTUAL_SPAN of the newest, and the seconds that covers. */
  last(): { gold: number; wood: number; span: number } {
    const s = this.s;
    if (s.length < 2) return { gold: 0, wood: 0, span: 0 };
    const a = s[0];
    const b = s[s.length - 1];
    return { gold: b.gold - a.gold, wood: b.wood - a.wood, span: b.t - a.t };
  }
}

/** Tip lines for one resource: a row per source with its rate, the total, and the last-minute actual. */
export function incomeLines(
  b: Breakdown,
  res: 'gold' | 'wood',
  actual: { gold: number; wood: number; span: number },
  upkeep?: { size: number; factor: number },
): string[] {
  const unit = res === 'gold' ? '金' : '木';
  const lines = b.rows.filter((r) => r[res] > 0).map((r) => `${r.name} ×${r.count}  ${signed(r[res])} ${unit}/分`);
  lines.push(`合计 ${signed(b[res])} ${unit}/分`);
  if (res === 'gold' && upkeep && upkeep.factor < 1) {
    lines.push(
      `军队 ${upkeep.size} 人，维持费使金币收入 ×${upkeep.factor}（实得 ${signed(b.gold * upkeep.factor)} 金/分）`,
    );
  }
  const sec = Math.round(actual.span);
  lines.push(sec > 0 ? `近 ${sec} 秒实际 ${signed(actual[res])} ${unit}（含击杀、营地、出售）` : '实际收入统计中…');
  return lines;
}

/** Names of the earning sources (run-stats.ts IN), by IN value. */
const IN_NAMES: Record<(typeof IN)[keyof typeof IN], string> = {
  [IN.eco]: '建筑收入',
  [IN.camp]: '营地',
  [IN.elite]: '精英',
  [IN.sale]: '出售',
  [IN.refund]: '退还',
  [IN.other]: '其他',
};

/** Rows of what this run earned so far per source (RUN goldBy / woodBy slice, index = IN value); they sum to the
 *  run's total income. Sources that paid nothing are left out. */
export function earnedLines(res: 'gold' | 'wood', by: ArrayLike<number>): string[] {
  const unit = res === 'gold' ? '金' : '木';
  const rows: string[] = [];
  let total = 0;
  for (let k = 0; k < IN_COUNT; k++) {
    if (by[k] > 0) rows.push(`${IN_NAMES[k as In]}  累计 ${compact(by[k])} ${unit}`);
    total += by[k];
  }
  return total > 0 ? [...rows, `本局累计 ${compact(total)} ${unit}`] : [];
}
