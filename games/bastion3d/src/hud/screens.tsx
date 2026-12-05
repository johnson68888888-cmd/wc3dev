// Start menu (difficulty, start, continue, key help) and the end screen.
import type { JSX } from 'preact';
import { BUILD_ORDER } from '../data/buildings.ts';
import { DIFFICULTIES, WAVES } from '../data/game.ts';
import { G } from '../game-state.ts';
import { quickLoad, startGame } from '../session.ts';
import { canContinue, difficulty, endResult, menuOpen, pressed } from './state.ts';

const start = (): void => startGame(difficulty.value);

export function Menu(): JSX.Element {
  return (
    <div id="menu" class="ov" hidden={!menuOpen.value}>
      <div class="card">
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
          WASD / 方向键 / 屏幕边缘 平移 · 滚轮缩放 · Q/E 旋转 · 空格 回到指挥中心
          <br />
          1–{BUILD_ORDER.length} 建造 · 右键 / Esc 取消 · R 修理 · U 升级 · Delete 拆除 · 兵营：Z 游侠 X 狙击手 · N
          提前来袭 · P 暂停 · K 存档 · L 读档
        </div>
        <div class="keys keys-touch">
          单指拖动 平移 · 双指 缩放 / 旋转 · 点选单位或建筑 · 长按地面 让选中的士兵攻击移动
          <br />
          建造：点底栏按钮，拖动预览到位置后点「建造」；木栅栏 / 石墙 用单指画线
        </div>
      </div>
    </div>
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
    <div id="end" class="ov" hidden={win === null}>
      <div class="card">
        <h1>{win ? '胜利' : '失败'}</h1>
        <div class="tag">{win ? '孤城屹立' : '孤城陷落'}</div>
        <p>{win === null ? '' : endText(win)}</p>
        <button type="button" class="go" id="b-again" onClick={start}>
          再来一局
        </button>
      </div>
    </div>
  );
}
