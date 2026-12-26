// Settings 声音 tab: master switch, one slider per volume bus.
import type { JSX } from 'preact';
import { PREFS, setPref } from '../app/prefs.ts';
import { Snd } from '../audio/sound.ts';
import { VOLUME_STEP, VOLUMES } from '../data/settings.ts';
import { t } from '../i18n/t.ts';
import { CheckRow, RangeRow, SetGroup } from './settings-widgets.tsx';

export function SoundTab(): JSX.Element {
  return (
    <SetGroup title={t`音量`}>
      <CheckRow label={t`声音`} act="sound" on={Snd.on} set={() => Snd.toggle()} />
      {VOLUMES.map((v) => (
        <RangeRow
          key={v.bus}
          name={v.pref}
          label={v.name}
          tip={v.tip}
          min={0}
          max={1}
          step={VOLUME_STEP}
          now={PREFS[v.pref]}
          show={(x) => Math.round(x * 100)}
          set={(x) => {
            setPref(v.pref, x);
            Snd.setVolume(v.bus, x);
          }}
        />
      ))}
    </SetGroup>
  );
}
