// Start menu (difficulty, start, continue, key help) and the end screen.
import type { JSX } from 'preact';
import { DIFFICULTIES, WAVES } from '../data/game.ts';
import { G } from '../game-state.ts';
import { quickLoad, startGame } from '../session.ts';
import { cameraHelp, commandHelp } from './hotkeys.ts';
import { canContinue, difficulty, endResult, menuOpen, pressed } from './state.ts';

const start = (): void => void startGame(difficulty.value);

export function Menu(): JSX.Element {
  return (
    <dialog id="menu" class="ov" open={menuOpen.value}>
      <div class="sheet frame">
        <h1>尸潮孤城</h1>
        <div class="tag">荒野中最后的营地</div>
        <p>在营地周围建民居收税、建伐木场产木，用木栅栏和石墙堵住路口，用箭塔、弩炮和士兵守住防线。</p>
        <p>
          {`撑过 ${WAVES} 波尸潮。第 ${WAVES} 波，尸王会亲自前来。指挥中心被摧毁即失败。`}
          被僵尸杀死的士兵会变成僵尸，被攻破的民居会涌出僵尸。
        </p>
        <fieldset class="diff" aria-label="难度">
          {DIFFICULTIES.map((d) => (
            <button
              type="button"
              class="bev"
              key={d.v}
              data-diff={d.v}
              aria-pressed={pressed(difficulty.value === d.v)}
              onClick={() => {
                difficulty.value = d.v;
              }}
            >
              {d.name}
              <small>尸潮 ×{d.v}</small>
            </button>
          ))}
        </fieldset>
        <button type="button" class="go" id="b-start" onClick={start}>
          开始
        </button>
        <button type="button" class="go" id="b-load" hidden={!canContinue.value} onClick={quickLoad}>
          继续存档
        </button>
        <div class="keys keys-mouse">
          {cameraHelp}
          <br />
          {commandHelp}
        </div>
        <div class="keys keys-touch">
          单指拖动 平移 · 双指 缩放 / 旋转 · 点选单位或建筑 · 长按地面 让选中的士兵攻击移动
          <br />
          建造：点底栏按钮，拖动预览到位置后点「建造」；木栅栏 / 石墙 用单指画线
        </div>
      </div>
    </dialog>
  );
}

function endText(win: boolean): string {
  const m = Math.floor(G.time / 60);
  const s = Math.floor(G.time % 60);
  return win
    ? `你击败了尸王，撑过了全部 ${WAVES} 波尸潮。用时 ${m} 分 ${s} 秒，击杀 ${G.kills} 只僵尸。`
    : `指挥中心被摧毁。你撑到了第 ${G.wave} 波，用时 ${m} 分 ${s} 秒，击杀 ${G.kills} 只僵尸。`;
}

export function EndScreen(): JSX.Element {
  const win = endResult.value;
  return (
    <dialog id="end" class="ov" open={win !== null}>
      <div class="sheet frame">
        <h1>{win ? '胜利' : '失败'}</h1>
        <div class="tag">{win ? '孤城屹立' : '孤城陷落'}</div>
        <p>{win === null ? '' : endText(win)}</p>
        <button type="button" class="go" id="b-again" onClick={start}>
          再来一局
        </button>
      </div>
    </dialog>
  );
}
