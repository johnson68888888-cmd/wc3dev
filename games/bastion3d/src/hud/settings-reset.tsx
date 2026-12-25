// 恢复本页默认: which prefs each settings page owns, how many are off their default, and the two-step reset button.
import { useSignal } from '@preact/signals';
import type { JSX } from 'preact';
import { PREF_DEFAULTS, PREFS, type Prefs, setPref } from '../app/prefs.ts';
import { t } from '../i18n/t.ts';
import { resetAllKeys } from './settings-keys.tsx';
import { applyPrefs, setAutoPref } from './settings-pages.tsx';
import { tick } from './state.ts';
import { tipHandlers } from './tooltip.tsx';

export type SettingsTab = 'gfx' | 'ui' | 'sound' | 'control' | 'keys' | 'game' | 'help' | 'rules';

const PAGE_PREFS: Readonly<Record<SettingsTab, readonly (keyof Prefs)[]>> = {
  gfx: ['gfx', 'palette', 'weatherDensity', 'gearGlow', 'shake'],
  ui: ['uiScale', 'hints', 'hpBars', 'lootMin', 'dmgText', 'critText'],
  sound: ['volMaster', 'volFx', 'volAmbient', 'volMusic', 'voiceLang'],
  control: ['camSpeed', 'camMax', 'camDefault', 'mouseSens', 'lockMouse'],
  keys: ['keys'],
  game: ['pauseOnBlur', 'pickupSalvage'],
  help: [],
  rules: [],
};

/** Settings of the page off their default; every rebound key counts. */
function changedOn(tab: SettingsTab): number {
  if (tab === 'keys') return Object.keys(PREFS.keys).length;
  return PAGE_PREFS[tab].filter((k) => PREFS[k] !== PREF_DEFAULTS[k]).length;
}

function reset(tab: SettingsTab): void {
  if (tab === 'keys') {
    resetAllKeys();
    return;
  }
  for (const k of PAGE_PREFS[tab]) setPref(k, PREF_DEFAULTS[k]);
  if (tab === 'game') setAutoPref(PREFS.pickupSalvage);
  applyPrefs();
}

export function ResetPage({ tab }: { tab: SettingsTab }): JSX.Element | null {
  void tick.value;
  const ask = useSignal(false);
  const n = changedOn(tab);
  if (!PAGE_PREFS[tab].length) return null;
  const need = n ? undefined : t`这一页没有改动过的设置`;
  const tip = tipHandlers(() => ({ rich: { title: t`恢复本页默认`, need, lines: [t`只恢复这一页，其他页不变`] } }));
  return (
    <button
      type="button"
      class="bev"
      data-act="reset-page"
      aria-disabled={n ? undefined : 'true'}
      {...tip}
      onPointerLeave={() => {
        tip.onPointerLeave();
        ask.value = false;
      }}
      onClick={() => {
        if (!n) return;
        if (ask.value) reset(tab);
        ask.value = !ask.value;
      }}
    >
      {!n ? t`本页均为默认` : ask.value ? t`确认恢复 ${n} 项` : t`恢复本页默认 (${n})`}
    </button>
  );
}
