// Parts of the menu sheets (game menu pages, launcher settings & save manager): title row, footer, shared sheets.
import type { ComponentChildren, JSX } from 'preact';
import { launchLoadSlot } from '../app/engine-bridge.ts';
import { t } from '../i18n/t.ts';
import type { SaveMeta } from '../save/save-meta.ts';
import { CAN_QUIT } from './fullscreen.ts';
import { SaveSlotList } from './save-slots.tsx';
import { SettingsPane, SettingsReset } from './settings.tsx';
import { activeSlotSandbox, gameMenu, menuOpen, starting } from './state.ts';

/** Title row of a sheet: the title, and a short line for what the page does not show itself. */
function SheetHead({ title, sub }: { title: string; sub?: string }): JSX.Element {
  return (
    <div class="sheet-head">
      <h2>{title}</h2>
      {sub && <span class="sheet-sub">{sub}</span>}
    </div>
  );
}

/** Footer of a sheet: where Esc goes, the page's own buttons, and 返回. */
function SheetFoot(p: { hint: string; onBack: () => void; children?: ComponentChildren }): JSX.Element {
  return (
    <div class="sheet-foot">
      <span class="foot-hint">
        <kbd>Esc</kbd> {p.hint}
      </span>
      {p.children}
      <button type="button" class="bev" data-act="back" onClick={p.onBack}>
        {t`返回`}
      </button>
    </div>
  );
}

/** Two-step confirmation page: what is lost, then cancel, an optional safe way out, and the confirm button. */
export function ConfirmSheet(p: {
  title: string;
  tag: string;
  cancelAct: string;
  confirmAct: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
  safe?: { label: string; act: string; run: () => void };
}): JSX.Element {
  const safe = p.safe;
  return (
    <>
      <h2 class="ask-title">{p.title}</h2>
      <p class="ask-text">{p.tag}</p>
      <div class="ask-acts">
        <button type="button" class="bev" data-act={p.cancelAct} onClick={p.onCancel}>
          {t`取消`}
        </button>
        <button type="button" class="bev danger" data-act={p.confirmAct} onClick={p.onConfirm}>
          {p.confirmLabel}
        </button>
        {safe && (
          <button type="button" class="bev" data-act={safe.act} onClick={safe.run}>
            {safe.label}
          </button>
        )}
      </div>
    </>
  );
}

/** The settings sheet's content, in the game menu and in the launcher. */
export function SettingsSheet({ hint, onBack }: { hint: string; onBack: () => void }): JSX.Element {
  return (
    <>
      <SheetHead title={t`设置`} />
      <div class="prefs">
        <SettingsPane />
      </div>
      <SheetFoot hint={hint} onBack={onBack}>
        <SettingsReset />
        {CAN_QUIT && !menuOpen.value && (
          <button type="button" class="bev" data-act="exit" onClick={() => (gameMenu.value = 'exit-settings')}>
            {t`退出游戏`}
          </button>
        )}
      </SheetFoot>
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
