// Launcher 载入回放 button (decoupled from session.ts so the launcher loads without Three.js).
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { launchPlayReplay } from '../app/engine-bridge.ts';
import { t } from '../i18n/t.ts';
import { starting } from './state.ts';

const loadErr = signal('');

async function open(e: Event): Promise<void> {
  const input = e.currentTarget as HTMLInputElement;
  const f = input.files?.[0];
  input.value = '';
  if (!f || starting.value) return;
  starting.value = true;
  try {
    loadErr.value = await launchPlayReplay(await f.text());
  } finally {
    starting.value = false;
  }
}

/** 载入回放: a replay file from disk plays read-only; a file that can't play says why. */
export function ReplayLoad(): JSX.Element {
  return (
    <>
      <label class="bev replay-load" id="b-replay">
        {t`载入回放`}
        <input class="sr-input" type="file" accept=".json,application/json" onChange={open} />
      </label>
      {loadErr.value ? (
        <div class="replay-err" role="alert">
          {loadErr.value}
        </div>
      ) : null}
    </>
  );
}
