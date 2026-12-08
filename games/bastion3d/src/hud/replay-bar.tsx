// Replay controls while a replay plays (play / pause, speeds, seek slider, time, desync warning, quit) and the start
// menu's 载入回放 button.
import { signal } from '@preact/signals';
import { interceptKeys } from '@wc3dev/input';
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { REPLAY } from '../data/view.ts';
import { playReplay, quitReplay, replaySeek, replaySpeed } from '../session.ts';
import { SIM_HZ } from '../sim.ts';
import { mmss } from './format.ts';
import { replayKey } from './replay-keys.ts';
import { pressed, replayBar } from './state.ts';

/** the speed 播放 goes back to after a pause */
let resume = 1;
const clock = (step: number): string => mmss(step / SIM_HZ);
const pick = (s: number): void => {
  resume = s;
  replaySpeed(s);
};

const typing = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement &&
  (t.isContentEditable || (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && (t as HTMLInputElement).type !== 'range'));

function onKey(e: KeyboardEvent): boolean {
  const b = replayBar.value;
  if (!b || e.ctrlKey || e.altKey || e.metaKey || typing(e.target)) return false;
  const k = replayKey(e.code, b, resume);
  if (!k) return false;
  if (k.kind === 'seek') replaySeek(k.v);
  else if (k.v === 0) replaySpeed(0);
  else pick(k.v);
  return true;
}

/** Replay keys, live only while the bar is mounted; consumed so the camera / group keys don't also fire. */
function ReplayKeys(): null {
  useEffect(() => interceptKeys(onKey), []);
  return null;
}

export function ReplayBar(): JSX.Element | null {
  const b = replayBar.value;
  if (!b) return null;
  const paused = b.speed === 0;
  return (
    <div id="replay-bar" class="hud frame" role="toolbar" aria-label="回放">
      <ReplayKeys />
      <button type="button" class="bev" data-act="play" onClick={() => (paused ? pick(resume) : replaySpeed(0))}>
        {paused ? '播放' : '暂停'}
      </button>
      {REPLAY.speeds.map((s) => (
        <button
          type="button"
          class="bev"
          key={s}
          data-speed={s}
          aria-pressed={pressed(b.speed === s)}
          onClick={() => pick(s)}
        >
          {s}×
        </button>
      ))}
      <input
        type="range"
        min={0}
        max={b.steps}
        value={b.step}
        aria-label="跳转"
        onChange={(e) => replaySeek(Number(e.currentTarget.value))}
      />
      <span class="time">{b.seeking ? '跳转中…' : `${clock(b.step)} / ${clock(b.steps)}`}</span>
      {b.desync ? <span class="desync">回放不同步：结局与录制时不一致</span> : null}
      <button type="button" class="bev" data-act="quit" onClick={quitReplay}>
        退出回放
      </button>
    </div>
  );
}

const loadErr = signal('');
async function open(e: Event): Promise<void> {
  const input = e.currentTarget as HTMLInputElement;
  const f = input.files?.[0];
  input.value = '';
  if (f) loadErr.value = await playReplay(await f.text());
}

/** 载入回放: a replay file from disk plays read-only; a file that can't play says why. */
export function ReplayLoad(): JSX.Element {
  return (
    <>
      <label class="bev replay-load" id="b-replay">
        载入回放
        <input type="file" accept=".json,application/json" hidden onChange={open} />
      </label>
      {loadErr.value ? <div class="replay-err">{loadErr.value}</div> : null}
    </>
  );
}
