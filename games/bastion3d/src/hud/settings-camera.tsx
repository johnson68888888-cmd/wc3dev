// Camera height preferences use the same zoom distance as the mouse wheel.
import type { JSX } from 'preact';
import { applyZoomTarget } from '../app/engine-bridge.ts';
import { PREF_DEFAULTS, PREFS, setPref } from '../app/prefs.ts';
import { CAMERA } from '../data/view.ts';
import { t } from '../i18n/t.ts';
import { ActionRow, RangeRow } from './settings-widgets.tsx';
import { refresh } from './state.ts';

function heightRow(key: 'camMax' | 'camDefault', label: string, max: number): JSX.Element {
  return (
    <RangeRow
      name={key}
      label={label}
      min={CAMERA.minDist}
      max={max}
      now={PREFS[key]}
      shown={PREFS[key]}
      set={(v) => {
        setPref(key, v);
        applyZoomTarget(key === 'camDefault' ? PREFS.camDefault : undefined);
      }}
    />
  );
}

function reset(): void {
  setPref('camMax', PREF_DEFAULTS.camMax);
  setPref('camDefault', PREF_DEFAULTS.camDefault);
  applyZoomTarget(PREFS.camDefault);
  refresh();
}

export function CameraHeights(): JSX.Element {
  return (
    <>
      {heightRow('camMax', t`镜头最大高度`, CAMERA.maxDist)}
      {heightRow('camDefault', t`镜头默认高度`, PREFS.camMax)}
      <ActionRow label={t`重置镜头高度`}>
        <button type="button" class="bev" data-act="reset-camera" onClick={reset}>
          {t`重置`}
        </button>
      </ActionRow>
    </>
  );
}
