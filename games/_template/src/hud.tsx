// Template HUD in Preact: score and time bar, start / continue / game-over dialog.
import { computed, signal } from '@preact/signals';
import { render } from 'preact';
import type { Phase } from './sim.ts';

/** Written by main.ts from sim state and events; components re-render on change. */
export const hud = {
  phase: signal<Phase>('ready'),
  score: signal(0),
  time: signal(0),
  /** an autosaved round exists (shown until a round starts) */
  canResume: signal(false),
};

// whole seconds left: the text node updates once a second, not every frame, and Bar never re-renders
const secondsLeft = computed(() => Math.ceil(hud.time.value));

export type MenuActions = { start(): void; resume(): void };

function Bar() {
  return (
    <header class="bar">
      <span id="score">得分 {hud.score}</span>
      <span id="time">剩余 {secondsLeft} 秒</span>
    </header>
  );
}

function Menu({ act }: { act: MenuActions }) {
  const phase = hud.phase.value;
  const run = (f: () => void) => () => {
    hud.canResume.value = false;
    f();
  };
  return (
    <dialog open={phase !== 'play'} class="menu">
      <h1>{phase === 'over' ? `时间到！得分 ${hud.score.value}` : '拾光'}</h1>
      <p>点击或触摸地面移动，收集金币。</p>
      {hud.canResume.value && (
        <button id="resume" type="button" onClick={run(act.resume)}>
          继续上一局
        </button>
      )}
      <button id="start" type="button" onClick={run(act.start)}>
        {phase === 'over' ? '再来一局' : '开始'}
      </button>
    </dialog>
  );
}

export function mountHud(root: HTMLElement, act: MenuActions): void {
  render(
    <>
      <Bar />
      <Menu act={act} />
    </>,
    root,
  );
}
