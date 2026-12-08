// Replay controls while a replay plays (play / pause, speeds, seek slider, time, desync warning, quit) and the start
// menu's 载入回放 button.
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { REPLAY } from '../data/view.ts';
import { playReplay, quitReplay, replaySeek, replaySpeed } from '../session.ts';
import { SIM_HZ } from '../sim.ts';
import { pressed, replayBar } from './state.ts';

/** the speed 播放 goes back to after a pause */
let resume = 1;
const clock = (step: number): string => {
  const s = Math.floor(step / SIM_HZ);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const pick = (s: number): void => {
  resume = s;
  replaySpeed(s);
};

export function ReplayBar(): JSX.Element | null {
  const b = replayBar.value;
  if (!b) return null;
  const paused = b.speed === 0;
  return (
    <div id="replay-bar" class="hud frame" role="toolbar" aria-label="回放">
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
