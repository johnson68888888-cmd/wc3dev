// Unified settings pane (inside the fixed-size game menu): a text side nav and the chosen tab's rows beside it.
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { t } from '../i18n/t.ts';
import { HelpTab, RulesTab } from './settings-info.tsx';
import { KeyList, stopKeyWait } from './settings-keys.tsx';
import { ControlTab, GameTab, GfxTab, UiTab } from './settings-pages.tsx';
import { ResetPage, type SettingsTab } from './settings-reset.tsx';
import { SoundTab } from './settings-sound.tsx';
import { gameMenu, pressed, tick } from './state.ts';

const tab = signal<SettingsTab>('gfx');

/** The settings first; the two reference pages (help, rules) sit apart at the bottom of the nav. */
const TABS: readonly [SettingsTab, string, () => JSX.Element][] = [
  ['gfx', t`画面`, GfxTab],
  ['ui', t`界面`, UiTab],
  ['sound', t`声音`, SoundTab],
  ['control', t`操控`, ControlTab],
  ['keys', t`按键`, KeyList],
  ['game', t`游戏`, GameTab],
  ['help', t`操作说明`, HelpTab],
  ['rules', t`机制说明`, RulesTab],
];

/** Opens the settings sheet directly on a specific tab (e.g. 'keys' from the launcher guide). */
export function openSettingsTab(next: SettingsTab): void {
  stopKeyWait();
  tab.value = next;
  gameMenu.value = 'settings';
}

/** The current page's reset button for the sheet's foot. */
export function SettingsReset(): JSX.Element | null {
  return <ResetPage key={tab.value} tab={tab.value} />;
}

/** The settings panel rendered inside the fixed-size game menu sheet. */
export function SettingsPane(): JSX.Element {
  tick.value;
  const Pane = TABS.find(([k]) => k === tab.value)?.[2] ?? GfxTab;
  return (
    <>
      <div class="tabs" role="tablist" aria-orientation="vertical">
        {TABS.map(([k, name]) => (
          <button
            type="button"
            role="tab"
            class="bev"
            key={k}
            data-tab={k}
            aria-selected={pressed(tab.value === k)}
            onClick={() => {
              stopKeyWait();
              tab.value = k;
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div class="pane" role="tabpanel" key={tab.value}>
        <Pane />
      </div>
    </>
  );
}
