// Settings 按键 tab: the rebindable keys in four groups; clashes swap, fixed keys refuse.
import { signal } from '@preact/signals';
import { captureKey } from '@wc3dev/input';
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { rebindInputLive } from '../app/engine-bridge.ts';
import { slotId } from '../app/prefs.ts';
import { KEY_GROUPS, KEY_SLOTS, type KeySlot } from '../data/settings.ts';
import { currentLang, t } from '../i18n/t.ts';
import { bindingLabel, defaultLabel, isKeyDefault, rebindKey, resetKey, resetKeys } from '../input/keymap.ts';
import { refresh, tick } from './state.ts';
import { hideTip, tipHandlers, tipOf } from './tooltip.tsx';

/** The slot waiting for a key press, and the last result line. */
const waiting = signal<KeySlot | null>(null);
const note = signal('');

/** A longer name (a skill slot names every hero's skill) takes the whole width of the group; Latin letters are half
 *  as wide. */
const LONG_NAME = currentLang() === 'en' ? 24 : 10;

const label = (s: KeySlot): string => bindingLabel(s.action, s.n);

function changed(): void {
  rebindInputLive();
  refresh();
}

let cancel: (() => void) | null = null;

function wait(s: KeySlot | null): void {
  cancel?.();
  cancel = null;
  waiting.value = s;
  if (s) cancel = captureKey((code) => bind(s, code));
}

/** Stops waiting for a key (the settings page closed or switched). */
export const stopKeyWait = (): void => wait(null);

function bind(s: KeySlot, code: string): void {
  cancel = null;
  if ((s.action === 'ctlAll' || s.action === 'spectate') && (code === 'ShiftLeft' || code === 'ShiftRight')) {
    wait(s);
    return;
  }
  waiting.value = null;
  if (code === 'Escape') {
    note.value = '';
    return;
  }
  const r = rebindKey(s, code);
  if (r === 'fixed') note.value = t`这个键不能使用（数字键、Esc、Shift 等是固定按键）`;
  else note.value = r ? t`${s.name} 改为 ${label(s)}，${r.name} 换成 ${label(r)}` : t`${s.name} 改为 ${label(s)}`;
  changed();
}

function restoreOne(s: KeySlot): void {
  wait(null);
  hideTip();
  const r = resetKey(s);
  if (r === 'fixed') {
    note.value = t`无法单独恢复 ${s.name}：默认键 ${defaultLabel(s)} 正被组合键占用，请先调整或点「恢复本页默认」`;
    return;
  }
  note.value = r
    ? t`已恢复 ${s.name} 为默认 ${label(s)}（${r.name} 换回 ${label(r)}）`
    : t`已恢复 ${s.name} 为默认 ${label(s)}`;
  changed();
}

/** Every key back to its default. */
export function resetAllKeys(): void {
  wait(null);
  resetKeys();
  note.value = t`已恢复全部默认按键`;
  changed();
}

function KeyRow({ s }: { s: KeySlot }): JSX.Element {
  // reading waiting (a signal) lets @preact/signals skip this row on parent re-renders unless it also reads tick
  void tick.value;
  const dirty = !isKeyDefault(s);
  return (
    <div class={s.name.length > LONG_NAME ? 'key-row long' : 'key-row'}>
      <label>
        <span>{s.name}</span>
        <button
          type="button"
          class="bev key"
          data-key={slotId(s)}
          data-changed={dirty ? 'true' : undefined}
          aria-pressed={waiting.value === s ? 'true' : 'false'}
          onClick={() => wait(waiting.value === s ? null : s)}
        >
          {waiting.value !== s
            ? label(s)
            : s.action === 'ctlAll' || s.action === 'spectate'
              ? 'Shift + …'
              : t`按下新按键…`}
        </button>
      </label>
      {dirty && (
        <button
          type="button"
          class="bev key-one-reset"
          data-reset-key={slotId(s)}
          aria-label={t`恢复${s.name}默认按键`}
          {...tipHandlers(
            tipOf(t`恢复「${s.name}」默认按键`, undefined, () => [t`恢复为 ${defaultLabel(s)}（若被占用会自动交换）`]),
          )}
          onClick={() => restoreOne(s)}
        >
          {t`还原`}
        </button>
      )}
    </div>
  );
}

export function KeyList(): JSX.Element {
  tick.value;
  useEffect(() => () => wait(null), []);
  return (
    <div class="keys-wrap">
      <p class="note" aria-live="polite">
        {note.value || t`点击按键后按下新键，Esc 取消；按到已占用的键会自动交换，改动过的键可点「还原」单项恢复。`}
      </p>
      <div class="keys">
        {KEY_GROUPS.map((g) => (
          <section key={g.key} class="set-group" data-group={g.key}>
            <h3>{g.name}</h3>
            <div class="key-grid">
              {KEY_SLOTS.filter((s) => s.group === g.key).map((s) => (
                <KeyRow key={slotId(s)} s={s} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
