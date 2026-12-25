// Endless Hell is an opt-in campaign objective, independent of the sandbox clock.
import type { JSX } from 'preact';
import { t } from '../i18n/t.ts';
import { OptionRow } from './option-row.tsx';
import { rulesChoice, setRulesChoice } from './state.ts';

export function EndlessSwitch(): JSX.Element {
  const rules = rulesChoice.value;
  const set = (on: boolean) => {
    const { endless: _, ...normal } = rules;
    setRulesChoice(on ? { ...normal, endless: true } : normal);
  };
  const items = [false, true].map((on) => ({
    key: `endless:${on}`,
    name: on ? t`开启 · 拆主巢` : t`关闭 · 守 12 波`,
    on: !!rules.endless === on,
  }));
  return (
    <OptionRow
      label={t`无尽试炼`}
      tip={t`任何波次摧毁主巢立即获胜。第 13 波起，双王阵亡后主巢可以复活他们。拆掉禁忌祭坛能暂停复活。`}
      attr="rule"
      items={items}
      changed={!!rules.endless}
      onPick={(i) => set(i === 1)}
    />
  );
}
