// Unified in-game menu (top-bar 菜单 / Esc): pauses the sim; concise main page (continue, save/load, settings, replay,
// screenshot, restart, main menu) + fixed-size settings (including 操作/机制 tabs) and save-slot sheets.
import type { JSX } from 'preact';
import { input } from '../camera.ts';
import { screenshot, screenshotName } from '../capture.ts';
import { G } from '../game-state.ts';
import { canvas, post } from '../render.ts';
import { offerContinue } from '../save-store.ts';
import { saveReplay, startGame } from '../session.ts';
import { focusGame, setSpeed } from './actions.ts';
import { SaveSlotList } from './save-slots.tsx';
import { SettingsPane } from './settings.tsx';
import { stopKeyWait } from './settings-keys.tsx';
import { gameMenu, menuOpen, msg, SESSION } from './state.ts';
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
  gameMenu.value = '';
  if (resume) setSpeed(resumeSpeed);
  focusGame();
}
/** Esc inside: when opened from the launcher, closes back to the launcher; in-game returns to main then closes. */
export function escGameMenu(): void {
  if (menuOpen.value) closeGameMenu(false);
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
  msg(ok ? '截图已保存' : '截图失败', ok ? 'good' : 'bad');
}

function MainPage(): JSX.Element {
  return (
    <>
      <h1>暂停</h1>
      <div class="tag">游戏菜单</div>
      <button type="button" class="go" data-act="resume" onClick={() => closeGameMenu(true)}>
        继续
      </button>
      <div class="menu-grid">
        <button type="button" class="bev" data-act="slots" onClick={() => (gameMenu.value = 'slots')}>
          存档 / 读档
        </button>
        <button type="button" class="bev" data-act="settings" onClick={() => (gameMenu.value = 'settings')}>
          设置
        </button>
        <button type="button" class="bev" data-act="replay" onClick={saveReplay}>
          保存回放
        </button>
        <button type="button" class="bev" data-act="screenshot" onClick={() => void takeScreenshot()}>
          截图
        </button>
        <button type="button" class="bev" data-act="restart" onClick={restart}>
          重新开始
        </button>
        <button type="button" class="bev" data-act="quit" onClick={toMainMenu}>
          返回主菜单
        </button>
      </div>
    </>
  );
}

function SettingsPage(): JSX.Element {
  return (
    <>
      <div class="sheet-head">
        <h2>设置</h2>
        <span class="sheet-sub">画面 · 界面 · 声音 · 按键 · 操作与机制</span>
      </div>
      <div class="prefs">
        <SettingsPane />
      </div>
      <div class="sheet-foot">
        <span class="foot-hint">
          <kbd>Esc</kbd> {menuOpen.value ? '返回登录器' : '返回菜单'}
        </span>
        <button type="button" class="bev" data-act="back" onClick={() => escGameMenu()}>
          返回
        </button>
      </div>
    </>
  );
}

function SlotsPage(): JSX.Element {
  return (
    <>
      <div class="sheet-head">
        <h2>存档 / 读档</h2>
        <span class="sheet-sub">快速存档与 6 个手动存档位</span>
      </div>
      <div class="sheet-body">
        <SaveSlotList onLoad={loaded} />
      </div>
      <div class="sheet-foot">
        <span class="foot-hint">
          <kbd>Esc</kbd> {menuOpen.value ? '返回登录器' : '返回菜单'}
        </span>
        <button type="button" class="bev" data-act="back" onClick={() => escGameMenu()}>
          返回
        </button>
      </div>
    </>
  );
}

export function GameMenu(): JSX.Element {
  const page = gameMenu.value;
  const fixed = page === 'settings' || page === 'slots';
  return (
    <dialog id="game-menu" class="ov" open={page !== ''}>
      <div class={fixed ? 'sheet frame fixed-sheet' : 'sheet frame'}>
        {page === 'settings' ? <SettingsPage /> : page === 'slots' ? <SlotsPage /> : <MainPage />}
      </div>
    </dialog>
  );
}
