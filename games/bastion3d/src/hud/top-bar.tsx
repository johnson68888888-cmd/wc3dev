// Top bar: resources, population, wave timer, zombie count, call-wave / speed / sound buttons.
import type { JSX } from 'preact';
import { WAVE_DEF, WAVES } from '../data/game.ts';
import { G } from '../game-state.ts';
import { Snd } from '../sound.ts';
import { popUsed } from '../units.ts';
import { ZS } from '../zombies.ts';
import { callWave, focusGame, setSpeed, toggleSound } from './actions.ts';
import { hotkey } from './hotkeys.ts';
import { pressed, SESSION, tick } from './state.ts';

/** m:ss, rounded up */
function clock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Label, value and alarm state of the wave chip. */
function waveChip(): { label: string; value: string; alarm: boolean } {
  if (G.wave < WAVES) {
    const left = G.nextWave - G.time;
    return {
      label: G.wave + 1 >= WAVES ? '最终波' : `第 ${G.wave + 1} 波`,
      value: clock(left),
      alarm: left <= WAVE_DEF.warnBefore,
    };
  }
  return {
    label: G.bossDead ? '残余尸潮' : '最终波',
    value: G.bossDead ? String(G.waveLeft || 0) : '尸王',
    alarm: !G.bossDead,
  };
}

const SPEEDS = [
  { label: '暂停', title: `暂停（${hotkey('pause')}）` },
  { label: '1×' },
  { label: '2×' },
  { label: '3×' },
];

const then = (f: () => void) => () => {
  f();
  focusGame();
};

function Stats(): JSX.Element {
  const w = waveChip();
  return (
    <>
      <div class="chip" id="c-gold">
        <small>金币</small>
        <b class="num">{Math.floor(G.gold)}</b>
        <small class="num">+{G.incG}</small>
      </div>
      <div class="chip" id="c-wood">
        <small>木材</small>
        <b class="num">{Math.floor(G.wood)}</b>
        <small class="num">+{G.incW}</small>
      </div>
      <div class="chip">
        <small>人口</small>
        <b class="num">
          {popUsed()}/{G.popCap}
        </b>
      </div>
      <div class={w.alarm ? 'chip alarm' : 'chip'} id="c-wave">
        <small>{w.label}</small>
        <b class="num">{w.value}</b>
      </div>
      <div class="chip">
        <small>存活僵尸</small>
        <b class="num">{ZS.live}</b>
        <small>击杀</small>
        <b class="num">{G.kills}</b>
      </div>
    </>
  );
}

function Buttons(): JSX.Element {
  return (
    <>
      <button
        type="button"
        class="tbtn"
        title={`立即召唤下一波尸潮（${hotkey('callWave')}）`}
        disabled={G.wave >= WAVES}
        onClick={then(callWave)}
      >
        提前来袭
      </button>
      <fieldset class="speed" aria-label="速度">
        {SPEEDS.map((s, k) => (
          <button
            type="button"
            key={s.label}
            title={s.title}
            aria-pressed={pressed(SESSION.speed === k)}
            onClick={then(() => setSpeed(k))}
          >
            {s.label}
          </button>
        ))}
      </fieldset>
      <button type="button" class="tbtn" aria-pressed={pressed(Snd.on)} onClick={then(toggleSound)}>
        声音：{Snd.on ? '开' : '关'}
      </button>
    </>
  );
}

export function TopBar(): JSX.Element {
  tick.value;
  return (
    <div id="top" class="hud">
      <Stats />
      <div class="spacer" />
      <Buttons />
    </div>
  );
}
