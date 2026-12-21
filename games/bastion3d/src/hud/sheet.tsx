// Parts of the menu sheets (game menu pages, launcher settings & save manager): title row, footer, shared sheets.
import type { JSX } from 'preact';
import { launchLoadSlot } from '../app/engine-bridge.ts';
import { t } from '../i18n/t.ts';
import type { SaveMeta } from '../save/save-meta.ts';
import { CAN_QUIT } from './fullscreen.ts';
import { SaveSlotList } from './save-slots.tsx';
import { SettingsPane } from './settings.tsx';
import { activeSlotSandbox, gameMenu, menuOpen, starting } from './state.ts';

/** Title row of a sheet: the title and a one-line list of what is in it. */
function SheetHead({ title, sub }: { title: string; sub: string }): JSX.Element {
  return (
    <div class="sheet-head">
      <h2>{title}</h2>
      <span class="sheet-sub">{sub}</span>
    </div>
  );
}

/** Footer of a sheet: where Esc goes, and the 返回 button. */
function SheetFoot({ hint, onBack }: { hint: string; onBack: () => void }): JSX.Element {
  return (
    <div class="sheet-foot">
      <span class="foot-hint">
        <kbd>Esc</kbd> {hint}
      </span>
      {CAN_QUIT && !menuOpen.value && gameMenu.value === 'settings' && (
        <button type="button" class="bev" data-act="exit" onClick={() => (gameMenu.value = 'exit-settings')}>
          {t`退出游戏`}
        </button>
      )}
      <button type="button" class="bev" data-act="back" onClick={onBack}>
        {t`返回`}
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
          {t`取消`}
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
      <SheetHead title={t`设置`} sub={t`画面 · 界面 · 声音 · 按键 · 操作与机制`} />
      <div class="prefs">
        <SettingsPane />
      </div>
      <SheetFoot hint={hint} onBack={onBack} />
    </>
  );
}

/** Loads a specific save slot from the launcher (closing the menu and booting the 3D engine if needed). */
export async function loadSlotFromLauncher(n: number, meta: SaveMeta, onClose: () => void): Promise<void> {
  if (starting.value) return;
  onClose();
  starting.value = true;
  try {
    await launchLoadSlot(n, meta);
  } finally {
    starting.value = false;
  }
}

/** Save slot manager sheet: full save/load/delete in-game, load/delete from the launcher. */
export function SlotsSheet({
  hint,
  onBack,
  onLoad,
  onSave,
}: {
  hint: string;
  onBack: () => void;
  onLoad: (n: number, meta: SaveMeta) => void;
  onSave?: (n: number) => Promise<void>;
}): JSX.Element {
  return (
    <>
      <SheetHead
        title={onSave ? t`存档 / 读档` : t`存档管理`}
        sub={t`${activeSlotSandbox.value ? t`沙盒` : t`战役`} · 快速存档与 6 个手动存档位`}
      />
      <div class="sheet-body">
        <SaveSlotList onLoad={onLoad} onSave={onSave} />
      </div>
      <SheetFoot hint={hint} onBack={onBack} />
    </>
  );
}
