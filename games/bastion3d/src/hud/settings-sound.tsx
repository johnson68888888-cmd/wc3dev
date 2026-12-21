// Settings 声音 tab: master switch, one slider per volume bus and the unit voice language.
import type { JSX } from 'preact';
import { PREFS, setPref } from '../app/prefs.ts';
import { applyVoiceLang, resolvedVoiceLang, Snd } from '../audio/sound.ts';
import { ACK } from '../data/ack.ts';
import { VOICE_LANGS, VOLUME_STEP, VOLUMES, type VoiceLang } from '../data/settings.ts';
import { t } from '../i18n/t.ts';
import { CheckRow, PickRow, RangeRow, SetGroup } from './settings-widgets.tsx';

function setVoiceLang(v: VoiceLang): void {
  setPref('voiceLang', v);
  const want = resolvedVoiceLang(v);
  void applyVoiceLang(v).then(() => {
    if (Snd.on && resolvedVoiceLang() === want) Snd.ack('hero', ACK.hero, 'select');
  });
}

export function SoundTab(): JSX.Element {
  return (
    <>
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
            shown={Math.round(PREFS[v.pref] * 100)}
            set={(x) => {
              setPref(v.pref, x);
              Snd.setVolume(v.bus, x);
            }}
          />
        ))}
      </SetGroup>
      <SetGroup title={t`单位语音`}>
        <PickRow
          name="voiceLang"
          label={t`语音语言`}
          tip={t`独立选择英雄、士兵与雇佣兵的配音语言，实时生效；野兽与精怪拟音通用`}
          rows={VOICE_LANGS}
          now={PREFS.voiceLang}
          set={setVoiceLang}
        />
      </SetGroup>
    </>
  );
}
