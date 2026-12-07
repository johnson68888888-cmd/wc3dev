// Settings 按键 tab: rebindable keys; click one, press the new key (Esc cancels); clashes swap, fixed keys refuse.
import { signal } from '@preact/signals';
import { captureKey, keyLabel } from '@wc3dev/input';
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { input } from '../camera.ts';
import { KEY_SLOTS, type KeySlot } from '../data/settings.ts';
import { BINDINGS, rebindKey, resetKeys } from '../keymap.ts';
import { slotId } from '../prefs.ts';
import { refresh, tick } from './state.ts';

/** The slot waiting for a key press, and the last result line. */
const waiting = signal<KeySlot | null>(null);
const note = signal('');

const label = (s: KeySlot): string => keyLabel(BINDINGS, s.action, s.n);

function changed(): void {
  input.rebind(BINDINGS);
  refresh();
}

let cancel: (() => void) | null = null;

/** Waits for the next key press for slot `s` (or stops waiting when s is null). */
function wait(s: KeySlot | null): void {
  cancel?.();
  cancel = null;
  waiting.value = s;
  if (s) cancel = captureKey((code) => bind(s, code));
}

/** Stops waiting for a key (the settings popover closed or opened). */
export const stopKeyWait = (): void => wait(null);

/** Binds the pressed key to the slot; Esc only stops waiting. */
function bind(s: KeySlot, code: string): void {
  cancel = null;
  waiting.value = null;
  if (code === 'Escape') {
    note.value = '';
    return;
  }
  const r = rebindKey(s, code);
  if (r === 'fixed') note.value = '这个键不能使用（数字键、Esc、Shift 等是固定按键）';
  else note.value = r ? `${s.name} 改为 ${label(s)}，${r.name} 换成 ${label(r)}` : `${s.name} 改为 ${label(s)}`;
  changed();
}

export function KeyList(): JSX.Element {
  tick.value; // re-render on refresh() too (see Settings)
  useEffect(() => () => wait(null), []);
  return (
    <>
      <div class="keys">
        {KEY_SLOTS.map((s) => (
          <label key={slotId(s)}>
            <span>{s.name}</span>
            <button
              type="button"
              class="bev key"
              data-key={slotId(s)}
              aria-pressed={waiting.value === s ? 'true' : 'false'}
              onClick={() => wait(waiting.value === s ? null : s)}
            >
              {waiting.value === s ? '按下新按键…' : label(s)}
            </button>
          </label>
        ))}
      </div>
      <p class="note" aria-live="polite">
        {note.value || '点按键再按下新按键，Esc 取消。按到已占用的键会和它交换。'}
      </p>
      <button
        type="button"
        class="bev wide"
        onClick={() => {
          resetKeys();
          note.value = '已恢复默认按键';
          changed();
        }}
      >
        恢复默认
      </button>
    </>
  );
}
