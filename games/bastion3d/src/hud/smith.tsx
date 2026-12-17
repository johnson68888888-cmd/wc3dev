// Explicit selection and one confirmation for chip-based crafting.
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { AFFIX, GEAR, SLOT_NAME } from '../data/affixes.ts';
import { BIAS, BLUEPRINTS, JEWELS, MATS, type Plan } from '../data/forge.ts';
import { LOOT } from '../data/loot.ts';
import { smithBase, smithCheck } from '../gear/smith.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { reasonText } from '../sim/reason.ts';
import { report } from './actions.ts';
import { Icon } from './icons/icon.tsx';
import { forgeMode, tick } from './state.ts';

export function Smith(): JSX.Element | null {
  const [plan, setPlan] = useState<Plan>('bow');
  const [color, setColor] = useState(0);
  if (forgeMode.value !== 'smith') return null;
  tick.value;
  const spec = GEAR[smithBase(plan)];
  const reason = smithCheck({ plan, color });
  const close = () => {
    forgeMode.value = '';
  };
  function confirm() {
    const err = command({ t: 'smith', plan, color });
    if (err) report(err);
    else close();
  }
  return (
    <aside class="workshop">
      <button type="button" class="dismiss" onClick={close}>
        关闭
      </button>
      <strong>打造 · 精良{spec.name}</strong>
      <div class="plans">
        {(Object.keys(BLUEPRINTS) as Plan[]).map((p) => {
          const base = GEAR[smithBase(p)];
          return (
            <button type="button" key={p} data-plan={p} aria-pressed={p === plan} onClick={() => setPlan(p)}>
              {base.slot === 'trinket' ? base.name : SLOT_NAME[base.slot]}
            </button>
          );
        })}
      </div>
      <div class="plans">
        {JEWELS.map(([chip], i) => (
          <button type="button" key={chip} aria-pressed={i === color} data-chip={i} onClick={() => setColor(i)}>
            <Icon name={`mat:${chip}` as `mat:${typeof chip}`} />
            {AFFIX[BIAS[i].main].name} ×{G.mats[chip]}
          </button>
        ))}
      </div>
      <small>
        {Math.min(G.hero.level, LOOT.lvMax)} 级 · {AFFIX[BIAS[color].main].name} T3 起 · 另含 2 条随机词条
      </small>
      <small>
        消耗精铁 {BLUEPRINTS[plan]}（持有 {G.mats.scrap}）及 {MATS[JEWELS[color][0]]} 1 颗
      </small>
      <button type="button" data-make="" disabled={!!reason} onClick={confirm}>
        {reason ? reasonText(reason) : '确认打造 · 放入背包'}
      </button>
    </aside>
  );
}
