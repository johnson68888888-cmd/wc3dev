// End-screen run statistics (run-stats.ts RUN): kills by source, hero damage, economy, buildings, drops, leaks, grade.
import type { JSX } from 'preact';
import { delegatedRun } from '../ai/control-state.ts';
import { bestScore } from '../app/prefs.ts';
import { QUALITY } from '../data/quality.ts';
import { MAX_WAVES } from '../data/rules.ts';
import { gradeOf, leakSlot, RS, RUN, SRC } from '../meta/run-stats.ts';
import { compact } from './format.ts';
import { endScore } from './state.ts';

const KILL_ROWS: readonly [number, string][] = [
  [SRC.tower, '箭塔'],
  [SRC.siege, '攻城器械'],
  [SRC.soldier, '士兵'],
  [SRC.hero, '英雄'],
  [SRC.skill, '技能'],
  [SRC.other, '其他'],
];

export function RunTable(): JSX.Element | null {
  const sc = endScore.value;
  if (!sc) return null;
  const items = QUALITY.map((q, i) => ({ name: q.name, k: RUN[RS.item + i] })).filter((q) => q.k > 0);
  const leaks = Array.from({ length: MAX_WAVES + 1 }, (_, w) => ({ w, k: RUN[leakSlot(w)] })).filter((l) => l.k > 0);
  const rows: [string, string][] = [
    [
      '击杀',
      KILL_ROWS.filter(([s]) => RUN[s] > 0)
        .map(([s, name]) => `${name} ${compact(RUN[s])}`)
        .join(' · ') || '无',
    ],
    ['英雄伤害', `造成 ${compact(RUN[RS.dealt])} · 承受 ${compact(RUN[RS.taken])}`],
    ['金币', `获得 ${compact(RUN[RS.goldIn])} · 花费 ${compact(RUN[RS.goldOut])}`],
    ['木材', `获得 ${compact(RUN[RS.woodIn])} · 花费 ${compact(RUN[RS.woodOut])}`],
    ['建筑', `建成 ${compact(RUN[RS.built])} · 损失 ${compact(RUN[RS.lost])}`],
    ['装备掉落', items.map((q) => `${q.name} ${q.k}`).join(' · ') || '无'],
    ['人口峰值', compact(RUN[RS.peakPop])],
    ['漏怪', leaks.map((l) => `${l.w ? `第 ${l.w} 波` : '开局'} ${l.k}`).join(' · ') || '无'],
  ];
  return (
    <div class="run-stats">
      <div class="grade" id="run-grade">
        <b>{gradeOf(sc.score)}</b>
        <span>评分 {sc.score}</span>
        {delegatedRun() && <em>托管</em>}
        {sc.fresh && <em>新纪录</em>}
      </div>
      <table id="run-table">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <th>{k}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Best grade of a map + difficulty, e.g. `最佳 A`; null when never finished (lobby). */
export function bestLabel(m: Parameters<typeof bestScore>[0], diff: number): string | null {
  const s = bestScore(m, diff);
  return s < 0 ? null : `最佳 ${gradeOf(s)}（${s}）`;
}
