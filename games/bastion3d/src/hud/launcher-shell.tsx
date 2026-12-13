// Lightweight launcher-only HUD root mounted on instant boot (zero Three.js / WebGPU imports).
import { interceptKeys } from '@wc3dev/input';
import { type JSX, render } from 'preact';
import { useEffect } from 'preact/hooks';
import { MapLoadingScreen } from './map-loading.tsx';
import { Menu } from './screens.tsx';
import { applyPalette } from './settings.tsx';
import { stopKeyWait } from './settings-keys.tsx';
import { SettingsSheet } from './sheet.tsx';
import { gameMenu } from './state.ts';
import { Toasts } from './toast.tsx';
import { hideTip, Tooltip } from './tooltip.tsx';
import { watchZoom } from './ui-zoom.ts';

function closeLauncherSettings(): void {
  stopKeyWait();
  hideTip();
  gameMenu.value = '';
}

function LauncherSettings(): JSX.Element {
  const open = gameMenu.value === 'settings';
  useEffect(
    () =>
      interceptKeys((e) => {
        if (e.code !== 'Escape' || gameMenu.value === '') return false;
        closeLauncherSettings();
        return true;
      }),
    [],
  );
  return (
    <dialog id="game-menu" class="ov" open={open}>
      <div class="sheet frame fixed-sheet">
        <SettingsSheet hint="返回登录器" onBack={closeLauncherSettings} />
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
      <LauncherSettings />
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
