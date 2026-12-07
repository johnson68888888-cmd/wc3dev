// Settings popover on the top bar: floating combat text switches (white hit numbers, big red crits).
import type { JSX } from 'preact';
import { PREFS, type Prefs, setPref } from '../prefs.ts';
import { refresh } from './state.ts';

const SWITCHES: readonly [keyof Prefs, string][] = [
  ['dmgText', '伤害数字（白字，含闪避）'],
  ['critText', '暴击数字（大红字）'],
];

export function Settings(): JSX.Element {
  return (
    <>
      <button type="button" class="tbtn bev" popovertarget="prefs" id="prefs-btn">
        设置
      </button>
      <div id="prefs" popover="auto" class="prefs frame">
        <h4>伤害飘字</h4>
        {SWITCHES.map(([k, label]) => (
          <label key={k}>
            <input
              type="checkbox"
              data-pref={k}
              checked={PREFS[k]}
              onChange={(e) => {
                setPref(k, e.currentTarget.checked);
                refresh();
              }}
            />
            {label}
          </label>
        ))}
      </div>
    </>
  );
}
