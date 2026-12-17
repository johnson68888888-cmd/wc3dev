// Compare one paid offer against the exact current affix before replacing it.
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { REROLL } from '../data/forge.ts';
import { gearAt, rerollCheck } from '../gear/forge.ts';
import { type Affix, effectiveValue, type Gear, gearName } from '../gear/gear.ts';
import { finalTier } from '../gear/upgrade.ts';
import { command } from '../sim/commands.ts';
import { reasonText } from '../sim/reason.ts';
import { report } from './actions.ts';
import { Mat } from './forge-panel.tsx';
import { affixText } from './gear-text.ts';
import { carriedIcon } from './icons/carried.ts';
import { Icon } from './icons/icon.tsx';
import { refresh, tick } from './state.ts';
import { hideTip, tipHandlers, tipOf } from './tooltip.tsx';

export function Inscribe({ g, slot }: { g: Gear; slot: number }): JSX.Element {
  tick.value;
  const [index, select] = useState(g.ink?.index ?? 1);
  const [pick, choose] = useState(0);
  const { ink } = g;
  const at = ink?.index ?? index;
  const reason = ink ? '' : rerollCheck(slot, at);
  const label = (a: Affix) => affixText(a.k, effectiveValue(g, a, at));
  const entry = (a: Affix, i: number, right: boolean) => {
    const on = right ? i === pick : i === at;
    return (
      <button
        type="button"
        key={i}
        class="bev"
        data-inscribe={right ? 'new' : 'old'}
        aria-pressed={on}
        disabled={!right && !!ink}
        onClick={() => (right ? choose(i) : select(i))}
      >
        {label(a)}
        <small>{a.t ? `T${finalTier(g, a)}` : ''}</small>
      </button>
    );
  };
  function commit(choice?: number) {
    if (gearAt(slot) !== g || g.ink !== ink) return;
    const why = command({ t: 'reroll', slot, index: choice === undefined ? at : undefined, pick: choice });
    hideTip();
    if (why) return report(why);
    choose(0);
    refresh();
  }
  return (
    <>
      <div class="anvil-flow">
        <Icon {...carriedIcon(g)} />
        {gearName(g)}
      </div>
      <div class="ink-pair">
        <fieldset aria-label="副词条">{g.aff.slice(1).map((a, i) => entry(a, i + 1, false))}</fieldset>→
        <fieldset aria-label="候选">
          {ink ? ink.choices.map((a, i) => entry(a, i, true)) : <Mat id="dust" n={REROLL.cost.dust} />}
        </fieldset>
      </div>
      {ink ? (
        <>
          <div class="anvil-flow">
            <del>{label(g.aff[at])}</del>→<ins>{label(ink.choices[pick])}</ins>
          </div>
          <div class="anvil-row">
            <small>已支付</small>
            <button type="button" data-keep-ink="" onClick={() => commit(-1)}>
              保留
            </button>
            <button type="button" data-apply-ink="" onClick={() => commit(pick)}>
              替换
            </button>
          </div>
        </>
      ) : (
        <div class="anvil-row">
          <small>揭晓即扣费</small>
          <button
            type="button"
            data-roll=""
            disabled={!!reason}
            onClick={() => commit()}
            {...tipHandlers(tipOf('铭刻', undefined, () => ['随机揭晓三条，可保留原词条。保留不退石。']))}
          >
            {reason ? reasonText(reason) : '揭晓'}
          </button>
        </div>
      )}
    </>
  );
}
