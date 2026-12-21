// Settings pane widgets: a pref's choice buttons and a list of toggle switches.
import type { JSX } from 'preact';
import { PREFS, type Prefs, setPref } from '../app/prefs.ts';
import { pressed, refresh } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

export interface SwitchItem {
  key: keyof Prefs;
  label: string;
  sub: string;
}

/** A row of choice buttons for one pref (aria-pressed on the current one). */
export function Pick<T extends string | number>(p: {
  name: keyof Prefs | 'lang';
  label: string;
  tip?: string;
  rows: readonly { key: T; name: string }[];
  now: T;
  set: (v: T) => void;
}): JSX.Element {
  const tip = p.tip;
  return (
    <fieldset class="pick" aria-label={p.label} {...(tip ? tipHandlers(tipOf(p.label, undefined, () => [tip])) : {})}>
      <legend>{p.label}</legend>
      {p.rows.map((r) => (
        <button
          type="button"
          class="bev"
          key={r.key}
          data-pref={`${p.name}:${r.key}`}
          aria-pressed={pressed(p.now === r.key)}
          onClick={() => {
            p.set(r.key);
            refresh();
          }}
        >
          {r.name}
        </button>
      ))}
    </fieldset>
  );
}

/** WC3 toggle switches, one per boolean pref. */
export function SwitchList({ rows }: { rows: readonly SwitchItem[] }): JSX.Element {
  return (
    <div class="switch-list">
      {rows.map((r) => (
        <label key={r.key} class="toggle-row">
          <span class="toggle-copy">
            <b>{r.label}</b>
            <small>{r.sub}</small>
          </span>
          <input
            type="checkbox"
            class="toggle"
            data-pref={r.key}
            checked={PREFS[r.key] as boolean}
            onChange={(e) => {
              setPref(r.key, e.currentTarget.checked);
              refresh();
            }}
          />
        </label>
      ))}
    </div>
  );
}
