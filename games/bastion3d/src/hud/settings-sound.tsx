// Settings 声音 tab: master switch + volume bar and three per-bus track sliders (preserves .vol DOM order).
import type { JSX } from 'preact';
import { PREFS, setPref } from '../app/prefs.ts';
import { Snd } from '../audio/sound.ts';
import { VOLUME_STEP, VOLUMES } from '../data/settings.ts';
import { t } from '../i18n/t.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { pressed, refresh } from './state.ts';

const VOL_ICONS: readonly IconName[] = ['callWave', 'atk:siege', 'stat:tree', 'stat:stone'];

function VolRow({ v, icon }: { v: (typeof VOLUMES)[number]; icon: IconName }): JSX.Element {
  return (
    <label class="vol">
      <span class="vol-head">
        <Icon name={icon} />
        <span class="vol-copy">
          <span>{v.name}</span>
          <small>{v.tip}</small>
        </span>
      </span>
      <input
        type="range"
        min={0}
        max={1}
        step={VOLUME_STEP}
        value={PREFS[v.pref]}
        data-pref={v.pref}
        onInput={(e) => {
          const x = Number(e.currentTarget.value);
          setPref(v.pref, x);
          Snd.setVolume(v.bus, x);
          refresh();
        }}
      />
      <b class="num">{Math.round(PREFS[v.pref] * 100)}</b>
    </label>
  );
}

export function SoundTab(): JSX.Element {
  const [master, ...tracks] = VOLUMES;
  return (
    <div class="sound-stack">
      <section class="set-card">
        <div class="card-head">
          <h4>
            <Icon name="callWave" />
            <span>{t`主音频控制`}</span>
          </h4>
          <button
            type="button"
            class="bev"
            aria-pressed={pressed(Snd.on)}
            onClick={() => {
              Snd.toggle();
              refresh();
            }}
          >
            {t`总开关：`}
            {Snd.on ? t`开` : t`关`}
          </button>
        </div>
        <VolRow v={master} icon={VOL_ICONS[0]} />
      </section>
      <section class="set-card">
        <h4>
          <Icon name="stat:stone" />
          <span>{t`分轨音量`}</span>
        </h4>
        <div class="vol-list">
          {tracks.map((v, i) => (
            <VolRow key={v.bus} v={v} icon={VOL_ICONS[i + 1]} />
          ))}
        </div>
      </section>
    </div>
  );
}
