// End-screen run statistics (run-stats.ts RUN): kills by source, hero damage, economy, buildings, drops, leaks, grade.

import type { JSX } from 'preact';
import { delegatedRun } from '../ai/control-state.ts';
import { bestScore } from '../app/prefs.ts';
import { QUALITY } from '../data/quality.ts';
import { MAX_WAVES } from '../data/rules.ts';
import { t } from '../i18n/t.ts';
import { gradeOf, leakSlot, RS, RUN, SRC } from '../meta/run-stats.ts';
import { G } from '../sim/game-state.ts';
import { compact } from './format.ts';
import { endScore } from './state.ts';

const KILL_ROWS: readonly [number, string][] = [
  [SRC.tower, t`箭塔`],
  [SRC.siege, t`攻城器械`],
  [SRC.soldier, t`士兵`],
  [SRC.hero, t`英雄`],
  [SRC.skill, t`技能`],
  [SRC.other, t`其他`],
];

export function RunTable(): JSX.Element | null {
  const sc = endScore.value;
  if (!sc) return null;
  const items = QUALITY.map((q, i) => ({ name: q.name, k: RUN[RS.item + i] })).filter((q) => q.k > 0);
  const leaks = Array.from({ length: MAX_WAVES + 1 }, (_, w) => ({ w, k: RUN[leakSlot(w)] })).filter((l) => l.k > 0);
  const rows: [string, string][] = [
    [
      t`击杀`,
      KILL_ROWS.filter(([s]) => RUN[s] > 0)
        .map(([s, name]) => `${name} ${compact(RUN[s])}`)
        .join(' · ') || t`无`,
    ],
    [t`英雄伤害`, t`造成 ${compact(RUN[RS.dealt])} · 承受 ${compact(RUN[RS.taken])}`],
    [t`金币`, t`获得 ${compact(RUN[RS.goldIn])} · 花费 ${compact(RUN[RS.goldOut])}`],
    [t`木材`, t`获得 ${compact(RUN[RS.woodIn])} · 花费 ${compact(RUN[RS.woodOut])}`],
    [t`建筑`, t`建成 ${compact(RUN[RS.built])} · 损失 ${compact(RUN[RS.lost])}`],
    [t`装备掉落`, items.map((q) => `${q.name} ${q.k}`).join(' · ') || t`无`],
    [t`人口峰值`, compact(RUN[RS.peakPop])],
    [
      t`漏怪`,
      leaks
        .map((l) => `${l.w ? t`第 ${G.rules.endless && l.w === MAX_WAVES ? `${l.w}+` : l.w} 波` : t`开局`} ${l.k}`)
        .join(' · ') || t`无`,
    ],
  ];
  return (
    <div class="run-stats">
      <div class="grade" id="run-grade">
        <b>{gradeOf(sc.score)}</b>
        <span>{t`评分 ${sc.score}`}</span>
        {delegatedRun() && <em>{t`托管`}</em>}
        {sc.fresh && <em>{t`新纪录`}</em>}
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

/** Best grade of a map + difficulty, e.g. `A · 评分 86`; null when never finished (lobby). */
export function bestLabel(m: Parameters<typeof bestScore>[0], diff: number): string | null {
  const s = bestScore(m, diff);
  return s < 0 ? null : t`${gradeOf(s)} · 评分 ${s}`;
}
