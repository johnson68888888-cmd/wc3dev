// Custom map seed: typed or pasted whole (anything around the digits is dropped), rolled, stepped back and copied.
import { signal, useSignal } from '@preact/signals';
import type { JSX } from 'preact';
import type { MapSpec } from '../data/map.ts';
import { LOBBY } from '../data/view.ts';
import { t } from '../i18n/t.ts';
import { mapChoice, setMapChoice } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

const SEED_MAX = 2 ** 31 - 1;
/** Seeds the roll button left behind, newest last. */
const past = signal<readonly number[]>([]);

const use = (seed: MapSpec['seed']): void => setMapChoice({ ...mapChoice.value, seed });

function roll(): void {
  past.value = [...past.value, mapChoice.value.seed].slice(-LOBBY.seedHistory);
  use(Math.floor(Math.random() * SEED_MAX));
}
function back(): void {
  const last = past.value.at(-1);
  if (last === undefined) return;
  past.value = past.value.slice(0, -1);
  use(last);
}

/** The digits in `text`, put in effect; '' (and no change) when it has none. */
function take(text: string): string {
  const digits = text.normalize('NFKC').replace(/\D/g, '').slice(0, 10);
  if (digits) use(Math.min(Number(digits), SEED_MAX));
  return digits;
}

function SeedField(): JSX.Element {
  // what is being typed: an emptied field stays empty until it is left
  const draft = useSignal<string | null>(null);
  return (
    <input
      id="map-seed"
      type="text"
      inputMode="numeric"
      autocomplete="off"
      spellcheck={false}
      aria-label={t`种子`}
      value={draft.value ?? String(mapChoice.value.seed)}
      onFocus={(e) => e.currentTarget.select()}
      onInput={(e) => {
        draft.value = e.currentTarget.value = take(e.currentTarget.value);
      }}
      onPaste={(e) => {
        e.preventDefault();
        draft.value = take(e.clipboardData?.getData('text') ?? '') || null;
      }}
      onBlur={() => {
        draft.value = null;
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
      }}
    />
  );
}

function CopyButton(): JSX.Element {
  const done = useSignal(false);
  const copy = async (): Promise<void> => {
    await navigator.clipboard.writeText(String(mapChoice.value.seed));
    done.value = true;
    setTimeout(() => (done.value = false), LOBBY.copiedMs);
  };
  return (
    <button type="button" class="bev" id="b-seed-copy" onClick={() => void copy()}>
      {done.value ? t`已复制` : t`复制`}
    </button>
  );
}

export function SeedRow(): JSX.Element {
  const none = past.value.length === 0;
  return (
    <div class="opt-row seed">
      <span
        class="opt-name has-tip"
        {...tipHandlers(tipOf(t`种子`, undefined, () => [t`同样的种子和选项生成同一张图`]))}
      >
        {t`种子`}
      </span>
      <div class="seed-box">
        <SeedField />
        <button type="button" class="bev" id="b-roll" onClick={roll}>
          {t`随机`}
        </button>
        <button
          type="button"
          class="bev"
          id="b-seed-back"
          aria-disabled={none ? 'true' : undefined}
          {...tipHandlers(() => ({
            rich: { title: t`上一个种子`, need: none ? t`还没有随机过` : undefined, lines: [] },
          }))}
          onClick={back}
        >
          {t`上一个`}
        </button>
        <CopyButton />
      </div>
    </div>
  );
}
