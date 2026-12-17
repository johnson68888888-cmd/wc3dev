// Craft from an illustrated recipe without leaving the battlefield.
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { AFFIX, GEAR } from '../data/affixes.ts';
import { BIAS, BLUEPRINTS, JEWELS, MATS, type Plan } from '../data/forge.ts';
import { LOOT } from '../data/loot.ts';
import { Q, QUALITY } from '../data/quality.ts';
import { smithBase, smithCheck } from '../gear/smith.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { reasonText } from '../sim/reason.ts';
import { report } from './actions.ts';
import { ForgePanel, Mat } from './forge-panel.tsx';
import { Icon } from './icons/icon.tsx';
import { refresh, tick } from './state.ts';
import { hideTip, tipHandlers, tipOf } from './tooltip.tsx';

const plans = Object.keys(BLUEPRINTS) as Plan[];
export function Smith(): JSX.Element {
  const [plan, setPlan] = useState<Plan>('bow');
  const [color, setColor] = useState(0);
  const [done, receipt] = useState('');
  tick.value;
  const base = smithBase(plan);
  const chip = JEWELS[color][0];
  const reason = smithCheck({ plan, color });
  const confirm = () => {
    const err = command({ t: 'smith', plan, color });
    if (err) return report(err);
    receipt(`${GEAR[base].name} → 背包`);
    refresh();
  };
  return (
    <ForgePanel title="打造">
      <fieldset class="anvil-plans" aria-label="部位">
        {plans.map((p) => (
          <button
            type="button"
            class="bev"
            key={p}
            data-plan={p}
            aria-label={GEAR[smithBase(p)].name}
            aria-pressed={plan === p}
            onClick={() => {
              setPlan(p);
              receipt('');
              hideTip();
            }}
            {...tipHandlers(tipOf(GEAR[smithBase(p)].name, undefined, () => [`精铁 ×${BLUEPRINTS[p]}`]))}
          >
            <Icon name={`gear:${smithBase(p)}`} />
          </button>
        ))}
      </fieldset>
      <fieldset class="anvil-plans" aria-label="属性">
        {JEWELS.map(([k], i) => (
          <button
            type="button"
            class="bev"
            key={k}
            data-chip={i}
            aria-pressed={i === color}
            onClick={() => {
              setColor(i);
              receipt('');
            }}
            {...tipHandlers(tipOf(MATS[k], undefined, () => [`库存 ${G.mats[k]}`]))}
          >
            <Icon name={`mat:${k}`} />
            {AFFIX[BIAS[i].main].name} ×{G.mats[k]}
          </button>
        ))}
      </fieldset>
      <div class="anvil-flow">
        <Mat id="scrap" n={BLUEPRINTS[plan]} />＋<Mat id={chip} n={1} />→
        <Icon name={`gear:${base}`} frame={Q.blue} badge={String(Math.min(G.hero.level, LOOT.lvMax))} />
      </div>
      <div class="anvil-row">
        <small>{done || `${AFFIX[BIAS[color].main].name} T3 起 · 随机 ×${QUALITY[Q.blue].affixes}`}</small>
        <button type="button" data-make="" disabled={!!reason} onClick={confirm}>
          {reason ? reasonText(reason) : `打造 · ${GEAR[base].name}`}
        </button>
      </div>
    </ForgePanel>
  );
}
