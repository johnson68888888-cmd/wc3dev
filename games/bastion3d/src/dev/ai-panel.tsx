// Development-only #ai view. Read the existing scratch rows without causing a new thought or RNG draw.
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { perches } from '../ai/army.ts';
import type { Brain } from '../ai/brain.ts';
import { stageName } from '../ai/city-plan.ts';
import { deferred } from '../ai/city-verbs.ts';
import { heroPilot, playerDeputy } from '../ai/control-state.ts';
import { DEPUTY_BRAIN } from '../ai/deputy.ts';
import { HERO_BRAIN } from '../ai/hero-brain.ts';
import type { Candidates } from '../ai/utility.ts';
import { PHASE_NAMES } from '../data/army.ts';
import { BDEF } from '../data/buildings.ts';
import { sideNames } from '../fx/present-logic.ts';
import { tick } from '../hud/state.ts';
import { decisionLog, exportDecisions, factors, recordDecisions } from './decision-trace.ts';

const city = ['修理', '重建', '民居', '蓝图', '发展', '募兵'];
const hero = ['召唤', '技能', '天赋', '配装', '净化', '药水', '施法', '回防', '拾取', '营地', '回城'];
function scores(c: Candidates, names?: string[], brain?: Brain): JSX.Element[] {
  return Array.from({ length: c.n }, (_, i) => {
    const act = c.act[i];
    const name = names?.[act] ?? sideNames(1 << act);
    return (
      <div key={i}>
        {name} · {c.target[i]}　{c.score[i].toFixed(3)}
        {brain &&
          factors(brain, i).map((q) => (
            <div key={q.input}>
              　考量 {q.input + 1} · {q.curve} {q.value.toFixed(2)} → ×{q.factor.toFixed(3)}
            </div>
          ))}
      </div>
    );
  });
}

export function AiPanel(): JSX.Element | null {
  tick.value;
  useEffect(recordDecisions, []);
  const d = playerDeputy();
  const a = d.army;
  if (!d.on && !heroPilot().on) return null;
  return (
    <aside class="hud frame" id="ai-panel">
      <button type="button" class="bev" onClick={exportDecisions}>
        导出决策 · {decisionLog().length}
      </button>
      {a && (
        <>
          <b>统帅 · {PHASE_NAMES[a.phase]}</b>
          {a.sides.map((s, i) => (
            <div key={i}>
              {sideNames(1 << i)}　{s.threat.toFixed(3)}
            </div>
          ))}
          <b>军队 · 驻防</b>
          {scores(perches)}
        </>
      )}
      {d.on && (
        <>
          <b>城建{d.level >= 3 ? ` · ${stageName()}` : ''}</b>
          {deferred.key && deferred.reason && (
            <div>
              {BDEF[deferred.key].name} · {{ money: '资金不足', tech: '缺前置', site: '缺空地' }[deferred.reason]}
            </div>
          )}
          {scores(DEPUTY_BRAIN.cands, city, DEPUTY_BRAIN)}
        </>
      )}
      {heroPilot().on && (
        <>
          <b>英雄</b>
          {scores(HERO_BRAIN.cands, hero, HERO_BRAIN)}
        </>
      )}
    </aside>
  );
}
