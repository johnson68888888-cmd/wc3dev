// Game Launcher start screen (left sidebar nav + right stage + persistent launch bar) and the end screen.
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { bootStage, launchLoadNewest, launchSaveReplay, launchStartGame } from '../app/engine-bridge.ts';
import { inHell } from '../boss/hell.ts';
import { ACHIEVEMENTS } from '../data/achievements.ts';
import { customRuleCount, estMatchMinutes } from '../data/rules.ts';
import { CODEX_PAGES } from '../meta/codex.ts';
import { legacy } from '../meta/legacy.ts';
import { newestSlot, type SaveMeta } from '../save/save-meta.ts';
import { G } from '../sim/game-state.ts';
import { CastleBg } from './castle-bg.tsx';
import { CodexPanel } from './codex-panel.tsx';
import { CAN_QUIT, fullscreenOn, quitGame, toggleFullscreen } from './fullscreen.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { LauncherGuide } from './launcher-guide.tsx';
import { AchievementPanel, EndLegacy, TreePanel, VaultPanel } from './legacy-panel.tsx';
import { PlayPane } from './lobby.tsx';
import { ReplayLoad } from './replay-load.tsx';
import { RulesPane } from './rules-panel.tsx';
import { bestLabel, RunTable } from './run-table.tsx';
import {
  bestRev,
  canContinue,
  difficulty,
  endResult,
  gameMenu,
  mapChoice,
  menuOpen,
  pressed,
  rulesChoice,
  slotList,
  starting,
} from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

type LauncherTab = 'play' | 'rules' | 'legacy' | 'archive' | 'guide';
const tab = signal<LauncherTab>('play');

const TABS: readonly { key: LauncherTab; label: string; sub: string; icon: IconName }[] = [
  { key: 'play', label: '战役出征', sub: '地图与难度', icon: 'cc' },
  { key: 'rules', label: '世界规则', sub: '波次、资源与战斗', icon: 'saw' },
  { key: 'legacy', label: '传承宝库', sub: '传承装备与天赋', icon: 'altar' },
  { key: 'archive', label: '档案图鉴', sub: '图鉴与成就', icon: 'kills' },
  { key: 'guide', label: '战备指南', sub: '玩法与按键', icon: 'ranger' },
];

/** Starts a game on the launcher's map & custom rules (booting the 3D engine lazily if needed). */
async function start(): Promise<void> {
  if (starting.value) return;
  starting.value = true;
  try {
    await launchStartGame(difficulty.value, mapChoice.value, rulesChoice.value);
  } finally {
    starting.value = false;
  }
}

async function continueGame(): Promise<void> {
  if (starting.value) return;
  starting.value = true;
  try {
    await launchLoadNewest(newestMeta() ?? undefined);
  } finally {
    starting.value = false;
  }
}

const startLabel = (idle: string): string => (starting.value ? bootStage.value || '准备中…' : idle);
const otherMap = (): void => {
  endResult.value = null;
  menuOpen.value = true;
};

function navBadge(key: LauncherTab): string | null {
  if (key === 'rules') {
    const n = customRuleCount(rulesChoice.value, mapChoice.value.trees, difficulty.value);
    return n > 0 ? `定制 ${n}` : null;
  }
  if (key === 'legacy') return legacy.value.shards > 0 ? `${legacy.value.shards} 碎` : null;
  if (key === 'archive') {
    const rec = legacy.value;
    const seen = new Set(rec.codex);
    const got = CODEX_PAGES.reduce((n, p) => n + p.entries.filter((e) => seen.has(e.id)).length, 0);
    return `${got + rec.ach.length}/${CODEX_PAGES.reduce((n, p) => n + p.entries.length, 0) + ACHIEVEMENTS.length}`;
  }
  return null;
}

function newestMeta(): SaveMeta | null {
  const list = slotList.value;
  const idx = newestSlot(list);
  return idx >= 0 ? (list[idx] ?? null) : null;
}

function saveTipLines(meta: SaveMeta): string[] {
  const when = meta.time ? new Date(meta.time).toLocaleString('zh-CN', { hour12: false }) : '较早存档';
  return [`${meta.map} · ${meta.difficulty}难度 · 英雄 Lv${meta.heroLevel}`, `保存于 ${when}`];
}

/** The left column's summary of the match the settings make: waves, expected length, the best result here. */
function Summary(): JSX.Element {
  const r = rulesChoice.value;
  const best = bestRev.value >= 0 ? bestLabel(mapChoice.value, difficulty.value) : null;
  return (
    <div class="lsum">
      <div class="lsum-title">本局</div>
      <div class="lsum-row">
        <span>尸潮</span>
        <b>{r.waves} 波</b>
      </div>
      <div class="lsum-row">
        <span>预计时长</span>
        <b>约 {estMatchMinutes(r)} 分钟</b>
      </div>
      {best && (
        <div class="lsum-row" id="map-best">
          <span>最佳</span>
          <b>{best}</b>
        </div>
      )}
    </div>
  );
}

