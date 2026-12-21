// Lightweight launcher-only HUD root mounted on instant boot (zero Three.js / WebGPU imports).
import { interceptKeys } from '@wc3dev/input';
import { type JSX, render } from 'preact';
import { useEffect } from 'preact/hooks';
import { t } from '../i18n/t.ts';
import { VaultDropConfirm } from './legacy-panel.tsx';
import { MapLoadingScreen } from './map-loading.tsx';
import { Menu } from './screens.tsx';
import { stopKeyWait } from './settings-keys.tsx';
import { applyPalette } from './settings-pages.tsx';
import { loadSlotFromLauncher, SettingsSheet, SlotsSheet } from './sheet.tsx';
import { gameMenu, pendingVaultDrop } from './state.ts';
import { Toasts } from './toast.tsx';
import { hideTip, Tooltip } from './tooltip.tsx';
import { watchZoom } from './ui-zoom.ts';

function closeLauncherMenu(): void {
  stopKeyWait();
  hideTip();
  pendingVaultDrop.value = -1;
  gameMenu.value = '';
}

function LauncherMenu(): JSX.Element {
  const page = gameMenu.value;
  const open = page === 'settings' || page === 'slots' || page === 'drop-vault';
  const fixed = page === 'settings' || page === 'slots';
  useEffect(
    () =>
      interceptKeys((e) => {
        if (e.code !== 'Escape' || gameMenu.value === '') return false;
        closeLauncherMenu();
        return true;
      }),
    [],
  );
  return (
    <dialog id="game-menu" class="ov" open={open}>
      <div class={fixed ? 'sheet frame fixed-sheet' : 'sheet frame'}>
        {page === 'drop-vault' ? (
          <VaultDropConfirm onClose={closeLauncherMenu} />
        ) : page === 'slots' ? (
          <SlotsSheet
            hint={t`返回登录器`}
            onBack={closeLauncherMenu}
            onLoad={(n, meta) => void loadSlotFromLauncher(n, meta, closeLauncherMenu)}
          />
        ) : (
          <SettingsSheet hint={t`返回登录器`} onBack={closeLauncherMenu} />
        )}
      </div>
    </dialog>
  );
}

function LauncherShell(): JSX.Element {
  return (
    <>
      <Toasts />
      <Tooltip />
      <Menu />
      <LauncherMenu />
      <MapLoadingScreen />
    </>
  );
}

/** Mounts the interactive launcher shell immediately on page open (upgraded to full Hud when engine.ts boots). */
export function mountLauncherHud(root: HTMLElement): void {
  watchZoom();
  applyPalette();
  render(<LauncherShell />, root);
}
