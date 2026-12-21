// Game Launcher start screen (left sidebar nav + right stage + persistent launch bar).
import { signal } from '@preact/signals';
import { interceptKeys } from '@wc3dev/input';
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { bootStage, launchLoadNewest, launchStartGame } from '../app/engine-bridge.ts';
import { ACHIEVEMENTS } from '../data/achievements.ts';
import { MAP_CHOICES } from '../data/map.ts';
import { customRuleCount, estMatchMinutes } from '../data/rules.ts';
import { currentLang, t } from '../i18n/t.ts';
import { CODEX_PAGES } from '../meta/codex.ts';
import { legacy } from '../meta/legacy.ts';
import { difficultyName, newestSlot, type SaveMeta } from '../save/save-meta.ts';
import { offerContinue } from '../save/save-store.ts';
import { CastleBg } from './castle-bg.tsx';
import { CodexPanel } from './codex-panel.tsx';
import { CAN_QUIT, fullscreenOn, quitGame, toggleFullscreen } from './fullscreen.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { LauncherGuide } from './launcher-guide.tsx';
import { AchievementPanel, TreePanel, VaultPanel } from './legacy-panel.tsx';
import { PlayPane } from './lobby.tsx';
import { ReplayLoad } from './replay-load.tsx';
import { RulesPane } from './rules-panel.tsx';
import { bestLabel } from './run-table.tsx';
import {
  bestRev,
  canContinue,
  difficulty,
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
  { key: 'play', label: t`战役出征`, sub: t`地图与难度`, icon: 'cc' },
  { key: 'rules', label: t`世界规则`, sub: t`波次、资源与战斗`, icon: 'saw' },
  { key: 'legacy', label: t`传承宝库`, sub: t`传承装备与天赋`, icon: 'altar' },
  { key: 'archive', label: t`档案图鉴`, sub: t`图鉴与成就`, icon: 'kills' },
  { key: 'guide', label: t`战备指南`, sub: t`玩法与按键`, icon: 'ranger' },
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

const startLabel = (idle: string): string => (starting.value ? bootStage.value || t`准备中…` : idle);

function navBadge(key: LauncherTab): string | null {
  if (key === 'rules') {
    const n = customRuleCount(rulesChoice.value, mapChoice.value.trees, difficulty.value);
    return n > 0 ? t`定制 ${n}` : null;
  }
  if (key === 'legacy') return legacy.value.shards > 0 ? t`${legacy.value.shards} 碎` : null;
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
  const when = meta.time
    ? new Date(meta.time).toLocaleString(currentLang() === 'en' ? 'en-US' : 'zh-CN', { hour12: false })
    : t`较早存档`;
  return [t`${meta.map} · ${meta.difficulty}难度 · 英雄 Lv${meta.heroLevel}`, t`保存于 ${when}`];
}

/** The left column's summary of the match the settings make: map & difficulty, waves, length, best result. */
function Summary(): JSX.Element {
  const m = mapChoice.value;
  const r = rulesChoice.value;
  const best = !r.dayCycle && bestRev.value >= 0 ? bestLabel(m, difficulty.value) : null;
  const map = t`${MAP_CHOICES.size.options[m.size]}图·${MAP_CHOICES.relief.options[m.relief]}`;
  const setup = `${map} · ${difficultyName(difficulty.value)}`;
  return (
    <div class="lsum">
      <div class="lsum-title">{t`本局`}</div>
      <div class="lsum-row" id="map-setup">
        <span>{t`地图 · 难度`}</span>
        <b>{setup}</b>
      </div>
      <div class="lsum-row">
        <span>{t`尸潮`}</span>
        <b>{t`${r.waves} 波`}</b>
      </div>
      <div class="lsum-row">
        <span>{t`预计时长`}</span>
        <b>{t`约 ${estMatchMinutes(r)} 分钟`}</b>
      </div>
      {best && (
        <div class="lsum-row" id="map-best">
          <span>{t`最佳`}</span>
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
        <h1>{t`尸潮孤城`}</h1>
        <div class="lsub">BASTION 3D</div>
      </div>

      <nav class="ltabs" aria-label={t`登录器导航`}>
        {TABS.map((t, i) => {
          const badge = navBadge(t.key);
          return (
            <button
              type="button"
              key={t.key}
              class="ltab bev"
              data-tab={t.key}
              aria-pressed={pressed(tab.value === t.key)}
              {...tipHandlers(tipOf(t.label, String(i + 1), () => [t.sub]))}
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
          {...(latest ? tipHandlers(tipOf(t`继续存档`, undefined, () => saveTipLines(latest))) : {})}
          onClick={continueGame}
        >
          {latest ? t`${rulesChoice.value.dayCycle ? t`继续沙盒` : t`继续存档`} · 第 ${latest.wave} 波` : t`继续存档`}
        </button>
        <button
          type="button"
          class="bev"
          id="b-saves"
          {...tipHandlers(tipOf(t`存档管理`, undefined, () => [t`查看快速存档与 6 个手动存档位，可读取或删除`]))}
          onClick={() => {
            void offerContinue();
            gameMenu.value = 'slots';
          }}
        >
          {t`存档管理`}
        </button>
        <ReplayLoad />
        <button
          type="button"
          class="bev gear"
          id="b-launcher-settings"
          aria-label={t`设置`}
          {...tipHandlers(tipOf(t`设置`))}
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
          {...tipHandlers(tipOf(fullscreenOn.value ? t`退出全屏` : t`全屏显示`, 'F11 / Alt+Enter'))}
          onClick={() => void toggleFullscreen()}
        >
          {fullscreenOn.value ? t`退出全屏` : t`全屏`}
        </button>
        {CAN_QUIT && (
          <button type="button" class="bev" id="b-quit" onClick={quitGame}>
            {t`退出游戏`}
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

function launcherKey(e: KeyboardEvent): boolean {
  if (!menuOpen.value || gameMenu.value !== '' || starting.value) return false;
  if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return false;
  const el = e.target as HTMLElement | null;
  if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable))
    return false;
  const idx = e.code.startsWith('Digit') ? Number(e.code.slice(5)) - 1 : -1;
  const pick = TABS[idx];
  if (!pick) return false;
  tab.value = pick.key;
  return true;
}

export function Menu(): JSX.Element {
  useEffect(() => interceptKeys(launcherKey), []);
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
              {startLabel(rulesChoice.value.dayCycle ? t`开始沙盒` : t`开始战役`)}
            </button>
          </footer>
        </div>
      </div>
    </dialog>
  );
}