function Sidebar(): JSX.Element {
  const latest = newestMeta();
  return (
    <aside class="lnav">
      <div class="lbrand">
        <span class="lemblem">
          <Icon name="crest" />
        </span>
        <h1>尸潮孤城</h1>
        <div class="lsub">BASTION 3D</div>
      </div>

      <nav class="ltabs" aria-label="登录器导航">
        {TABS.map((t) => {
          const badge = navBadge(t.key);
          return (
            <button
              type="button"
              key={t.key}
              class="ltab bev"
              data-tab={t.key}
              aria-pressed={pressed(tab.value === t.key)}
              onClick={() => {
                tab.value = t.key;
              }}
            >
              <span class="lsock">
                <Icon name={t.icon} />
              </span>
              <span class="ltxt">
                <b>{t.label}</b>
                <small>{t.sub}</small>
              </span>
              {badge && <em class="lbadge num">{badge}</em>}
            </button>
          );
        })}
      </nav>

      <Summary />

      <div class="lutil">
        <button
          type="button"
          class="bev"
          id="b-load"
          hidden={!canContinue.value}
          disabled={starting.value}
          {...(latest ? tipHandlers(tipOf('继续存档', undefined, () => saveTipLines(latest))) : {})}
          onClick={continueGame}
        >
          {latest ? `继续存档 · 第 ${latest.wave} 波` : '继续存档'}
        </button>
        <ReplayLoad />
        <button
          type="button"
          class="bev gear"
          id="b-launcher-settings"
          aria-label="设置"
          {...tipHandlers(tipOf('设置'))}
          onClick={() => {
            gameMenu.value = 'settings';
          }}
        >
          ⚙
        </button>
      </div>
      <div class="lsys">
        <button
          type="button"
          class="bev"
          id="b-launcher-fullscreen"
          {...tipHandlers(tipOf(fullscreenOn.value ? '退出全屏' : '全屏显示', 'F11 / Alt+Enter'))}
          onClick={() => void toggleFullscreen()}
        >
          {fullscreenOn.value ? '退出全屏' : '全屏'}
        </button>
        {CAN_QUIT && (
          <button type="button" class="bev" id="b-quit" onClick={quitGame}>
            退出游戏
          </button>
        )}
      </div>
    </aside>
  );
}

function StageBody(): JSX.Element {
  switch (tab.value) {
    case 'play':
      return <PlayPane onOpenRules={() => (tab.value = 'rules')} />;
    case 'rules':
      return <RulesPane />;
    case 'legacy':
      return (
        <div class="legacy-pane">
          <VaultPanel />
          <TreePanel />
        </div>
      );
    case 'archive':
      return (
        <div class="archive-pane">
          <CodexPanel />
          <AchievementPanel />
        </div>
      );
    case 'guide':
      return <LauncherGuide />;
  }
}

export function Menu(): JSX.Element {
  const cur = TABS.find((t) => t.key === tab.value) ?? TABS[0];
  const stageText = bootStage.value;
  return (
    <dialog id="menu" class="ov" open={menuOpen.value} onContextMenu={(e) => e.preventDefault()}>
      <CastleBg cls="lbg" />
      <div class="sheet launcher">
        <Sidebar />
        <div class="lstage frame">
          <header class="lhead">
            <h2>{cur.label}</h2>
          </header>

          <div class="lbody">
            <StageBody />
          </div>

          <footer class="lfoot">
            <div class="lfoot-spacer" />
            {stageText && <span class="boot-pill">{stageText}</span>}
            <button type="button" class="go" id="b-start" disabled={starting.value} onClick={start}>
              {startLabel('开始战役')}
            </button>
          </footer>
        </div>
      </div>
    </dialog>
  );
}

function endText(win: boolean): string {
  const m = Math.floor(G.time / 60);
  const s = Math.floor(G.time % 60);
  if (win && inHell()) return `你击败了尸王与哀恸天父，赢得地狱之战。用时 ${m} 分 ${s} 秒，击杀 ${G.kills} 只僵尸。`;
  return win
    ? `你击败了尸王，撑过了全部 ${G.rules.waves} 波尸潮。用时 ${m} 分 ${s} 秒，击杀 ${G.kills} 只僵尸。`
    : `指挥中心被摧毁。你撑到了第 ${G.wave} / ${G.rules.waves} 波，用时 ${m} 分 ${s} 秒，击杀 ${G.kills} 只僵尸。`;
}

export function EndScreen(): JSX.Element {
  const win = endResult.value;
  return (
    <dialog id="end" class="ov" open={win !== null}>
      <div class="sheet frame">
        <h1>{win ? '胜利' : '失败'}</h1>
        <div class="tag">{win ? '孤城屹立' : '孤城陷落'}</div>
        <p>{win === null ? '' : endText(win)}</p>
        <RunTable />
        <EndLegacy />
        <button type="button" class="go" id="b-again" disabled={starting.value} onClick={start}>
          {startLabel('再来一局')}
        </button>
        <button type="button" class="bev wide" id="b-other" onClick={otherMap}>
          返回登录器
        </button>
        <button type="button" class="bev wide" id="b-save-replay" onClick={launchSaveReplay}>
          保存回放
        </button>
      </div>
    </dialog>
  );
}
