// Game Launcher start screen (left sidebar nav + right stage + persistent launch bar) and the end screen.
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { CODEX_PAGES } from '../codex.ts';
import { ACHIEVEMENTS } from '../data/achievements.ts';
import { DIFFICULTIES } from '../data/game.ts';
import { MAP_CHOICES, MAP_SIZES } from '../data/map.ts';
import { customRuleCount, estMatchMinutes, RULE_OPTIONS } from '../data/rules.ts';
import { bootStage, launchLoadNewest, launchSaveReplay, launchStartGame } from '../engine-bridge.ts';
import { G } from '../game-state.ts';
import { legacy } from '../legacy.ts';
import { newestSlot, type SaveMeta } from '../save-meta.ts';
import { CodexPanel } from './codex-panel.tsx';
import { Icon, type IconName } from './icons/icon.tsx';
import { LauncherGuide } from './launcher-guide.tsx';
import { AchievementPanel, EndLegacy, TreePanel, VaultPanel } from './legacy-panel.tsx';
import { PlayPane } from './lobby.tsx';
import { ReplayLoad } from './replay-load.tsx';
import { RulesPane } from './rules-panel.tsx';
import { RunTable } from './run-table.tsx';
import {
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
  { key: 'play', label: '战役出征', sub: '地图尺寸、地形气候、难度与出生位置配置', icon: 'cc' },
  { key: 'rules', label: '世界规则', sub: '自定义波次时长、资源林木、领土废墟与战斗掉落', icon: 'saw' },
  { key: 'legacy', label: '传承宝库', sub: '带入传承装备与升级永久天赋加成', icon: 'altar' },
  { key: 'archive', label: '档案图鉴', sub: '传奇装备图鉴收集与战局成就记录', icon: 'kills' },
  { key: 'guide', label: '战备指南', sub: '核心玩法机制卡片与动态快捷键速查', icon: 'ranger' },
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

function labelOf<K extends keyof typeof RULE_OPTIONS>(k: K, v: unknown): string {
  return RULE_OPTIONS[k].find((o) => o.v === v)?.label ?? String(v);
}

function navBadge(key: LauncherTab): string | null {
  if (key === 'rules') {
    const n = customRuleCount(rulesChoice.value, mapChoice.value.trees);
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

function Sidebar(): JSX.Element {
  const m = mapChoice.value;
  const r = rulesChoice.value;
  const diffName = DIFFICULTIES.find((d) => d.v === difficulty.value)?.name ?? '普通';
  return (
    <aside class="lnav">
      <div class="lbrand">
        <span class="lemblem well">
          <Icon name="cc" />
        </span>
        <div>
          <h1>尸潮孤城</h1>
          <div class="lsub">BASTION 3D · 登录器</div>
        </div>
      </div>

      <nav class="ltabs" aria-label="登录器导航">
        {TABS.map((t) => {
          const badge = navBadge(t.key);
          return (
            <button
              type="button"
              key={t.key}
              class="ltab"
              data-tab={t.key}
              aria-pressed={pressed(tab.value === t.key)}
              onClick={() => {
                tab.value = t.key;
              }}
            >
              <Icon name={t.icon} />
              <span>{t.label}</span>
              {badge && <em class="lbadge">{badge}</em>}
            </button>
          );
        })}
      </nav>

      <div class="lsum well">
        <div class="lsum-title">当前对局配置</div>
        <div class="lsum-row">
          <span>地图</span>
          <b>
            {MAP_CHOICES.size.options[m.size]} {MAP_SIZES[m.size]} · {MAP_CHOICES.spawn.options[m.spawn]}
          </b>
        </div>
        <div class="lsum-row">
          <span>节奏</span>
          <b>
            {diffName} · {r.waves}波 · ~{estMatchMinutes(r)}分
          </b>
        </div>
        <div class="lsum-row">
          <span>资源</span>
          <b>
            {MAP_CHOICES.trees.options[m.trees]}林 · 树{labelOf('woodPerTree', r.woodPerTree)}
          </b>
        </div>
        <div class="lsum-row">
          <span>建造</span>
          <b>
            领土{labelOf('terrMul', r.terrMul)} · {labelOf('rubble', r.rubble)}
          </b>
        </div>
        <div class="lsum-row">
          <span>战局</span>
          <b>
            {r.startRangers}兵 · 营地{r.campMul}× · 经验{r.heroXpMul}×
          </b>
        </div>
      </div>

      <div class="lutil">
        <ReplayLoad />
        <button
          type="button"
          class="bev"
          id="b-launcher-settings"
          onClick={() => {
            gameMenu.value = 'settings';
          }}
        >
          设置
        </button>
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
  const m = mapChoice.value;
  const r = rulesChoice.value;
  const diffName = DIFFICULTIES.find((d) => d.v === difficulty.value)?.name ?? '普通';
  const latest = newestMeta();
  const stageText = bootStage.value;
  return (
    <dialog id="menu" class="ov" open={menuOpen.value} onContextMenu={(e) => e.preventDefault()}>
      <div class="sheet frame launcher">
        <Sidebar />
        <div class="lstage">
          <header class="lhead">
            <div>
              <h2>{cur.label}</h2>
              <small>{cur.sub}</small>
            </div>
            <span class="lpill num">
              {diffName} · {MAP_CHOICES.size.options[m.size]}({MAP_SIZES[m.size]}) ·{' '}
              {MAP_CHOICES.spawn.options[m.spawn]}出生 · {r.waves}波
            </span>
          </header>

          <div class="lbody">
            <StageBody />
          </div>

          <footer class="lfoot">
            <button
              type="button"
              class="bev"
              id="b-load"
              hidden={!canContinue.value}
              disabled={starting.value}
              {...(latest
                ? tipHandlers(tipOf(`继续存档 · 第 ${latest.wave} 波`, undefined, () => saveTipLines(latest)))
                : {})}
              onClick={continueGame}
            >
              {latest ? `继续存档 · 第 ${latest.wave} 波` : '继续存档'}
            </button>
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
