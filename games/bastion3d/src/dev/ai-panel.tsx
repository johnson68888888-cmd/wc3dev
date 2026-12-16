// Development-only #ai view. Read the existing scratch rows without causing a new thought or RNG draw.
import type { JSX } from 'preact';
import { perches } from '../ai/army.ts';
import { stageName } from '../ai/city-plan.ts';
import { heroPilot, playerDeputy } from '../ai/control-state.ts';
import { DEPUTY_BRAIN } from '../ai/deputy.ts';
import { HERO_BRAIN } from '../ai/hero-brain.ts';
import type { Candidates } from '../ai/utility.ts';
import { PHASE_NAMES } from '../data/army.ts';
import { sideNames } from '../fx/present-logic.ts';
import { tick } from '../hud/state.ts';

const city = ['修理', '重建', '民居', '蓝图', '发展'];
const hero = ['召唤', '技能', '天赋', '配装', '药水', '施法', '回防', '拾取', '营地', '回城'];
function scores(c: Candidates, names?: string[]): JSX.Element[] {
  return Array.from({ length: c.n }, (_, i) => {
    const act = c.act[i];
    const name = names?.[act] ?? sideNames(1 << act);
    return (
      <div key={i}>
        {name} · {c.target[i]}　{c.score[i].toFixed(3)}
      </div>
    );
  });
}

export function AiPanel(): JSX.Element | null {
  tick.value;
  const d = playerDeputy();
  const a = d.army;
  if (!d.on && !heroPilot().on) return null;
  return (
    <aside class="hud frame" id="ai-panel">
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
          {scores(DEPUTY_BRAIN.cands, city)}
        </>
      )}
      {heroPilot().on && (
        <>
          <b>英雄</b>
          {scores(HERO_BRAIN.cands, hero)}
        </>
      )}
    </aside>
  );
}
