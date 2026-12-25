// Camera height preferences use the same zoom distance as the mouse wheel.
import type { JSX } from 'preact';
import { applyZoomTarget } from '../app/engine-bridge.ts';
import { PREFS, setPref } from '../app/prefs.ts';
import { CAMERA } from '../data/view.ts';
import { t } from '../i18n/t.ts';
import { RangeRow } from './settings-widgets.tsx';

function heightRow(key: 'camMax' | 'camDefault', label: string, max: number): JSX.Element {
  return (
    <RangeRow
      name={key}
      label={label}
      min={CAMERA.minDist}
      max={max}
      now={PREFS[key]}
      set={(v) => {
        setPref(key, v);
        applyZoomTarget(key === 'camDefault' ? PREFS.camDefault : undefined);
      }}
    />
  );
}

export function CameraHeights(): JSX.Element {
  return (
    <>
      {heightRow('camMax', t`镜头最大高度`, CAMERA.maxDist)}
      {heightRow('camDefault', t`镜头默认高度`, PREFS.camMax)}
    </>
  );
}
