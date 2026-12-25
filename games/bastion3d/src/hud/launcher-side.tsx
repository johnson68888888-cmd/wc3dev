// Launcher left column: crest and logo, the page tabs, and the tools (saves, replay, settings, window) at the bottom.
import { signal } from '@preact/signals';
import type { JSX } from 'preact';
import { ACHIEVEMENTS } from '../data/achievements.ts';
import { customRuleCount } from '../data/rules.ts';
import { t } from '../i18n/t.ts';
import { CODEX_PAGES } from '../meta/codex.ts';
import { legacy } from '../meta/legacy.ts';
import { offerContinue } from '../save/save-store.ts';
import { CAN_QUIT, fullscreenOn, quitGame, toggleFullscreen } from './fullscreen.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { ReplayLoad } from './replay-load.tsx';
import { difficulty, gameMenu, mapChoice, pressed, rulesChoice } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

type LauncherTab = 'play' | 'rules' | 'legacy' | 'archive' | 'guide';
export const launcherTab = signal<LauncherTab>('play');

export const LAUNCHER_TABS: readonly { key: LauncherTab; label: string; sub: string; icon: IconName }[] = [
  { key: 'play', label: t`战役出征`, sub: t`地图与难度`, icon: 'cc' },
  { key: 'rules', label: t`世界规则`, sub: t`波次、资源与战斗`, icon: 'saw' },
  { key: 'legacy', label: t`传承宝库`, sub: t`传承装备与天赋`, icon: 'altar' },
  { key: 'archive', label: t`档案图鉴`, sub: t`图鉴与成就`, icon: 'kills' },
  { key: 'guide', label: t`战备指南`, sub: t`玩法与按键`, icon: 'ranger' },
];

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

function Tabs(): JSX.Element {
  return (
    <nav class="ltabs" aria-label={t`登录器导航`}>
      {LAUNCHER_TABS.map((page, i) => {
        const badge = navBadge(page.key);
        return (
          <button
            type="button"
            key={page.key}
            class="ltab bev"
            data-tab={page.key}
            aria-pressed={pressed(launcherTab.value === page.key)}
            {...tipHandlers(tipOf(page.label, String(i + 1), () => [page.sub]))}
            onClick={() => {
              launcherTab.value = page.key;
            }}
          >
            <span class="lsock">
              <Icon name={page.icon} />
            </span>
            <b>{page.label}</b>
            {badge && <em class="lbadge num">{badge}</em>}
          </button>
        );
      })}
    </nav>
  );
}

function Tools(): JSX.Element {
  return (
    <div class="lutil">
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
        class="bev"
        id="b-launcher-settings"
        onClick={() => {
          gameMenu.value = 'settings';
        }}
      >
        {t`设置`}
      </button>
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
  );
}

export function Sidebar(): JSX.Element {
  return (
    <aside class="lnav">
      <div class="lbrand">
        <span class="lemblem">
          <Icon name="crest" />
        </span>
        <h1>{t`尸潮孤城`}</h1>
        <div class="lsub">BASTION 3D</div>
      </div>
      <Tabs />
      <Tools />
    </aside>
  );
}
