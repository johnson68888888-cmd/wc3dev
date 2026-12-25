// Match end screen overlay (victory / defeat): stats table, legacy vault store, replay download, restart or return.
import type { JSX } from 'preact';
import { bootStage, launchSaveReplay, launchStartGame } from '../app/engine-bridge.ts';
import { inHell } from '../boss/hell.ts';
import { t } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
import { EndLegacy } from './legacy-panel.tsx';
import { RunTable } from './run-table.tsx';
import { difficulty, endResult, mapChoice, menuOpen, rulesChoice, starting } from './state.ts';

async function playAgain(): Promise<void> {
  if (starting.value) return;
  starting.value = true;
  try {
    await launchStartGame(difficulty.value, mapChoice.value, rulesChoice.value);
  } finally {
    starting.value = false;
  }
}

function otherMap(): void {
  endResult.value = null;
  menuOpen.value = true;
}

function endText(win: boolean): string {
  const m = Math.floor(G.time / 60);
  const s = Math.floor(G.time % 60);
  if (G.rules.endless) {
    const n = G.siege.trial?.kills;
    const result = win ? t`主巢已毁` : t`孤城陷落`;
    return t`无尽试炼 · ${result} · 第 ${G.wave} 波 · ${m} 分 ${s} 秒 · 击杀尸王 ${n?.king ?? 0} 次、天父 ${n?.father ?? 0} 次`;
  }
  if (win && G.unsealed.rewound)
    return t`你送走了尸王与哀恸天父，又熬过终章「五灾齐世」，地狱之战就此落幕。用时 ${m} 分 ${s} 秒，击杀 ${G.kills} 只僵尸。`;
  if (win && inHell()) return t`你击败了尸王与哀恸天父，赢得地狱之战。用时 ${m} 分 ${s} 秒，击杀 ${G.kills} 只僵尸。`;
  return win
    ? t`你击败了尸王，撑过了全部 ${G.rules.waves} 波尸潮。用时 ${m} 分 ${s} 秒，击杀 ${G.kills} 只僵尸。`
    : t`指挥中心被摧毁。你撑到了第 ${G.wave} / ${G.rules.waves} 波，用时 ${m} 分 ${s} 秒，击杀 ${G.kills} 只僵尸。`;
}

export function EndScreen(): JSX.Element {
  const win = endResult.value;
  return (
    <dialog id="end" class="ov" open={win !== null}>
      <div class="sheet frame">
        <header class="end-head" data-win={win ? 'true' : undefined}>
          <h2>{win ? t`胜利` : t`失败`}</h2>
          <span>{win ? t`孤城屹立` : t`孤城陷落`}</span>
        </header>
        <p>{win === null ? '' : endText(win)}</p>
        <RunTable />
        <EndLegacy />
        <button type="button" class="go" id="b-again" disabled={starting.value} onClick={playAgain}>
          {starting.value ? t`准备中…` : t`再来一局`}
        </button>
        {starting.value && <small class="end-stage">{bootStage.value}</small>}
        <div class="end-acts">
          <button type="button" class="bev" id="b-other" onClick={otherMap}>
            {t`返回主菜单`}
          </button>
          <button type="button" class="bev" id="b-save-replay" onClick={launchSaveReplay}>
            {t`保存回放`}
          </button>
        </div>
      </div>
    </dialog>
  );
}
