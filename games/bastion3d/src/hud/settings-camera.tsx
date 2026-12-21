// Camera height preferences use the same zoom distance as the mouse wheel.
import type { JSX } from 'preact';
import { applyZoomTarget } from '../app/engine-bridge.ts';
import { PREF_DEFAULTS, PREFS, setPref } from '../app/prefs.ts';
import { CAMERA } from '../data/view.ts';
import { t } from '../i18n/t.ts';
import { refresh } from './state.ts';

function heightRow(key: 'camMax' | 'camDefault', label: string, max: number): JSX.Element {
  return (
    <label>
      {label}
      <input
        type="range"
        min={CAMERA.minDist}
        max={max}
        value={PREFS[key]}
        data-pref={key}
        onInput={(e) => {
          setPref(key, e.currentTarget.valueAsNumber);
          applyZoomTarget(key === 'camDefault' ? PREFS.camDefault : undefined);
          refresh();
        }}
      />
      <b class="num">{PREFS[key]}</b>
    </label>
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
    <div class="cam-heights">
      {heightRow('camMax', t`镜头最大高度`, CAMERA.maxDist)}
      {heightRow('camDefault', t`镜头默认高度`, PREFS.camMax)}
      <button type="button" class="bev" data-act="reset-camera" onClick={reset}>
        {t`重置高度`}
      </button>
    </div>
  );
}
