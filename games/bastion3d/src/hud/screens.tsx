// Game launcher start screen: side navigation, the current page on the stage, and the launch bar under it.
import { interceptKeys } from '@wc3dev/input';
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { CastleBg } from './castle-bg.tsx';
import { CodexPanel } from './codex-panel.tsx';
import { LaunchBar, startMatch } from './launcher-bar.tsx';
import { LauncherGuide } from './launcher-guide.tsx';
import { LAUNCHER_TABS, launcherTab, Sidebar } from './launcher-side.tsx';
import { AchievementPanel, TreePanel, VaultPanel } from './legacy-panel.tsx';
import { PlayPane } from './lobby.tsx';
import { RulesPane } from './rules-panel.tsx';
import { gameMenu, menuOpen, starting } from './state.ts';

function StageBody(): JSX.Element {
  switch (launcherTab.value) {
    case 'play':
      return <PlayPane onOpenRules={() => (launcherTab.value = 'rules')} />;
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

/** The focus was moved by Tab since the last mouse press: Enter then belongs to the focused control. A mouse press
 *  also leaves the focus on what it hit, but there Enter starts the match. */
let tabbed = false;
const mouseUsed = (): void => {
  tabbed = false;
};

/** 1–5 open a page, Esc goes back to the first page, Enter starts the match. */
function launcherKey(e: KeyboardEvent): boolean {
  if (e.code === 'Tab') tabbed = true;
  const listening = menuOpen.value && gameMenu.value === '' && !starting.value;
  const plain = !(e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey);
  if (!listening || !plain) return false;
  const el = e.target as HTMLElement | null;
  if (el?.matches('input:not([type="checkbox"]), textarea, select')) return false;
  if (e.code === 'Enter' || e.code === 'NumpadEnter') {
    if (tabbed && el !== document.body) return false;
    void startMatch();
    return true;
  }
  const back = e.code === 'Escape' && launcherTab.value !== 'play';
  const page = back ? LAUNCHER_TABS[0] : LAUNCHER_TABS[Number(/^Digit(\d)$/.exec(e.code)?.[1] ?? 0) - 1];
  if (!page) return false;
  launcherTab.value = page.key;
  return true;
}

export function Menu(): JSX.Element {
  useEffect(() => interceptKeys(launcherKey), []);
  const cur = LAUNCHER_TABS.find((p) => p.key === launcherTab.value) ?? LAUNCHER_TABS[0];
  return (
    <dialog
      id="menu"
      class="ov"
      open={menuOpen.value}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDownCapture={mouseUsed}
    >
      <CastleBg cls="lbg" />
      <div class="sheet launcher">
        <Sidebar />
        <div class="lstage frame">
          <header class="lhead">
            <h2>{cur.label}</h2>
            <small>{cur.sub}</small>
          </header>
          <div class="lbody" key={cur.key}>
            <StageBody />
          </div>
          <LaunchBar />
        </div>
      </div>
    </dialog>
  );
}
