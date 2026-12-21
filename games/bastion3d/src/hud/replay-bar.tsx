// Replay controls while a replay plays (play / pause, speeds, seek slider, time, desync warning, quit).
import { interceptKeys } from '@wc3dev/input';
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { quitReplay, replaySeek, replaySpeed } from '../app/session.ts';
import { REPLAY } from '../data/view.ts';
import { t } from '../i18n/t.ts';
import { SIM_HZ } from '../sim/sim.ts';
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
    <div id="replay-bar" class="hud frame" role="toolbar" aria-label={t`回放`}>
      <ReplayKeys />
      <button type="button" class="bev" data-act="play" onClick={() => (paused ? pick(resume) : replaySpeed(0))}>
        {paused ? t`播放` : t`暂停`}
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
        aria-label={t`跳转`}
        onChange={(e) => replaySeek(Number(e.currentTarget.value))}
      />
      <span class="time">{b.seeking ? t`跳转中…` : `${clock(b.step)} / ${clock(b.steps)}`}</span>
      {b.desync ? <span class="desync">{t`回放不同步：结局与录制时不一致`}</span> : null}
      <button type="button" class="bev" data-act="quit" onClick={quitReplay}>
        {t`退出回放`}
      </button>
    </div>
  );
}
