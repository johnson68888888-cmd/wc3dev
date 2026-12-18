// Parts of the menu sheets (game menu pages, launcher settings): title row, Esc / 返回 footer, settings sheet.
import type { JSX } from 'preact';
import { CAN_QUIT } from './fullscreen.ts';
import { SettingsPane } from './settings.tsx';
import { gameMenu, menuOpen } from './state.ts';

/** Title row of a sheet: the title and a one-line list of what is in it. */
export function SheetHead({ title, sub }: { title: string; sub: string }): JSX.Element {
  return (
    <div class="sheet-head">
      <h2>{title}</h2>
      <span class="sheet-sub">{sub}</span>
    </div>
  );
}

/** Footer of a sheet: where Esc goes, and the 返回 button. */
export function SheetFoot({ hint, onBack }: { hint: string; onBack: () => void }): JSX.Element {
  return (
    <div class="sheet-foot">
      <span class="foot-hint">
        <kbd>Esc</kbd> {hint}
      </span>
      {CAN_QUIT && !menuOpen.value && gameMenu.value === 'settings' && (
        <button type="button" class="bev" data-act="exit" onClick={() => (gameMenu.value = 'exit-settings')}>
          退出游戏
        </button>
      )}
      <button type="button" class="bev" data-act="back" onClick={onBack}>
        返回
      </button>
    </div>
  );
}

/** Two-step confirmation page matching the exit prompt: title, warning tag, cancel + confirm button pair. */
export function ConfirmSheet({
  title,
  tag,
  cancelAct,
  confirmAct,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  title: string;
  tag: string;
  cancelAct: string;
  confirmAct: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}): JSX.Element {
  return (
    <>
      <h1>{title}</h1>
      <div class="tag">{tag}</div>
      <div class="menu-grid">
        <button type="button" class="bev" data-act={cancelAct} onClick={onCancel}>
          取消
        </button>
        <button type="button" class="bev" data-act={confirmAct} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </>
  );
}

/** The settings sheet's content, in the game menu and in the launcher. */
export function SettingsSheet({ hint, onBack }: { hint: string; onBack: () => void }): JSX.Element {
  return (
    <>
      <SheetHead title="设置" sub="画面 · 界面 · 声音 · 按键 · 操作与机制" />
      <div class="prefs">
        <SettingsPane />
      </div>
      <SheetFoot hint={hint} onBack={onBack} />
    </>
  );
}
