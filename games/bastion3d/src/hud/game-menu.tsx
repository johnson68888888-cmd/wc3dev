// Unified in-game menu (top-bar 菜单 / Esc): pauses the sim; concise main page (continue, save/load, settings, replay,
// screenshot, restart, main menu) + fixed-size settings (including 操作/机制 tabs) and save-slot sheets.
import type { JSX } from 'preact';
import { screenshot, screenshotName } from '../app/capture.ts';
import { loadSlot, saveReplay, saveSlot, startGame } from '../app/session.ts';
import { t } from '../i18n/t.ts';
import { input } from '../render/camera.ts';
import { canvas, post } from '../render/render.ts';
import { difficultyName, waveName } from '../save/save-meta.ts';
import { offerContinue } from '../save/save-store.ts';
import { G } from '../sim/game-state.ts';
import { focusGame, setSpeed } from './actions.ts';
import { CAN_QUIT, quitGame } from './fullscreen.ts';
import { VaultDropConfirm } from './legacy-panel.tsx';
import { loadingMapTitle } from './loading-tips.ts';
import { stopKeyWait } from './settings-keys.tsx';
import { ConfirmSheet, loadSlotFromLauncher, SettingsSheet, SlotsSheet } from './sheet.tsx';
import { gameMenu, menuOpen, msg, pendingVaultDrop, SESSION } from './state.ts';
import { hideTip } from './tooltip.tsx';

/** the sim speed the menu found (0 if the player had paused), restored by 继续 */
let resumeSpeed = 1;

export function openGameMenu(): void {
  hideTip();
  input.unlock();
  resumeSpeed = SESSION.speed;
  setSpeed(0);
  gameMenu.value = 'main';
  void offerContinue();
}
/** Closes the menu; `resume`: back to the speed it found (a load or new game sets its own). */
function closeGameMenu(resume: boolean): void {
  stopKeyWait();
  hideTip();
  pendingVaultDrop.value = -1;
  gameMenu.value = '';
  if (resume) setSpeed(resumeSpeed);
  focusGame();
}
/** Esc inside: when opened from the launcher, closes back to the launcher; in-game returns to main then closes. */
export function escGameMenu(): void {
  if (menuOpen.value) closeGameMenu(false);
  else if (gameMenu.value === 'exit-settings') gameMenu.value = 'settings';
  else if (gameMenu.value !== 'main') {
    stopKeyWait();
    hideTip();
    gameMenu.value = 'main';
  } else closeGameMenu(true);
}

function loaded(): void {
  closeGameMenu(false);
}
function restart(): void {
  closeGameMenu(false);
  void startGame(G.diff, G.map, G.rules);
}
function toMainMenu(): void {
  closeGameMenu(false);
  menuOpen.value = true;
}

async function takeScreenshot(): Promise<void> {
  const ok = await screenshot(canvas, () => post.render(), screenshotName(G.seed, G.wave));
  msg(ok ? t`截图已保存` : t`截图失败`, ok ? 'good' : 'bad');
}

function MenuButton({ act, label, run }: { act: string; label: string; run: () => void }): JSX.Element {
  return (
    <button type="button" class="bev" data-act={act} onClick={run}>
      {label}
    </button>
  );
}
const page = (to: typeof gameMenu.value) => () => (gameMenu.value = to);

/** The paused match in one line: map, difficulty, wave and time played. */
function matchLine(): string {
  const time = `${Math.floor(G.time / 60)}:${String(Math.floor(G.time % 60)).padStart(2, '0')}`;
  return `${loadingMapTitle(G.map)} · ${difficultyName(G.diff)} · ${waveName(G.wave)} · ${time}`;
}

function MainPage(): JSX.Element {
  return (
    <>
      <h2 class="menu-title">{t`暂停`}</h2>
      <p class="menu-line">{matchLine()}</p>
      <button type="button" class="go" data-act="resume" onClick={() => closeGameMenu(true)}>
        {t`继续`}
      </button>
      <div class="menu-grid">
        <MenuButton act="slots" label={t`存档 / 读档`} run={page('slots')} />
        <MenuButton act="settings" label={t`设置`} run={page('settings')} />
        <MenuButton act="replay" label={t`保存回放`} run={saveReplay} />
        <MenuButton act="screenshot" label={t`截图`} run={() => void takeScreenshot()} />
      </div>
      <div class="menu-grid leave">
        <MenuButton act="restart" label={t`重新开始`} run={page('restart')} />
        <MenuButton act="quit" label={t`返回主菜单`} run={page('quit')} />
        {CAN_QUIT && <MenuButton act="exit" label={t`退出游戏`} run={page('exit')} />}
      </div>
    </>
  );
}

/** 存档后…: writes the quick save, then leaves; offered while there is a match to save. */
function saveFirst(label: string, leave: () => void): { label: string; act: string; run: () => void } | undefined {
  if (SESSION.replay || G.over) return undefined;
  return { label, act: 'save-first', run: () => void saveSlot(0, true).then(leave) };
}

function MenuPage({ page }: { page: typeof gameMenu.value }): JSX.Element {
  switch (page) {
    case 'exit':
    case 'exit-settings':
      return (
        <ConfirmSheet
          title={t`退出游戏？`}
          tag={t`未保存的进度将丢失`}
          cancelAct="cancel-exit"
          confirmAct="confirm-exit"
          confirmLabel={t`确认退出`}
          onCancel={escGameMenu}
          onConfirm={quitGame}
          safe={saveFirst(t`存入快速存档并退出`, quitGame)}
        />
      );
    case 'restart':
      return (
        <ConfirmSheet
          title={t`重新开始？`}
          tag={t`当前未保存的进度将丢失`}
          cancelAct="cancel-restart"
          confirmAct="confirm-restart"
          confirmLabel={t`确认重开`}
          onCancel={escGameMenu}
          onConfirm={restart}
        />
      );
    case 'quit':
      return (
        <ConfirmSheet
          title={t`返回主菜单？`}
          tag={t`当前未保存的进度将丢失`}
          cancelAct="cancel-quit"
          confirmAct="confirm-quit"
          confirmLabel={t`确认返回`}
          onCancel={escGameMenu}
          onConfirm={toMainMenu}
          safe={saveFirst(t`存入快速存档并返回`, toMainMenu)}
        />
      );
    case 'drop-vault':
      return <VaultDropConfirm onClose={escGameMenu} />;
    case 'settings':
      return <SettingsPage />;
    case 'slots':
      return <SlotsPage />;
    default:
      return <MainPage />;
  }
}

function SettingsPage(): JSX.Element {
  return <SettingsSheet hint={menuOpen.value ? t`返回登录器` : t`返回菜单`} onBack={() => escGameMenu()} />;
}

function SlotsPage(): JSX.Element {
  const inLauncher = menuOpen.value;
  return (
    <SlotsSheet
      hint={inLauncher ? t`返回登录器` : t`返回菜单`}
      onBack={() => escGameMenu()}
      onSave={inLauncher ? undefined : saveSlot}
      onLoad={(n, meta) => {
        if (inLauncher) void loadSlotFromLauncher(n, meta, () => closeGameMenu(false));
        else {
          loaded();
          void loadSlot(n);
        }
      }}
    />
  );
}

export function GameMenu(): JSX.Element {
  const page = gameMenu.value;
  const fixed = page === 'settings' || page === 'slots';
  return (
    <dialog id="game-menu" class="ov" open={page !== ''}>
      <div class={fixed ? 'sheet frame fixed-sheet' : 'sheet frame'}>
        <MenuPage page={page} />
      </div>
    </dialog>
  );
}
