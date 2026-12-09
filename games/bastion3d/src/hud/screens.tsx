// Game Launcher start screen (left sidebar nav + right stage + persistent launch bar) and the end screen.
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { CODEX_PAGES } from '../codex.ts';
import { ACHIEVEMENTS } from '../data/achievements.ts';
import { DIFFICULTIES } from '../data/game.ts';
import { MAP_CHOICES, MAP_SIZES } from '../data/map.ts';
import { estMatchMinutes, isDefaultRules, RULE_OPTIONS } from '../data/rules.ts';
import { G } from '../game-state.ts';
import { isMap } from '../grid.ts';
import { legacy } from '../legacy.ts';
import { loadNewest, saveReplay, startGame } from '../session.ts';
import { CodexPanel } from './codex-panel.tsx';
import { cameraHelp, commandHelp } from './hotkeys.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { AchievementPanel, EndLegacy, TreePanel, VaultPanel } from './legacy-panel.tsx';
import { PlayPane } from './lobby.tsx';
import { ReplayLoad } from './replay-bar.tsx';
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
  starting,
} from './state.ts';

type LauncherTab = 'play' | 'rules' | 'legacy' | 'archive' | 'guide';
const tab = signal<LauncherTab>('play');

const TABS: readonly { key: LauncherTab; label: string; sub: string; icon: IconName }[] = [
  { key: 'play', label: '战役出征', sub: '地图、难度与出生位置配置', icon: 'cc' },
  { key: 'rules', label: '世界规则', sub: '时长、树木资源、领土范围与倒塌废墟自定义', icon: 'saw' },
  { key: 'legacy', label: '传承宝库', sub: '带入传承装备与升级永久天赋', icon: 'altar' },
  { key: 'archive', label: '档案图鉴', sub: '传奇装备图鉴与战局成就记录', icon: 'kills' },
  { key: 'guide', label: '战备指南', sub: '核心玩法要点与快捷操作速查', icon: 'ranger' },
];

/** Starts a game on the launcher's map & custom rules. */
async function start(): Promise<void> {
  if (starting.value) return;
  starting.value = true;
  if (!isMap(mapChoice.value)) await new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
  try {
    await startGame(difficulty.value, mapChoice.value, rulesChoice.value);
  } finally {
    starting.value = false;
  }
}
const startLabel = (idle: string): string => (starting.value ? '生成地图…' : idle);
const otherMap = (): void => {
  endResult.value = null;
  menuOpen.value = true;
};

function labelOf<K extends keyof typeof RULE_OPTIONS>(k: K, v: unknown): string {
  return RULE_OPTIONS[k].find((o) => o.v === v)?.label ?? String(v);
}

function navBadge(key: LauncherTab): string | null {
  if (key === 'rules')
    return !isDefaultRules(rulesChoice.value) || mapChoice.value.trees !== 'normal' ? '已定制' : null;
  if (key === 'legacy') return legacy.value.shards > 0 ? `${legacy.value.shards} 碎` : null;
  if (key === 'archive') {
    const rec = legacy.value;
    const seen = new Set(rec.codex);
    const got = CODEX_PAGES.reduce((n, p) => n + p.entries.filter((e) => seen.has(e.id)).length, 0);
    return `${got + rec.ach.length}/${CODEX_PAGES.reduce((n, p) => n + p.entries.length, 0) + ACHIEVEMENTS.length}`;
  }
  return null;
}

function GuidePane(): JSX.Element {
  return (
    <div class="guide-pane">
      <div class="guide-cards">
        <section class="lcard well">
          <header class="lcard-head">
            <Icon name="house" />
            <h3>发展经济与领土</h3>
          </header>
          <p>建造民居收税、伐木场采木，通过箭塔、瞭望塔与火盆大幅扩张可建造领土，在要道构筑防线。</p>
        </section>
        <section class="lcard well">
          <header class="lcard-head">
            <Icon name="tower" />
            <h3>驻军与防线协同</h3>
          </header>
          <p>右键指挥中心、箭塔或瞭望塔让士兵进驻射击；被攻破的民居会涌出行尸，阵亡士兵会化为僵尸。</p>
        </section>
        <section class="lcard well">
          <header class="lcard-head">
            <Icon name="hero" />
            <h3>英雄清野与尸王总攻</h3>
          </header>
          <p>建造英雄祭坛召唤英雄清剿野怪营地赢取神装；最终波全图苏醒且尸王亲临，守住指挥中心即胜。</p>
        </section>
      </div>
      <section class="lcard well guide-keys">
        <header class="lcard-head">
          <Icon name="stat:state" />
          <h3>操作速查</h3>
        </header>
        <div class="keys keys-mouse">
          <div>{cameraHelp()}</div>
          <div>{commandHelp()}</div>
        </div>
        <div class="keys keys-touch">
          <div>单指拖动平移 · 双指缩放旋转 · 点选单位或建筑 · 长按地面下令</div>
          <div>建造：点底栏按钮，拖动预览确认；木栅栏 / 石墙支持单指画线</div>
        </div>
      </section>
    </div>
  );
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
      return <GuidePane />;
  }
}

export function Menu(): JSX.Element {
  const cur = TABS.find((t) => t.key === tab.value) ?? TABS[0];
  const m = mapChoice.value;
  const r = rulesChoice.value;
  const diffName = DIFFICULTIES.find((d) => d.v === difficulty.value)?.name ?? '普通';
  return (
    <dialog id="menu" class="ov" open={menuOpen.value}>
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
            <button type="button" class="bev" id="b-load" hidden={!canContinue.value} onClick={loadNewest}>
              继续存档
            </button>
            <div class="lfoot-spacer" />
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
        <button type="button" class="bev wide" id="b-save-replay" onClick={saveReplay}>
          保存回放
        </button>
      </div>
    </dialog>
  );
}
