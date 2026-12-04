// Template HUD in Preact: score and time bar, start / game-over dialog, unsupported-browser notice.
import { signal } from '@preact/signals';
import { render } from 'preact';
import type { Phase } from './sim.ts';

/** Written by main.ts from sim state and events; components re-render on change. */
export const hud = {
  phase: signal<Phase>('ready'),
  score: signal(0),
  time: signal(0),
};

function Bar() {
  return (
    <header class="bar">
      <span id="score">得分 {hud.score}</span>
      <span id="time">剩余 {Math.ceil(hud.time.value)} 秒</span>
    </header>
  );
}

function Menu({ onStart }: { onStart: () => void }) {
  const phase = hud.phase.value;
  return (
    <dialog open={phase !== 'play'} class="menu">
      <h1>{phase === 'over' ? `时间到！得分 ${hud.score.value}` : '拾光'}</h1>
      <p>点击或触摸地面移动，收集金币。</p>
      <button id="start" type="button" onClick={onStart}>
        {phase === 'over' ? '再来一局' : '开始'}
      </button>
    </dialog>
  );
}

export function mountHud(root: HTMLElement, onStart: () => void): void {
  render(
    <>
      <Bar />
      <Menu onStart={onStart} />
    </>,
    root,
  );
}

export function mountUnsupported(root: HTMLElement): void {
  render(
    <dialog open class="menu" id="unsupported">
      <h1>需要最新版浏览器</h1>
      <p>本游戏使用 WebGPU，请用最新版 Chrome、Edge、Safari 或 Firefox 打开。</p>
    </dialog>,
    root,
  );
}
