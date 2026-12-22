// Endless Hell is an opt-in campaign objective, independent of the sandbox clock.
import type { JSX } from 'preact';
import { t } from '../i18n/t.ts';
import { pressed, rulesChoice, setRulesChoice } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';
export function EndlessSwitch(): JSX.Element {
  const rules = rulesChoice.value;
  const set = (on: boolean) => {
    const { endless: _, ...normal } = rules;
    setRulesChoice(on ? { ...normal, endless: true } : normal);
  };
  return (
    <div class="rrow">
      <span
        class="rlbl has-tip"
        {...tipHandlers(
          tipOf(t`无尽试炼`, undefined, () => [
            t`任何波次摧毁主巢立即获胜。第 13 波起，双王阵亡后主巢可以复活他们。拆掉禁忌祭坛能暂停复活。`,
          ]),
        )}
      >{t`无尽试炼`}</span>
      <fieldset class="rseg">
        {[false, true].map((on) => (
          <button
            key={String(on)}
            type="button"
            class="bev"
            data-rule={`endless:${on}`}
            aria-pressed={pressed(!!rules.endless === on)}
            onClick={() => set(on)}
          >
            {on ? t`开启 · 拆主巢` : t`关闭 · 守 12 波`}
          </button>
        ))}
      </fieldset>
    </div>
  );
}
