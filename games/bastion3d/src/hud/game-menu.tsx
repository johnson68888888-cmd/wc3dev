// In-game menu (Esc with nothing to cancel): pauses the sim; continue, save, load, save replay, screenshot, fullscreen,
// settings, help, rules, restart, main menu.
import type { JSX } from 'preact';
import { input } from '../camera.ts';
import { screenshot, screenshotName, toggleFullscreen } from '../capture.ts';
import { G } from '../game-state.ts';
import { hintsReset } from '../hints.ts';
import { canvas, post } from '../render.ts';
import { offerContinue, saveReplay, startGame } from '../session.ts';
import { focusGame, setSpeed } from './actions.ts';
import { cameraHelpLines, commandHelpLines } from './hotkeys.ts';
import { rulesHelpLines } from './rules-help.ts';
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
  gameMenu.value = '';
  if (resume) setSpeed(resumeSpeed);
  focusGame();
}
/** Esc inside: the settings, slot, help and rules pages go back to the main page, the main page closes the menu. */
export function escGameMenu(): void {
  if (gameMenu.value !== 'main') {
    stopKeyWait();
    gameMenu.value = 'main';
  } else closeGameMenu(true);
}

/** Loading closes the menu; the loaded game sets its own speed. */
function loaded(): void {
  closeGameMenu(false);
}
function restart(): void {
  closeGameMenu(false);
  void startGame(G.diff, G.map);
}
/** Back to the start menu; the game stays paused behind it (its 继续存档 loads the newest save). */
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
        <button type="button" class="bev" data-act="fullscreen" onClick={() => void toggleFullscreen()}>
          全屏 / 退出全屏
        </button>
        <button type="button" class="bev" data-act="help" onClick={() => (gameMenu.value = 'help')}>
          操作说明
        </button>
        <button type="button" class="bev" data-act="rules" onClick={() => (gameMenu.value = 'rules')}>
          机制说明
        </button>
        <button type="button" class="bev" data-act="restart" onClick={restart}>
          重新开始
        </button>
        <button type="button" class="bev full" data-act="quit" onClick={toMainMenu}>
          返回主菜单
        </button>
      </div>
    </>
  );
}

function SettingsPage(): JSX.Element {
  return (
    <>
      <div class="prefs">
        <SettingsPane />
      </div>
      <button type="button" class="bev wide" data-act="back" onClick={() => escGameMenu()}>
        返回
      </button>
    </>
  );
}

function HelpPage(): JSX.Element {
  return (
    <>
      <h1>操作说明</h1>
      <div class="tag">键鼠与触屏操作</div>
      <div class="help-cols">
        <section>
          <h2>镜头</h2>
          <ul>
            {cameraHelpLines().map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </section>
        <section>
          <h2>指令</h2>
          <ul>
            {commandHelpLines().map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </section>
      </div>
      <div class="menu-foot">
        <button type="button" class="bev" data-act="reset-hints" onClick={hintsReset}>
          重置提示
        </button>
        <button type="button" class="bev" data-act="back" onClick={() => escGameMenu()}>
          返回
        </button>
      </div>
    </>
  );
}

function RulesPage(): JSX.Element {
  return (
    <>
      <h1>机制说明</h1>
      <div class="tag">环境、战斗与建筑规则</div>
      <div class="rules-grid">
        {rulesHelpLines().map((l) => {
          const i = l.indexOf('：');
          return (
            <div key={l} class="rule-card">
              {i > 0 ? (
                <>
                  <b>{l.slice(0, i)}</b>
                  <span>{l.slice(i + 1)}</span>
                </>
              ) : (
                l
              )}
            </div>
          );
        })}
      </div>
      <button type="button" class="bev wide" data-act="back" onClick={() => escGameMenu()}>
        返回
      </button>
    </>
  );
}

function SlotsPage(): JSX.Element {
  return (
    <>
      <h1>存档 / 读档</h1>
      <div class="tag">快速存档与手动存档位</div>
      <SaveSlotList onLoad={loaded} />
      <button type="button" class="bev wide" data-act="back" onClick={() => escGameMenu()}>
        返回
      </button>
    </>
  );
}

export function GameMenu(): JSX.Element {
  const page = gameMenu.value;
  const wide = page !== '' && page !== 'main';
  return (
    <dialog id="game-menu" class="ov" open={page !== ''}>
      <div class={wide ? 'sheet frame wide-sheet' : 'sheet frame'}>
        {page === 'settings' ? (
          <SettingsPage />
        ) : page === 'slots' ? (
          <SlotsPage />
        ) : page === 'help' ? (
          <HelpPage />
        ) : page === 'rules' ? (
          <RulesPage />
        ) : (
          <MainPage />
        )}
      </div>
    </dialog>
  );
}
