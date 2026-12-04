// Controls (act buttons, auto demo, sound) and the triangle / FPS readout, in Preact.
import { signal } from '@preact/signals';
import type { BruteAct } from '@wc3dev/brute';
import { render } from 'preact';
import { choose, toggleAuto, ui } from './demo.ts';
import { Snd } from './sound.ts';

/** Written by main.ts twice a second. */
export const stats = signal('生成中…');
const soundOn = signal(false);
const ACTS = [
  ['idle', '待机'],
  ['walk', '行走'],
  ['attack', '重砸'],
  ['roar', '咆哮'],
] as const satisfies readonly (readonly [BruteAct, string])[];

function Controls() {
  return (
    <nav class="controls" aria-label="动作">
      <fieldset class="seg" aria-label="动作">
        {ACTS.map(([a, label]) => (
          <button key={a} type="button" id={`b-${a}`} aria-current={ui.act.value === a} onClick={() => choose(a)}>
            {label}
          </button>
        ))}
      </fieldset>
      <button type="button" class="tog" id="b-auto" aria-pressed={ui.auto.value} onClick={toggleAuto}>
        自动演示
      </button>
      <button
        type="button"
        class="tog"
        id="b-snd"
        aria-pressed={soundOn.value}
        onClick={() => {
          Snd.toggle();
          soundOn.value = Snd.on;
        }}
      >
        {soundOn.value ? '声音：开' : '声音：关'}
      </button>
    </nav>
  );
}

export function mountHud(root: HTMLElement): void {
  render(
    <>
      <div class="stats" id="stats">
        {stats}
      </div>
      <Controls />
    </>,
    root,
  );
}
